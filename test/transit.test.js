// Transit providers turn each publisher's answer into the same shape. Saved answers, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTransitous, parseTrip, tripRoute, stopIndex, parseIrailLiveboard, parseIrailStations, groupByStop, nearbyDepartures, PROVIDERS, MODES } from '../js/transit.js';
import { TRANSIT } from '../js/config.js';
import * as template from '../cities/_template/city.js';

// Shape of MOTIS 2 /api/v6/stoptimes (components StopTime and Place in its OpenAPI spec, v2.11.4).
const MOTIS = {
  place: { name: 'Leuven Station', lat: 50.8812, lon: 4.7157 },
  stopTimes: [
    { place: { name: 'Leuven Station', stopId: 'de-lijn_1', parentId: 'de-lijn_P1', lat: 50.8814, lon: 4.7154, departure: '2026-11-29T09:06:00Z', scheduledDeparture: '2026-11-29T09:04:00Z', track: 'B' },
      mode: 'BUS', realTime: true, headsign: 'Kessel-Lo', routeShortName: '2', routeColor: 'E30613', routeTextColor: 'FFFFFF', agencyName: 'De Lijn', tripId: 't1', tripTo: { name: 'Gasthuisberg', lat: 50.89, lon: 4.74 }, routeLongName: 'Leuven - Gasthuisberg' },
    { place: { name: 'Leuven', stopId: 'nmbs_8833001', lat: 50.8812, lon: 4.7158, departure: '2026-11-29T09:10:00Z', scheduledDeparture: '2026-11-29T09:10:00Z', track: '4' },
      mode: 'REGIONAL_RAIL', realTime: false, headsign: 'Landen', routeShortName: 'S19', agencyName: 'NMBS/SNCB', tripId: 't2' },
    { place: { name: 'Leuven Station', stopId: 'de-lijn_2', lat: 50.8816, lon: 4.7152, departure: '2026-11-29T09:02:00Z', scheduledDeparture: '2026-11-29T09:02:00Z' },
      mode: 'BUS', realTime: true, headsign: 'Heverlee', routeShortName: '3', routeColor: 'javascript:x', cancelled: true, agencyName: 'De Lijn', tripId: 't3' },
  ],
  previousPageCursor: '', nextPageCursor: '',
};

test('Transitous stop times become departures', () => {
  const rows = parseTransitous(MOTIS);
  assert.equal(rows.length, 3);
  const [a, b, c] = rows.map((r) => r.dep);
  assert.deepEqual(a, { line: '2', headsign: 'Kessel-Lo', mode: 'bus', color: '#E30613', textColor: '#FFFFFF', agency: 'De Lijn',
    scheduled: '2026-11-29T09:04:00.000Z', expected: '2026-11-29T09:06:00.000Z', delay_min: 2, realtime: true, cancelled: false, track: 'B', tripId: 't1', to: 'Gasthuisberg', longName: 'Leuven - Gasthuisberg' });
  assert.equal(rows[0].stop.id, 'de-lijn_P1', 'the parent station groups the bays');
  assert.equal(b.mode, 'rail');
  assert.equal(b.expected, null, 'no live data, no expected time');
  assert.equal(b.delay_min, null);
  assert.equal(c.color, null, 'colours that are not hex are dropped');
  assert.equal(c.cancelled, true);
  assert.ok(Object.values(rows.map((r) => r.dep.mode)).every((m) => m in MODES));
  assert.deepEqual(parseTransitous({}), []);
});

// Saved from https://api.irail.be/v1/liveboard/?id=BE.NMBS.008833001&format=json (checked 2026-11-29), trimmed.
const LIVEBOARD = {
  version: '1.3', timestamp: '1795940044', station: 'Leuven',
  departures: { number: '2', departure: [
    { id: '0', delay: '0', station: 'Landen', time: '1795940100', vehicle: 'BE.NMBS.S194007', vehicleinfo: { name: 'BE.NMBS.S194007', shortname: 'S19 4007', type: 'S19' }, platform: '4', canceled: '0', left: '0' },
    { id: '1', delay: '180', station: 'Charleroi-Central', time: '1795940280', vehicle: 'BE.NMBS.IC5730', vehicleinfo: { name: 'BE.NMBS.IC5730', shortname: 'IC 5730', type: 'IC' }, platform: 'D', canceled: '1', left: '0' },
  ] },
};

test('iRail liveboard becomes departures', () => {
  const stop = { id: 'BE.NMBS.008833001', name: 'Leuven', lat: 50.88228, lon: 4.716011 };
  const [a, b] = parseIrailLiveboard(LIVEBOARD, stop).map((r) => r.dep);
  assert.equal(a.line, 'S19 4007');
  assert.equal(a.headsign, 'Landen');
  assert.equal(a.scheduled, new Date(1795940100e3).toISOString());
  assert.equal(a.delay_min, 0);
  assert.equal(a.track, '4');
  assert.equal(b.delay_min, 3);
  assert.equal(b.expected, new Date((1795940280 + 180) * 1e3).toISOString());
  assert.equal(b.cancelled, true);
  assert.deepEqual(parseIrailStations({ station: [{ id: 'BE.NMBS.008833001', name: 'Leuven', locationX: '4.716011', locationY: '50.88228' }, { id: 'x' }] }),
    [{ id: 'BE.NMBS.008833001', name: 'Leuven', lat: 50.88228, lon: 4.716011 }]);
});

