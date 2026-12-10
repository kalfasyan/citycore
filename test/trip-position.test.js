// Where the vehicle probably is (lib/trip-position.js) and the arrows along the route (lib/trip-arrows.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stopsOnPath, positionAt, spotOf, delayMinutes, stopsAway, pathFrom, measure } from '../lib/trip-position.js';
import { arrowsAlong } from '../lib/trip-arrows.js';

// A straight line going east along one latitude, 0.01 degrees of longitude per step.
const LAT = 50.88;
const line = [0, 1, 2, 3, 4].map((i) => [LAT, 4.7 + i * 0.01]);
const at = (i) => ({ lat: LAT, lon: 4.7 + i * 0.01 });
const T = (min) => new Date(Date.parse('2026-12-10T09:00:00Z') + min * 60e3).toISOString();
const stop = (i, arr, dep, extra = {}) => ({ ...at(i), name: `S${i}`, arrival: T(arr), departure: T(dep), ...extra });
const NOW = (min) => Date.parse(T(min));

test('stopsOnPath puts each stop at its nearest place, moving forward only', () => {
  const p = stopsOnPath(line, [at(0), { lat: LAT + 0.0002, lon: 4.715 }, at(3), at(4)]);
  assert.deepEqual(p.map((x) => x.seg), [0, 1, 2, 3]);
  assert.ok(Math.abs(p[1].f - 0.5) < 0.01 && p[1].seg === 1);
  assert.ok(p.every((x, i) => i === 0 || x.d >= p[i - 1].d), 'distances only grow');
  assert.ok(Math.abs(p[3].d - measure(line).total) < 1);
});

test('stopsOnPath gives a loop its second pass to the stop that comes last', () => {
  // out east, round the block and back to the start: the first and last stop are the same place
  const A = [LAT, 4.7]; const B = [LAT, 4.72]; const C = [LAT + 0.01, 4.72]; const D = [LAT + 0.01, 4.7];
  const loop = [A, B, C, D, A];
  const stops = [{ lat: A[0], lon: A[1] }, { lat: B[0], lon: B[1] }, { lat: C[0], lon: C[1] }, { lat: D[0], lon: D[1] }, { lat: A[0], lon: A[1] }];
  const p = stopsOnPath(loop, stops);
  assert.equal(p[0].d, 0);
  assert.ok(Math.abs(p[4].d - measure(loop).total) < 1, 'the last stop is at the end, not the start');
  assert.ok(p.every((x, i) => i === 0 || x.d >= p[i - 1].d));
  const cum = measure(loop).cum;
  assert.ok(p.every((x, i) => Math.abs(x.d - cum[i]) < 1), 'each stop at its own corner, in order');
});

const TRIP = {
  path: line,
  stops: [stop(0, 0, 0), stop(2, 10, 12), stop(3, 14, 15, { cancelled: true }), stop(4, 20, 20)],
};

test('positionAt: before the first departure, at a stop while it waits, then done', () => {
  assert.deepEqual(positionAt(TRIP, NOW(-5)), { state: 'before', stopIndex: 0 });
  assert.deepEqual(positionAt(TRIP, NOW(11)), { state: 'at', stopIndex: 1 }, 'between arrival and departure');
  assert.deepEqual(positionAt(TRIP, NOW(20)), { state: 'done' }, 'at the last arrival');
  assert.deepEqual(positionAt(TRIP, NOW(45)), { state: 'done' });
});

test('positionAt: between two stops the fraction is linear in time and the place is along the path', () => {
  const a = positionAt(TRIP, NOW(5));
  assert.equal(a.state, 'between');
  assert.deepEqual([a.from, a.to], [0, 1]);
  assert.equal(a.fraction, 0.5);
  assert.ok(Math.abs(a.latlng[1] - 4.71) < 1e-9 && a.latlng[0] === LAT, 'halfway along the path');
  assert.ok(Math.abs(a.bearing - 90) < 0.5, 'heading east');
  // The cancelled stop is skipped: after leaving S1 at 12 the bus runs to S4 (20), not S3 (14).
  const b = positionAt(TRIP, NOW(16));
  assert.deepEqual([b.state, b.from, b.to], ['between', 1, 3]);
  assert.equal(b.fraction, 0.5);
  assert.ok(Math.abs(b.latlng[1] - 4.73) < 1e-9, 'halfway from S1 (x=4.72) to the end (x=4.74)');
});

test('positionAt: a loop line passing one place twice follows the path, not a straight line', () => {
  const A = [LAT, 4.7]; const B = [LAT, 4.72]; const C = [LAT + 0.01, 4.72]; const D = [LAT + 0.01, 4.7];
  const loop = { path: [A, B, C, D, A], stops: [A, B, C, D, A].map((p, i) => ({ lat: p[0], lon: p[1], name: `L${i}`, arrival: T(i * 10), departure: T(i * 10) })) };
  const mid = positionAt(loop, NOW(35)); // between D (30) and A (40): halfway back down the west side
  assert.deepEqual([mid.from, mid.to], [3, 4]);
  assert.ok(Math.abs(mid.latlng[0] - (LAT + 0.005)) < 1e-6 && Math.abs(mid.latlng[1] - 4.7) < 1e-6);
  assert.ok(Math.abs(mid.bearing - 180) < 0.5, 'heading south');
  const first = positionAt(loop, NOW(5)); // halfway along the first side, not at the end
  assert.ok(Math.abs(first.latlng[1] - 4.71) < 1e-6);
});

