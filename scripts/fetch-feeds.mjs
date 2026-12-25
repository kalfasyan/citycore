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
// description, lat, lon}] }, exactly as published. A feed of kind 'kml-areas' keeps the map's
// areas instead: { fetched, url, areas: [{folder, name, description, data, polygons}] }, where each
// polygon is [outer ring, ...holes] and each ring a list of [lat, lon]. A feed of kind 'geojson-areas' does the
// same for a GeoJSON file in longitude, latitude (`fields` and `tolerance` make it smaller: lib/geojson.js), and writes a
// .json file, which the map reads only when the layer is used (an overlay's `areasUrl`). Its address may be
// http://: this script reads it, never the visitor's browser. Turning placemarks into map points (and into
// plain words) is the city file's job, so a change there needs no new download.
// A scheduled GitHub Action (.github/workflows/osm-snapshot.yml) runs this every week.
//
// A feed that fails, comes back empty or shrinks by more than half keeps its previous file:
// a hiccup at the publisher never empties the map.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CITY, FEEDS } from '../js/config.js';
import { politeFetch } from '../js/net.js';
import { parseGeojsonAreas } from '../lib/geojson.js';
import { parseKml, parseKmlAreas } from '../lib/kml.js';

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
// One area per line, its rings rounded to about 10 cm.
function areasModule(feed, areas, fetched) {
  const head = `// Saved by scripts/fetch-feeds.mjs (feed "${feed.id}" in ../city.js). Do not edit by hand: the next\n`
    + '// run replaces this file. Each area is {folder, name, description, data, polygons}, as published;\n'
    + '// a polygon is [outer ring, ...holes], a ring a list of [lat, lon].\n';
  const rows = areas.map((a) => JSON.stringify({ folder: a.folder, name: a.name, description: a.description, data: a.data,
    polygons: a.polygons.map((p) => p.map((r) => r.map(([lat, lon]) => [r6(lat), r6(lon)]))) }));
  return `${head}export default {"fetched":${JSON.stringify(fetched)},"url":${JSON.stringify(feed.url)},"areas":[\n${rows.join(',\n')}]};\n`;
}
// The same for a GeoJSON feed, as plain JSON: rings rounded to about 1 m, which keeps a file of thousands of areas small.
const r5 = (x) => Math.round(x * 1e5) / 1e5;
function round(r) {
  const pts = r.map(([lat, lon]) => [r5(lat), r5(lon)]);
  return pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
}
function areasJson(feed, areas, fetched) {
  const rows = areas.map((a) => JSON.stringify({ data: a.data, polygons: a.polygons.map((p) => p.map(round)).filter((p) => p[0].length >= 3) }));
  return `{"fetched":${JSON.stringify(fetched)},"url":${JSON.stringify(feed.url)},"areas":[\n${rows.join(',\n')}]}\n`;
}
const KINDS = ['kml', 'kml-areas', 'geojson-areas'];

let failed = 0;
for (const name of names) {
  const feed = FEEDS.find((f) => f.id === name);
  if (!feed) { console.error(`unknown feed ${name}; known: ${FEEDS.map((f) => f.id).join(', ') || 'none'}`); process.exitCode = 2; continue; }
  if (!KINDS.includes(feed.kind)) { console.error(`${name}: kind ${feed.kind} is not supported (only ${KINDS.join(', ')})`); failed++; continue; }
  const geojson = feed.kind === 'geojson-areas';
  const areas = geojson || feed.kind === 'kml-areas';
  const file = join(ROOT, feed.file);
  let text;
  try {
    if (fromFile) text = readFileSync(fromFile, 'utf8');
    else {
      const r = await politeFetch(feed.url, {}, geojson ? 180000 : 60000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      text = await r.text();
    }
  } catch (e) { failed++; console.error(`${name}: ${e.message}; kept the previous file`); continue; }
  // My Maps puts the free text first and repeats its fields after it; when there is no free
  // text, the description field is the best we have.
  let items;
  try {
    items = geojson ? parseGeojsonAreas(text, { fields: feed.fields, tolerance: feed.tolerance, bounds: CITY.bounds }) : areas ? parseKmlAreas(text) : parseKml(text);
  } catch (e) { failed++; console.error(`${name}: ${e.message}; kept the previous file`); continue; }
  if (!geojson) items = items.map((p) => ({ ...p, description: p.description || p.data.beschrijving || p.data.description || '' }));
  const what = areas ? 'areas' : 'placemarks';
  let before = 0;
  try { before = (geojson ? JSON.parse(readFileSync(file, 'utf8')) : (await import(`${pathToFileURL(file).href}?t=${Date.now()}`)).default)[what]?.length || 0; } catch { /* no file yet */ }
  const n = items.length;
  if (n === 0) { failed++; console.error(`${name}: no ${what}; ${before ? 'kept the previous file' : 'no file written'}`); continue; }
  // A map of a few areas can lose one for real; a map of many points should not halve overnight.
  const shrunk = areas ? n < before / 2 : before > 20 && n < before / 2;
  if (shrunk) { failed++; console.error(`${name}: ${n} ${what}, was ${before}; kept the previous file`); continue; }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, (geojson ? areasJson : areas ? areasModule : feedModule)(feed, items, new Date().toISOString()));
  console.log(`${name}: ${n} ${what} (was ${before}) -> ${feed.file}`);
}
if (failed && failed === names.length) process.exitCode = 1;
