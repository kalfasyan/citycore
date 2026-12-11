// The sky chip's words and warnings (lib/sky.js), from answers shaped like Open-Meteo's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aqiBand, rainBars, rainHours, rainOutlook, skyKey, skySummary } from '../lib/sky.js';

const hours = (mm) => ({
  current: { time: '2026-12-11T10:00', temperature_2m: 6.6, weather_code: 3, precipitation: mm[0] },
  hourly: { time: mm.map((_, i) => `2026-12-11T${String(10 + i).padStart(2, '0')}:00`), precipitation: mm, precipitation_probability: mm.map((x) => (x ? 80 : 10)) },
});

test('rain: now, soon, later or dry', () => {
  assert.deepEqual(rainOutlook(hours([0, 0, 0, 0, 0, 0])), { state: 'dry', at: null, hours: -1 });
  assert.equal(rainOutlook(hours([0, 0, 0.4, 0, 0])).state, 'soon');
  assert.equal(rainOutlook(hours([0, 0, 0.4, 0, 0])).at, '2026-12-11T12:00');
  assert.equal(rainOutlook(hours([0, 0, 0, 0, 0, 1.2])).state, 'later');
  const wet = rainOutlook(hours([0.5, 0.8, 0, 0]));
  assert.equal(wet.state, 'raining');
  assert.equal(wet.at, '2026-12-11T12:00');
});

test('the hours start at the current hour', () => {
  const w = hours([0, 1, 2]);
  w.current.time = '2026-12-11T11:15';
  assert.equal(rainHours(w)[0].time, '2026-12-11T11:00');
  assert.equal(rainHours({}).length, 0);
});

test('the chip: temperature, weather, air band and what deserves a warning', () => {
  const s = skySummary(hours([0, 0, 0, 0, 0]), { current: { european_aqi: 33 } });
  assert.equal(s.temp, 7);
  assert.equal(s.emoji, '☁️');
  assert.deepEqual(s.air, { level: 'fair', face: '🙂', value: 33 });
  assert.equal(s.alert, null);
  assert.equal(skySummary(hours([0, 0.3, 0]), null).alert, 'rain');
  assert.equal(skySummary(hours([0, 0.3, 0]), { current: { european_aqi: 85 } }).alert, 'air', 'poor air wins over rain');
  const none = skySummary(null, null);
  assert.equal(none.temp, null);
  assert.equal(none.air, null);
  assert.equal(aqiBand(NaN), null);
  assert.equal(aqiBand(140).level, 'extremely_poor');
});

test('nearby spots share an answer', () => {
  assert.equal(skyKey(50.879, 4.701), skyKey(50.881, 4.699));
  assert.notEqual(skyKey(50.879, 4.701), skyKey(50.95, 4.701));
});

test('the rain bars are an SVG with one bar per wet hour', () => {
  const svg = rainBars(rainHours(hours([0, 1, 2, 0])));
  assert.match(svg, /^<svg/);
  assert.equal((svg.match(/class="sky-bar"/g) || []).length, 2);
  assert.equal(rainBars([]), '');
});
