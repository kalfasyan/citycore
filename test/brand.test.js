// The static texts of index.html name the default city (scripts/brand.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brand } from '../scripts/brand.mjs';
import { DEFAULT_CITY } from '../js/city.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const en = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const { CITY } = await import(`../cities/${DEFAULT_CITY}/city.js`);

test('index.html names DEFAULT_CITY (changed it? run npm run brand)', () => {
  assert.equal(brand(html, CITY.name, en), html, 'index.html is out of date: run npm run brand');
});

test('another default city replaces every mention of this one in the static page', () => {
  const other = brand(html, 'Porto', en);
  assert.ok(!other.includes(CITY.name), `still names ${CITY.name}`);
  assert.match(other, /<title>Porto, top to bottom<\/title>/);
  assert.match(other, /<meta name="description"[^>]*content="Click any spot in Porto /);
  assert.match(other, /<h1 data-i18n-html="brand.title">Porto, <em>top to bottom<\/em><\/h1>/);
  assert.match(other, /aria-label="Map of Porto"/);
  assert.equal(brand(other, 'Porto', en), other); // running it twice changes nothing
});

test('names are escaped in the static page', () => {
  assert.match(brand(html, 'A & "B"', en), /aria-label="Map of A &amp; &quot;B&quot;"/);
});

// Every city has a page of its own, <id>/index.html (written by scripts/brand.mjs).
import { cityPage, pageCities } from '../scripts/brand.mjs';
import { pickCityId } from '../js/city.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

test('every city has its own page, up to date (added a city? run npm run brand)', async () => {
  assert.ok(pageCities().includes(DEFAULT_CITY));
  assert.ok(!pageCities().includes('_template'));
  for (const id of pageCities()) {
    const { CITY: C } = await import(`../cities/${id}/city.js`);
    const file = new URL(`../${id}/index.html`, import.meta.url);
    assert.ok(existsSync(file), `${id}/index.html is missing: run npm run brand`);
    assert.equal(readFileSync(file, 'utf8'), cityPage(html, id, C.name, en), `${id}/index.html is out of date: run npm run brand`);
  }
});

test("a city's page: its name, the shared files from the root, its address, and the city it shows", () => {
  const page = cityPage(html, 'porto', 'Porto', en);
  assert.match(page, /<title>Porto, top to bottom<\/title>/);
  assert.match(page, /<meta charset="utf-8">\s*<base href="\.\.\/">\s*<meta name="citycore-city" content="porto">/);
  assert.match(page, /<link rel="canonical" href="https:\/\/citycore\.dev\/porto\/">/);
  assert.match(page, /<a class="brand" href="porto\/"/);
  assert.equal(pickCityId({ url: 'https://citycore.dev/porto/', env: {}, page: 'porto' }), 'porto');
  assert.equal(pickCityId({ url: 'https://citycore.dev/porto/?city=leuven', env: {}, page: 'porto' }), 'leuven', '?city= still wins');
  assert.equal(pickCityId({ url: 'https://citycore.dev/', env: {}, page: undefined }), DEFAULT_CITY);
});

// Other names for a city (CITY.aliases): the same page under another folder, one address for search engines.
import { aliasesModule, collectAliases, stalePages } from '../scripts/brand.mjs';
import { CITY_ALIASES } from '../js/city-aliases.js';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('every declared alias has its own page and js/city-aliases.js lists it (changed aliases? run npm run brand)', async () => {
  const cities = {};
  for (const id of pageCities()) cities[id] = (await import(`../cities/${id}/city.js`)).CITY.aliases;
  const map = collectAliases(cities);
  assert.equal(readFileSync(new URL('../js/city-aliases.js', import.meta.url), 'utf8'), aliasesModule(map), 'js/city-aliases.js is out of date: run npm run brand');
  assert.deepEqual(CITY_ALIASES, map);
  for (const [alias, id] of Object.entries(map)) {
    const { CITY: C } = await import(`../cities/${id}/city.js`);
    const file = new URL(`../${alias}/index.html`, import.meta.url);
    assert.ok(existsSync(file), `${alias}/index.html is missing: run npm run brand`);
    assert.equal(readFileSync(file, 'utf8'), cityPage(html, id, C.name, en), `${alias}/index.html is out of date: run npm run brand`);
  }
  assert.deepEqual(stalePages(fileURLToPath(new URL('..', import.meta.url)), pageCities(), map), [], 'delete alias folders no city declares');
});

test("an alias page shows the real city and names the real city's address as canonical", () => {
  const real = cityPage(html, 'porto', 'Porto', en);
  assert.match(real, /<link rel="canonical" href="https:\/\/citycore\.dev\/porto\/">/);
  assert.match(real, /<meta name="citycore-city" content="porto">/);
  assert.ok(!/citycore\.dev\/oporto\//.test(real));
  // The alias page is built from the real id, never from the alias.
  const map = collectAliases({ porto: ['oporto'], leuven: undefined });
  assert.deepEqual(map, { oporto: 'porto' });
});

test('aliases module is sorted and stable', () => {
  const text = aliasesModule({ anvers: 'antwerp', antwerpen: 'antwerp', zed: 'a' });
  assert.equal(text, "// Written by npm run brand from CITY.aliases in cities/*/city.js. Do not edit.\nexport const CITY_ALIASES = { antwerpen: 'antwerp', anvers: 'antwerp', zed: 'a' };\n");
  assert.equal(aliasesModule({}), "// Written by npm run brand from CITY.aliases in cities/*/city.js. Do not edit.\nexport const CITY_ALIASES = {};\n");
});

test('brand refuses bad or duplicate aliases', () => {
  assert.throws(() => collectAliases({ a: ['Bad Name'] }), /not a lowercase id/);
  assert.throws(() => collectAliases({ a: ['x'], b: ['x'] }), /already taken/);
  assert.throws(() => collectAliases({ a: ['b'], b: [] }), /already taken/);
  assert.throws(() => collectAliases({ a: ['constructor', 'constructor'] }), /already taken/);
});

test('alias folders that no city declares are reported as stale; other folders are not', () => {
  const root = mkdtempSync(join(tmpdir(), 'citycore-'));
  try {
    const page = (d) => { mkdirSync(join(root, d), { recursive: true }); writeFileSync(join(root, d, 'index.html'), '<meta name="citycore-city" content="x">'); };
    page('porto'); page('oporto'); page('old-name');
    mkdirSync(join(root, 'js')); writeFileSync(join(root, 'js', 'index.html'), '<meta name="citycore-city" content="x">'); writeFileSync(join(root, 'js', 'other.js'), '');
    assert.deepEqual(stalePages(root, ['porto'], { oporto: 'porto' }), ['old-name']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
