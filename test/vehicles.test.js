// Moving buses and trains from Transitous's trip segments (lib/vehicles.js), with a sample answer
// shaped like MOTIS's TripSegment (test/fixtures/transitous-map-trips.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tripsFromSegments, vehicleAt, vehiclesAt } from '../lib/vehicles.js';
import { vehiclesUrl } from '../js/transit.js';

const SEGS = JSON.parse(readFileSync(new URL('./fixtures/transitous-map-trips.json', import.meta.url)));
const at = (iso) => Date.parse(iso);

test('segments become trips, in time order, skipping broken ones', () => {
  const trips = tripsFromSegments(SEGS);
  assert.deepEqual([...trips.keys()].sort(), ['delijn_bus_2_a', 'nmbs_ic_2134']);
  const bus = trips.get('delijn_bus_2_a');
  assert.equal(bus.line, '2');
  assert.equal(bus.mode, 'bus');
  assert.equal(bus.color, '#E2001A');
  assert.equal(bus.realtime, true);
  assert.equal(bus.segs.length, 2);
  assert.ok(bus.segs[0].dep < bus.segs[1].dep);
  assert.equal(trips.get('nmbs_ic_2134').mode, 'rail');
});

test('a vehicle runs along its path between the two stop times, and waits at a stop', () => {
  const bus = tripsFromSegments(SEGS).get('delijn_bus_2_a');
  const start = vehicleAt(bus, at('2026-12-11T10:00:00Z'));
  assert.equal(start.state, 'moving');
  assert.ok(Math.abs(start.latlng[0] - 50.881) < 1e-4 && Math.abs(start.latlng[1] - 4.716) < 1e-4);
  const mid = vehicleAt(bus, at('2026-12-11T10:01:00Z'));
  assert.equal(mid.state, 'moving');
  assert.equal(mid.next.name, 'Martelarenplein');
  assert.equal(mid.delay_min, 1); // arrives 10:02, planned 10:01
  assert.ok(mid.latlng[1] < 4.716 && mid.latlng[1] > 4.71, 'halfway along, west of the start');
  assert.ok(mid.bearing > 180 && mid.bearing < 360, 'heading west');
  const wait = vehicleAt(bus, at('2026-12-11T10:02:30Z'));
  assert.equal(wait.state, 'stopped');
  assert.equal(wait.next.name, 'Martelarenplein');
  assert.equal(vehicleAt(bus, at('2026-12-11T10:10:00Z')), null, 'gone past its last segment on screen');
  assert.equal(vehicleAt(bus, at('2026-12-11T09:50:00Z')), null, 'not yet on screen');
  assert.equal(vehicleAt(bus, at('2026-12-11T09:59:30Z')).state, 'stopped', 'about to leave its first stop');
});

test('without live data a vehicle has no delay; trains come first when there are too many', () => {
  const trips = tripsFromSegments(SEGS);
  const train = vehicleAt(trips.get('nmbs_ic_2134'), at('2026-12-11T10:03:00Z'));
  assert.equal(train.delay_min, 0);
  const all = vehiclesAt(trips, at('2026-12-11T10:03:00Z'));
  assert.equal(all.length, 2);
  const one = vehiclesAt(trips, at('2026-12-11T10:03:00Z'), 1);
  assert.equal(one.length, 1);
  assert.equal(one[0].mode, 'rail');
  assert.equal(one[0].realtime, false);
});

test('the same ride sent twice is kept once', () => {
  const trips = tripsFromSegments([...SEGS, SEGS[0]]);
  assert.equal(trips.get('delijn_bus_2_a').segs.length, 2);
});

test('the map request names the box, zoom, window and a precision for the zoom', () => {
  const u = new URL(vehiclesUrl({ box: [[50.85, 4.65], [50.91, 4.75]], zoom: 13.4, from: at('2026-12-11T10:00:00Z'), to: at('2026-12-11T10:04:00Z') }));
  assert.equal(u.pathname, '/api/v6/map/trips');
  assert.equal(u.searchParams.get('zoom'), '13');
  assert.equal(u.searchParams.get('min'), '50.8500,4.6500');
  assert.equal(u.searchParams.get('max'), '50.9100,4.7500');
  assert.equal(u.searchParams.get('startTime'), '2026-12-11T10:00:00.000Z');
  assert.equal(u.searchParams.get('precision'), '5');
  assert.equal(new URL(vehiclesUrl({ box: [[0, 0], [1, 1]], zoom: 9, from: 0, to: 1 })).searchParams.get('precision'), '4');
});

