#!/usr/bin/env node
// Writes the outlines the start map (index.html) draws, one small file each:
//
//   data/start/countries.json   the countries that have a city: { BE: { bounds, rings } }
//   data/start/<CC>.json        the limits of the cities in one country: { <city id>: rings }
//
//   npm run fetch-outlines                       after adding a city (or when a city's limits changed)
//   npm run fetch-outlines -- --offline          city limits only; the countries must be saved already
//
// Countries come from Natural Earth (1:50m admin 0 countries, public domain, naturalearthdata.com). They are
// for finding a country on a small map, not for saying where a border runs. City limits come from the saved
// OpenStreetMap copies (data/osm/<id>/boundary.json, ODbL): nothing is asked from Overpass.
// A city without a saved copy yet is drawn as its box (CITY.bounds) until this runs again.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { START_CITIES } from '../js/start-cities.js';
import { byCountry } from '../lib/start-map.js';
import { pointInRing } from '../lib/geo.js';
import { outerRings, smallRings } from '../lib/outline.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'data', 'start');
const NATURAL_EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
const write = (name, data) => { const text = `${JSON.stringify(data)}\n`; writeFileSync(join(DIR, name), text); console.log(`data/start/${name}: ${Math.round(text.length / 1024)} KB`); };

// The piece of land a point is on. On a coast drawn this coarsely a harbour city can lie just in the sea: then the nearest.
function landOf([lat, lon], rings) {
  const far = (r) => Math.min(...r.map(([x, y]) => Math.hypot(x - lon, y - lat)));
  return rings.find((r) => pointInRing(r, lon, lat)) || rings.reduce((a, b) => (far(b) < far(a) ? b : a));
}

mkdirSync(DIR, { recursive: true });
const groups = byCountry(START_CITIES);

if (!process.argv.includes('--offline')) {
  const r = await fetch(NATURAL_EARTH);
  if (!r.ok) throw new Error(`Natural Earth: HTTP ${r.status}. The saved countries are kept; try again later.`);
  const world = await r.json();
  const countries = {};
  for (const [code, cities] of Object.entries(groups)) {
    const f = world.features.find((x) => x.properties.ISO_A2_EH === code);
    if (!f) throw new Error(`Natural Earth has no country with the ISO code ${code}: check CITY.country`);
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const rings = polys.map((p) => p[0].map(([lon, lat]) => [Number(lon.toFixed(3)), Number(lat.toFixed(3))]));
    // The view of a country is the part its cities are in: Spain without the Canary Islands.
    const pts = [...new Set(cities.map((c) => landOf(c.center, rings)))].flat();
    const [lons, lats] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
    countries[code] = { bounds: [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]], rings };
  }
  write('countries.json', countries);
}

for (const [code, cities] of Object.entries(groups)) {
  const out = {};
  for (const c of cities) {
    const lines = readJson(join(ROOT, 'data', 'osm', c.id, 'boundary.json'))?.data;
    if (lines) out[c.id] = smallRings(outerRings(lines), 0.0004, 4);
    else console.log(`  ${c.id}: no saved limits yet (npm run fetch-osm), drawn as a box`);
  }
  write(`${code}.json`, out);
}
for (const f of readdirSync(DIR)) if (/^[A-Z]{2}\.json$/.test(f) && !groups[f.slice(0, 2)]) rmSync(join(DIR, f));
