// The "Public transport" card's rows (js/transit-card.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { departureTime, departureRow, tripPanel, tripName, tripStatus, statusText } from '../js/transit-card.js';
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

const TRIP_DEP = { mode: 'bus', line: '40', headsign: 'Gasthuisberg', to: 'Gasthuisberg', longName: 'Leuven - Gasthuisberg', scheduled: '2099-01-01T00:00:00Z', tripId: 'a&b' };

test('a departure with a trip is a button that says what it opens; one without stays plain', () => {
  const row = departureRow(TRIP_DEP, 'tx-trip-1');
  assert.match(row, /<button type="button" class="tx-row tx-go" data-trip="a&amp;b" aria-expanded="false" aria-controls="tx-trip-1" aria-label="trip.show">/);
  assert.match(row, /<div class="tx-trip" id="tx-trip-1" hidden><\/div>/);
  const plain = departureRow({ ...TRIP_DEP, tripId: '' }, 'tx-trip-2');
  assert.ok(!plain.includes('<button'), 'iRail rows have no trip to open');
  assert.ok(!departureRow(TRIP_DEP).includes('<button'), 'no panel id, no button');
});

const ROUTE = {
  line: '40', longName: 'Leuven - Gasthuisberg', path: [],
  stops: Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, name: `Stop <${i}>`, time: `2026-12-10T09:${String(i * 2).padStart(2, '0')}:00Z`, cancelled: i === 4 })),
};

test('the panel lists the stops after this one, then counts the rest', () => {
  const html = tripPanel(ROUTE, TRIP_DEP, 1);
  assert.equal([...html.matchAll(/<li/g)].length, 7, 'the first seven stops after the tapped one');
  assert.ok(html.includes('Stop &lt;2&gt;') && !html.includes('Stop &lt;1&gt;'), 'starts after the tapped stop, escaped');
  assert.ok(html.includes('class="tx-off"'), 'a cancelled stop is marked');
  assert.match(html, /tx-more/);
  assert.match(html, /tx-hide/);
  assert.ok(html.includes('Leuven - Gasthuisberg'), 'the long name adds something');
  assert.ok(!html.includes('trip.towards'), 'no "towards" when it is the headsign');
});

test('the panel names a final stop that differs from the headsign, and copes with edges', () => {
  assert.match(tripPanel(ROUTE, { ...TRIP_DEP, headsign: 'Centrum', longName: 'Centrum' }, 1), /trip\.towards/);
  const one = tripPanel(ROUTE, TRIP_DEP, 9); // two stops left: both listed, nothing counted
  assert.equal([...one.matchAll(/<li/g)].length, 2);
  assert.ok(!one.includes('tx-more'));
  assert.match(tripPanel(ROUTE, TRIP_DEP, 11), /trip\.last/, 'at the last stop there is nothing after it');
  assert.match(tripPanel(ROUTE, TRIP_DEP, -1), /trip\.all/, 'tapped stop not found: the whole trip is listed');
  const eight = tripPanel({ ...ROUTE, stops: ROUTE.stops.slice(0, 9) }, TRIP_DEP, 0); // eight left: a single one over is listed
  assert.equal([...eight.matchAll(/<li/g)].length, 8);
});

test('the map key names a trip with its mode, line and final stop', () => {
  assert.equal(tripName(TRIP_DEP), 'trip.chip');
});

// The line about where the bus is. Parts first (keys and numbers), then the words (keys in Node).
const T = (min) => new Date(Date.parse('2026-12-10T09:00:00Z') + min * 60e3).toISOString();
const LIVE = {
  line: '40', realtime: true, path: [],
  stops: [
    { name: 'Gasthuisberg', lat: 50.88, lon: 4.70, arrival: T(0), departure: T(0), scheduledArrival: T(0), scheduledDeparture: T(0), realtime: true },
    { name: 'Vismarkt', lat: 50.88, lon: 4.72, arrival: T(10), departure: T(12), scheduledArrival: T(8), scheduledDeparture: T(10), realtime: true },
    { name: 'Tiensepoort', lat: 50.88, lon: 4.74, arrival: T(20), departure: T(20), scheduledArrival: T(18), scheduledDeparture: T(18), realtime: true },
    { name: 'Station', lat: 50.88, lon: 4.76, arrival: T(30), departure: T(30), scheduledArrival: T(28), scheduledDeparture: T(28), realtime: true },
  ],
};
const stat = (route, min, idx) => tripStatus(route, positionAt(route, Date.parse(T(min))), idx);
import { positionAt } from '../lib/trip-position.js';

test('the status says where the bus is between two stops, how late, and how far from you', () => {
  const s = stat(LIVE, 5, 3);
  assert.deepEqual(s.main, ['trip.now.between', { from: 'Gasthuisberg', to: 'Vismarkt' }]);
  assert.deepEqual(s.delay, ['trip.delay.late', { n: 2 }]);
  assert.deepEqual(s.away, ['trip.away', { n: 3 }], 'Vismarkt, Tiensepoort, Station');
  assert.equal(statusText(s), 'trip.now.between · trip.delay.late · trip.away', 'the words join with dots (keys only in Node)');
});

test('the status at a stop, before the first one, at the end and when nothing is known', () => {
  assert.deepEqual(stat(LIVE, 11, 3).main, ['trip.now.at', { stop: 'Vismarkt' }]);
  assert.deepEqual(stat(LIVE, -3, 3).main, ['trip.now.before', { stop: 'Gasthuisberg' }]);
  assert.deepEqual(stat(LIVE, -3, 3).away, ['trip.away', { n: 3 }]);
  const done = stat(LIVE, 40, 3);
  assert.deepEqual(done, { main: ['trip.now.done', {}], delay: null, away: null });
  assert.equal(stat(LIVE, 25, 3).away[0], 'trip.away.one', 'one stop left: the singular');
  assert.equal(stat(LIVE, 25, 2).away, null, 'already passed your stop: nothing about distance');
  assert.equal(stat(LIVE, 5, -1).away, null, 'no tapped stop found');
  assert.equal(tripStatus({ ...LIVE, stops: [] }, null, 0), null);
});

test('without live data the status says timetable only, and a punctual bus is on time', () => {
  const plain = { ...LIVE, realtime: false, stops: LIVE.stops.map((s) => ({ ...s, realtime: false })) };
  assert.deepEqual(stat(plain, 5, 3).delay, ['trip.delay.none', {}]);
  const punctual = { ...LIVE, stops: LIVE.stops.map((s) => ({ ...s, scheduledArrival: s.arrival, scheduledDeparture: s.departure })) };
  assert.deepEqual(stat(punctual, 5, 3).delay, ['trip.delay.ontime', {}]);
  const early = { ...LIVE, stops: LIVE.stops.map((s) => ({ ...s, scheduledArrival: T(Date.parse(s.arrival) / 60e3 - Date.parse(T(0)) / 60e3 + 3) })) };
  assert.deepEqual(stat(early, 5, 3).delay, ['trip.delay.early', { n: 3 }]);
});

test('the panel carries the status line and the estimate note, and none for a trip without times', () => {
  const html = tripPanel(LIVE, TRIP_DEP, 3, Date.parse(T(5)));
  assert.match(html, /class="tx-now" role="status">trip\.now\.between/);
  assert.match(html, /class="muted tx-est">trip\.estimate/);
  assert.ok(!tripPanel({ ...ROUTE, stops: ROUTE.stops.map((x) => ({ ...x, time: '' })) }, TRIP_DEP, 1).includes('tx-now'), 'stops without times: no guess');
});
