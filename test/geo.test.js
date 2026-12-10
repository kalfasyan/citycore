// The merged geometry helpers (lib/geo.js) and the guard that keeps copies from coming back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { distance, distanceLatLon, flatMetres, haversine, lineMetres, bearing, pointInRing, inBox } from '../lib/geo.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('distances agree and a hundredth of a degree of latitude is about a kilometre', () => {
  const a = { lat: 50.8798, lon: 4.7005 }; const b = { lat: 50.8888, lon: 4.7005 };
  assert.equal(flatMetres(a.lat, a.lon, b.lat, b.lon), distance(a, b));
  assert.equal(distanceLatLon([a.lat, a.lon], [b.lat, b.lon]), distance(a, b));
  assert.ok(Math.abs(haversine(a, b) - distance(a, b)) < 1);
  assert.equal(distance(a, a), 0);
});

test('lineMetres adds up the legs', () => {
  const l = [[50.88, 4.7], [50.89, 4.7], [50.89, 4.71]];
  assert.equal(lineMetres(l), distanceLatLon(l[0], l[1]) + distanceLatLon(l[1], l[2]));
  assert.equal(lineMetres([]), 0);
  assert.equal(lineMetres([[1, 1]]), 0);
});

test('bearing: 0 is north, clockwise', () => {
  const o = [50, 4];
  assert.equal(Math.round(bearing(o, [51, 4])), 0);
  assert.equal(Math.round(bearing(o, [50, 5])), 90);
  assert.equal(Math.round(bearing(o, [49, 4])), 180);
  assert.equal(Math.round(bearing(o, [50, 3])), 270);
});

test('pointInRing: ray casting over [x, y] rings, a hole flips the answer', () => {
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const hole = [[4, 4], [6, 4], [6, 6], [4, 6]];
  assert.equal(pointInRing(outer, 5, 5), true);
  assert.equal(pointInRing(outer, 11, 5), false);
  const inPoly = (x, y) => [outer, hole].reduce((acc, r) => acc !== pointInRing(r, x, y), false);
  assert.equal(inPoly(5, 5), false);
  assert.equal(inPoly(2, 2), true);
});

test('inBox: [[south, west], [north, east]], edges count', () => {
  const box = [[50, 4], [51, 5]];
  assert.equal(inBox(50.5, 4.5, box), true);
  assert.equal(inBox(50, 4, box), true);
  assert.equal(inBox(51.1, 4.5, box), false);
  assert.equal(inBox(50.5, 5.1, box), false);
});

test('the earth radius and a polyline decoder each exist in one file only', () => {
  const files = ['js', 'lib', 'cli', 'scripts'].flatMap((d) => readdirSync(join(ROOT, d))
    .filter((f) => /\.m?js$/.test(f)).map((f) => `${d}/${f}`));
  const where = (re) => files.filter((f) => re.test(readFileSync(join(ROOT, f), 'utf8')));
  assert.deepEqual(where(/6371000/), ['lib/geo.js'], 'import EARTH_R or a distance from lib/geo.js');
  assert.deepEqual(where(/function decode(?:6|Polyline)?\b/), ['lib/polyline.js'], 'decode with decodePolyline from lib/polyline.js');
});
