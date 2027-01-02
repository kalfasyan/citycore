// "Through time" (js/past.js, lib/past.js): how the maps fade, what a city lists, and that off means off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { opacities, shown, snap } from '../lib/past.js';
import { resolveCity } from '../lib/city-parts.js';
import * as leuven from '../cities/leuven/city.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('each stop shows one map, and between two the older fades over the newer', () => {
  assert.deepEqual(opacities(0, 3), [1, 0, 0]);
  assert.deepEqual(opacities(2, 3), [0, 0, 1]);
  assert.deepEqual(opacities(3, 3), [0, 0, 0], 'today: no old map left');
  assert.deepEqual(opacities(0.25, 3), [0.75, 1, 0]);
  assert.deepEqual(opacities(2.5, 3), [0, 0, 0.5], 'the last old map fades out over today\'s map');
  assert.deepEqual([shown(1), shown(1.5)], [[1], [1, 2]]);
});

test('the slider catches on a stop and stays in range', () => {
  assert.equal(snap(1.08, 3), 1);
  assert.equal(snap(1.5, 3), 1.5);
  assert.equal(snap(-4, 3), 0);
  assert.equal(snap('9', 3), 3);
});

test('every old map has a tile address, a publisher and a translated name', () => {
  const { CITY, SOURCES, TRANSLATIONS } = resolveCity(leuven);
  assert.ok(CITY.past.length);
  for (const m of CITY.past) {
    for (const part of ['{z}', '{x}', '{y}']) assert.ok(m.url.includes(part), `${m.id}: ${part}`);
    assert.ok(SOURCES[m.source], `${m.id}: source ${m.source}`);
    for (const lc of CITY.languages.filter((l) => l !== 'en')) assert.ok(TRANSLATIONS[lc][m.name], `${m.id}: ${lc}`);
  }
});

test('the map loads it only behind its switch, and only in a city with old maps', () => {
  assert.match(read('js/main.js'), /if \(SITE\.features\?\.past && CITY\.past\?\.length\) \{\n {2}import\('\.\/past\.js'\)/);
  for (const f of readdirSync(new URL('../js/', import.meta.url)).filter((x) => x !== 'past.js' && x !== 'main.js')) {
    assert.doesNotMatch(read(`js/${f}`), /past\.js'/, `js/${f} does not import it`);
  }
  const src = read('js/past.js');
  assert.match(src, /let on = false;/, 'off when the page opens');
  assert.doesNotMatch(src, /localStorage|writeHash|fetch\(/, 'keeps nothing');
});
