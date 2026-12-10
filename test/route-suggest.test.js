// Suggested routes from A to B (lib/route-suggest.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VARIANTS, suggestQuery, tripsFrom, sameRoute, mergeOptions, labelOptions, editPoints } from '../lib/route-suggest.js';
import { encode6 } from '../lib/climb.js';
import { decodePolyline } from '../lib/polyline.js';
import { simplify } from '../lib/tracks.js';

const A = [50.879, 4.701]; const B = [50.864, 4.718];

test('what each activity asks', () => {
  assert.deepEqual(VARIANTS.bike, ['usual', 'flat', 'quiet']);
  assert.deepEqual(VARIANTS.walk, ['usual', 'flat']);
  const usual = suggestQuery(A, B, 'bike', 'usual');
  assert.equal(usual.costing, 'bicycle');
  assert.equal(usual.alternates, 2);
  assert.equal(usual.costing_options, undefined);
  assert.deepEqual(usual.locations, [{ lat: A[0], lon: A[1] }, { lat: B[0], lon: B[1] }]);
  assert.deepEqual(suggestQuery(A, B, 'bike', 'flat').costing_options, { bicycle: { use_hills: 0 } });
  assert.equal(suggestQuery(A, B, 'bike', 'flat').alternates, undefined);
  assert.deepEqual(suggestQuery(A, B, 'bike', 'quiet').costing_options, { bicycle: { use_roads: 0 } });
  assert.deepEqual(suggestQuery(A, B, 'walk', 'flat').costing_options, { pedestrian: { use_hills: 0 } });
  assert.equal(suggestQuery(A, B, 'walk', 'usual').costing_options, undefined);
  assert.deepEqual(suggestQuery(A, B, 'hike', 'flat').costing_options, { pedestrian: { max_hiking_difficulty: 3, use_tracks: 1, use_hills: 0 } });
});

const lineA = [[50.879, 4.701], [50.875, 4.705], [50.87, 4.71], [50.864, 4.718]];
const lineB = [[50.879, 4.701], [50.879, 4.712], [50.872, 4.718], [50.864, 4.718]];
const trip = (line, km, s) => ({ legs: [{ shape: encode6(line) }], summary: { length: km, time: s } });

test('tripsFrom reads the main trip and its alternates', () => {
  const out = tripsFrom({ trip: trip(lineA, 2.1, 480), alternates: [{ trip: trip(lineB, 2.6, 560) }] });
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].line, lineA);
  assert.equal(out[0].metres, 2100);
  assert.equal(out[1].seconds, 560);
  assert.equal(tripsFrom({ trip: trip(lineA, 2, 400) }).length, 1, 'no alternates');
  assert.deepEqual(tripsFrom({}), []);
  assert.deepEqual(tripsFrom(null), []);
  assert.deepEqual(decodePolyline(encode6(lineB), 6), lineB);
});

test('sameRoute and mergeOptions: near-identical routes become one option', () => {
  const wiggle = lineA.map(([la, lo]) => [la + 0.00005, lo]);
  assert.equal(sameRoute(lineA, wiggle), true);
  assert.equal(sameRoute(lineA, lineB), false);
  const merged = mergeOptions([
    { line: lineA, variants: ['usual'] },
    { line: lineB, variants: ['usual'] },
    { line: wiggle, variants: ['flat'] },
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0].variants, ['usual', 'flat']);
});

test('labelOptions: fastest, flattest (once all climbs are in), quietest (if not the usual route)', () => {
  const opts = [
    { variants: ['usual'], seconds: 500, climb: { ascent: 30 } },
    { variants: ['flat'], seconds: 560, climb: { ascent: 8 } },
    { variants: ['quiet'], seconds: 620, climb: { ascent: 25 } },
  ];
  assert.deepEqual(labelOptions(opts), [['fastest'], ['flattest'], ['quietest']]);
  assert.deepEqual(labelOptions([{ ...opts[0], climb: null }, opts[1]]), [['fastest'], []], 'no flattest until every climb is in');
  assert.deepEqual(labelOptions([opts[0], { ...opts[1], climb: { ascent: 27 } }]), [['fastest'], []], 'a 3 m difference is no reason');
  assert.deepEqual(labelOptions([{ ...opts[0], variants: ['usual', 'quiet'] }, opts[1]])[0], ['fastest'], 'the usual route is not called quiet');
  assert.deepEqual(labelOptions([opts[0], { ...opts[2], variants: ['alt', 'quiet'] }])[1], ['flattest', 'quietest'], 'an alternate that is also the quiet route is quiet (and here 5 m flatter too)');
  assert.deepEqual(labelOptions([opts[0]]), [[]], 'one option: nothing to compare');
});

test('editPoints keeps a route editable with a handful of corners', () => {
  const long = Array.from({ length: 500 }, (_, i) => [50.85 + i * 0.0001, 4.7 + Math.sin(i / 7) * 0.002]);
  const pts = editPoints(long, simplify, 60);
  assert.ok(pts.length <= 60 && pts.length >= 2, `${pts.length} points`);
  assert.deepEqual(pts[0], long[0]);
  assert.deepEqual(pts[pts.length - 1], long[long.length - 1]);
});
