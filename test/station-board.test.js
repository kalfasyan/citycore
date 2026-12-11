// Station boards: departures and arrivals at one station (js/transit.js stationBoard's parts, and
// js/station-board.js boardRow), with a sample answer shaped like MOTIS's stoptimes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boardRows, boardUrl, parseIrailLiveboard, parseTransitous } from '../js/transit.js';
import { boardHtml, boardRow } from '../js/station-board.js';

const ARR = JSON.parse(readFileSync(new URL('./fixtures/transitous-arrivals.json', import.meta.url)));
const NOW = Date.parse('2026-12-11T10:00:00Z');

test('arrivals: arrival times, live delay, and where the train came from', () => {
  const rows = parseTransitous(ARR, { arrivals: true });
  assert.equal(rows.length, 3);
  const ic = rows[0].dep;
  assert.equal(ic.scheduled, '2026-12-11T10:09:00.000Z');
  assert.equal(ic.expected, '2026-12-11T10:12:00.000Z');
  assert.equal(ic.delay_min, 3);
  assert.equal(ic.headsign, 'Brussel-Zuid');
  assert.equal(ic.mode, 'rail');
  assert.equal(ic.track, '3');
  // As departures, the same answer reads the departure times and the headsign.
  const dep = parseTransitous(ARR)[0].dep;
  assert.equal(dep.scheduled, '2026-12-11T10:11:00.000Z');
  assert.equal(dep.headsign, 'Genk');
});

test('a board lists each ride once, soonest first', () => {
  const rows = boardRows(parseTransitous(ARR, { arrivals: true }), { now: NOW });
  assert.deepEqual(rows.map((d) => d.tripId), ['nmbs_s_2', 'nmbs_ic_1']);
  assert.equal(boardRows(parseTransitous(ARR, { arrivals: true }), { now: Date.parse('2026-12-11T11:00:00Z') }).length, 0, 'gone rides are left out');
});

test('the board request: trains only near a station, arrivals looking forward', () => {
  const dep = new URL(boardUrl({ lat: 50.8815, lon: 4.7155, rail: true }));
  assert.equal(dep.pathname, '/api/v6/stoptimes');
  assert.equal(dep.searchParams.get('radius'), '250');
  assert.match(dep.searchParams.get('mode'), /^RAIL,.*REGIONAL_RAIL/);
  assert.equal(dep.searchParams.get('arriveBy'), null);
  const arr = new URL(boardUrl({ lat: 50.8815, lon: 4.7155, arrivals: true }));
  assert.equal(arr.searchParams.get('arriveBy'), 'true');
  assert.equal(arr.searchParams.get('direction'), 'LATER');
  assert.equal(arr.searchParams.get('mode'), null, 'a bus stop: every mode');
  assert.equal(arr.searchParams.get('radius'), '60');
});

test('iRail arrivals are read from arrivals.arrival', () => {
  const j = { arrivals: { number: '1', arrival: [{ time: String(NOW / 1000 + 600), delay: '120', station: 'Antwerpen-Centraal', platform: '4', canceled: '0', vehicle: 'BE.NMBS.IC2134', vehicleinfo: { shortname: 'IC 2134' } }] } };
  const [r] = parseIrailLiveboard(j, { id: 'x', name: 'Leuven', lat: 0, lon: 0 }, { arrivals: true });
  assert.equal(r.dep.headsign, 'Antwerpen-Centraal');
  assert.equal(r.dep.delay_min, 2);
  assert.equal(parseIrailLiveboard(j, { id: 'x', name: 'Leuven', lat: 0, lon: 0 }).length, 0, 'not a departures answer');
});

test('a board row: from where on arrivals, a button when the ride can be followed', () => {
  const [ic] = boardRows(parseTransitous(ARR, { arrivals: true }), { now: NOW }).slice(1);
  const row = boardRow(ic, { arrivals: true, now: NOW });
  assert.match(row, /data-trip="nmbs_ic_1"/);
  assert.match(row, /board\.from/); // untranslated key in Node
  assert.match(row, /\+3′/);
  assert.doesNotMatch(boardRow({ mode: 'bus', line: '<9>', headsign: 'x', scheduled: '2099-01-01T00:00:00Z' }), /data-trip|<9>/);
  assert.match(boardHtml({ lat: 1, lon: 2, name: 'A & B', rail: true }), /data-rail="1"[\s\S]*data-sb="arr"/);
});
