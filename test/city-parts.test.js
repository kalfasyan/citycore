// A city put together from the shared names, its region packs and its own file (lib/city-parts.js), and the
// packs themselves (regions/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CITY_PARTS, resolveCity } from '../lib/city-parts.js';
import { GLOBAL_NAMES } from '../lib/global-names.js';
import { importName, listRegions, loadRegions } from '../lib/regions.js';
import { listCities } from '../lib/validate-city.js';

const region = {
  REGION: { id: 'xx-north', country: 'XX' },
  SOURCES: { a: { title: 'A' }, b: { title: 'B', via: 'saved in data/{id}/' } },
  OVERLAYS: [{ id: 'flood', source: 'a', explain: 'Rivers.' }, { id: 'heights', source: 'b', file: 'data/{id}.json' }, { id: 'noise', source: 'a' }],
  GLOSSARY: { sea: 'the sea', bos: 'forest' }, TRANSIT: { providers: ['x'] },
  TRANSLATIONS: { nl: { Flood: 'Overstroming' }, de: { Flood: 'Flut' } },
  PLACE_EXTRAS: { add: [], patch: { pharmacy: { note: 'n', link: 'l' } } },
};
const CITY = { id: 'town', languages: ['en', 'nl'] };

test('a city gets its region\'s parts, with its own id filled in', () => {
  const c = resolveCity({ CITY, REGIONS: [region] });
  assert.deepEqual(c.OVERLAYS.map((o) => o.id), ['flood', 'heights', 'noise']);
  assert.equal(c.OVERLAYS[1].file, 'data/town.json');
  assert.equal(c.SOURCES.b.via, 'saved in data/town/');
  assert.equal(region.OVERLAYS[1].file, 'data/{id}.json', 'the pack itself is not changed: other cities use it');
  assert.deepEqual(c.TRANSIT, { providers: ['x'] });
  assert.ok(!('de' in c.TRANSLATIONS), 'a language the city does not offer stays out');
});

test('the city changes a field, adds a layer where it wants, and leaves one out', () => {
  const c = resolveCity({
    CITY, REGIONS: [region], WITHOUT: ['heights'], GLOSSARY: { sea: 'the tidal river' }, TRANSIT: null,
    OVERLAYS: [{ id: 'flood', explain: 'The Dijle.' }, { id: 'parking', source: 'c', after: 'flood' }, { id: 'lez', source: 'c' }],
    PLACE_EXTRAS: { add: [{ id: 'k' }], patch: { pharmacy: { note: 'mine' } } },
  });
  assert.deepEqual(c.OVERLAYS, [{ id: 'flood', source: 'a', explain: 'The Dijle.' }, { id: 'parking', source: 'c' }, { id: 'noise', source: 'a' }, { id: 'lez', source: 'c' }]);
  assert.deepEqual(Object.keys(c.SOURCES), ['a'], 'the publisher only the left-out layer used goes too');
  assert.deepEqual(c.GLOSSARY, { sea: 'the tidal river', bos: 'forest' });
  assert.equal(c.TRANSIT, null, 'null is an answer: the city turns it off');
  assert.deepEqual(c.PLACE_EXTRAS, { add: [{ id: 'k' }], patch: { pharmacy: { note: 'mine', link: 'l' } } });
});

test('a city file needs no more than CITY; the shared names come in its languages, and its own win', () => {
  const c = resolveCity({ CITY, TRANSLATIONS: { nl: { Parks: 'Groen' } } });
  assert.equal(c.TRANSLATIONS.nl.Parks, 'Groen');
  assert.equal(c.TRANSLATIONS.nl.Pharmacies, GLOBAL_NAMES.nl.Pharmacies);
  assert.deepEqual([c.OVERLAYS, c.SOURCES, c.HOUSING, c.TRANSIT.providers], [[], {}, null, ['transitous']]);
});

test('a mistake in a city file reaches the check instead of being merged away', () => {
  assert.deepEqual(resolveCity({ CITY, OVERLAYS: [{ id: 'a' }, { id: 'a' }] }).OVERLAYS.length, 2);
  assert.equal(resolveCity({ CITY, REGIONS: [region], OVERLAYS: 'nope' }).OVERLAYS, 'nope');
  assert.equal(resolveCity({ CITY, TRANSLATIONS: { nl: 'nope' } }).TRANSLATIONS.nl, 'nope');
});

for (const pack of await loadRegions()) {
  const { REGION: r } = pack;
  test(`regions/${r?.id}.js is a whole pack`, async () => {
    assert.ok(listRegions().includes(r.id), 'REGION.id is the file name');
    assert.match(r.country, /^[A-Z]{2}$/);
    for (const c of r.codes || []) assert.ok(c.startsWith(`${r.country}-`), `${c} is a region of ${r.country}`);
    for (const k of Object.keys(pack)) assert.ok(k === 'REGION' || CITY_PARTS.includes(k), `${k} is a part`);
    const notes = new URL(`../regions/${r.id}.md`, import.meta.url);
    assert.ok(existsSync(notes), 'its sources and checks are written down');
    const md = readFileSync(notes, 'utf8');
    for (const o of (pack.OVERLAYS || []).filter((x) => x.kind === 'wms')) assert.ok(md.includes(o.layer), `${o.layer} is in regions/${r.id}.md`);
    for (const x of [...(pack.OVERLAYS || []), ...(pack.BASEMAPS || [])]) assert.ok(pack.SOURCES[x.source], `${x.id}: its publisher ${x.source} is in the pack`);
    for (const id of Object.keys(r.saved || {})) assert.ok(pack.OVERLAYS.some((o) => o.id === id), `saved: ${id} is a layer`);
    // Every city of the region shows these texts: they name none of them.
    const names = [];
    for (const id of listCities()) names.push((await import(`../cities/${id}/city.js`)).CITY.name);
    const said = JSON.stringify((pack.OVERLAYS || []).map(({ name, explain, legend, none }) => [name, explain, legend, none]));
    assert.deepEqual(names.filter((n) => said.includes(n)), [], 'say it in the city file: OVERLAYS = [{ id, explain }]');
  });
}

test('a pack is imported under a plain name', () => {
  assert.equal(importName('be-flanders'), 'flanders');
  assert.equal(importName('es-castilla-la-mancha'), 'castillaLaMancha');
  assert.equal(importName('pt'), 'pt');
});
