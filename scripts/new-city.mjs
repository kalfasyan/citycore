#!/usr/bin/env node
// Creates cities/<id>/ for a new city: city.js (from cities/_template/) with the profile looked up
// in public services, and DATA.md for the source notes. Then runs the city check.
//
//   npm run new-city -- <id> --name "<Name>" --country <CC> [options]
//
//   --relation N      the OSM boundary relation id, when the name alone finds the wrong place
//   --region TEXT     where the regional layers apply, for messages (default: the city name)
//   --profile FILE    a JSON file with CITY fields to use as they are (wins over the lookup), e.g.
//                     {"bounds": [[41.13, -8.69], [41.19, -8.55]], "timezone": "Europe/Lisbon"}
//   --offline         do not look anything up; every unknown value gets a TODO(new-city) mark
//   --force           replace an existing cities/<id>/city.js
//
// Looks up (politely, a handful of requests): Nominatim for the boundary relation and its box,
// Overpass for the boundary's exact name/admin_level and for landmarks, Open-Meteo for the time
// zone when the country has more than one. If the network fails, it falls back to --offline and
// says so: the file is still written, with TODO(new-city) marks for `npm run check-city` to list.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { lookupCity, lookupRelation, renderCityFile, renderDataNotes } from '../lib/new-city.js';
import { validateCity, formatReport, ROOT } from '../lib/validate-city.js';
import { COUNTRIES } from '../lib/countries.js';

const USAGE = 'usage: npm run new-city -- <id> --name "<Name>" --country <CC> [--relation N] [--region TEXT] [--profile FILE] [--offline] [--force]\n'
  + 'example: npm run new-city -- porto --name Porto --country PT';
const die = (msg) => { console.error(`${msg}\n\n${USAGE}`); process.exit(2); };

let parsed;
try {
  parsed = parseArgs({ allowPositionals: true, options: {
    name: { type: 'string' }, country: { type: 'string' }, relation: { type: 'string' }, region: { type: 'string' },
    profile: { type: 'string' }, offline: { type: 'boolean' }, force: { type: 'boolean' },
  } });
} catch (e) { die(e.message); }
const { values: o, positionals } = parsed;
const id = positionals[0];
if (!id) die('give the city id, e.g. porto');
if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) die(`"${id}" is not a valid id: lowercase letters, digits and dashes (e.g. porto, san-sebastian)`);
if (!o.name) die('give --name, the city name as people write it, e.g. --name "São Paulo"');
const country = (o.country || '').toUpperCase();
if (!/^[A-Z]{2}$/.test(country)) die('give --country, the ISO 3166-1 alpha-2 code, e.g. --country PT');
if (!COUNTRIES[country]) console.warn(`note: ${country} is not in lib/countries.js, so languages, emergency number and time zone are not prefilled. Add a line there if you can.`);

const dir = join(ROOT, 'cities', id);
if (existsSync(join(dir, 'city.js')) && !o.force) {
  console.error(`cities/${id}/city.js already exists. Check it with: npm run check-city -- ${id}\n(use --force to start it over: this replaces the file)`);
  process.exit(1);
}

const p = { id, name: o.name, country, region: o.region };
let notes = [];
if (!o.offline) {
  try {
    console.log(`Looking up ${o.name} (${country}) in OpenStreetMap...`);
    const r = o.relation ? await lookupRelation({ relation: Number(o.relation), name: o.name, country }) : await lookupCity({ name: o.name, country });
    Object.assign(p, r.profile, { name: o.name });
    notes = r.notes;
    for (const n of notes) console.log(`  ${n}`);
  } catch (e) {
    console.warn(`\nLookup failed: ${e.message}\nWriting the file with TODO(new-city) marks instead. Fill them in by hand (AGENTS.md step 2), or fix the problem and run again with --force.\n`);
  }
}
if (o.profile) {
  try { Object.assign(p, JSON.parse(readFileSync(o.profile, 'utf8'))); notes.push(`Values from ${o.profile} (given by hand)`); } catch (e) { die(`--profile ${o.profile}: ${e.message}`); }
}
p.locales = readdirSync(join(ROOT, 'locales')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));

mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'city.js'), renderCityFile(readFileSync(join(ROOT, 'cities', '_template', 'city.js'), 'utf8'), p));
const notesFile = join(dir, 'DATA.md');
if (!existsSync(notesFile) || o.force) writeFileSync(notesFile, renderDataNotes(readFileSync(join(ROOT, 'cities', '_template', 'DATA.md'), 'utf8'), p, notes));
console.log(`\nWrote cities/${id}/city.js and cities/${id}/DATA.md\n`);

const report = await validateCity(id);
console.log(formatReport(report));
const todo = report.issues.some((i) => i.problem.startsWith('unfinished'));
console.log(`
Next (AGENTS.md has every step):
  ${todo ? `1. Fill in each TODO(new-city) line in cities/${id}/city.js, then` : '1.'} npm run check-city -- ${id}
  2. CITYCORE_CITY=${id} npm test
  3. npm run smoke -- ${id}            (or: npm run serve, then open http://localhost:8765/?city=${id})
  4. Add regional layers, languages and local touches (AGENTS.md steps 4-7)
  5. CITYCORE_CITY=${id} node scripts/fetch-osm.mjs   and commit data/osm/${id}/`);
