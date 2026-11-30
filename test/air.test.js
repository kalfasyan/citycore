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
