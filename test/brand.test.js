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
