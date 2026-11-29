// Street names for the search box (js/streets.js) and their saved copy (loadStreets in js/data.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStreets, streetIndex, matchStreets, hasNumber, normStreet, simplify, shortPlace } from '../js/streets.js';
import { setSnapshots, loadStreets, snapshotUrl } from '../js/data.js';

const way = (id, name, pts, tags = {}) => ({ type: 'way', id, tags: { highway: 'residential', name, ...tags }, geometry: pts.map(([lat, lon]) => ({ lat, lon })) });
const place = (name, lat, lon, kind = 'suburb') => ({ type: 'node', id: lat * 1e6, lat, lon, tags: { place: kind, name } });

const ELEMENTS = [
  place('Centrum', 50.879, 4.701), place('Heverlee', 50.863, 4.695), place('Wilsele', 50.912, 4.701, 'village'),
  // Naamsestraat in two pieces that touch: one street.
  way(10, 'Naamsestraat', [[50.8780, 4.7000], [50.8760, 4.7005]]),
  way(11, 'Naamsestraat', [[50.8760, 4.7005], [50.8740, 4.7010]]),
  // Two Kerkstraats, kilometres apart: two streets, told apart by their village.
  way(20, 'Kerkstraat', [[50.8630, 4.6950], [50.8635, 4.6960]]),
  way(21, 'Kerkstraat', [[50.9120, 4.7010], [50.9125, 4.7020]]),
  way(30, 'Rue de l’Église', [[50.879, 4.702], [50.8792, 4.7025]], { 'name:nl': 'Kerkweg' }),
  way(40, 'Bondgenotenlaan', [[50.8800, 4.7050], [50.8790, 4.7020]]),
  way(50, 'Stationsstraat', [[50.881, 4.71], [50.882, 4.711]]),
  // Not streets a visitor looks for.
  way(60, 'Perron 3', [[50.881, 4.716], [50.8811, 4.7161]], { highway: 'platform' }),
  { type: 'way', id: 70, tags: { highway: 'residential' }, geometry: [{ lat: 50.88, lon: 4.7 }, { lat: 50.881, lon: 4.7 }] },
];
const STREETS = buildStreets(ELEMENTS, { langs: ['en', 'nl'] });
const IDX = streetIndex(STREETS);

test('ways of one name join into one street; far apart they stay apart', () => {
  const naamse = STREETS.filter((s) => s.name === 'Naamsestraat');
  assert.equal(naamse.length, 1);
  assert.equal(naamse[0].lines.length, 2);
  assert.equal(naamse[0].osm, 'way/10');
  assert.equal(naamse[0].area, 'Centrum');
  const kerk = STREETS.filter((s) => s.name === 'Kerkstraat');
  assert.deepEqual(kerk.map((s) => s.area).sort(), ['Heverlee', 'Wilsele']);
});

test('platforms and unnamed ways are left out; names in the city languages are kept as alternatives', () => {
  assert.ok(!STREETS.some((s) => s.name === 'Perron 3'));
  assert.equal(STREETS.length, 6);
  assert.deepEqual(STREETS.find((s) => s.name === 'Rue de l’Église').alt, ['Kerkweg']);
});

test('the point a street goes to lies on the street', () => {
  for (const s of STREETS) assert.ok(s.lines.flat().some(([la, lo]) => la === s.lat && lo === s.lon), s.name);
});

test('typing part of a name finds the street, with accents and case ignored', () => {
  assert.equal(matchStreets(IDX, 'naamse')[0].name, 'Naamsestraat');
  assert.equal(matchStreets(IDX, 'BONDGEN')[0].name, 'Bondgenotenlaan');
  assert.equal(matchStreets(IDX, 'rue de l eglise')[0].name, 'Rue de l’Église');
  assert.equal(matchStreets(IDX, 'eglise')[0].name, 'Rue de l’Église');
  assert.equal(matchStreets(IDX, 'kerkweg')[0].name, 'Rue de l’Église');
  // Inside a joined word.
  assert.equal(matchStreets(IDX, 'genoten')[0].name, 'Bondgenotenlaan');
  assert.equal(matchStreets(IDX, 'kerkstraat').length, 2);
});

test('a house number does not stop the street from matching', () => {
  assert.equal(matchStreets(IDX, 'Naamsestraat 96')[0].name, 'Naamsestraat');
  assert.equal(matchStreets(IDX, '12 Stationsstraat')[0].name, 'Stationsstraat');
});

test('too short or unknown text finds no street', () => {
  assert.deepEqual(matchStreets(IDX, 'na'), []);
  assert.deepEqual(matchStreets(IDX, 'toilet'), []);
  assert.deepEqual(matchStreets([], 'naamse'), []);
});

test('the exact name ranks first', () => {
  const idx = streetIndex([{ name: 'Parkstraat' }, { name: 'Park' }, { name: 'Parklaan' }]);
  assert.deepEqual(matchStreets(idx, 'park').map((s) => s.name), ['Park', 'Parklaan', 'Parkstraat']);
});

test('a house number makes it an address', () => {
  assert.ok(hasNumber('Naamsestraat 96'));
  assert.ok(hasNumber('12b rue X'));
  assert.ok(hasNumber('Naamsestraat 96, Leuven'));
  assert.ok(!hasNumber('Naamsestraat'));
  assert.ok(!hasNumber('Sentinel2'));
});

test('normStreet and simplify', () => {
  assert.equal(normStreet('Rue de l’Église'), 'rue de l eglise');
  assert.equal(normStreet('Straße'), 'strasse');
  const line = [[50, 4], [50.00001, 4.0005], [50, 4.001]];
  assert.equal(simplify(line).length, 2); // ~1 m off the straight line
  assert.equal(simplify([[50, 4], [50.001, 4.0005], [50, 4.001]]).length, 3); // ~110 m off
});

test('Nominatim results are shortened to street and district', () => {
  assert.deepEqual(shortPlace({ name: '', display_name: 'x', address: { road: 'Kerkstraat', house_number: '5', suburb: 'Heverlee', city: 'Leuven' } }),
    { title: 'Kerkstraat 5', sub: 'Heverlee' });
  assert.deepEqual(shortPlace({ name: 'Stadhuis', address: { road: 'Grote Markt', house_number: '9', city: 'Leuven' } }),
    { title: 'Stadhuis', sub: 'Grote Markt 9, Leuven' });
  assert.deepEqual(shortPlace({ display_name: 'Abdij, Heverlee, Leuven, Vlaams-Brabant, België' }), { title: 'Abdij', sub: 'Heverlee, Leuven' });
});

test('the street list comes from the saved copy only, never from Overpass', async () => {
  globalThis.location = { href: 'https://example.org/map/' };
  const realFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    return String(url).endsWith(snapshotUrl('streets'))
      ? new Response(JSON.stringify({ fetched: new Date().toISOString(), data: STREETS }), { status: 200 })
      : new Response('no', { status: 404 });
  };
  setSnapshots(true);
  try {
    const a = await loadStreets();
    const b = await loadStreets();
    assert.equal(a.length, STREETS.length);
    assert.equal(a, b);
    assert.equal(asked.length, 1);
    assert.ok(!asked.some((u) => u.includes('interpreter')));
  } finally {
    globalThis.fetch = realFetch;
    setSnapshots(false);
  }
});
