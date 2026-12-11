// Door-to-door ways (js/get-there.js, js/transit.js doorToDoorUrl, lib/journeys.js with walks), from a
// Transitous /api/v6/plan answer saved on 2026-12-11 (a spot in Leuven's centre to Heverlee, buses only:
// walk, bus 42, a change at the station, bus 11, walk). Two of its paths were shortened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseMotisPlan } from '../lib/journeys.js';
import { doorToDoorUrl } from '../js/transit.js';
import { tripDetail, tripRow } from '../js/get-there.js';

const ANS = JSON.parse(readFileSync(new URL('./fixtures/transitous-plan-door.json', import.meta.url)));

test('the walks to and from the stops are kept, with their minutes and metres', () => {
  const [j] = parseMotisPlan(ANS, { walks: true });
  assert.deepEqual(j.legs.map((l) => l.mode), ['walk', 'bus', 'walk', 'bus', 'walk']);
  assert.equal(j.legs[0].from.name, '', 'START is no name');
  assert.equal(j.legs[0].to.name, 'Leuven Dirk Boutslaan');
  assert.deepEqual([j.legs[0].seconds, j.legs[0].metres], [240, 232]);
  assert.equal(j.legs[1].line, '42');
  assert.equal(j.legs[1].color, '#f9c5b8');
  assert.equal(j.legs[3].realtime, true);
  assert.equal(j.transfers, 1);
  assert.equal(j.walking, 1080);
  assert.equal(j.dep, '2026-12-11T10:03:00.000Z', 'leave when the first walk starts');
  // Station to station (the trains panel) the end walks are still dropped.
  assert.deepEqual(parseMotisPlan(ANS)[0].legs.map((l) => l.mode), ['bus', 'walk', 'bus']);
});

test('a row: times, the chain of walks and rides, where to board', () => {
  const [j] = parseMotisPlan(ANS, { walks: true });
  const row = tripRow(j, 0);
  assert.equal((row.match(/class="gt-walk"/g) || []).length, 3);
  assert.equal((row.match(/class="tr-badge"/g) || []).length, 2);
  assert.match(row, /background:#f9c5b8;color:#000000/);
  assert.match(row, /gt\.boardat/); // untranslated key in Node
});

test('the steps: walk there, ride, change, walk to the door named by the search', () => {
  const [j] = parseMotisPlan(ANS, { walks: true });
  const html = tripDetail(j, 0, 'Arenberg Castle');
  assert.equal((html.match(/class="tr-walk"/g) || []).length, 3);
  assert.equal((html.match(/data-follow=/g) || []).length, 2);
  assert.match(html, /gt\.walk\.end/, 'the last walk goes to the door'); // untranslated key in Node
  assert.match(html, /gt\.platform/, 'the bus platform at the station');
});

test('the request: points, modes, walking allowed, the page asked for', () => {
  const u = new URL(doorToDoorUrl({ from: { lat: 50.8795, lon: 4.7005 }, to: { lat: 50.8636, lon: 4.6838 }, when: Date.parse('2026-12-11T10:00:00Z'), modes: ['BUS', 'COACH'], cursor: 'LATER|1', lang: 'nl' }));
  assert.equal(u.searchParams.get('fromPlace'), '50.879500,4.700500');
  assert.equal(u.searchParams.get('transitModes'), 'BUS,COACH');
  assert.equal(u.searchParams.get('directModes'), 'WALK');
  assert.equal(u.searchParams.get('pageCursor'), 'LATER|1');
  assert.equal(u.searchParams.get('language'), 'nl');
});
