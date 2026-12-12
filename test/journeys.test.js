// Train journeys and train details (lib/journeys.js, js/transit.js, js/journeys.js), from answers saved
// from the live services on 2026-12-11 and trimmed: iRail /connections (Leuven to De Panne, one change),
// /vehicle (IC 532, first four stops), /composition (IC 532, four of its twelve units), Transitous
// /api/v6/plan (Leuven to Gent-Sint-Pieters) and /api/v1/geocode ("Gent"; the last entry was copied and
// given a rail mode, to test that a train stop wins over a bus stop of the same name).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { irailWhen, legRoute, matchStations, parseIrailConnections, parseIrailVehicle, parseMotisPlan, parseMotisStops, summariseComposition } from '../lib/journeys.js';
import { irailVehicleId, journeysUrl } from '../js/transit.js';
import { duration, journeyDetail, journeyRow, trainView } from '../js/journeys.js';

const fx = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));

test('iRail connections: legs, the change, platforms, delays and how busy', () => {
  const [j] = parseIrailConnections(fx('irail-connections.json'));
  assert.equal(j.provider, 'irail');
  assert.equal(j.dep, '2026-12-11T09:36:00.000Z');
  assert.equal(j.arr, '2026-12-11T12:08:00.000Z');
  assert.equal(j.arrDelay, 1);
  assert.equal(j.duration, 9180);
  assert.equal(j.transfers, 1);
  const [a, b] = j.legs;
  assert.equal(a.line, 'IC 532');
  assert.equal(a.vehicle, 'BE.NMBS.IC532');
  assert.equal(a.towards, 'Oostende');
  assert.deepEqual([a.from.name, a.from.platform, a.to.name, a.to.platform], ['Leuven', '2', 'Ghent-Sint-Pieters', '12']);
  assert.equal(a.stops.length, 2);
  assert.equal(a.stops[0].platform, '', 'a "?" platform is no platform');
  assert.equal(a.occupancy, 'low');
  assert.equal(b.from.platform, '8');
  assert.equal(b.from.delay, 1);
  assert.equal(a.path.length, 4, 'from, two stops, to');
});

test('Transitous plan: one ride with its live flag, path and stops', () => {
  const [j] = parseMotisPlan(fx('transitous-plan.json'));
  assert.equal(j.provider, 'transitous');
  assert.equal(j.transfers, 0);
  assert.equal(j.duration, 3540);
  const [l] = j.legs;
  assert.equal(l.line, 'IC 532', 'the display name, not just "IC"');
  assert.equal(l.mode, 'rail');
  assert.equal(l.realtime, true);
  assert.equal(l.from.delay, 0);
  assert.equal(l.stops.length, 2);
  assert.equal(l.path.length, 5);
  assert.ok(l.tripId.startsWith('20261211_'));
});

test('a train: stops with delays and platforms, and what it is like inside', () => {
  const v = parseIrailVehicle(fx('irail-vehicle.json'));
  assert.equal(v.line, 'IC 532');
  assert.deepEqual(v.stops.map((s) => s.name), ['Eupen', 'Welkenraedt', 'Verviers-Central', 'Liège-Guillemins']);
  assert.equal(v.stops[1].arrivalDelay, 1);
  assert.equal(v.stops[1].departureDelay, 2);
  assert.equal(v.stops[2].arrivalDelay, -1, 'early');
  assert.equal(v.stops[0].left, true);
  const c = summariseComposition(fx('irail-composition.json'));
  assert.equal(c.carriages, 3, 'the locomotive is not a carriage');
  assert.equal(c.seatsFirst, 58);
  assert.equal(c.bikes, 2);
  assert.equal(c.toilets, true);
  assert.equal(c.wheelchair, true);
  assert.deepEqual([c.from, c.to], ['Eupen', 'Oostende']);
  assert.equal(summariseComposition({}), null);
});