test('departures are grouped per stop, nearest first, in time order', () => {
  const stops = groupByStop(parseTransitous(MOTIS), { lat: 50.8812, lon: 4.7157 });
  assert.deepEqual(stops.map((s) => s.name), ['Leuven', 'Leuven Station']);
  assert.deepEqual(stops[1].departures.map((d) => d.line), ['3', '2']);
  assert.equal(groupByStop(parseTransitous(MOTIS), { lat: 50.8812, lon: 4.7157 }, { stops: 1 }).length, 1);
});

test('providers fall back in order and report failures', async () => {
  const saved = { ...PROVIDERS };
  try {
    PROVIDERS.broken = { id: 'broken', source: 'x', url: () => 'u', departures: async () => { throw new Error('down'); } };
    PROVIDERS.empty = { id: 'empty', source: 'y', url: () => 'u', departures: async () => [] };
    PROVIDERS.ok = { id: 'ok', source: 'z', url: () => 'u', departures: async () => parseTransitous(MOTIS) };
    const ans = await nearbyDepartures({ lat: 50.8812, lon: 4.7157 }, { providers: ['broken', 'empty', 'ok'] });
    assert.equal(ans.provider, 'ok');
    assert.equal(ans.stops.length, 2);
    const none = await nearbyDepartures({ lat: 0, lon: 0 }, { providers: ['empty'] });
    assert.deepEqual(none.stops, []);
    await assert.rejects(nearbyDepartures({ lat: 0, lon: 0 }, { providers: ['broken'] }), /broken: down/);
    const typo = await nearbyDepartures({ lat: 0, lon: 0 }, { providers: ['nosuch', 'empty'] });
    assert.deepEqual(typo.stops, [], 'an unknown name is skipped: an empty answer, not "failed"');
    assert.equal(typo.provider, 'empty');
    const nothing = await nearbyDepartures({ lat: 0, lon: 0 }, { providers: [] });
    assert.deepEqual([nothing.provider, nothing.stops], [null, []], 'no providers: nothing to show, no error');
  } finally {
    for (const k of Object.keys(PROVIDERS)) if (!(k in saved)) delete PROVIDERS[k];
  }
});

test('the city and the template name known providers with a source', async () => {
  const { SOURCES } = await import('../js/config.js');
  for (const id of [...TRANSIT.providers, ...template.TRANSIT.providers]) {
    assert.ok(PROVIDERS[id], `provider ${id}`);
    assert.ok(SOURCES[PROVIDERS[id].source] || id === 'irail', `source for ${id}`);
  }
  for (const id of TRANSIT.providers) assert.ok(SOURCES[PROVIDERS[id].source], `the selected city lists the source of ${id}`);
});

test('a departure without a trip id (or a final stop) keeps those fields empty', () => {
  const [, b] = parseTransitous(MOTIS).map((r) => r.dep);
  assert.equal(b.tripId, 't2');
  assert.equal(b.to, '');
  assert.equal(b.longName, '');
  const rows = parseIrailLiveboard({ departures: { departure: [{ time: '1795940044', station: 'Landen', vehicle: 'BE.NMBS.S19' }] } }, { id: 'x', name: 'Leuven', lat: 1, lon: 1 });
  assert.equal(rows[0].dep.tripId, undefined, 'iRail rows have no trip to follow');
});

// Shape of MOTIS 2 /api/v6/trip (Itinerary, Leg, Place, EncodedPolyline in its OpenAPI spec, master, checked
// 2026-12-10). Two legs, as for a stay-seated transfer; the geometry is Google polyline at precision 6.
const TRIP = JSON.parse(readFileSync(new URL('./fixtures/transitous-trip.json', import.meta.url), 'utf8'));

