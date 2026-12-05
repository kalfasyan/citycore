#!/usr/bin/env node
// Command line for the citycore library. Prints JSON, so other programs can read it.
// Run `node cli/citycore.js help` (or `npx citycore help` after `npm link`) for usage.

import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import {
  query, queryMany, geocode, listDatasets, listPlaceKinds, listTravelModes, normalizePoint,
  setUserAgent, setCacheDir, DEFAULT_RADIUS, MAX_RADIUS, VERSION,
} from '../lib/index.js';
import { CITY } from '../js/config.js';

// Examples come from the city file, so `help` shows spots in the city being worked on.
const [EX_LAT, EX_LON] = CITY.center;
const EX_L72 = normalizePoint({ lat: EX_LAT, lon: EX_LON }).lambert72;
const EX_X = Math.round(EX_L72.x);
const EX_Y = Math.round(EX_L72.y);
// A landmark from the welcome card, without its emoji or "(explanation)": "Grote Markt (main square)" → "Grote Markt".
const EX_SPOT = (CITY.tryHere?.[0]?.name || '').replace(/\([^)]*\)/g, '').replace(/[^\p{L}\p{N}\s'.,-]/gu, '').trim();
const EX_ADDRESS = EX_SPOT ? `${EX_SPOT}, ${CITY.name}` : CITY.name;

const HELP = `citycore ${VERSION}: public data about any point around ${CITY.name}, as JSON.

Usage
  citycore query  (--lat N --lon N | --x N --y N [--crs 31370|3812] | --address TEXT) [options]
  citycore query  --batch FILE|-   [options]     one answer per line (JSON Lines)
  citycore datasets                              what can be asked, with sources and licences
  citycore places                                place kinds for --places
  citycore convert (--lat N --lon N | --x N --y N [--crs 31370|3812])
  citycore geocode TEXT                          address to lat/lon (OpenStreetMap Nominatim)

Options for query
  --radius M        metres around the point for places and routes (default ${DEFAULT_RADIUS}, max ${MAX_RADIUS})
  --datasets LIST   comma-separated ids or groups (sky, surface, outdoors, rules, water,
                    underground, home, nearby), or "all". Default: everything except
                    weather, air, address, reach and satellite.
  --places LIST     only these place kinds, e.g. playground,bus_stop,station
  --travel MODE:MIN reachable area along streets, e.g. walk:15 or bike:10
                    (modes: ${listTravelModes().map((t) => t.id).join(', ')}); marks each place reachable or not
  --max-cloud PCT   satellite: skip Sentinel-2 scenes cloudier than PCT % (default: newest, any cloud)
  --limit N         at most N items per place or route kind (default 10; counts stay complete)
  --compact         one-line JSON instead of indented

General
  --user-agent UA   identify your app to the sources (recommended for anything beyond a test)
  --no-cache        do not read or write the disk cache (~/.cache/citycore)

Batch input: JSON Lines ({"id":..,"lat":..,"lon":..} or {"x":..,"y":..,"crs":..} or
{"address":".."}) or CSV with a header naming lat,lon or x,y (and optionally id, crs, address).

Examples
  citycore query --lat ${EX_LAT} --lon ${EX_LON} --radius 800 --datasets places,water,rules
  citycore query --x ${EX_X} --y ${EX_Y} --crs 31370 --datasets water,underground   (Belgian Lambert 72)
  citycore query --address "${EX_ADDRESS}" --travel walk:10 --places playground,bus_stop
`;

function fail(msg, code = 2) {
  process.stderr.write(`citycore: ${msg}\n`);
  process.exit(code);
}

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    lat: { type: 'string' }, lon: { type: 'string' }, x: { type: 'string' }, y: { type: 'string' }, crs: { type: 'string' },
    address: { type: 'string' }, batch: { type: 'string' }, radius: { type: 'string' }, datasets: { type: 'string' },
    places: { type: 'string' }, 'max-cloud': { type: 'string' }, travel: { type: 'string' }, limit: { type: 'string' }, compact: { type: 'boolean' },
    'user-agent': { type: 'string' }, 'no-cache': { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean' },
  },
});

