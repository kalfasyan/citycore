// The city file and the global core fit together, and the locales are complete.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CITY, SOURCES, OVERLAYS, PLACES, STRATA, BASEMAPS, lookupLink } from '../js/config.js';
import { pickLanguage } from '../js/i18n.js';

// Leuven-only checks run when the selected city is leuven (the default); other cities skip them.
const LEUVEN_ONLY = { skip: CITY.id !== 'leuven' && 'Leuven-only: run with the default city' };

test('the city profile has what the core needs', () => {
  for (const k of ['id', 'name', 'center', 'zoom', 'bounds', 'osmArea', 'timezone', 'geocoder', 'languages']) assert.ok(CITY[k] != null, `CITY.${k}`);
  const [[s, w], [n, e]] = CITY.bounds;
  assert.ok(s < n && w < e, 'bounds are [[south, west], [north, east]]');
  assert.ok(CITY.center[0] > s && CITY.center[0] < n && CITY.center[1] > w && CITY.center[1] < e, 'center inside bounds');
  assert.ok(CITY.languages.includes('en'), 'English is offered: it is the fallback for every locale');
});

test('every layer, base map and place names a known source and stratum', () => {
  const strata = new Set(STRATA.map((s) => s.id));
  for (const o of OVERLAYS) {
    assert.ok(SOURCES[o.source], `${o.id}: source ${o.source}`);
    assert.ok(strata.has(o.group), `${o.id}: stratum ${o.group}`);
  }
  for (const b of BASEMAPS) assert.ok(SOURCES[b.source], `${b.id}: source ${b.source}`);
  for (const p of PLACES.filter((p) => p.source)) assert.ok(SOURCES[p.source], `${p.id}: source ${p.source}`);
  assert.equal(new Set(OVERLAYS.map((o) => o.id)).size, OVERLAYS.length, 'overlay ids are unique');
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length, 'place ids are unique');
});

test('city place extras are merged in place', LEUVEN_ONLY, () => {
  const ids = PLACES.map((p) => p.id);
  assert.equal(ids[ids.indexOf('waste_basket') + 1], 'recycling_park');
  assert.match(PLACES.find((p) => p.id === 'pharmacy').note, /apotheek/);
});

test('lookup links fall back to the city default', LEUVEN_ONLY, () => {
  assert.match(lookupLink('dov', 50.88, 4.7).href, /dov\.vlaanderen/);
  assert.match(lookupLink('osm', 50.88, 4.7).href, /openstreetmap/);
  assert.ok(lookupLink('no-such-source', 50.88, 4.7).href.startsWith('https://'));
});

test('every locale has every English key, and every city language has a locale', () => {
  const dir = new URL('../locales/', import.meta.url);
  const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  const en = read('en.json');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const d = read(f);
    assert.deepEqual(Object.keys(en).filter((k) => !(k in d)), [], `${f} is missing keys`);
  }
  for (const code of CITY.languages) assert.ok(readdirSync(dir).includes(`${code}.json`), `locales/${code}.json`);
});

test('the language is picked from the URL, then the last pick, then the city default', () => {
  const av = ['en', 'nl'];
  assert.equal(pickLanguage(av, { url: 'https://x/?lang=nl', stored: 'en' }), 'nl');
  assert.equal(pickLanguage(av, { url: 'https://x/', stored: 'nl' }), 'nl');
  assert.equal(pickLanguage(av, { url: 'https://x/', stored: null }), 'en');
  assert.equal(pickLanguage(av, { url: 'https://x/?lang=xx', stored: 'de' }), 'en');
  assert.equal(pickLanguage(['nl', 'en'], { url: 'https://x/', stored: null }), 'nl');
});

test('Leuven covers Herent, Korbeek-Lo and Linden too', LEUVEN_ONLY, async () => {
  const { CITY_REL, CITY_AREAS } = await import('../js/data.js');
  assert.deepEqual(CITY_AREAS.map((a) => a.name), ['Leuven', 'Herent', 'Korbeek-Lo', 'Linden']);
  // One Overpass union, so every city-wide query (places, shops, streets, the walking graph) takes in all four.
  assert.match(CITY_REL, /^\(.*;\)$/);
  // An area with a relation id is asked by id (exact); the others by name and admin_level.
  for (const a of CITY_AREAS) assert.ok(CITY_REL.includes(a.relation ? `rel(${a.relation})` : `["admin_level"="${a.adminLevel}"]["name"="${a.name}"]`), a.name);
  assert.ok(CITY_REL.includes('rel(196311)'), 'Leuven itself by its relation id');
  // The extra areas are looked up inside the map's pan box, so a namesake elsewhere never matches.
  assert.ok(CITY_REL.includes(`["name"="Linden"](${CITY.maxBounds.flat().join(',')})`));
});

