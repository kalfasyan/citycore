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
  // From the site root (js/data.js's folder, up one), so also right on a city's own page, <id>/index.html.
  assert.equal(calls.snap[0], new URL(`../data/osm/${CITY.id}/biz_drink.json`, new URL('../js/data.js', import.meta.url)).href);
  assert.equal(OSM_DATES.biz_drink.slice(0, 10), days(3).slice(0, 10));
  globalThis.fetch = realFetch;
});

test('a copy older than the limit is ignored, and Overpass is asked live', async () => {
  setSnapshots(true);
  // Another file than the test above: politeFetch keeps answers for a while, by address.
  const calls = fakeNet({ biz_drink_old: { fetched: days(SNAPSHOT_MAX_DAYS + 1), data: [] } });
  assert.equal(await readSnapshot('biz_drink_old'), null);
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

test('saved copies stay out of localStorage; live answers are still kept there', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  try {
    setSnapshots(true);
    // A copy stored by an earlier version (with `at`) is removed, and the saved file read instead.
    const old = { ...drink, id: 'biz_drink_ls' };
    fakeNet({ biz_drink_ls: { fetched: days(2), data: [{ lat: 50.87, lon: 4.69, name: 'From the file', tags: {}, osm: 'node/2' }] } });
    const before = [...store.keys()];
    const out = await loadBusinesses(old);
    assert.deepEqual(out.map((p) => p.name), ['From the file']);
    assert.deepEqual([...store.keys()], before, 'the saved copy is not written to localStorage');
    const key = [...store.keys()].find((k) => k.includes('biz_drink_ls'));
    assert.equal(key, undefined);
    // Plant an earlier version's entry for the same layer: it goes, and the file is used.
    const plantedKey = [...store.keys()][0]?.replace(/biz_drink_ls$/, 'biz_drink_ls2') || `${CITY.id}${(CITY.osmArea.also || []).length ? '+' + CITY.osmArea.also.map((a) => a.relation || a.name).join('+') : ''}.biz.v1.biz_drink_ls2`;
    store.set(plantedKey, JSON.stringify({ t: Date.now(), at: Date.now() - 864e5, d: [{ name: 'Stale copy' }] }));
    fakeNet({ biz_drink_ls2: { fetched: days(1), data: [{ lat: 50.87, lon: 4.69, name: 'Fresh file', tags: {}, osm: 'node/3' }] } });
    const out2 = await loadBusinesses({ ...drink, id: 'biz_drink_ls2' });
    assert.deepEqual(out2.map((p) => p.name), ['Fresh file']);
    assert.equal(store.has(plantedKey), false, "the earlier version's copy is removed");
    // With no saved copy, Overpass answers live and that answer is kept.
    // (An earlier test asked the same query, so the network layer may answer it from memory.)
    fakeNet({});
    const live = await loadBusinesses({ ...drink, id: 'biz_drink_ls3' });
    assert.ok(live.length >= 1);
    assert.ok([...store.keys()].some((k) => k.endsWith('.biz.v1.biz_drink_ls3')), 'the live answer is stored');
  } finally {
    delete globalThis.localStorage;
    globalThis.fetch = realFetch;
  }
});
