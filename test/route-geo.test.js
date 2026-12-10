// Geometry along a route (lib/route-geo.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeLength, pointAlong, marksAlong, markStep, reverseRoute, closeLoop, outAndBack } from '../lib/route-geo.js';
import { lineMetres, bearing } from '../lib/geo.js';

// About 1.1 km north, then about 0.7 km east.
const A = [[50.87, 4.70], [50.88, 4.70]];
const B = [[50.88, 4.70], [50.88, 4.71]];

test('lengths and bearings', () => {
  assert.ok(Math.abs(lineMetres(A) - 1112) < 5);
  assert.ok(Math.abs(routeLength([A, B]) - lineMetres(A) - lineMetres(B)) < 1e-6);
  assert.ok(bearing(A[0], A[1]) < 0.5 || bearing(A[0], A[1]) > 359.5, 'north');
  assert.ok(Math.abs(bearing(B[0], B[1]) - 90) < 0.5, 'east');
});

test('pointAlong walks the lines in order and clamps at the ends', () => {
  const p = pointAlong([A, B], 556);
  assert.ok(Math.abs(p.lat - 50.875) < 0.0002 && p.lon === 4.70);
  const q = pointAlong([A, B], lineMetres(A) + 100);
  assert.ok(q.lon > 4.70 && Math.abs(q.bearing - 90) < 1);
  assert.deepEqual([pointAlong([A], -5).lat, pointAlong([A], 1e9).lat], [50.87, 50.88]);
  assert.equal(pointAlong([], 10), null);
});

test('marksAlong and markStep', () => {
  const marks = marksAlong([A, B], 500);
  assert.deepEqual(marks.map((m) => m.at), [500, 1000, 1500]);
  assert.equal(marksAlong([A], 0).length, 0);
  assert.equal(markStep(8000), 1000);
  assert.equal(markStep(14500), 2000);
  assert.equal(markStep(45000), 5000);
  assert.equal(markStep(90000), 10000);
});

test('reverseRoute turns lines, points, legs and the climb round', () => {
  const r = {
    id: 'x', lines: [A, B], points: [A[0], A[1], B[1]], snap: [true, false],
    climb: { key: 'k', metres: 1800, ascent: 30, descent: 5, min: 10, max: 40, up: { pct: 6, at: 200 }, down: { pct: 2, at: 1500 }, profile: [[0, 10], [900, 40], [1800, 35]] },
  };
  const v = reverseRoute(r);
  assert.deepEqual(v.lines[0][0], B[1]);
  assert.deepEqual(v.points, [B[1], A[1], A[0]]);
  assert.deepEqual(v.snap, [false, true]);
  assert.equal(v.climb.ascent, 5);
  assert.equal(v.climb.descent, 30);
  assert.deepEqual(v.climb.profile, [[0, 35], [900, 40], [1800, 10]]);
  assert.equal(v.climb.up.pct, 2);
  assert.equal(v.climb.down.at, 1500);
  assert.equal(v.climb.key, undefined);
  assert.deepEqual(r.lines[0], A, 'the original is left alone');
});

test('closeLoop and outAndBack', () => {
  const pts = [[1, 1], [2, 2], [3, 3]];
  const c = closeLoop(pts, [true, false]);
  assert.deepEqual(c.points, [[1, 1], [2, 2], [3, 3], [1, 1]]);
  assert.deepEqual(c.snap, [true, false, false]);
  assert.equal(closeLoop(c.points, c.snap).points.length, 4, 'already a loop');
  const o = outAndBack(pts, [true, false]);
  assert.deepEqual(o.points, [[1, 1], [2, 2], [3, 3], [2, 2], [1, 1]]);
  assert.deepEqual(o.snap, [true, false, false, true]);
});
