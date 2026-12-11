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