test('a trip becomes one route: colours, a joined path and every stop once, in order', () => {
  const r = parseTrip(TRIP);
  assert.equal(r.line, '40');
  assert.equal(r.color, '#E30613');
  assert.equal(r.textColor, '#FFFFFF');
  assert.equal(r.headsign, 'Gasthuisberg');
  assert.equal(r.longName, 'Leuven - Gasthuisberg');
  assert.equal(r.realtime, true);
  assert.deepEqual(r.path, [[50.8812, 4.7157], [50.883, 4.72], [50.885, 4.725], [50.89, 4.73], [50.895, 4.74]], 'the shared point is not doubled');
  assert.deepEqual(r.stops.map((s) => s.name), ['Leuven Station', 'Vismarkt', 'Tiensepoort', 'Naamsepoort', 'Gasthuisberg']);
  assert.deepEqual(r.stops[0], { id: 'de-lijn_1', parentId: 'de-lijn_P1', name: 'Leuven Station', lat: 50.8812, lon: 4.7157,
    time: '2026-12-10T09:06:00.000Z', scheduled: '2026-12-10T09:04:00.000Z',
    arrival: '2026-12-10T09:06:00.000Z', departure: '2026-12-10T09:06:00.000Z',
    scheduledArrival: '2026-12-10T09:04:00.000Z', scheduledDeparture: '2026-12-10T09:04:00.000Z', realtime: true, cancelled: false });
  assert.equal(r.stops[1].arrival, '2026-12-10T09:08:00.000Z');
  assert.equal(r.stops[1].scheduledArrival, '2026-12-10T09:06:00.000Z', 'the scheduled arrival is kept beside the live one');
  // Where two legs meet: the arrival of the first leg and the departure of the second, one stop.
  assert.equal(r.stops[2].arrival, '2026-12-10T09:12:00.000Z');
  assert.equal(r.stops[2].departure, '2026-12-10T09:12:00.000Z');
  assert.equal(r.stops[2].realtime, true, 'live from the leg that arrives');
  assert.equal(r.stops[4].realtime, false);
  assert.equal(r.stops[3].cancelled, true);
  assert.equal(r.stops[4].time, '2026-12-10T09:18:00.000Z', 'the last stop has an arrival time only');
});

test('a trip uses the precision the answer states', () => {
  const one = { legs: [{ mode: 'TRAM', routeShortName: '1', from: { name: 'A', lat: 50.8812, lon: 4.7157, departure: '2026-12-10T09:00:00Z' },
    to: { name: 'B', lat: 50.883, lon: 4.72, arrival: '2026-12-10T09:05:00Z' }, legGeometry: { points: '_mlni]oof}xA_db@o~rA', precision: 7, length: 3 } }] };
  assert.deepEqual(parseTrip(one).path, [[50.8812, 4.7157], [50.883, 4.72]]);
  assert.equal(parseTrip(one).color, null, 'no colour given, none made up');
});

test('walking legs and empty answers give no route', () => {
  assert.equal(parseTrip({ legs: [{ mode: 'WALK', from: { name: 'A', lat: 1, lon: 1 }, to: { name: 'B', lat: 1, lon: 1 } }] }), null);
  assert.equal(parseTrip({}), null);
  assert.equal(parseTrip(null), null);
});

test('the stops after the tapped one are found by id, name or place', () => {
  const r = parseTrip(TRIP);
  assert.equal(stopIndex(r, { id: 'de-lijn_P1', name: 'x', lat: 0, lon: 0 }), 0, 'by the parent station');
  assert.equal(stopIndex(r, { id: 'zzz', name: 'VISMARKT', lat: 0, lon: 0 }), 1, 'by name');
  assert.equal(stopIndex(r, { id: 'zzz', name: 'zzz', lat: 50.88301, lon: 4.72001 }), 1, 'by place');
  assert.equal(stopIndex(r, { id: 'zzz', name: 'zzz', lat: 10, lon: 10 }), -1);
  // A loop line passes the same stop twice: the departure time says which.
  const loop = { stops: [{ id: 'a', name: 'A', scheduled: '2026-12-10T09:00:00.000Z' }, { id: 'b', name: 'B', scheduled: '2026-12-10T09:05:00.000Z' }, { id: 'a', name: 'A', scheduled: '2026-12-10T09:30:00.000Z' }] };
  assert.equal(stopIndex(loop, { id: 'a', name: 'A' }, '2026-12-10T09:31:00Z'), 2);
  assert.equal(stopIndex(loop, { id: 'a', name: 'A' }, '2026-12-10T09:01:00Z'), 0);
});

test('tripRoute({ fresh }) asks again, skipping both memories, and then remembers the new answer', async () => {
  const seen = [];
  const real = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async (u) => { seen.push(String(u)); n++; return new Response(JSON.stringify(TRIP), { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    const a = await tripRoute('refresh-me');
    await tripRoute('refresh-me');
    assert.equal(n, 1);
    const b = await tripRoute('refresh-me', { fresh: true });
    assert.equal(n, 2, 'a refresh is a new request');
    assert.notEqual(a, b);
    assert.equal(await tripRoute('refresh-me'), b, 'and later plain calls get the newer answer');
    assert.equal(n, 2);
  } finally { globalThis.fetch = real; }
});

test('tripRoute asks for one trip, once, and remembers it', async () => {
  const urls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => { urls.push(String(u)); return new Response(JSON.stringify(TRIP), { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    const a = await tripRoute('de-lijn:trip/1');
    const b = await tripRoute('de-lijn:trip/1');
    assert.equal(a, b);
    assert.equal(urls.length, 1);
    assert.equal(urls[0], 'https://api.transitous.org/api/v6/trip?tripId=de-lijn%3Atrip%2F1');
    globalThis.fetch = async () => new Response('{}', { status: 404 });
    await assert.rejects(tripRoute('other'), /HTTP 404/);
    globalThis.fetch = async () => new Response('{"legs":[]}', { status: 200 });
    await assert.rejects(tripRoute('empty'), /no route/);
  } finally { globalThis.fetch = real; }
});
