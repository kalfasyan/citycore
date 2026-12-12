// The view state in the address (js/url-state.js): a shared link opens the same view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, formatHash, readReach, SAT_CLOUD } from '../js/url-state.js';
import { TRAVEL, TRAVEL_MINUTES, DEFAULT_MINUTES } from '../js/config.js';

test('an empty hash gives the defaults, and the defaults give an empty hash', () => {
  const s = parseHash('');
  assert.equal(s.point, null);
  assert.equal(s.base, 'light');
  assert.equal(s.layers.size, 0);
  assert.equal(s.satCloud, null);
  assert.equal(s.reach.profile.id, TRAVEL[0].id);
  assert.equal(s.reach.value, DEFAULT_MINUTES);
  assert.equal(DEFAULT_MINUTES, 5, 'a 5-minute walk by default');
  assert.equal(formatHash(s), '#');
});

test('a full view survives a round trip', () => {
  const other = TRAVEL.find((p) => p.id !== 'walk' && p.id !== 'dist');
  const minutes = TRAVEL_MINUTES.find((m) => m !== DEFAULT_MINUTES);
  const hash = `#p=50.87980,4.70050&b=aerial&l=flood,noise&t=${other.id}.${minutes}&sc=${SAT_CLOUD[1]}&w=abc`;
  const s = parseHash(hash);
  assert.deepEqual(s.point, { lat: 50.8798, lon: 4.7005 });
  assert.equal(s.base, 'aerial');
  assert.deepEqual([...s.layers], ['flood', 'noise']);
  assert.equal(s.satCloud, SAT_CLOUD[1]);
  assert.equal(s.weights, 'abc');
  assert.equal(s.reach.profile.id, other.id);
  assert.equal(s.reach.value, minutes);
  assert.equal(formatHash(s, s.weights), hash);
});

test('junk in the address falls back to the defaults instead of breaking the map', () => {
  const s = parseHash('#p=abc,4.7&sc=7&t=rocket.999');
  assert.equal(s.point, null);
  assert.equal(s.satCloud, null);
  assert.equal(s.reach.profile.id, TRAVEL[0].id);
  assert.equal(readReach('dist.123456').value, 1000);
});