const print = (v) => process.stdout.write(`${JSON.stringify(v, null, o.compact ? 0 : 2)}\n`);
const num = (v, name) => { const n = Number(v); if (v == null || !Number.isFinite(n)) fail(`--${name} needs a number`); return n; };

function pointFromArgs() {
  if (o.lat != null || o.lon != null) return { lat: num(o.lat, 'lat'), lon: num(o.lon, 'lon') };
  if (o.x != null || o.y != null) return { x: num(o.x, 'x'), y: num(o.y, 'y'), crs: o.crs || 31370 };
  return null;
}

function queryOptions() {
  const opts = {};
  if (o.radius) opts.radius = num(o.radius, 'radius');
  if (o.limit) opts.limit = num(o.limit, 'limit');
  if (o.datasets) opts.datasets = o.datasets.split(',');
  if (o.places) opts.places = o.places.split(',').map((s) => s.trim());
  if (o['max-cloud']) opts.maxCloud = num(o['max-cloud'], 'max-cloud');
  if (o.travel) {
    const [mode, minutes] = o.travel.split(':');
    opts.travel = { mode, minutes: minutes ? num(minutes, 'travel minutes') : 15 };
  }
  return opts;
}

// Points from a batch file: JSON Lines or CSV with a header.
async function readBatch(file) {
  const text = file === '-' ? await new Promise((res) => { let s = ''; process.stdin.on('data', (c) => { s += c; }); process.stdin.on('end', () => res(s)); }) : await readFile(file, 'utf8');
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  if (lines[0].trim().startsWith('{')) return lines.map((l, i) => { try { return JSON.parse(l); } catch { return fail(`line ${i + 1} is not JSON`); } });
  const split = (l) => l.split(/[,;\t]/).map((s) => s.trim().replace(/^"|"$/g, ''));
  const head = split(lines[0]).map((h) => h.toLowerCase());
  return lines.slice(1).map((l) => {
    const cells = split(l); const row = Object.fromEntries(head.map((h, i) => [h, cells[i]]));
    for (const k of ['lat', 'lon', 'x', 'y']) if (row[k] !== undefined && row[k] !== '') row[k] = Number(row[k]); else delete row[k];
    return row;
  });
}

async function resolveAddress(p) {
  if (p.lat != null || p.x != null || !p.address) return p;
  const g = await geocode(p.address);
  return { ...p, lat: g.lat, lon: g.lon, geocoded: g.display_name };
}

async function main() {
  if (o.version) return process.stdout.write(`${VERSION}\n`);
  const cmd = positionals[0] || (o.help ? 'help' : 'help');
  if (o['user-agent']) setUserAgent(o['user-agent']);
  if (o['no-cache']) setCacheDir(null);

  switch (cmd) {
    case 'help': return process.stdout.write(HELP);
    case 'datasets': return print(listDatasets());
    case 'places': return print(listPlaceKinds());
    case 'convert': {
      const p = pointFromArgs();
      if (!p) fail('give --lat/--lon or --x/--y');
      return print(normalizePoint(p));
    }
    case 'geocode': {
      const text = positionals.slice(1).join(' ') || o.address;
      if (!text) fail(`give an address, e.g. citycore geocode "${EX_ADDRESS}"`);
      const g = await geocode(text);
      return print({ ...normalizePoint(g), display_name: g.display_name });
    }
    case 'query': {
      const opts = queryOptions();
      if (o.batch) {
        const pts = await readBatch(o.batch);
        const withPoints = [];
        for (const p of pts) {
          try { withPoints.push(await resolveAddress(p)); } catch (e) { process.stdout.write(`${JSON.stringify({ id: p.id, error: e.message })}\n`); }
        }
        await queryMany(withPoints, opts, (r) => process.stdout.write(`${JSON.stringify(r)}\n`));
        return;
      }
      let p = pointFromArgs();
      let geocoded;
      if (!p && o.address) { const g = await geocode(o.address); p = { lat: g.lat, lon: g.lon }; geocoded = g.display_name; }
      if (!p) fail('give a point: --lat/--lon, --x/--y or --address (see `citycore help`)');
      const r = await query(p, opts);
      return print(geocoded ? { geocoded, ...r } : r);
    }
    default: fail(`unknown command "${cmd}". Run \`citycore help\`.`);
  }
}

main().catch((e) => fail(e.message || String(e), 1));
