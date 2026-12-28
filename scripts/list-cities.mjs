#!/usr/bin/env node
// Prints the city ids in cities/ (not _template), one per line.
//   node scripts/list-cities.mjs                    every city
//   node scripts/list-cities.mjs --with-snapshots   only cities that have data/osm/<id>/ (a refresh of
//                                                   every city uses this: committing a first copy opts a city in)
//   node scripts/list-cities.mjs --due 14 8         of those, the ones last refreshed 14 days ago or longer: the
//                                                   longest ago first, at most 8 (the nightly refresh Action uses this)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { listCities, ROOT } from '../lib/validate-city.js';

/** Which cities are due: `last` is { id: time of the last refresh in ms, 0 when unknown }. */
export function due(last, days, most, now = Date.now()) {
  return Object.entries(last).filter(([, t]) => now - t >= days * 864e5).sort((a, b) => a[1] - b[1]).slice(0, most).map(([id]) => id);
}

/** When a city was last refreshed: the newest date in its saved layers. A layer that failed keeps its older file, and
 *  must not bring its city back every night. */
export function lastRefresh(id, root = ROOT) {
  const dir = join(root, 'data', 'osm', id);
  const dates = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => Date.parse(/"fetched":\s*"([^"]+)"/.exec(readFileSync(join(dir, f), 'utf8').slice(0, 200))?.[1]) || 0);
  return Math.max(0, ...dates);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf('--due');
  const saved = listCities().filter((id) => existsSync(join(ROOT, 'data', 'osm', id)));
  const ids = at > 0 ? due(Object.fromEntries(saved.map((id) => [id, lastRefresh(id)])), Number(process.argv[at + 1]), Number(process.argv[at + 2]))
    : process.argv.includes('--with-snapshots') ? saved : listCities();
  for (const id of ids) console.log(id);
}
