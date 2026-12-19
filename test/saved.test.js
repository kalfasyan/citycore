// The saved OpenStreetMap copies for one spot (lib/saved.js): when they may answer, and what they say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circleInside, savedPlaces, nearestStreet, similarStreets } from '../lib/saved.js';

// A square city of about 2.2 km (north-south) by 1.4 km, its boundary in two unstitched lines.
const boundary = [[[50, 4], [50.02, 4], [50.02, 4.02]], [[50.02, 4.02], [50, 4.02], [50, 4]]];
const CENTRE = { lat: 50.01, lon: 4.01 };
const files = {
  boundary: { fetched: '2026-01-01T00:00:00Z', data: boundary },
  places: { fetched: '2026-01-02T00:00:00Z', data: { playground: [{ lat: 50.011, lon: 4.01, name: '', osm: 'node/1', tags: { access: 'yes' } }, { lat: 50.019, lon: 4.01, name: 'Far', osm: 'node/2', tags: {} }], toilets: [] } },
  streets: { fetched: '2026-01-02T00:00:00Z', data: [{ name: '-2<->-1', lines: [[[50.0101, 4], [50.0101, 4.02]]] }, { name: 'Mill Street', lines: [[[50.0103, 4], [50.0103, 4.02]]] }, { name: 'Far Street', lines: [[[50.013, 4], [50.013, 4.02]]] }] },
};
const read = async (name) => files[name] || null;

test('a circle is whole only when it stays inside the boundary', () => {
  assert.deepEqual(circleInside(CENTRE, 500, boundary), { centre: true, whole: true });
  assert.deepEqual(circleInside(CENTRE, 900, boundary), { centre: true, whole: false }, 'reaches past the east and west sides');
  assert.deepEqual(circleInside({ lat: 50.03, lon: 4.01 }, 10, boundary), { centre: false, whole: false });
});

test('saved places: inside the radius, with the distance and the date of the copy', async () => {
  const r = await savedPlaces(CENTRE, 500, ['playground', 'toilets'], read);
  assert.equal(r.complete, true);
  assert.equal(r.fetched, '2026-01-02T00:00:00Z');
  assert.deepEqual(r.kinds.playground.map((p) => p.osm), ['node/1']);
  assert.ok(Math.abs(r.kinds.playground[0].distance_m - 111) <= 1);
  assert.deepEqual(r.kinds.toilets, []);
  assert.equal((await savedPlaces(CENTRE, 900, ['playground'], read)).complete, false);
});

test('saved places: no answer rather than a wrong one', async () => {
  assert.equal(await savedPlaces({ lat: 50.03, lon: 4.01 }, 500, ['playground'], read), null, 'outside the city');
  assert.equal(await savedPlaces(CENTRE, 500, ['playground', 'newkind'], read), null, 'a kind the copy does not have');
  assert.equal(await savedPlaces(CENTRE, 500, ['playground'], async () => null), null, 'no copy');
});

test('the nearest street skips signs mapped as streets, and stops at the limit', async () => {
  assert.equal(await nearestStreet(CENTRE, 100, read), 'Mill Street');
  assert.equal(await nearestStreet(CENTRE, 20, read), null);
  assert.equal(await nearestStreet(CENTRE, 100, async () => null), null);
});

test('a street written with a slip is still found, something else is not', async () => {
  const streets = async () => ({ data: [{ name: 'Jan Pietersstraat', area: 'North', lat: 1, lon: 2 }, { name: 'Jan Peetersstraat', area: 'South', lat: 3, lon: 4 }, { name: 'Markt', lat: 5, lon: 6 }] });
  const r = await similarStreets('jan pieterstraat 67', 3, streets);
  assert.deepEqual(r[0], { name: 'Jan Pietersstraat', area: 'North', lat: 1, lon: 2, number: '67', off: 1 });
  assert.equal(r[1].name, 'Jan Peetersstraat');
  assert.deepEqual(await similarStreets('Railway Museum', 3, streets), []);
  assert.deepEqual(await similarStreets('Mart 3', 3, streets), [], 'too short to guess');
});
