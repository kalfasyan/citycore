import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, barPosition, rate, worst, POLLUTANTS } from '../js/air.js';

const lim = (k) => POLLUTANTS.find((p) => p.key === k).limits;

test('air: the values from the issue read as good', () => {
  const rows = rate({ pm2_5: 8.9, nitrogen_dioxide: 12.8, ozone: 48 });
  assert.deepEqual(rows.map((r) => [r.key, r.levelId]), [['pm2_5', 'good'], ['nitrogen_dioxide', 'good'], ['ozone', 'good']]);
  assert.equal(worst(rows).key, 'ozone'); // 48 of 50 is the closest to the next band
});

test('air: band edges belong to the lower band (EEA "up to")', () => {
  assert.equal(levelOf(10, lim('pm2_5')), 0);
  assert.equal(levelOf(10.1, lim('pm2_5')), 1);
  assert.equal(levelOf(75, lim('pm2_5')), 4);
  assert.equal(levelOf(76, lim('pm2_5')), 5);
  assert.equal(levelOf(120, lim('nitrogen_dioxide')), 2);
  assert.equal(levelOf(241, lim('ozone')), 4);
});

test('air: bar position is linear inside a band and clamped at both ends', () => {
  assert.equal(barPosition(0, lim('pm2_5')), 0);
  assert.equal(barPosition(5, lim('pm2_5')), 10);
  assert.equal(barPosition(10, lim('pm2_5')), 20);
  assert.equal(barPosition(22.5, lim('pm2_5')), 50);
  assert.equal(barPosition(75, lim('pm2_5')), 100);
  assert.equal(barPosition(500, lim('pm2_5')), 100);
  assert.equal(barPosition(-3, lim('ozone')), 0);
});

test('air: missing values are left out, worst of none is null', () => {
  assert.deepEqual(rate({ ozone: null }), []);
  assert.equal(worst([]), null);
  assert.equal(worst(rate({ pm2_5: 30, ozone: 120 })).key, 'pm2_5'); // poor beats moderate
});

test('air: the per-pollutant index wins over the concentration bands', () => {
  // 30 µg/m³ PM2.5 is "poor" by the hourly bands, but its 24-hour index says fair.
  const [r] = rate({ pm2_5: 30, european_aqi_pm2_5: 30 });
  assert.equal(r.levelId, 'fair');
  assert.equal(r.pos, 30);
  assert.equal(r.value, 30);
  assert.equal(rate({ ozone: 10, european_aqi_ozone: 130 })[0].levelId, 'extremely_poor');
});

import { latestAir } from '../js/air.js';
import { skySummary } from '../lib/sky.js';

const answer = (current, hourly) => ({ current: { time: '2026-12-14T16:00', ...current }, hourly });
const hours = {
  time: ['2026-12-14T13:00', '2026-12-14T14:00', '2026-12-14T15:00', '2026-12-14T16:00', '2026-12-14T17:00'],
  european_aqi: [31, 28, 0, null, 44],
  pm2_5: [8, 7, 0, null, 12],
};

test('a real current index is used as is', () => {
  const got = latestAir(answer({ european_aqi: 25, pm2_5: 6 }, hours));
  assert.equal(got.values.european_aqi, 25);
  assert.equal(got.late, false);
});

test('a null or 0 index is no reading: the latest past hour with a real one is used, never the forecast', () => {
  for (const aqi of [null, 0, undefined]) {
    const got = latestAir(answer({ european_aqi: aqi, pm2_5: 0 }, hours));
    assert.equal(got.values.european_aqi, 28, `current ${aqi}`);
    assert.equal(got.values.pm2_5, 7);
    assert.equal(got.time, '2026-12-14T14:00');
    assert.equal(got.late, true);
  }
});

test('no real index anywhere gives null, so nothing reads "index 0"', () => {
  assert.equal(latestAir(answer({ european_aqi: 0 }, { time: ['2026-12-14T16:00'], european_aqi: [0] })), null);
  assert.equal(latestAir(answer({ european_aqi: null })), null);
  assert.equal(latestAir(null), null);
  assert.equal(skySummary(null, answer({ european_aqi: 0 })).air, null);
});

test('the sky chip takes the same fallback', () => {
  const s = skySummary(null, answer({ european_aqi: null }, hours));
  assert.equal(s.air.value, 28);
  assert.equal(s.air.late, true);
});
