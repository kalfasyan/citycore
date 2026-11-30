// Suggested round trips (lib/loops.js) on a made-up grid of streets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, Graph } from '../lib/graph.js';
import { suggestLoops, lineMetres } from '../lib/loops.js';

function city(n = 21) {
  // n x n streets about 110 m apart; the middle row is a main road, the middle column a footpath.
  const LAT0 = 50.86; const LON0 = 4.68; const D = 0.001; const DLON = 0.00157;
  const nid = (i, j) => 100000 + i * 1000 + j;
  const els = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) els.push({ type: 'node', id: nid(i, j), lat: LAT0 + i * D, lon: LON0 + j * DLON });
  let w = 1; const mid = (n - 1) / 2;
  for (let i = 0; i < n; i++) els.push({ type: 'way', id: w++, nodes: [...Array(n).keys()].map((j) => nid(i, j)), tags: { highway: i === mid ? 'primary' : 'residential' } });
  for (let j = 0; j < n; j++) els.push({ type: 'way', id: w++, nodes: [...Array(n).keys()].map((i) => nid(i, j)), tags: { highway: j === mid ? 'footway' : 'residential' } });
  return { g: new Graph(buildGraph(els)), centre: [LAT0 + mid * D, LON0 + mid * DLON] };
}

test('loops start and end at the spot, are near the length asked for, and point different ways', () => {
  const { g, centre } = city();
  const loops = suggestLoops(g, centre[0], centre[1], { target: 3000 });
  assert.ok(loops.length >= 2, `found ${loops.length}`);
  for (const l of loops) {
    assert.ok(Math.abs(l.metres - 3000) <= 750, `length ${l.metres}`);
    assert.ok(Math.abs(lineMetres(l.line) - l.metres) < 1);
    const [a, b] = [l.line[0], l.line.at(-1)];
    assert.ok(Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6, 'back where it started');
    assert.ok(l.repeat < 0.5, `mostly not the same way back: ${l.repeat}`);
  }
  const bearings = loops.map((l) => l.bearing);
  assert.equal(new Set(bearings).size, bearings.length);
});

test('no loop from a spot far from any street', () => {
  const { g } = city(5);
  assert.deepEqual(suggestLoops(g, 51.5, 4.0, { target: 3000 }), []);
});
