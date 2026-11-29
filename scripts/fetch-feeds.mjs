// Saves the city's own point maps (FEEDS in cities/<id>/city.js) next to the site, so the map can
// show them without asking the publisher from every visitor's browser (Google My Maps, for one,
// does not allow that: it sends no CORS header).
//
//   node scripts/fetch-feeds.mjs              (all feeds)
//   node scripts/fetch-feeds.mjs charging     (only the feeds named)
//   node scripts/fetch-feeds.mjs charging --from saved.kml   (read a file instead of the url)
//
// Each feed is { id, kind: 'kml', url, file }. The script reads the KML (lib/kml.js) and writes
// `file`, a small ES module the city file imports: { fetched, url, placemarks: [{folder, name,
// description, lat, lon}] }, exactly as published. Turning placemarks into map points (and into
// plain words) is the city file's job, so a change there needs no new download.
// A scheduled GitHub Action (.github/workflows/osm-snapshot.yml) runs this every week.
//
// A feed that fails, comes back empty or shrinks by more than half keeps its previous file:
// a hiccup at the publisher never empties the map.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FEEDS } from '../js/config.js';
import { politeFetch } from '../js/net.js';
import { parseKml } from '../lib/kml.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const fromAt = args.indexOf('--from');
const fromFile = fromAt >= 0 ? args.splice(fromAt, 2)[1] : null;
const names = args.length ? args : FEEDS.map((f) => f.id);
const r6 = (x) => Math.round(x * 1e6) / 1e6;

// The module text. One placemark per line, so a weekly change reads well in a diff.
function feedModule(feed, placemarks, fetched) {
  const head = `// Saved by scripts/fetch-feeds.mjs (feed "${feed.id}" in ../city.js). Do not edit by hand: the next\n`
    + '// run replaces this file. Each placemark is {folder, name, description, lat, lon}, as published.\n';
  const rows = placemarks.map((p) => JSON.stringify({ folder: p.folder, name: p.name, description: p.description, lat: r6(p.lat), lon: r6(p.lon) }));
  return `${head}export default {"fetched":${JSON.stringify(fetched)},"url":${JSON.stringify(feed.url)},"placemarks":[\n${rows.join(',\n')}]};\n`;
}

let failed = 0;
for (const name of names) {
  const feed = FEEDS.find((f) => f.id === name);
  if (!feed) { console.error(`unknown feed ${name}; known: ${FEEDS.map((f) => f.id).join(', ') || 'none'}`); process.exitCode = 2; continue; }
  if (feed.kind !== 'kml') { console.error(`${name}: kind ${feed.kind} is not supported (only kml)`); failed++; continue; }
  const file = join(ROOT, feed.file);
  let text;
  try {
    if (fromFile) text = readFileSync(fromFile, 'utf8');
    else {
      const r = await politeFetch(feed.url, {}, 60000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      text = await r.text();
    }
  } catch (e) { failed++; console.error(`${name}: ${e.message}; kept the previous file`); continue; }
  // My Maps puts the free text first and repeats its fields after it; when there is no free
  // text, the description field is the best we have.
  const placemarks = parseKml(text).map((p) => ({ ...p, description: p.description || p.data.beschrijving || p.data.description || '' }));
  let before = 0;
  try { before = (await import(`${pathToFileURL(file).href}?t=${Date.now()}`)).default.placemarks.length; } catch { /* no file yet */ }
  const n = placemarks.length;
  if (n === 0) { failed++; console.error(`${name}: no placemarks; ${before ? 'kept the previous file' : 'no file written'}`); continue; }
  if (before > 20 && n < before / 2) { failed++; console.error(`${name}: ${n} placemarks, was ${before}; kept the previous file`); continue; }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, feedModule(feed, placemarks, new Date().toISOString()));
  console.log(`${name}: ${n} placemarks (was ${before}) -> ${feed.file}`);
}
if (failed && failed === names.length) process.exitCode = 1;
