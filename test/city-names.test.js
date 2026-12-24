// AGENTS.md rule 1: no city names outside cities/. Shared code reads CITY.name, CITY.bounds, ...
//
// Shared code still has some, from when CityCore was Leuven-only. They are listed in KNOWN below
// with how often each file mentions a city, so this test catches every *new* mention and the list
// only shrinks. Moved a mention into cities/<id>/city.js? Lower that file's number (or delete
// the line); the test says so when a number is higher than needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withoutPreload } from '../lib/preload.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Shared code: everything that is not a city folder, data, docs, tests, translations or vendored code.
// js/city-aliases.js and js/start-cities.js are skipped: npm run brand writes them from the city files.
const GENERATED = new Set(['js/city-aliases.js', 'js/start-cities.js']);
const SCAN = ['js', 'lib', 'cli', 'scripts', 'css', 'index.html', 'city.html', 'review.html', 'privacy.html', '.github/workflows'];
const EXTS = new Set(['.js', '.mjs', '.html', '.css', '.py', '.yml']);

const KNOWN = {
  'js/city.js': 1, // DEFAULT_CITY: the city the published site shows (AGENTS.md rule 9)
  'js/streets.js': 1,
  'lib/building-age.js': 1,
  'lib/cache.js': 2, // the older LEUVEN_CACHE_DIR setting, still read
  'lib/validate-city.js': 3,
  'scripts/clip-worldcover.py': 2,
  'scripts/fetch-building-age.mjs': 1,
  'privacy.html': 1, // "in Flanders and Brussels": the regions the Flemish terrain model covers, not the city
  'city.html': 8, // written from DEFAULT_CITY by scripts/brand.mjs (test/brand.test.js keeps them in step)
};

function files(p) {
  const abs = join(ROOT, p);
  if (statSync(abs).isFile()) return [p];
  return readdirSync(abs).flatMap((n) => files(join(p, n)));
}

async function cityNames() {
  const ids = readdirSync(join(ROOT, 'cities')).filter((id) => !id.startsWith('_') && statSync(join(ROOT, 'cities', id)).isDirectory());
  const names = new Set();
  for (const id of ids) {
    names.add(id);
    const { CITY } = await import(pathToFileURL(join(ROOT, 'cities', id, 'city.js')).href);
    if (CITY?.name) names.add(CITY.name);
  }
  return [...names];
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function count() {
  const names = await cityNames();
  // A time zone id (Europe/Brussels, Europe/Athens) names a zone, not the city: not counted.
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?<!Europe/)(?:${names.map(escRe).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  const found = {};
  for (const f of SCAN.flatMap(files)) {
    if (!EXTS.has(extname(f)) || GENERATED.has(f.split('\\').join('/'))) continue;
    // The preload script names the default city's own files; npm run brand writes them from DEFAULT_CITY.
    const n = (withoutPreload(readFileSync(join(ROOT, f), 'utf8')).match(re) || []).length;
    if (n) found[relative(ROOT, join(ROOT, f)).split('\\').join('/')] = n;
  }
  return { names, found };
}

test('shared code mentions no city by name (beyond the known list, which only shrinks)', async () => {
  const { names, found } = await count();
  const problems = [];
  for (const [f, n] of Object.entries(found)) {
    const known = KNOWN[f] || 0;
    if (n > known) problems.push(`${f}: ${n} mention(s) of ${names.join('/')}, ${known} known. Read the value from CITY (js/config.js) or move it into cities/<id>/city.js.`);
  }
  for (const [f, known] of Object.entries(KNOWN)) {
    const n = found[f] || 0;
    if (n < known) problems.push(`${f}: down to ${n} mention(s). Good: lower KNOWN['${f}'] in test/city-names.test.js to ${n}${n ? '' : ' (delete the line)'}.`);
  }
  assert.deepEqual(problems, [], `\n${problems.join('\n')}`);
});

test('a city name added to shared code is caught', async () => {
  const names = await cityNames();
  assert.ok(names.length > 0, 'no city folders found');
  // A time zone id (Europe/Brussels, Europe/Athens) names a zone, not the city: not counted.
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?<!Europe/)(?:${names.map(escRe).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  assert.equal(`const title = 'Welcome to ${names[0]}';`.match(re)?.length, 1);
  assert.equal('const cityId = CITY.id;'.match(re), null);
});
