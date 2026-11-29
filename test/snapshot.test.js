// Saved copies of the OpenStreetMap layers (data/osm/<city>/): read first, Overpass only as a fallback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITY, BUSINESSES } from '../js/config.js';
import { setSnapshots, snapshotUrl, readSnapshot, loadBusinesses, loadPlaces, OSM_DATES, SNAPSHOT_MAX_DAYS } from '../js/data.js';

globalThis.location = { href: 'https://example.org/map/' };
const realFetch = globalThis.fetch;
// A fake network: saved copies from `files`, and a count of what went to Overpass.
function fakeNet(files) {
  const calls = { overpass: 0, snap: [] };
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.includes('/interpreter')) {
      calls.overpass++;
      return new Response(JSON.stringify({ elements: [{ type: 'node', id: 9, lat: 50.88, lon: 4.7, tags: { amenity: 'bar', name: 'Live bar' } }] }), { status: 200 });
    }
    calls.snap.push(u);
    const name = Object.keys(files).find((n) => u.endsWith(`/${snapshotUrl(n)}`));
    return name ? new Response(JSON.stringify(files[name]), { status: 200 }) : new Response('not found', { status: 404 });
  };
  return calls;
}
const days = (n) => new Date(Date.now() - n * 864e5).toISOString();
const drink = BUSINESSES.find((b) => b.id === 'biz_drink');

test('snapshot files live under data/osm/<city id>/', () => {
  assert.equal(snapshotUrl('biz_food'), `data/osm/${CITY.id}/biz_food.json`);
});

test('a fresh saved copy is used and Overpass is not asked', async () => {
  setSnapshots(true);
  const calls = fakeNet({ biz_drink: { fetched: days(3), data: [{ lat: 50.87, lon: 4.69, name: 'Saved café', tags: {}, osm: 'node/1' }] } });
  const out = await loadBusinesses(drink);
  assert.deepEqual(out.map((p) => p.name), ['Saved café']);
  assert.equal(calls.overpass, 0);
  assert.equal(calls.snap[0], `https://example.org/map/data/osm/${CITY.id}/biz_drink.json`);
  assert.equal(OSM_DATES.biz_drink.slice(0, 10), days(3).slice(0, 10));
  globalThis.fetch = realFetch;
});

test('a copy older than the limit is ignored, and Overpass is asked live', async () => {
  setSnapshots(true);
  globalThis.location = { href: 'https://old.example.org/' }; // politeFetch remembers the last host's answers
  const calls = fakeNet({ biz_drink: { fetched: days(SNAPSHOT_MAX_DAYS + 1), data: [] } });
  assert.equal(await readSnapshot('biz_drink'), null);
  const out = await loadBusinesses({ ...drink, id: 'biz_drink_old' });
  assert.deepEqual(out.map((p) => p.name), ['Live bar']);
  assert.equal(calls.overpass, 1);
  globalThis.fetch = realFetch;
});

test('saved everyday places are merged with the kinds kept in config.js', async () => {
  setSnapshots(true);
  fakeNet({ places: { fetched: days(1), data: { bench: [{ lat: 50.88, lon: 4.7, name: '', tags: {}, osm: 'node/2' }] } } });
  const out = await loadPlaces();
  assert.ok(!out.failed);
  assert.equal(out.bench.length, 1);
  globalThis.fetch = realFetch;
  setSnapshots(false);
});
