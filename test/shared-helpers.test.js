// Shared helpers live in one place (js/dom.js, lib/geo.js, js/worldcover.js, js/wms.js). This test
// keeps copies from creeping back: copies drift, and then the map and the library disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc } from '../js/dom.js';
import { r5, distance, distanceLatLon } from '../lib/geo.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = ['js', 'lib', 'cli', 'scripts'].flatMap((d) => readdirSync(join(ROOT, d))
  .filter((f) => /\.m?js$/.test(f)).map((f) => `${d}/${f}`));
const where = (re) => CODE.filter((f) => re.test(readFileSync(join(ROOT, f), 'utf8')));

const ONE_HOME = [
  ['the HTML escape helper esc', /^\s*(?:export\s+)?(?:const|let|function)\s+esc\b/m, 'js/dom.js'],
  ['the $ query helper', /^\s*(?:export\s+)?(?:const|let|function)\s+\$(?![\w$])/m, 'js/dom.js'],
  ['the r5 rounding helper', /^\s*(?:export\s+)?(?:const|let|function)\s+r5\b/m, 'lib/geo.js'],
  ['the land cover class table', /\{\s*10:\s*'Trees'/, 'lib/worldcover-classes.js'],
  ['the list of bookkeeping fields', /fid\|gid\|id\|objectid/, 'js/wms.js'],
];
for (const [what, re, home] of ONE_HOME) {
  test(`${what} is defined only in ${home}`, () => {
    assert.deepEqual(where(re), [home], `import it from ${home} instead of copying it`);
  });
}

test('esc escapes everything that matters in HTML and attributes', () => {
  assert.equal(esc(`<a href="x">Tom & Jerry's</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc(0), '0');
});

test('geo helpers', () => {
  assert.equal(r5(4.7005123456), 4.70051);
  const a = { lat: 50.8798, lon: 4.7005 }; const b = { lat: 50.8888, lon: 4.7005 };
  assert.ok(Math.abs(distance(a, b) - 1000.75) < 1, `1/100 degree of latitude is about 1 km, got ${distance(a, b)}`);
  assert.equal(distanceLatLon([a.lat, a.lon], [b.lat, b.lon]), distance(a, b));
});
