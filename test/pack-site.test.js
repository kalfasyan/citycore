// The published site holds the saved data compressed (scripts/pack-site.mjs), and the map reads it back (js/saved-files.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { PACKED, savedJson } from '../js/saved-files.js';
import { CITY_LIMIT_MB, overLimit, plan, SITE_LIMIT_MB, turnOn } from '../scripts/pack-site.mjs';

const answer = (body, status = 200) => async (url) => { answer.asked = url; return new Response(body, { status }); };
const DATA = { fetched: '2026-12-27', data: ['Αθήνα', 'Kraków'] };

test('the repository keeps plain files; only the published copy is packed', () => {
  assert.equal(PACKED, false);
  assert.match(turnOn(readFileSync(new URL('../js/saved-files.js', import.meta.url), 'utf8')), /^export const PACKED = true;$/m);
  assert.throws(() => turnOn('nothing here'));
});

test('a saved file reads the same, plain or packed', async () => {
  assert.deepEqual(await savedJson('a.json', answer(JSON.stringify(DATA)), false), DATA);
  assert.equal(answer.asked, 'a.json');
  assert.deepEqual(await savedJson('a.json', answer(gzipSync(JSON.stringify(DATA))), true), DATA);
  assert.equal(answer.asked, 'a.json.gz');
  assert.deepEqual(await savedJson('a.json', answer(JSON.stringify(DATA)), true), DATA, 'a server that unpacked it already');
  assert.equal(await savedJson('a.json', answer('not found', 404), true), null);
});

test('only the saved data is compressed, and tests and workflows are not published', () => {
  assert.deepEqual(plan('data/osm/porto/access/1_2.json'), { to: 'data/osm/porto/access/1_2.json.gz', city: 'porto' });
  assert.deepEqual(plan('data/buildings/porto/index.json'), { to: 'data/buildings/porto/index.json.gz', city: 'porto' });
  for (const f of ['data/start/countries.json', 'locales/en.json', 'index.html', 'CNAME']) assert.deepEqual(plan(f), { to: f, city: null });
  for (const f of ['.github/workflows/ci.yml', 'test/a.test.js']) assert.equal(plan(f), null);
});

test('a site or a city that is too large is named', () => {
  assert.deepEqual(overLimit(1e6, { porto: 1e6 }), []);
  assert.equal(overLimit((SITE_LIMIT_MB + 1) * 1e6, {}).length, 1);
  assert.match(overLimit(1e6, { porto: (CITY_LIMIT_MB + 1) * 1e6 })[0], /^porto: /);
});