// Segments built like the live answer of 2026-12-11 over the city: times to the minute, so stops less
// than a minute apart share a time, and a late bus's delay passed on to its next stop in part only.
const seg = (id, from, to, dep, arr, extra = {}) => ({
  trips: [{ tripId: id, displayName: '2' }], mode: 'BUS', realTime: true, routeColor: '', distance: 0,
  from: { name: from[0], lat: from[1], lon: from[2] }, to: { name: to[0], lat: to[1], lon: to[2] },
  departure: dep, arrival: arr, scheduledDeparture: dep, scheduledArrival: arr, polyline: '', ...extra,
});
const A = ['A', 50.880, 4.700]; const B = ['B', 50.880, 4.704]; const C = ['C', 50.880, 4.708]; const D = ['D', 50.880, 4.712];

test('stops that share a minute are driven through at an even pace, not hopped', () => {
  const trips = tripsFromSegments([
    seg('t', A, B, '2026-12-11T10:00:00Z', '2026-12-11T10:02:00Z'),
    seg('t', B, C, '2026-12-11T10:02:00Z', '2026-12-11T10:02:00Z'), // no time to get from B to C
    seg('t', C, D, '2026-12-11T10:02:00Z', '2026-12-11T10:04:00Z'),
  ]);
  const tr = trips.get('t');
  // Before: at 10:02:00 the bus stood at B and, the same second, at C. Now it runs evenly from A to D.
  const lons = ['10:00:30', '10:01:30', '10:02:00', '10:02:30', '10:03:30'].map((s) => vehicleAt(tr, at(`2026-12-11T${s}Z`)).latlng[1]);
  for (let i = 1; i < lons.length; i++) assert.ok(lons[i] > lons[i - 1], `moves on at each step (${lons.join(', ')})`);
  const steps = lons.slice(1).map((x, i) => x - lons[i]);
  assert.ok(Math.max(...steps.slice(1, 3)) < 2 * Math.min(...steps.slice(1, 3)) + 1e-9, 'at an even pace around the shared minute');
  assert.equal(vehicleAt(tr, at('2026-12-11T10:02:00Z')).state, 'moving');
});

test('a late bus whose next stop has a time before it leaves does not jump ahead', () => {
  const trips = tripsFromSegments([
    seg('late', A, B, '2026-12-11T10:00:00Z', '2026-12-11T10:04:00Z'),
    seg('late', B, C, '2026-12-11T10:04:00Z', '2026-12-11T10:03:00Z'), // ends before it starts
    seg('late', C, D, '2026-12-11T10:06:00Z', '2026-12-11T10:08:00Z'),
  ]);
  const tr = trips.get('late');
  assert.equal(tr.segs.length, 3, 'kept, not dropped (a dropped one left a gap to hop across)');
  const p = vehicleAt(tr, at('2026-12-11T10:04:30Z'));
  assert.ok(p.latlng[1] > 4.704 && p.latlng[1] < 4.708, `between B and C, not at C (${p.latlng[1]})`);
});

test('a bus that leaves the area asked for is hidden in the gap, not moved to where it comes back', () => {
  const trips = tripsFromSegments([
    seg('gap', A, B, '2026-12-11T10:00:00Z', '2026-12-11T10:02:00Z'),
    seg('gap', C, D, '2026-12-11T10:06:00Z', '2026-12-11T10:08:00Z'), // B to C was outside the box
  ]);
  const tr = trips.get('gap');
  assert.equal(vehicleAt(tr, at('2026-12-11T10:04:00Z')), null);
  assert.equal(vehicleAt(tr, at('2026-12-11T10:07:00Z')).state, 'moving');
});