test('station search: typed names match with or without accents, trains first', () => {
  const list = [{ name: 'Liège-Guillemins' }, { name: 'Leuven' }, { name: 'Brussels-Central', alt: 'Brussel-Centraal/Bruxelles-Central' }, { name: 'Heverlee' }];
  assert.deepEqual(matchStations(list, 'liege').map((s) => s.name), ['Liège-Guillemins']);
  assert.deepEqual(matchStations(list, 'le').map((s) => s.name), ['Leuven'], 'two letters match the start of a word only');
  assert.deepEqual(matchStations(list, 'lee').map((s) => s.name), ['Heverlee'], 'three letters match inside a name too');
  assert.equal(matchStations(list, 'centraal')[0].name, 'Brussels-Central', 'by its other name');
  assert.equal(matchStations(list, '').length, 0);
  const greek = [{ name: 'Θεσσαλονίκη' }, { name: 'Αθήνα' }];
  assert.deepEqual(matchStations(greek, 'θεσσαλονικη').map((s) => s.name), ['Θεσσαλονίκη'], 'Greek, without the accent');
  assert.deepEqual(matchStations(greek, 'ΑΘΗΝΑ').map((s) => s.name), ['Αθήνα'], 'and in capitals');
  const stops = parseMotisStops(fx('transitous-geocode.json'));
  assert.equal(stops[0].rail, true);
  assert.equal(stops.filter((s) => s.name === 'Gent Poel').length, 1, 'the same stop twice is kept once');
});

test('requests: iRail in Belgian time, Transitous by stop id or position', () => {
  assert.deepEqual(irailWhen(Date.parse('2026-12-11T09:36:00Z')), { date: '111226', time: '1036' });
  assert.deepEqual(irailWhen(Date.parse('2026-07-01T09:36:00Z')), { date: '010726', time: '1136' }, 'summer time');
  const from = { provider: 'irail', id: 'BE.NMBS.008833001', name: 'Leuven', lat: 50.88, lon: 4.71 };
  const to = { provider: 'irail', id: 'BE.NMBS.008892007', name: 'Gent-Sint-Pieters', lat: 51.03, lon: 3.71 };
  const u = new URL(journeysUrl('irail', { from, to, when: Date.parse('2026-12-11T09:36:00Z'), arriveBy: true }));
  assert.equal(u.searchParams.get('from'), 'BE.NMBS.008833001');
  assert.equal(u.searchParams.get('timesel'), 'arrival');
  assert.equal(u.searchParams.get('time'), '1036');
  const m = new URL(journeysUrl('transitous', { from, to: { provider: 'transitous', id: 'be-sncb_S8892007' }, when: 0 }));
  assert.equal(m.searchParams.get('fromPlace'), '50.88,4.71');
  assert.equal(m.searchParams.get('toPlace'), 'be-sncb_S8892007');
  assert.equal(m.searchParams.get('transitModes'), 'RAIL');
});

test('a train name becomes its iRail id', () => {
  assert.equal(irailVehicleId('IC 3631'), 'BE.NMBS.IC3631');
  assert.equal(irailVehicleId('S20 6481'), 'BE.NMBS.S206481');
  assert.equal(irailVehicleId('S20', '6481'), 'BE.NMBS.S206481');
  assert.equal(irailVehicleId('S20'), '');
  assert.equal(irailVehicleId('Bus 2'), '');
});

test('the panel: a journey row, its legs, and a train', () => {
  const [j] = parseIrailConnections(fx('irail-connections.json'));
  const row = journeyRow(j, 0);
  assert.match(row, /data-j="0"/);
  assert.equal((row.match(/class="tr-badge"/g) || []).length, 2);
  assert.match(row, /trains\.change\.one/); // untranslated key in Node
  assert.match(row, /tr-occ-low/);
  const detail = journeyDetail(j, 0);
  assert.match(detail, /trains\.changeat/);
  assert.match(detail, /data-info="0:0"/);
  assert.match(detail, /data-map="0:1"/);
  const train = { ...parseIrailVehicle(fx('irail-vehicle.json')), composition: summariseComposition(fx('irail-composition.json')) };
  const view = trainView(train);
  assert.equal((view.match(/class="tr-car1"/g) || []).length, 1, 'one first-class carriage');
  assert.match(view, /tr-past/);
  assert.match(view, /data-trainmap/);
  assert.match(trainView({ ...train, composition: null }), /trains\.comp\.none/);
  assert.equal(typeof duration(9180), 'string');
});

test('a leg becomes a route the map can draw, with live times', () => {
  const [j] = parseIrailConnections(fx('irail-connections.json'));
  const r = legRoute(j.legs[1]);
  assert.equal(r.stops.length, 4);
  assert.equal(r.stops[0].departure, '2026-12-11T10:54:00.000Z', 'planned 10:53 plus 1 minute late');
  assert.equal(r.stops[0].scheduledDeparture, '2026-12-11T10:53:00.000Z');
  assert.equal(r.path.length, 4);
});
