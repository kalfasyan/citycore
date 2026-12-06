// How long a route takes (lib/route-time.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, splitDuration, PACES, WALK_BIKE_KMH } from '../lib/route-time.js';

const flatProfile = (m) => [[0, 20], [m / 2, 20], [m, 20]];
const ramp = (m, pct) => Array.from({ length: 11 }, (_, i) => [i * m / 10, 20 + (i * m / 10) * pct / 100]);
const minutes = (r) => r.seconds / 60;

test('flat ground: the distance at the pace, with or without a profile', () => {
  assert.equal(estimate({ metres: 5000, mode: 'walk' }).seconds, 3600);
  assert.equal(estimate({ metres: 5000, mode: 'walk' }).model, 'flat');
  const t = estimate({ metres: 5000, mode: 'walk', profile: flatProfile(5000) });
  assert.equal(t.model, 'tobler');
  assert.ok(Math.abs(t.seconds - 3600) < 5, `${t.seconds}`);
  const b = estimate({ metres: 18000, mode: 'bike', profile: flatProfile(18000) });
  assert.equal(b.model, 'power');
  assert.ok(Math.abs(minutes(b) - 60) < 0.5, `${minutes(b)} min`);
});

test('paces change the time', () => {
  const relaxed = estimate({ metres: 10000, mode: 'bike', pace: 'relaxed' });
  const brisk = estimate({ metres: 10000, mode: 'bike', pace: 'brisk' });
  assert.ok(relaxed.seconds > brisk.seconds);
  assert.equal(estimate({ metres: 10000, mode: 'bike', pace: 'nonsense' }).seconds, Math.round(10 / PACES.bike.normal * 3600));
  assert.equal(estimate({ metres: 3000, mode: 'unknown' }).seconds, Math.round(3 / PACES.walk.normal * 3600));
});

test('on foot: uphill and steep downhill are slower than flat, a gentle descent a bit faster', () => {
  const flat = estimate({ metres: 2000, mode: 'hike', profile: flatProfile(2000) }).seconds;
  const up = estimate({ metres: 2000, mode: 'hike', profile: ramp(2000, 10) }).seconds;
  const gentleDown = estimate({ metres: 2000, mode: 'hike', profile: ramp(2000, -4) }).seconds;
  const steepDown = estimate({ metres: 2000, mode: 'hike', profile: ramp(2000, -25) }).seconds;
  assert.ok(up > flat * 1.3, `up ${up} vs ${flat}`);
  assert.ok(gentleDown < flat, `gentle down ${gentleDown} vs ${flat}`);
  assert.ok(steepDown > flat, `steep down ${steepDown} vs ${flat}`);
});

test('by bike: climbs are slow, very steep ones are walked, descents are capped', () => {
  const flat = estimate({ metres: 3000, mode: 'bike', profile: flatProfile(3000) });
  const climb = estimate({ metres: 3000, mode: 'bike', profile: ramp(3000, 5) });
  assert.ok(climb.seconds > flat.seconds * 1.8, `5 % climb ${climb.seconds} vs ${flat.seconds}`);
  assert.equal(climb.pushedMetres, 0);
  const wall = estimate({ metres: 1000, mode: 'bike', pace: 'relaxed', profile: ramp(1000, 18) });
  assert.ok(wall.pushedMetres > 900, `pushed ${wall.pushedMetres}`);
  assert.ok(1000 / wall.seconds * 3.6 < WALK_BIKE_KMH);
  const down = estimate({ metres: 3000, mode: 'bike', profile: ramp(3000, -8) });
  const kmh = 3000 / down.seconds * 3.6;
  assert.ok(kmh > 18 && kmh <= 18 * 1.7 + 0.1, `descent at ${kmh} km/h`);
});

test('the profile is scaled to the real length; joins between lines are skipped', () => {
  const short = estimate({ metres: 4000, mode: 'walk', profile: flatProfile(2000) });
  assert.ok(Math.abs(short.seconds - 2880) < 5, `${short.seconds}`);
  const joined = estimate({ metres: 2000, mode: 'walk', profile: [[0, 20], [1000, 20], [1000, 80], [2000, 80]] });
  assert.ok(Math.abs(joined.seconds - 1440) < 5, `${joined.seconds}`);
  assert.equal(estimate({ metres: 0, mode: 'walk' }).seconds, 0);
});

test('splitDuration: minutes under an hour, 5-minute steps above', () => {
  assert.deepEqual(splitDuration(20), { h: 0, m: 1 });
  assert.deepEqual(splitDuration(47 * 60), { h: 0, m: 47 });
  assert.deepEqual(splitDuration(83 * 60), { h: 1, m: 25 });
  assert.deepEqual(splitDuration(119 * 60), { h: 2, m: 0 });
});
