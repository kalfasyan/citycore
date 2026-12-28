// Saves the city-wide OpenStreetMap layers as small files next to the site, so the map does not
// have to wait for Overpass: data/osm/<city id>/<name>.json, one per layer.
//
//   node scripts/fetch-osm.mjs              (all layers)
//   node scripts/fetch-osm.mjs biz_food     (only the layers named)
//
// The city is the one js/city.js picks. Each file is {fetched, source, licence, data}; `data` has
// exactly the shape the map's loaders return (js/data.js), so the map uses it as is. A scheduled
// GitHub Action (.github/workflows/osm-snapshot.yml) runs this every night for the cities that are due and commits the result.
//
// It is polite on purpose: the queries go one at a time through politeFetch() with Overpass's
// rule (one at a time, a second apart), each one the same query a visitor's browser would send.
// A layer that fails, comes back empty or shrinks by more than half keeps its previous file,
// so a busy Overpass never empties the map.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY, BUSINESSES, CATEGORIES } from '../js/config.js';
import { setSnapshots, snapshotUrl, livePlaces, liveBusinesses, liveRoutes, liveBoundary, liveStreets, liveGraph } from '../js/data.js';
import { Graph } from '../lib/graph.js';
import { buildAccess, categoryPoints, tileAccess } from '../lib/access.js';

setSnapshots(false);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const LAYERS = {
  boundary: liveBoundary,
  places: livePlaces,
  routes: liveRoutes,
  streets: liveStreets,
  ...Object.fromEntries(BUSINESSES.map((b) => [b.id, () => liveBusinesses(b)])),
  graph: liveGraph,
  access: async () => accessGrid(),
};

// Not from Overpass: worked out from the saved graph, places, businesses and boundary, so it
// runs last and only needs the files above.
function saved(name) {
  try { return JSON.parse(readFileSync(join(ROOT, snapshotUrl(name)), 'utf8')).data; } catch { return null; }
}
function accessGrid() {
  const g = saved('graph');
  const places = saved('places');
  if (!g || !places) throw new Error('needs the graph and places copies first');
  const biz = Object.fromEntries(BUSINESSES.map((b) => [b.id, saved(b.id) || []]));
  const points = Object.fromEntries(CATEGORIES.map((c) => [c.id, categoryPoints(c, places, biz)]));
  const grid = buildAccess({ graph: new Graph(g), points, bounds: CITY.bounds, boundary: saved('boundary'), nearestOnly: CATEGORIES.filter((c) => !c.choice).map((c) => c.id) });
  // Saved in tiles (lib/access.js, version 4): access.json is the index, access/<r>_<c>.json the tiles.
  return tileAccess(grid);
}
// A tiled grid (or its index, as read back) counts its squares.
const count = (d) => (d?.index ? d.index.n : d?.v >= 4 ? d.n : Array.isArray(d) ? d.length : Object.values(d).reduce((n, v) => n + (Array.isArray(v) ? v.length : 0), 0));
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
  const fetched = new Date().toISOString();
  const wrap = (layer, d) => JSON.stringify({
    fetched, city: CITY.id, layer,
    source: 'OpenStreetMap contributors, via Overpass API', licence: 'ODbL 1.0, https://www.openstreetmap.org/copyright', data: d,
  });
  let extra = '';
  if (data?.index && data.tiles) {
    // A tiled layer: the tiles first, in a fresh folder (no tile left over from a larger box), then the index.
    const dir = file.replace(/\.json$/, '');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let kb = 0;
    for (const [key, part] of Object.entries(data.tiles)) { const b = wrap(`${name}/${key}`, part); writeFileSync(join(dir, `${key}.json`), b); kb += b.length / 1024; }
    extra = ` + ${Object.keys(data.tiles).length} tiles, ${kb.toFixed(0)} KB`;
    data = data.index;
  }
  const body = wrap(name, data);
  writeFileSync(file, body);
  console.log(`${name}: ${n} items, ${(body.length / 1024).toFixed(0)} KB${extra}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (failed && failed === names.length) process.exitCode = 1;
