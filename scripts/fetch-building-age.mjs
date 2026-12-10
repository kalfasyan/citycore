// Saves when the homes in each neighbourhood were built (cities/<id>/city.js BUILDING_AGE.file),
// from two open Belgian datasets, for the "Building age (by neighbourhood)" layer:
//
//   - FPS Finance (land register), "Characteristics of the cadastral parcels - Condition of the
//     building": per statistical sector, the number of parcels built in each period. CC BY 4.0.
//     https://publish.geo.be/geonetwork/srv/api/records/857b351e-51ca-11eb-a86d-3448ed25ad7c
//   - Statbel, "Statistical sectors": the outlines of those sectors (Lambert 2008). Open data.
//     https://statbel.fgov.be/en/open-data/statistical-sectors-2026
//
//   CITYCORE_CITY=leuven node scripts/fetch-building-age.mjs
//   node scripts/fetch-building-age.mjs --year 2026      (a given edition; default: the newest found)
//   node scripts/fetch-building-age.mjs --from <dir>     (read <dir>/sectors.zip and <dir>/cadastre.zip)
//
// Only Belgian cities can use it. Sectors are kept when most of their outline lies inside the city's
// saved boundary (data/osm/<id>/boundary.json), so neighbours the map covers come along.
// Both files are large (about 50 MB each; the sector table unpacks to almost 1 GB), so the table
// is read as a stream and only the city's rows are kept. FPS Finance updates the dataset once a
// year (around July), so .github/workflows/building-age.yml runs this once a year.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInflateRaw, inflateRawSync } from 'node:zlib';
import { Readable } from 'node:stream';
import { createInterface } from 'node:readline';
import { CITY, BUILDING_AGE } from '../js/config.js';
import { politeFetch } from '../js/net.js';
import { insideLines } from '../js/found-core.js';
import { PERIODS, HOME_TYPES, simplify } from '../lib/building-age.js';
import { toWgs84 } from '../lib/coords.js';

// Statbel publishes its sector outlines in Belgian Lambert 2008 (EPSG:3812); [lat, lon] for a point.
// Unrounded: the inside-the-city test below is sensitive to points on the boundary, and the
// outlines are rounded to 5 decimals once, when saved.
const lambert2008ToLatLon = (x, y) => { const p = toWgs84(x, y, 3812, { round: false }); return [p.lat, p.lon]; };
import { r5 } from '../lib/geo.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const yearAt = args.indexOf('--year');
const askedYear = yearAt >= 0 ? Number(args[yearAt + 1]) : null;
// --from <dir>: read <dir>/sectors.zip and <dir>/cadastre.zip instead of downloading (offline checks).
const fromAt = args.indexOf('--from');
const fromDir = fromAt >= 0 ? args[fromAt + 1] : null;

const FIN = (y) => `https://opendata.fin.belgium.be/download/datasets/857b351e-51ca-11eb-a86d-3448ed25ad7c_${y}0101_csv_NA_01000.zip`;
const SECTORS = (y) => `https://statbel.fgov.be/sites/default/files/files/opendata/Statistische%20sectoren/sh_statbel_statistical_sectors_3812_${y}0101.geojson.zip`;
const TOLERANCE = 6; // metres: outlines are simplified this much before saving (keeps the file small)

if (!BUILDING_AGE?.file) {
  console.log(`${CITY.id}: no BUILDING_AGE in its city file; nothing to do.`);
  process.exit(0);
}
if (CITY.country !== 'BE') {
  console.error(`${CITY.id}: the building age data covers Belgium only.`);
  process.exit(1);
}
const boundaryFile = join(ROOT, 'data/osm', CITY.id, 'boundary.json');
if (!existsSync(boundaryFile)) {
  console.error(`${CITY.id}: needs data/osm/${CITY.id}/boundary.json first: CITYCORE_CITY=${CITY.id} node scripts/fetch-osm.mjs boundary`);
  process.exit(1);
}
const boundary = JSON.parse(readFileSync(boundaryFile, 'utf8')).data;

// ---------- downloading ----------
async function download(url) {
  const r = await politeFetch(url, { cache: 'no-store' }, 600000);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
// The newest edition (1 January of a year) online, trying this year first, then up to three back.
// The sector outlines of the same year match its sector codes; older outlines are a fallback.
async function newest(urlFor, from) {
  const years = askedYear ? [askedYear] : [0, 1, 2, 3].map((d) => from - d);
  for (const y of years) {
    try { return { year: y, buf: await download(urlFor(y)) }; } catch (e) { console.log(`  ${e.message}`); }
  }
  throw new Error(`no edition found online (${years.join(', ')})`);
}

// ---------- reading zip files (no dependencies: the central directory, then inflate) ----------
function zipEntries(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip file');
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const out = [];
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('utf8');
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    out.push({ name, method, data: buf.subarray(start, start + size) });
    p += 46 + nlen + elen + clen;
  }
  return out;
}
const entry = (entries, re) => {
  const e = entries.find((x) => re.test(x.name));
  if (!e) throw new Error(`no file like ${re} in the zip (it has: ${entries.map((x) => x.name).join(', ')})`);
  return e;
};
const unpack = (e) => (e.method ? inflateRawSync(e.data) : e.data);

