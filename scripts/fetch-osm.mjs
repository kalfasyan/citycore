// Saves the city-wide OpenStreetMap layers as small files next to the site, so the map does not
// have to wait for Overpass: data/osm/<city id>/<name>.json, one per layer.
//
//   node scripts/fetch-osm.mjs              (all layers)
//   node scripts/fetch-osm.mjs biz_food     (only the layers named)
//
// The city is the one js/city.js picks. Each file is {fetched, source, licence, data}; `data` has
// exactly the shape the map's loaders return (js/data.js), so the map uses it as is. A scheduled
// GitHub Action (.github/workflows/osm-snapshot.yml) runs this every week and commits the result.
//
// It is polite on purpose: the queries go one at a time through politeFetch() with Overpass's
// rule (one at a time, a second apart), each one the same query a visitor's browser would send.
// A layer that fails, comes back empty or shrinks by more than half keeps its previous file,
// so a busy Overpass never empties the map.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY, BUSINESSES } from '../js/config.js';
import { setSnapshots, snapshotUrl, livePlaces, liveBusinesses, liveRoutes, liveBoundary, liveStreets } from '../js/data.js';

setSnapshots(false);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const LAYERS = {
  boundary: liveBoundary,
  places: livePlaces,
  routes: liveRoutes,
  streets: liveStreets,
  ...Object.fromEntries(BUSINESSES.map((b) => [b.id, () => liveBusinesses(b)])),
};
const count = (d) => (Array.isArray(d) ? d.length : Object.values(d).reduce((n, v) => n + (Array.isArray(v) ? v.length : 0), 0));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(LAYERS);
console.log(`city: ${CITY.id} (${CITY.name}), ${names.length} layer(s) -> data/osm/${CITY.id}/`);
let failed = 0;
for (const name of names) {
  if (!LAYERS[name]) { console.error(`unknown layer ${name}; known: ${Object.keys(LAYERS).join(', ')}`); process.exitCode = 2; continue; }
  const file = join(ROOT, snapshotUrl(name));
  const t0 = Date.now();
  let data;
  // Overpass sometimes answers "too busy": try a layer three times, with a long pause between.
  for (let attempt = 1; attempt <= 3 && data === undefined; attempt++) {
    try { data = await LAYERS[name](); } catch (e) {
      console.error(`${name}: attempt ${attempt} failed: ${e.message}`);
      if (attempt < 3) await sleep(30000 * attempt);
    }
  }
  if (data === undefined) { failed++; console.error(`${name}: kept the previous file`); continue; }
  // An empty answer where there was data before is more likely an Overpass hiccup than a city
  // that lost every café overnight: keep the old file.
  let before = 0;
  try { before = count(JSON.parse(readFileSync(file, 'utf8')).data); } catch { /* no file yet */ }
  const n = count(data);
  // Nothing at all is more often a cut-short answer than a real empty city; with no file the map
  // simply asks Overpass live, which is the honest fallback.
  if (n === 0) { failed++; console.error(`${name}: empty answer; ${before ? 'kept the previous file' : 'no file written'}`); continue; }
  if (before > 20 && n < before / 2) { failed++; console.error(`${name}: ${n} items, was ${before}; kept the previous file`); continue; }
  mkdirSync(dirname(file), { recursive: true });
  const body = JSON.stringify({
    fetched: new Date().toISOString(), city: CITY.id, layer: name,
    source: 'OpenStreetMap contributors, via Overpass API', licence: 'ODbL 1.0, https://www.openstreetmap.org/copyright', data,
  });
  writeFileSync(file, body);
  console.log(`${name}: ${n} items, ${(body.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (failed && failed === names.length) process.exitCode = 1;
