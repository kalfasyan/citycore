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
  assert.deepEqual({ level: s.air.level, face: s.air.face, value: s.air.value, late: s.air.late }, { level: 'fair', face: '🙂', value: 33, late: false });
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

// The 15-minute close-up, from an answer shaped like Open-Meteo's (minutely_15, checked live 2026-12-11).
import { rainChart, rainQuarters } from '../lib/sky.js';
import { frameLabel } from '../js/radar-timeline.js';
const quarterly = (mm) => ({
  current: { time: '2026-12-11T16:45', precipitation: 0, temperature_2m: 6, weather_code: 3 },
  minutely_15: { time: mm.map((_, i) => { const m = 16 * 60 + 30 + 15 * i; return `2026-12-11T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }), precipitation: mm },
  hourly: { time: ['2026-12-11T16:00', '2026-12-11T17:00', '2026-12-11T18:00'], precipitation: [0, 0.4, 0], precipitation_probability: [10, 70, 20] },
});

test('quarters start at the current quarter, and the rain is timed to the quarter hour', () => {
  const w = quarterly([0.2, 0, 0, 0, 0.1, 0.3, 0]);
  const q = rainQuarters(w);
  assert.equal(q[0].time, '2026-12-11T16:45', 'the quarter before now is left out');
  assert.equal(q.length, 6);
  const r = rainOutlook(w);
  assert.equal(r.state, 'soon');
  assert.equal(r.at, '2026-12-11T17:30', 'not just "from 17:00"');
  assert.equal(rainOutlook({ ...w, minutely_15: undefined }).at, '2026-12-11T17:00', 'by the hour without quarters');
});

test('the chart labels its time axis and says each bar on hover', () => {
  const q = rainQuarters(quarterly([0, 0, 0, 0, 0.1, 0.3, 0, 0, 0]));
  const html = rainChart(q, { tickEvery: 4, nowLabel: 'now', floor: 0.5 });
  assert.equal((html.match(/<span /g) || []).length, 2, 'now, and 17:45');
  assert.match(html, />now</);
  assert.match(html, />17:45</);
  assert.match(html, /<title>17:45 · 0\.30 mm<\/title>/);
  assert.equal(rainChart([]), '');
});

test('a radar frame says its clock time and how long ago', () => {
  const t0 = Date.parse('2026-12-11T15:50:00Z') / 1000;
  assert.deepEqual(frameLabel(t0, Date.parse('2026-12-11T16:02:00Z'), 'Europe/Brussels'), { clock: '16:50', ago: 12 });
});