// ---------- the sectors inside the city ----------
function ringToLatLon(ring) {
  const pts = simplify(ring, TOLERANCE);
  return pts.length >= 4 ? pts.map(([x, y]) => lambert2008ToLatLon(x, y).map(r5)) : null;
}
function citySectors(geojson) {
  const out = new Map();
  for (const f of geojson.features) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const outer = polys.flatMap((p) => p[0]);
    if (!outer.length) continue;
    // Kept when most of its outline lies inside the city (a sector touching the edge is not).
    const inside = outer.filter(([x, y]) => { const [lat, lon] = lambert2008ToLatLon(x, y); return insideLines(boundary, lat, lon); }).length;
    if (inside / outer.length < 0.5) continue;
    const polygons = polys.map((p) => p.map(ringToLatLon).filter(Boolean)).filter((p) => p.length);
    const pr = f.properties;
    out.set(pr.cd_sector, { code: pr.cd_sector, name: pr.tx_sector_descr_nl, sub: pr.tx_sub_munty_nl, polygons });
  }
  return out;
}

// ---------- their homes, per construction period ----------
async function homesPerSector(entry, codes) {
  const lines = createInterface({ input: Readable.from([entry.data]).pipe(createInflateRaw()), crlfDelay: Infinity });
  let head = null;
  const homes = new Map();
  for await (const raw of lines) {
    const line = raw.replace(/^﻿/, '');
    if (!head) { head = line.split(';'); continue; }
    const code = line.slice(0, line.indexOf(';'));
    if (!codes.has(code)) continue;
    const c = line.split(';');
    const row = Object.fromEntries(head.map((h, i) => [h, c[i]]));
    if (!HOME_TYPES.includes(row.ParcelNature)) continue;
    const counts = [...PERIODS.map((p) => Number(row[p.col]) || 0), Number(row.NABuilt) || 0];
    const sum = homes.get(code) || counts.map(() => 0);
    homes.set(code, sum.map((n, i) => n + counts[i]));
  }
  if (!head || !PERIODS.every((p) => head.includes(p.col))) throw new Error(`the table's columns changed: ${head?.join(';')}`);
  return homes;
}

// ---------- run ----------
const now = new Date().getUTCFullYear();
const fin = fromDir ? { year: askedYear || now, buf: readFileSync(join(fromDir, 'cadastre.zip')) } : await newest(FIN, now);
const year = fin.year;
console.log(`${CITY.id}: land register figures of 1 January ${year}`);
const sec = fromDir ? { year, buf: readFileSync(join(fromDir, 'sectors.zip')) } : await newest(SECTORS, year);
if (sec.year !== year) console.log(`  sector outlines of ${sec.year} (none yet for ${year})`);
const sectors = citySectors(JSON.parse(unpack(entry(zipEntries(sec.buf), /\.geojson$/i)).toString('utf8')));
console.log(`  ${sectors.size} statistical sectors inside the city`);
const finZip = zipEntries(fin.buf);
const homes = await homesPerSector(entry(finZip, /^StatisticalUnitWideBuildingState_.*\.csv$/i), sectors);
const missing = [...sectors.keys()].filter((k) => !homes.has(k));
if (missing.length) console.log(`  no figures for ${missing.length} sector(s): ${missing.join(', ')}`);
const rows = [...sectors.values()].filter((s) => homes.has(s.code)).sort((a, b) => a.code.localeCompare(b.code));
if (rows.length < 5) { console.error('  too few sectors matched: file not written'); process.exit(1); }

const file = {
  fetched: new Date().toISOString().slice(0, 10),
  edition: `${year}-01-01`,
  sources: { cadastre: FIN(year), sectors: SECTORS(sec.year) },
  // `homes`: houses and apartments per construction period, in this order, then those of unknown date.
  periods: [...PERIODS.map((p) => p.label), 'unknown'],
  sectors: rows.map((s) => ({ ...s, homes: homes.get(s.code) })),
};
const out = join(ROOT, BUILDING_AGE.file);
mkdirSync(dirname(out), { recursive: true });
// One sector per line, so a yearly change reads well in a diff.
writeFileSync(out, `{"fetched":${JSON.stringify(file.fetched)},"edition":${JSON.stringify(file.edition)},"sources":${JSON.stringify(file.sources)},\n`
  + `"periods":${JSON.stringify(file.periods)},\n"sectors":[\n${file.sectors.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`);
const total = file.sectors.reduce((s, x) => s + x.homes.reduce((a, b) => a + b, 0), 0);
console.log(`  wrote ${BUILDING_AGE.file}: ${file.sectors.length} sectors, ${total} homes`);
