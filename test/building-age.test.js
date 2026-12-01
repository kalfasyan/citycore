import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERIODS, CLASSES, FEW, lambert2008ToLatLon, latLonToLambert2008, simplify, summarize, classOf, describe, buildingAgeAreas, titleCase } from '../lib/building-age.js';
import { inPolygon } from '../lib/kml.js';

test('Lambert 2008: the projection origin and a round trip', () => {
  // EPSG:3812's false origin is 50°47'52.134" N, 4°21'33.177" E at (649328, 665262).
  const [lat, lon] = lambert2008ToLatLon(649328, 665262);
  assert.ok(Math.abs(lat - 50.7978150) < 1e-7 && Math.abs(lon - 4.3592158) < 1e-7, `${lat} ${lon}`);
  for (const [la, lo] of [[50.87911, 4.70109], [51.3, 3.0], [49.6, 5.8]]) {
    const [x, y] = latLonToLambert2008(la, lo);
    const [la2, lo2] = lambert2008ToLatLon(x, y);
    assert.ok(Math.abs(la - la2) < 1e-9 && Math.abs(lo - lo2) < 1e-9);
  }
  // A corner of Statbel's sector "Leuven Centrum" (sector outlines 2026) lies by the Grote Markt.
  const [cl, co] = lambert2008ToLatLon(673526, 674482);
  assert.ok(Math.abs(cl - 50.879) < 0.005 && Math.abs(co - 4.703) < 0.005, `${cl} ${co}`);
});

test('simplify keeps the corners of a square and drops points on its sides', () => {
  const sq = [[0, 0], [5, 0.1], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5], [0, 0]];
  assert.deepEqual(simplify(sq, 1), [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]);
});

// Homes per period (PERIODS order) then unknown; shaped like a city-centre sector of the 2026 data.
const OLD = [40, 7, 7, 6, 9, 1, 10, 7, 6, 13, 1, 2, 60, 2, 0, 3];
const NEW = [0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 5, 10, 30, 40, 10, 0];

test('summarize finds the middle home and the shares', () => {
  assert.equal(PERIODS.length, 15);
  const s = summarize(OLD);
  assert.equal(s.known, 171);
  assert.equal(s.unknown, 3);
  assert.equal(PERIODS[s.median].label, '1951–1960');
  assert.equal(Math.round(s.before1919 * 100), 35);
  assert.equal(Math.round(s.since2001 * 100), 36);
  assert.equal(classOf(summarize(NEW)), CLASSES.at(-1));
  assert.equal(classOf(summarize([3, ...Array(15).fill(0)])), FEW);
  assert.equal(classOf(summarize([20, ...Array(15).fill(0)])), CLASSES[0]);
  assert.match(describe(s), /^174 homes \(houses and apartments\)\. The middle home \(half are older, half newer\) dates from 1951–1960\. 35% were built before 1919, 36% in 2001 or later\. 3 have no known date\.$/);
});

test('the saved file becomes areas the map can draw and find a spot in', () => {
  const ring = [[50.87, 4.69], [50.87, 4.71], [50.89, 4.71], [50.89, 4.69], [50.87, 4.69]];
  const areas = buildingAgeAreas({ sectors: [{ code: '24062A00K', name: 'LEUVEN CENTRUM', sub: 'LEUVEN', homes: OLD, polygons: [[ring]] }] });
  assert.equal(areas.length, 1);
  assert.match(areas[0].color, /^#[0-9a-f]{6}$/);
  assert.equal(areas[0].label, 'Leuven Centrum: typical home built 1931 to 1960');
  assert.ok(areas[0].polygons.some((p) => inPolygon(50.88, 4.70, p)));
  assert.equal(buildingAgeAreas({ sectors: [{ code: 'x', name: 'VISMARKT', sub: 'LEUVEN', homes: NEW, polygons: [[ring]] }] })[0].label, 'Vismarkt (Leuven): typical home built 2001 or later');
  assert.equal(titleCase("'S HERENWEGVELD"), "'S Herenwegveld");
  assert.equal(titleCase('KORBEEK-LO -VERSP. BEW. -BIEST'), 'Korbeek-Lo -Versp. Bew. -Biest');
});
