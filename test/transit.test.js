// Transit providers turn each publisher's answer into the same shape. Saved answers, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTransitous, parseIrailLiveboard, parseIrailStations, groupByStop, nearbyDepartures, PROVIDERS, MODES } from '../js/transit.js';
import { TRANSIT } from '../js/config.js';
import * as template from '../cities/_template/city.js';

// Shape of MOTIS 2 /api/v6/stoptimes (components StopTime and Place in its OpenAPI spec, v2.11.4).
const MOTIS = {
  place: { name: 'Leuven Station', lat: 50.8812, lon: 4.7157 },
  stopTimes: [
    { place: { name: 'Leuven Station', stopId: 'de-lijn_1', parentId: 'de-lijn_P1', lat: 50.8814, lon: 4.7154, departure: '2026-11-29T09:06:00Z', scheduledDeparture: '2026-11-29T09:04:00Z', track: 'B' },
      mode: 'BUS', realTime: true, headsign: 'Kessel-Lo', routeShortName: '2', routeColor: 'E30613', routeTextColor: 'FFFFFF', agencyName: 'De Lijn', tripId: 't1' },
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
    scheduled: '2026-11-29T09:04:00.000Z', expected: '2026-11-29T09:06:00.000Z', delay_min: 2, realtime: true, cancelled: false, track: 'B' });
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
