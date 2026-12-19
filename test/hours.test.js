import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openNow, parseHours, formatHours, weekFromHours, spansFromTimes } from '../js/hours.js';

// 2026-11-30 is a Monday.
const at = (day, hm) => { const [h, m] = hm.split(':'); return new Date(2026, 10, 30 + day, +h, +m); };

test('common opening hours are read', () => {
  const oh = 'Mo-Fr 09:00-18:00; Sa 10:00-17:00; Su off';
  assert.equal(openNow(oh, at(0, '10:00')), true);
  assert.equal(openNow(oh, at(0, '18:00')), false);
  assert.equal(openNow(oh, at(5, '16:59')), true);
  assert.equal(openNow(oh, at(6, '12:00')), false);
  assert.equal(openNow('24/7', at(3, '03:00')), true);
  assert.equal(openNow('Tu-Su 11:30-14:00,17:30-22:00', at(1, '15:00')), false);
  assert.equal(openNow('Tu-Su 11:30-14:00,17:30-22:00', at(1, '18:00')), true);
  assert.equal(openNow('Tu-Su 11:30-14:00,17:30-22:00', at(0, '12:00')), false);
  assert.equal(openNow('Mo,We,Fr 08:00-12:00', at(2, '09:00')), true);
  assert.equal(openNow('Fr-Mo 10:00-12:00', at(6, '11:00')), true);
});

test('late hours run past midnight', () => {
  assert.equal(openNow('Fr,Sa 20:00-03:00', at(5, '01:30')), true); // Saturday 01:30, Friday's night
  assert.equal(openNow('Fr,Sa 20:00-03:00', at(0, '01:30')), false); // Monday 01:30
  assert.equal(openNow('10:00-02:00', at(2, '01:00')), true);
});

test('anything unusual is "we cannot tell", not a guess', () => {
  assert.equal(openNow('Mo-Fr 09:00-18:00; PH off', at(0, '10:00')), true); // the holiday rule is skipped
  assert.equal(parseHours('Mo-Fr 9h-18h'), null);
  assert.equal(openNow('sunrise-sunset', at(0, '12:00')), null);
  assert.equal(openNow('Jan-Mar Mo 10:00-12:00', at(0, '11:00')), null);
  assert.equal(openNow('by appointment', at(0, '11:00')), null);
  assert.equal(openNow('', at(0, '11:00')), null);
});

test('the form week is written as OpenStreetMap opening_hours and read back', () => {
  const day = (...s) => s;
  const w = { days: [day([540, 1080]), day([540, 1080]), day([540, 1080]), day([540, 1080]), day([540, 720], [780, 1080]), day([600, 840]), []], ph: [] };
  const oh = formatHours(w);
  assert.equal(oh, 'Mo-Th 09:00-18:00; Fr 09:00-12:00,13:00-18:00; Sa 10:00-14:00; Su off; PH off');
  assert.deepEqual(weekFromHours(oh), w);
  assert.equal(openNow(oh, at(4, '12:30')), false); // Friday lunch break
  assert.equal(formatHours({ days: Array(7).fill([[0, 1440]]), ph: null }), '24/7');
  assert.equal(formatHours({ days: [[], [[600, 1080]], [], [[600, 1080]], [], [], []], ph: [[600, 720]] }), 'Mo,We,Fr-Su off; Tu,Th 10:00-18:00; PH 10:00-12:00');
  assert.equal(formatHours({ days: Array(7).fill([[1080, 1560]]), ph: null }), 'Mo-Su 18:00-02:00');
  assert.equal(openNow('Mo-Su 18:00-02:00', at(2, '01:00')), true);
  assert.deepEqual(weekFromHours('Mo-Fr,PH 09:00-18:00').ph, [[540, 1080]]);
  assert.equal(weekFromHours('Jan-Mar Mo 10:00-12:00'), null);
});

test('times from the form: past midnight, all day, mistakes', () => {
  assert.deepEqual(spansFromTimes([[1080, 120]]), { spans: [[1080, 1560]] });
  assert.deepEqual(spansFromTimes([[0, 0]]), { spans: [[0, 1440]] });
  assert.deepEqual(spansFromTimes([[600, 600]]), { error: 'same' });
  assert.deepEqual(spansFromTimes([[540, 780], [720, 900]]), { error: 'overlap' });
  assert.deepEqual(spansFromTimes([[540, NaN]]), { error: 'time' });
});

test('hours are read on the city\'s clock, wherever the visitor is', () => {
  // 2026-12-15 09:30 UTC is 10:30 in Brussels and 11:30 in Thessaloniki (a Tuesday).
  const now = new Date(Date.UTC(2026, 11, 15, 9, 30));
  const oh = 'Mo-Fr 11:00-18:00';
  assert.equal(openNow(oh, now, 'Europe/Brussels'), false);
  assert.equal(openNow(oh, now, 'Europe/Athens'), true);
  // Late on Sunday in New York is already Monday in Europe.
  const sunNight = new Date(Date.UTC(2026, 11, 14, 2, 0)); // Mon 03:00 Athens, Sun 21:00 New York
  assert.equal(openNow('Su 20:00-22:00', sunNight, 'America/New_York'), true);
  assert.equal(openNow('Su 20:00-22:00', sunNight, 'Europe/Athens'), false);
});
