// The personal score (lib/score.js) and the grid of distances it is drawn from (lib/access.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proximity, minutesFor, overall, scoreColor, RAMP, grade, levelWeight, LEVELS, share, CHOICE } from '../lib/score.js';
import { buildAccess, categoryPoints, cellAt, insideLines, openGrid, gridRanks } from '../lib/access.js';
import { buildGraph, Graph } from '../lib/graph.js';
import { CATEGORIES, SCORE, PLACES, BUSINESSES } from '../js/config.js';

test('a place gets half its points at the half-score time, all of them next door', () => {
  assert.equal(proximity(0, 10), 1);
  assert.equal(proximity(10, 10), 0.5);
  assert.ok(proximity(5, 10) > 0.85 && proximity(20, 10) < 0.12);
  assert.equal(proximity(null, 10), 0, 'none within reach scores 0');
  assert.equal(proximity(Infinity, 10), 0);
  assert.ok(proximity(20, 10, 5) < proximity(20, 10, 2), 'a steeper drop gives fewer points far away');
});

test('minutes from metres', () => {
  assert.equal(minutesFor(800, 4.8), 10);
  assert.equal(minutesFor(-1, 4.8), null);
  assert.equal(minutesFor(null, 15), null);
});

test('the score is the weighted average of the shares, and says what it left out', () => {
  const r = overall([
    { id: 'a', weight: 4, minutes: 0, half: 10 },
    { id: 'b', weight: 1, minutes: null, half: 10 },
    { id: 'c', weight: 5, minutes: 3, half: 5, missing: true },
    { id: 'd', weight: 0, minutes: 1, half: 5 },
  ]);
  assert.ok(Math.abs(r.score - 800 / 9) < 1e-9, 'level 4 weighs 8, level 1 weighs 1: 8 x 1 + 1 x 0 out of 9');
  assert.equal(r.coverage, 9 / 25, 'weight 9 of 25 could be measured (level 5 weighs 16)');
  const parts = Object.fromEntries(r.parts.map((p) => [p.id, p]));
  assert.equal(parts.c.counted, false);
  assert.equal(parts.c.s, null);
  assert.equal(parts.d.counted, false);
  assert.equal(parts.a.share + parts.b.share, r.score, 'the shares add up to the score');
  assert.equal(overall([{ id: 'x', weight: 0, minutes: 1, half: 5 }]).score, null, 'nothing weighted: no score');
});

test('each importance level weighs twice the one below; essential is the top', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(levelWeight), [0, 1, 2, 4, 8, 16, 32]);
  assert.equal(LEVELS, 6);
});

test('choice: many nearby score well above a single one at the same distance', () => {
  const one = share([2, null, null], 10);
  const many = share([2, 3, 6], 10);
  assert.ok(one > 0.49 && one < 0.5, `one café 2 min away: ${one}`);
  assert.ok(many > 0.9, `ten within 6 min: ${many}`);
  assert.equal(share(2, 10), proximity(2, 10), 'nearest only: as before');
  assert.equal(CHOICE.mix.reduce((a, b) => a + b, 0), 1);
});

test('one is enough for a train station, a bus stop, a park and the vet', () => {
  for (const id of ['train', 'bus', 'green', 'vet']) assert.equal(CATEGORIES.find((c) => c.id === id).choice, false, id);
  for (const id of ['eat', 'food_shops']) assert.equal(CATEGORIES.find((c) => c.id === id).choice, true, id);
});

test('grade words', () => {
  assert.equal(grade(92), 'excellent');
  assert.equal(grade(65), 'very_good');
  assert.equal(grade(10), 'limited');
  assert.equal(grade(null), null);
});

test('a train station counts more than a bus stop, and people go further for one', () => {
  const train = CATEGORIES.find((c) => c.id === 'train'); const bus = CATEGORIES.find((c) => c.id === 'bus');
  assert.ok(train.weight > bus.weight && train.half > bus.half);
});

test('the colour ramp covers 0 to 100', () => {
  assert.equal(scoreColor(0), RAMP[0]);
  assert.equal(scoreColor(100), RAMP.at(-1));
  assert.equal(scoreColor(null), null);
});

test('categories and presets are complete and point at layers that exist', () => {
  const ids = CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of CATEGORIES) {
    assert.ok(c.weight >= 0 && c.weight <= LEVELS && c.half > 0 && typeof c.choice === 'boolean', c.id);
    for (const f of c.from) {
      if (f.places) assert.ok(PLACES.some((p) => p.id === f.places), `${c.id}: no place layer ${f.places}`);
      if (f.biz) assert.ok(BUSINESSES.some((b) => b.id === f.biz), `${c.id}: no business layer ${f.biz}`);
    }
  }
  for (const [k, p] of Object.entries(SCORE.presets)) {
    assert.deepEqual(Object.keys(p.weights).sort(), [...ids].sort(), `preset ${k}`);
    assert.ok(['walk', 'slow', 'wheel', 'bike'].includes(p.mode));
  }
});

