#!/usr/bin/env node
// Prints the city ids in cities/ (not _template), one per line.
//   node scripts/list-cities.mjs                    every city
//   node scripts/list-cities.mjs --with-snapshots   only cities that have data/osm/<id>/ (the weekly
//                                                   refresh Action uses this: committing a first copy opts a city in)
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { listCities, ROOT } from '../lib/validate-city.js';

const only = process.argv.includes('--with-snapshots');
for (const id of listCities()) if (!only || existsSync(join(ROOT, 'data', 'osm', id))) console.log(id);