test('positionAt copes with live times that run backwards, and with no times at all', () => {
  const odd = { path: line, stops: [stop(0, 0, 5), stop(2, 4, 8), stop(4, 12, 12)] };
  const p = positionAt(odd, NOW(6));
  assert.equal(p.state, 'at', 'the arrival is held at the earlier departure');
  assert.equal(positionAt({ path: line, stops: [at(0), at(4)].map((s) => ({ ...s, name: 'x' })) }, NOW(1)), null);
});

test('spotOf places a waiting bus at its stop, and nothing before or after', () => {
  const s = spotOf(TRIP, positionAt(TRIP, NOW(11)));
  assert.ok(Math.abs(s.latlng[1] - 4.72) < 1e-9);
  assert.equal(spotOf(TRIP, positionAt(TRIP, NOW(-5))), null);
  assert.equal(spotOf(TRIP, positionAt(TRIP, NOW(30))), null);
});

test('the delay comes from the live and the scheduled time, and only where the feed is live', () => {
  const live = { path: line, realtime: true, stops: [
    stop(0, 0, 0, { realtime: true, scheduledArrival: T(-2), scheduledDeparture: T(-2) }),
    stop(2, 10, 12, { realtime: true, scheduledArrival: T(8), scheduledDeparture: T(10) }),
    stop(4, 20, 20, { realtime: false, scheduledArrival: T(20), scheduledDeparture: T(20) })] };
  assert.equal(delayMinutes(live, positionAt(live, NOW(-1))), 2, 'before: the departure');
  assert.equal(delayMinutes(live, positionAt(live, NOW(5))), 2, 'between: the stop it runs to');
  assert.equal(delayMinutes(live, positionAt(live, NOW(15))), null, 'the next stop has no live time');
  assert.equal(delayMinutes(live, positionAt(live, NOW(30))), null);
  assert.equal(delayMinutes({ ...live, stops: live.stops.map((s) => ({ ...s, scheduledArrival: T(15), realtime: true })) }, positionAt(live, NOW(5))), -5, 'early is negative');
});

test('stopsAway counts running stops from the bus to the tapped stop', () => {
  const trip = { stops: Array.from({ length: 6 }, (_, i) => ({ cancelled: i === 2 })) };
  assert.equal(stopsAway(trip, { state: 'between', from: 0, to: 1 }, 4), 3, 'S1, S3, S4 (S2 is cancelled)');
  assert.equal(stopsAway(trip, { state: 'at', stopIndex: 4 }, 4), 0, 'already there');
  assert.equal(stopsAway(trip, { state: 'between', from: 4, to: 5 }, 1), 0, 'already passed');
  assert.equal(stopsAway(trip, { state: 'before', stopIndex: 0 }, 3), 2);
  assert.equal(stopsAway(trip, { state: 'done' }, 3), 0);
  assert.equal(stopsAway(trip, { state: 'at', stopIndex: 1 }, -1), 0);
});

test('pathFrom keeps the part of the path ahead of a stop', () => {
  const ahead = pathFrom(TRIP, 1);
  assert.deepEqual(ahead[0], [LAT, 4.72]);
  assert.equal(ahead.length, 4, 'the stop itself, then the path points after it');
  assert.equal(pathFrom(TRIP, -1), line);
});

test('arrows come about every spacing px, point the way of travel and keep off the stop dots', () => {
  const pts = [[0, 0], [1000, 0]];
  const a = arrowsAlong(pts, { spacing: 100 });
  assert.equal(a.length, 10);
  assert.ok(a.every((x) => x.angle === 0 && x.y === 0));
  assert.equal(a[0].x, 50);
  const back = arrowsAlong([[1000, 0], [0, 0]], { spacing: 100 });
  assert.ok(back.every((x) => Math.abs(Math.abs(x.angle) - 180) < 1e-9), 'reversed line, reversed arrows');
  const down = arrowsAlong([[0, 0], [0, 300]], { spacing: 100 });
  assert.ok(down.every((x) => x.angle === 90), 'screen y grows downwards');
  const clear = arrowsAlong(pts, { spacing: 100, avoid: [[150, 0]], clear: 16 });
  assert.ok(clear.every((x) => Math.hypot(x.x - 150, x.y) >= 16), 'none on the dot');
  assert.ok(clear.length >= 9);
  assert.deepEqual(arrowsAlong([[0, 0]], {}), []);
  assert.deepEqual(arrowsAlong([[5, 5], [5, 5]], {}), []);
  assert.ok(Math.abs(arrowsAlong([[0, 0], [100, 0], [100, 100]], { spacing: 150 })[0].at - 0.75) < 1e-9, 'at = segment + fraction');
});
