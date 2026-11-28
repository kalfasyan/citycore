import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openNow, parseHours } from '../js/hours.js';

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
