#!/usr/bin/env node
// Keeps the Overture Maps places that the city's OpenStreetMap copies lack, and saves them for the
// "Add a missing place" form: data/overture/<city id>/places.json. See js/found-core.js.
//
//   node scripts/overture-gaps.mjs --bounds            prints the city's box (S W N E) for fetch-overture.py
//   node scripts/overture-gaps.mjs <raw.json>          writes data/overture/<city id>/places.json
//
// The city is the one js/city.js picks (CITYCORE_CITY=<id> for another). It reads the OpenStreetMap
// copies in data/osm/<city id>/, so run scripts/fetch-osm.mjs first for a new city. An answer that
// is empty or less than half of the previous file keeps the previous file.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY } from '../js/config.js';
import { gaps, insideLines, onMap } from '../js/found-core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [s, w] = CITY.bounds[0], [n, e] = CITY.bounds[1];
if (process.argv[2] === '--bounds') { console.log(`${s} ${w} ${n} ${e}`); process.exit(0); }
const rawFile = process.argv[2];
if (!rawFile) { console.error('usage: node scripts/overture-gaps.mjs <raw.json from fetch-overture.py> | --bounds'); process.exit(2); }

// Every named point in the city's OpenStreetMap copies: shops, cafés, everyday places.
const osmDir = join(ROOT, 'data', 'osm', CITY.id);
const osm = [];
for (const f of readdirSync(osmDir).filter((x) => /^(biz_.*|places)\.json$/.test(x))) {
  const { data } = JSON.parse(readFileSync(join(osmDir, f), 'utf8'));
  for (const list of Array.isArray(data) ? [data] : Object.values(data)) {
    for (const p of Array.isArray(list) ? list : []) if (p?.name) osm.push({ lat: p.lat, lon: p.lon, name: p.name });
  }
}

// The city limit: the OpenStreetMap copies stop there, so Overture places beyond it are not gaps.
let boundary = null;
try { boundary = JSON.parse(readFileSync(join(osmDir, 'boundary.json'), 'utf8')).data; } catch { /* no boundary copy: the box only */ }
if (!boundary?.length) console.warn(`${CITY.id}: no data/osm/${CITY.id}/boundary.json; keeping every place in the box`);

const raw = JSON.parse(readFileSync(rawFile, 'utf8'));
const places = gaps(raw.rows, osm, { bounds: CITY.bounds, inside: boundary?.length ? (lat, lon) => insideLines(boundary, lat, lon) : null });
const file = join(ROOT, 'data', 'overture', CITY.id, 'places.json');
let before = 0;
try { before = JSON.parse(readFileSync(file, 'utf8')).data.length; } catch { /* no file yet */ }
if (!places.length || (before > 20 && places.length < before / 2)) {
  console.error(`${CITY.id}: ${places.length} places, was ${before}; kept the previous file`);
  process.exit(1);
}
const licences = [...new Set(raw.rows.flatMap((r) => r.licences || []))].sort();
mkdirSync(dirname(file), { recursive: true });
const body = JSON.stringify({
  fetched: new Date().toISOString(), city: CITY.id, release: raw.release,
  source: 'Overture Maps Foundation, places theme (https://docs.overturemaps.org/guides/places/)',
  licence: `${licences.join(', ') || 'CDLA-Permissive-2.0'}; each place lists the datasets it came from`,
  note: 'Only places inside the city that the OpenStreetMap copies in data/osm/ lack. Offered as suggestions in the "Add a missing place" form; '
    + 'the surest (js/found-core.js onMap) are also drawn on the map, marked unverified.',
  data: places,
});
writeFileSync(file, body);
const byKind = {};
for (const p of places) byKind[p.cat] = (byKind[p.cat] || 0) + 1;
console.log(`${CITY.id}: ${raw.rows.length} Overture places, ${osm.length} named OSM points -> ${places.length} not on OSM (${places.filter((p) => onMap(p)).length} sure enough for the map), ${(body.length / 1024).toFixed(0)} KB`);
console.log(Object.entries(byKind).map(([k, v]) => `${k} ${v}`).join(', '));
