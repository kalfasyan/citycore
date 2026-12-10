// The saved buildings (lib/buildings.js): reading a cell, heights, height classes, and the check that
// the buildings layer does not depend on the optional 3D view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildingHeight, parseMetres, cellsFor, cellBox, decodeCell, heightClass, describeHeight, heightColour, HEIGHT_COLOURS, UNKNOWN_CLASS } from '../lib/buildings.js';

const index = { origin: [50.8, 4.6], cell: [0.01, 0.015], q: 1e5, classes: ['yes', 'house'], cells: ['7_6', '7_7', '8_6', '9_9'] };

test('a height for every building', () => {
  assert.equal(parseMetres('12 m'), 12);
  assert.equal(parseMetres('12,5'), 12.5);
  assert.ok(Math.abs(parseMetres('10 ft') - 3.048) < 1e-9);
  assert.equal(parseMetres('tall'), null);
  assert.deepEqual(buildingHeight({ building: 'yes', height: '21' }), { h: 21, from: 'height' });
  assert.deepEqual(buildingHeight({ building: 'apartments', 'building:levels': '4' }), { h: 13, from: 'levels' });
  assert.equal(buildingHeight({ building: 'church' }).from, 'typical');
  assert.ok(buildingHeight({}).h > 0, 'an untagged building still stands up in 3D');
});

test('saved building cells: which ones a box needs, and reading them back', () => {
  // A box around 50.879, 4.701 spans rows 7-8 and columns 6-7; only the cells that exist are asked for.
  assert.deepEqual(cellsFor({ s: 50.875, w: 4.695, n: 50.884, e: 4.708 }, index).sort(), ['7_6', '7_7', '8_6']);
  assert.deepEqual(cellsFor({ s: 50.9, w: 4.9, n: 50.91, e: 4.91 }, index), [], 'a box with no saved cell asks for nothing');
  assert.deepEqual(cellsFor({ s: 50.8, w: 4.6, n: 50.8, e: 4.6 }, index), [], 'a corner point on a cell that does not exist');
  const box = cellBox('7_6', index);
  assert.ok(Math.abs(box.s - 50.87) < 1e-9 && Math.abs(box.w - 4.69) < 1e-9 && Math.abs(box.n - 50.88) < 1e-9 && Math.abs(box.e - 4.705) < 1e-9);

  const cell = { b: [[105, 0, 1, 5087900, 470100, 10, 0, 0, 15, -10, 0], [0, 3, 1, 5088000, 470200, 5, 0, 0, 5, -5, 0], [0, 0, 0, 5088100, 470300, 5, 0, 0, 5, -5, 0]] };
  const [a, b, c] = decodeCell(cell, index);
  assert.deepEqual(a.ring, [[50.879, 4.701], [50.8791, 4.701], [50.8791, 4.70115], [50.879, 4.70115]]);
  assert.deepEqual([a.h, a.from, a.height, a.floors], [10.5, 'height', 10.5, 0]);
  assert.deepEqual([b.h, b.from, b.height, b.floors], [10, 'levels', null, 3]);
  assert.deepEqual([c.from, c.height, c.floors], ['typical', null, 0]);
});

test('height classes: under 6 m, 6 to 12, 12 to 20, 20 to 35, 35 and over, and not known', () => {
  const at = (h, from = 'height') => heightClass({ h, from });
  assert.deepEqual([0.5, 5.9, 6, 11.9, 12, 19.9, 20, 34.9, 35, 160].map((h) => at(h)), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(at(13, 'levels'), 2, 'floors give an estimate that still colours the building');
  assert.equal(at(7, 'typical'), UNKNOWN_CLASS, 'a guess from the kind of building is not a height');
  assert.equal(heightClass(null), UNKNOWN_CLASS);
  for (const look of ['light', 'dark']) assert.equal(HEIGHT_COLOURS[look].length, UNKNOWN_CLASS + 1, `${look}: five steps and "not known"`);
  assert.notEqual(heightColour(0, false), heightColour(0, true));
});

test('what is said about one building only uses what the data has', () => {
  assert.deepEqual(describeHeight({ from: 'height', h: 14.2, floors: 4 }), { kind: 'height', m: 14, floors: 4 });
  assert.deepEqual(describeHeight({ from: 'height', h: 9, floors: 0 }), { kind: 'height', m: 9, floors: 0 });
  assert.deepEqual(describeHeight({ from: 'levels', h: 13, floors: 4 }), { kind: 'floors', floors: 4 });
  assert.deepEqual(describeHeight({ from: 'typical', h: 8, floors: 0 }), { kind: 'unknown' });
});

test('the buildings layer does not depend on the optional 3D view', async () => {
  for (const f of ['lib/buildings.js', 'js/buildings-data.js', 'js/buildings-key.js', 'js/buildings-layer.js']) {
    const text = await readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    // (The words are split so this file itself is not a mention the removability test would flag.)
    assert.doesNotMatch(text, new RegExp(`strata${3}d|orbit|['"\`]s${3}d\\.`), `${f} must work with the 3D view removed`);
  }
});
