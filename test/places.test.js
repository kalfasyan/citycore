import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, CITY } from '../js/config.js';
import { tagFilter, hasTag, matchesPlace, placeSelectors, recyclingTakes, pickTags, isRecyclingPark, bundledPoints } from '../js/data.js';

// Leuven-only checks run when the selected city is leuven (the default); other cities skip them.
const LEUVEN_ONLY = { skip: CITY.id !== 'leuven' && 'Leuven-only: run with the default city' };
const kind = (id) => PLACES.find((p) => p.id === id);

test('tag filters: equals, not equals, bare key, and several at once', () => {
  assert.equal(tagFilter('amenity=recycling;recycling:glass=yes'), '["amenity"="recycling"]["recycling:glass"="yes"]');
  assert.equal(tagFilter('rcn_ref'), '["rcn_ref"]');
  assert.equal(tagFilter('access!=private'), '["access"!="private"]');
  assert.ok(hasTag({ amenity: 'recycling', 'recycling:glass': 'yes' }, 'amenity=recycling;recycling:glass=yes'));
  assert.ok(!hasTag({ amenity: 'recycling' }, 'amenity=recycling;recycling:glass=yes'));
  assert.ok(hasTag({ access: 'yes' }, 'access!=private'));
});

test('glass banks and clothes containers are told apart', () => {
  const glass = { amenity: 'recycling', recycling_type: 'container', 'recycling:glass_bottles': 'yes' };
  const clothes = { amenity: 'recycling', recycling_type: 'container', 'recycling:clothes': 'yes', 'recycling:shoes': 'yes' };
  assert.ok(matchesPlace(glass, kind('glass')) && !matchesPlace(glass, kind('clothes')));
  assert.ok(matchesPlace(clothes, kind('clothes')) && !matchesPlace(clothes, kind('glass')));
  assert.ok(matchesPlace(glass, kind('recycling')) && matchesPlace(clothes, kind('recycling')));
  assert.equal(placeSelectors(kind('glass')).length, 2);
});

test('metro and premetro stations are not train stations', () => {
  // Tags as OpenStreetMap has them (checked 2026-12-15): Thessaloniki's railway station, one of its metro
  // stations and one of Antwerp's premetro stations.
  const train = { railway: 'station', public_transport: 'station', train: 'yes' };
  const metro = { railway: 'station', public_transport: 'station', station: 'subway', subway: 'yes' };
  const premetro = { railway: 'station', public_transport: 'station', station: 'subway', tram: 'yes' };
  const lightRail = { railway: 'station', station: 'light_rail' };
  assert.ok(matchesPlace(train, kind('station')) && !matchesPlace(train, kind('metro')));
  for (const t of [metro, premetro, lightRail]) assert.ok(matchesPlace(t, kind('metro')) && !matchesPlace(t, kind('station')));
  // A funicular stop (OpenStreetMap node 4447955596, checked 2026-12-25) is neither.
  const funicular = { railway: 'station', public_transport: 'station', station: 'funicular' };
  assert.ok(!matchesPlace(funicular, kind('station')) && !matchesPlace(funicular, kind('metro')));
});

test('no saved copy files a metro station under train stations', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const root = new URL('../data/osm/', import.meta.url);
  for (const id of await readdir(root)) {
    const snap = JSON.parse(await readFile(new URL(`${id}/places.json`, root), 'utf8'));
    // "Metro del Vallès" is the name of a commuter railway (FGC): its stations are train stations.
    const bad = (snap.data.station || []).filter((p) => /metro(?! del vallès)|de lijn/i.test(`${p.tags?.operator} ${p.tags?.network}`));
    assert.deepEqual(bad.map((p) => p.name), [], `${id}: metro stations filed as train stations`);
  }
});

test('what a recycling point takes, in plain words', () => {
  assert.deepEqual(recyclingTakes({ 'recycling:glass': 'yes', 'recycling:glass_bottles': 'yes', 'recycling:clothes': 'yes', 'recycling:paper': 'no' }), ['glass bottles and jars', 'clothes']);
  assert.equal(pickTags({ amenity: 'recycling' }).takes, 'not recorded on OpenStreetMap');
  assert.equal(pickTags({ amenity: 'charging_station', 'socket:type2': '2', 'socket:chademo': 'no' }).plugs, 'Type 2 ×2');
});

test('the three Leuven recycling parks are bundled and keep OSM duplicates out of the container layers', LEUVEN_ONLY, () => {
  const parks = bundledPoints(kind('recycling_park'));
  assert.equal(parks.length, 3);
  for (const p of parks) assert.ok(p.tags.address && p.tags.open && p.link.href.startsWith('https://www.ecowerf.be/'));
  // The Kessel-Lo park is on OpenStreetMap with glass and clothes tags.
  assert.ok(isRecyclingPark({ amenity: 'recycling', recycling_type: 'centre', 'recycling:glass': 'yes' }, { lat: 50.88557, lon: 4.74428, osm: 'way/138601716' }));
  // A street glass bank tagged "centre" by mistake, far from any park, stays in.
  assert.ok(!isRecyclingPark({ amenity: 'recycling', recycling_type: 'centre', 'recycling:glass_bottles': 'yes' }, { lat: 50.8774961, lon: 4.6829671, osm: 'node/13075822971' }));
});

test('hand-kept extra points ride along with an OpenStreetMap kind', () => {
  const p = { id: 'x', tag: 'amenity=townhall', extraPoints: [{ name: 'Stadskantoor', lat: 50.88, lon: 4.71, osm: 'way/80194312', tags: { opening_hours: 'Mo-Fr 09:00-16:30' } }] };
  const pts = bundledPoints(p);
  assert.equal(pts.length, 1);
  assert.equal(pts[0].osm, 'way/80194312');
  assert.equal(pts[0].tags.opening_hours, 'Mo-Fr 09:00-16:30');
  assert.deepEqual(bundledPoints({ id: 'x', tag: 'amenity=townhall' }), []);
});

test('the Leuven Stadskantoor is kept by hand on the town hall kind until OpenStreetMap tags it', LEUVEN_ONLY, () => {
  const extra = bundledPoints(kind('townhall'));
  assert.equal(extra.length, 1);
  assert.equal(extra[0].name, 'Stadskantoor');
  assert.equal(extra[0].osm, 'way/80194312');
  assert.ok(extra[0].tags.opening_hours);
});

test('public toilets leave out private ones and those with no access', () => {
  const toilets = kind('toilets');
  assert.ok(matchesPlace({ amenity: 'toilets' }, toilets));
  assert.ok(matchesPlace({ amenity: 'toilets', access: 'yes' }, toilets));
  assert.ok(matchesPlace({ amenity: 'toilets', access: 'customers' }, toilets));
  assert.ok(!matchesPlace({ amenity: 'toilets', access: 'private' }, toilets));
  assert.ok(!matchesPlace({ amenity: 'toilets', access: 'no' }, toilets));
});

test('the saved toilets have no private ones', LEUVEN_ONLY, async () => {
  const { readFile } = await import('node:fs/promises');
  const snap = JSON.parse(await readFile(new URL('../data/osm/leuven/places.json', import.meta.url), 'utf8'));
  const bad = snap.data.toilets.filter((p) => ['private', 'no'].includes(p.tags?.access));
  assert.deepEqual(bad, []);
});