test('points of a category: filtered by kind and counted once', () => {
  const cat = { from: [{ places: 'a' }, { biz: 'b', only: ['bakery'] }, { biz: 'c', not: ['kiosk'] }] };
  const pts = categoryPoints(cat, { a: [{ lat: 1, lon: 1, osm: 'node/1' }] }, {
    b: [{ lat: 2, lon: 2, osm: 'node/2', tags: { what: 'bakery' } }, { lat: 3, lon: 3, osm: 'node/3', tags: { what: 'butcher' } }],
    c: [{ lat: 1, lon: 1, osm: 'node/1', tags: { what: 'cafe' } }, { lat: 4, lon: 4, osm: 'node/4', tags: { what: 'kiosk' } }],
  });
  assert.deepEqual(pts.map((p) => p.osm), ['node/1', 'node/2']);
});

test('inside the city outline, even with the outline in pieces', () => {
  const square = [[[0, 0], [0, 1], [1, 1]], [[1, 1], [1, 0], [0, 0]]];
  assert.equal(insideLines(0.5, 0.5, square), true);
  assert.equal(insideLines(1.5, 0.5, square), false);
});

test('the grid holds distances along streets to the nearest and third nearest place', () => {
  // A 6 x 6 grid of streets about 110 m apart, with three shops along the bottom street.
  const LAT0 = 50.87; const LON0 = 4.70; const D = 0.001; const DLON = 0.00157;
  const nid = (i, j) => 1000 + i * 10 + j;
  const els = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) els.push({ type: 'node', id: nid(i, j), lat: LAT0 + i * D, lon: LON0 + j * DLON });
  let w = 1;
  for (let i = 0; i < 6; i++) els.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3, 4, 5].map((j) => nid(i, j)), tags: { highway: 'residential' } });
  for (let j = 0; j < 6; j++) els.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3, 4, 5].map((i) => nid(i, j)), tags: { highway: 'residential' } });
  const graph = new Graph(buildGraph(els));
  const shops = [0, 2, 4].map((j) => ({ lat: LAT0, lon: LON0 + j * DLON }));
  const bounds = [[LAT0 - 0.0005, LON0 - 0.0008], [LAT0 + 5 * D + 0.0005, LON0 + 5 * DLON + 0.0008]];
  const g = openGrid(buildAccess({ graph, points: { shop: shops, none: [] }, bounds, boundary: null, cell: 100, unit: 10 }));
  assert.equal(g.cells.length, g.rows * g.cols);
  assert.deepEqual(g.counts, { shop: 3, none: 0 });
  const n = g.cells.length;
  const at = (lat, lon) => cellAt(g, lat, lon);
  const j0 = at(LAT0, LON0);
  assert.ok(g.walk.shop[j0] >= 0 && g.walk.shop[j0] <= 6, `next to a shop: ${g.walk.shop[j0]} tens of metres`);
  const third = g.walk.shop[n + j0] * 10;
  assert.ok(third > 400 && third < 480, `third shop along the street, about 440 m: ${third}`);
  // Top corner: up the street and along, not in a straight line.
  const jt = at(LAT0 + 5 * D, LON0 + 5 * DLON);
  const along = g.walk.shop[jt] * 10;
  assert.ok(along > 640 && along < 780, `about 555 m up and 110 m along, from the middle of the square: ${along}`);
  assert.ok(g.walk.none.every((v) => v === -1), 'no places: -1 everywhere');
  assert.deepEqual(g.ranks, [1, 3, 10]);
  assert.equal(g.walk.shop.length, 3 * n);
  assert.ok(g.walk.shop.slice(2 * n).every((v) => v === -1), 'only 3 shops: no 10th nearest');
  assert.equal(cellAt(g, 0, 0), -1);
});

test('the weekly grid: 50 m squares in 50 m steps, nearest only where one is enough', () => {
  const LAT0 = 50.87; const LON0 = 4.70; const D = 0.001; const DLON = 0.00157;
  const nid = (i, j) => 1000 + i * 10 + j;
  const els = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) els.push({ type: 'node', id: nid(i, j), lat: LAT0 + i * D, lon: LON0 + j * DLON });
  let w = 1;
  for (let i = 0; i < 6; i++) els.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3, 4, 5].map((j) => nid(i, j)), tags: { highway: 'residential' } });
  for (let j = 0; j < 6; j++) els.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3, 4, 5].map((i) => nid(i, j)), tags: { highway: 'residential' } });
  const graph = new Graph(buildGraph(els));
  const shops = [0, 2, 4].map((j) => ({ lat: LAT0, lon: LON0 + j * DLON }));
  const bounds = [[LAT0 - 0.0005, LON0 - 0.0008], [LAT0 + 5 * D + 0.0005, LON0 + 5 * DLON + 0.0008]];
  const g = openGrid(buildAccess({ graph, points: { shop: shops, park: shops }, bounds, boundary: null, nearestOnly: ['park'] }));
  assert.equal(g.cell, 50);
  assert.equal(g.unit, 50);
  assert.equal(g.cells.length, g.rows * g.cols, 'the steps between square numbers are undone');
  assert.deepEqual(g.cells.slice(0, 3), [0, 1, 2]);
  assert.deepEqual(gridRanks(g, 'park'), [1]);
  assert.deepEqual(gridRanks(g, 'shop'), [1, 3, 10]);
  assert.equal(g.walk.park.length, g.cells.length);
  assert.equal(g.walk.shop.length, 3 * g.cells.length);
  const top = cellAt(g, LAT0 + 5 * D, LON0 + 5 * DLON);
  const along = g.walk.shop[top] * g.unit;
  assert.ok(along > 600 && along < 800, `about 665 m: ${along}`);
});
