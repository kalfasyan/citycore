// The "Public transport" card's rows (js/transit-card.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { departureTime, departureRow } from '../js/transit-card.js';
import { metres } from '../js/card-format.js';

const NOW = Date.parse('2026-12-05T10:00:00Z');

test('departure times: now, in N minutes, then a clock time', () => {
  assert.equal(departureTime({ scheduled: '2026-12-05T09:59:00Z' }, NOW), 'transit.now');
  assert.equal(departureTime({ scheduled: '2026-12-05T10:30:00Z' }, NOW), 'transit.in'); // untranslated key in Node
  assert.match(departureTime({ scheduled: '2026-12-05T12:30:00Z' }, NOW), /\d\d:\d\d/);
  // The expected time wins over the timetable.
  assert.equal(departureTime({ scheduled: '2026-12-05T10:30:00Z', expected: '2026-12-05T09:59:00Z' }, NOW), 'transit.now');
});

test('a departure row escapes the line and headsign and marks cancellations', () => {
  const row = departureRow({ mode: 'bus', line: '<2>', headsign: 'A & B', scheduled: '2099-01-01T00:00:00Z', cancelled: true });
  assert.ok(row.includes('&lt;2&gt;') && row.includes('A &amp; B'));
  assert.match(row, /class="tx-off"/);
  assert.match(departureRow({ mode: 'tram', line: '1', headsign: 'x', scheduled: '2099-01-01T00:00:00Z', delay_min: 3 }), /\+3′/);
});

test('distances read naturally', () => {
  assert.equal(metres(343), '340 m');
  assert.equal(metres(1240), '1.2 km');
  assert.equal(metres(3000), '3 km');
});
