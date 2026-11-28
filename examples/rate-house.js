#!/usr/bin/env node
// A toy house rater built on the leuven-civ library, to show how little an app needs to do.
// The weights below are made up for the example: a real app should let people choose them.
//
//   node examples/rate-house.js --address "Naamsestraat 22, Leuven"
//   node examples/rate-house.js --lat 50.8740 --lon 4.7050 --radius 800 --travel walk:15
//   node examples/rate-house.js --x 173347 --y 174434 --json

import { parseArgs } from 'node:util';
import { query, geocode } from '../lib/index.js';

const { values: o } = parseArgs({
  options: {
    address: { type: 'string' }, lat: { type: 'string' }, lon: { type: 'string' }, x: { type: 'string' }, y: { type: 'string' },
    crs: { type: 'string' }, radius: { type: 'string', default: '800' }, travel: { type: 'string' }, json: { type: 'boolean' },
  },
});

// What matters, and how much (points if it is right at the door, fading to 0 at the radius).
const WANT = {
  bus_stop: 10, station: 8, playground: 8, park: 10, library: 5, drinking_water: 2, toilets: 2,
  bicycle_parking: 3, defibrillator: 3, bench: 2, recycling: 2,
};
// What hurts, and how much, if the spot is in it.
const AVOID = { flood: 25, floodrain: 15, noise: 10 };

let where;
if (o.address) where = await geocode(o.address);
else if (o.lat) where = { lat: Number(o.lat), lon: Number(o.lon) };
else if (o.x) where = { x: Number(o.x), y: Number(o.y), crs: o.crs || 31370 };
else { console.error('give --address, --lat/--lon or --x/--y'); process.exit(2); }

const radius = Number(o.radius);
const [mode, minutes] = (o.travel || '').split(':');
const r = await query(where, {
  radius,
  datasets: ['places', 'flood', 'floodrain', 'noise', 'zoning', 'housing'],
  places: Object.keys(WANT),
  limit: 1,
  ...(o.travel ? { travel: { mode, minutes: Number(minutes || 15) } } : {}),
});

if (!r.results.places.ok) {
  console.error(`OpenStreetMap did not answer (${r.results.places.error}), so there is nothing to rate. Try again in a minute.`);
  process.exit(1);
}
const lines = [];
let score = 0; let max = 0;
for (const [kind, w] of Object.entries(WANT)) {
  max += w;
  const k = r.results.places.kinds[kind];
  const near = k?.nearest;
  // With a travel area, only places you can actually reach count.
  const ok = near && (near.reachable ?? true);
  const pts = ok ? w * Math.max(0, 1 - near.distance_m / radius) : 0;
  score += pts;
  lines.push({ what: k?.name || kind, nearest_m: near?.distance_m ?? null, reachable: near?.reachable, count: k?.count ?? 0, points: Math.round(pts * 10) / 10, of: w });
}
for (const [id, w] of Object.entries(AVOID)) {
  const d = r.results[id];
  if (!d?.ok || !d.found || d.code === 0) continue;
  // Flood classes run 1 (small chance, under climate change) to 3 (medium chance): scale by them.
  const pts = d.code ? Math.round((w * d.code) / 3) : w;
  score -= pts;
  lines.push({ what: `${id}: ${d.value || 'mapped here'}`, points: -pts });
}
const rating = Math.max(0, Math.round((score / max) * 100));

if (o.json) {
  console.log(JSON.stringify({ point: r.point, rating, breakdown: lines, zoning: r.results.zoning.value, housing: r.results.housing, sources: r.sources }, null, 2));
} else {
  console.log(`\n${where.display_name || `${r.point.lat}, ${r.point.lon}`}`);
  console.log(`Rating: ${rating}/100 (toy weights, radius ${radius} m${o.travel ? `, ${minutes || 15} min ${mode}` : ''})\n`);
  for (const l of lines) {
    const d = l.nearest_m == null ? (l.points < 0 ? '' : 'none in range') : `${l.nearest_m} m${l.reachable === false ? ' (not reachable in time)' : ''}, ${l.count} in range`;
    console.log(`  ${String(l.points).padStart(6)}  ${l.what}${d ? `: ${d}` : ''}`);
  }
  if (r.results.zoning.ok && r.results.zoning.value) console.log(`\n  Zoning: ${r.results.zoning.value}`);
  const h = r.results.housing;
  if (h.ok && h.municipality) console.log(`  Median sale prices in ${h.municipality}: ${Object.values(h.prices).map((p) => `${p.name} €${p.median_eur.toLocaleString('en-GB')} (${p.quarter})`).join('; ')}`);
  const failed = Object.entries(r.results).filter(([, v]) => !v.ok).map(([k, v]) => `${k} (${v.error})`);
  if (failed.length) console.log(`\n  Not answered: ${failed.join(', ')}`);
  console.log(`\n  Data: ${Object.values(r.sources).map((s) => `${s.publisher} (${s.licence})`).join('; ')}`);
}
