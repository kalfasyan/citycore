// Whose turn it is in the nightly refresh of the OpenStreetMap copies (scripts/list-cities.mjs --due).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { due, lastRefresh } from '../scripts/list-cities.mjs';

const DAY = 864e5;
const now = Date.parse('2027-01-20T01:17:00Z');
const ago = (d) => now - d * DAY;

test('the cities refreshed longest ago come first, and a fresh one waits', () => {
  assert.deepEqual(due({ athens: ago(3), porto: ago(15), rome: ago(29), vienna: ago(14) }, 14, 8, now), ['rome', 'porto', 'vienna']);
  assert.deepEqual(due({ porto: ago(15), rome: ago(29), vienna: 0 }, 14, 2, now), ['vienna', 'rome']);
  assert.deepEqual(due({ athens: ago(3) }, 14, 8, now), []);
});

test('every city has its turn well before the map stops using its copies (30 days)', () => {
  // 100 cities, all refreshed on one day: the worst case for a queue of 8 a night.
  const last = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`c${i}`, 0]));
  let oldest = 0;
  for (let day = 1; day <= 120; day++) {
    for (const id of due(last, 14, 8, day * DAY)) last[id] = day * DAY;
    oldest = Math.max(oldest, ...Object.values(last).map((t) => day - t / DAY));
  }
  assert.ok(oldest < 28, `${oldest} days`);
});

test('the last refresh is read from the saved files', () => {
  assert.ok(lastRefresh('leuven') > Date.parse('2026-01-01'));
});
