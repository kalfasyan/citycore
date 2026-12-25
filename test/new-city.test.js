// The new-city scaffold (scripts/new-city.mjs): look-up parsing and the written file, offline,
// with canned Nominatim / Overpass / Open-Meteo answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { boxKm, lookupCity, lookupRelation, renderCityFile, renderDataNotes, pickBoundary, pickLandmarks, zoomFor } from '../lib/new-city.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { validateCity } from '../lib/validate-city.js';
import { countryInfo } from '../lib/countries.js';
import { loadRegions, regionsFor } from '../lib/regions.js';

const json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'content-type': 'application/json' } });
const NOMINATIM = [
  { osm_type: 'node', osm_id: 1, category: 'place', type: 'city', name: 'Porto', lat: '41.15', lon: '-8.61', boundingbox: ['41.1', '41.2', '-8.7', '-8.5'], display_name: 'Porto' },
  { osm_type: 'relation', osm_id: 3372453, category: 'boundary', type: 'administrative', name: 'Porto', lat: '41.1494512', lon: '-8.6107884', boundingbox: ['41.1383507', '41.1859353', '-8.6912947', '-8.5526134'], display_name: 'Porto, Portugal',
    addresstype: 'city', importance: 0.68, extratags: { admin_level: '7' }, namedetails: { name: 'Porto' }, address: { city: 'Porto', state: 'Porto', 'ISO3166-2-lvl6': 'PT-13' } },
];
const LANDMARKS = [
  { type: 'node', id: 5, lat: 41.14955, lon: -8.61057, tags: { amenity: 'townhall', name: 'Câmara Municipal do Porto' } },
  { type: 'node', id: 6, lat: 41.14566, lon: -8.61054, tags: { railway: 'station', name: 'São Bento', wikidata: 'Q1' } },
  { type: 'node', id: 7, lat: 41.15002, lon: -8.6006, tags: { railway: 'station', name: 'Campanhã', wikidata: 'Q2' } },
  { type: 'way', id: 8, center: { lat: 41.14576, lon: -8.61468 }, tags: { tourism: 'attraction', name: 'Torre dos Clérigos', wikidata: 'Q3' } },
  { type: 'way', id: 9, center: { lat: 41.15816, lon: -8.6293 }, tags: { leisure: 'park', name: 'Jardins do Palácio de Cristal', wikidata: 'Q4' } },
  { type: 'node', id: 10, lat: 41.1, lon: -8.6, tags: { tourism: 'attraction', name: 'No wikidata' } },
];

test('the municipality is the administrative boundary relation, not the place node', () => {
  assert.equal(pickBoundary(NOMINATIM, 'Porto').osm_id, 3372453);
  assert.equal(pickBoundary([NOMINATIM[0]], 'Porto'), null);
});

test('landmarks: one town hall, one station, then famous places', () => {
  const l = pickLandmarks(LANDMARKS);
  assert.deepEqual(l.map((p) => p.name), ['🏛️ Câmara Municipal do Porto', '🚆 Campanhã', '📍 Torre dos Clérigos', '🌳 Jardins do Palácio de Cristal']);
});

test('zoom follows the size of the box', () => {
  assert.equal(zoomFor([[41.13, -8.7], [41.19, -8.55]]), 13);
  assert.equal(zoomFor([[40.4, -3.9], [40.7, -3.5]]), 12);
});

test('look-up, file and check: a scaffolded city passes the city check', async () => {
  const realFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    asked.push(new URL(u).host);
    if (u.includes('nominatim')) return json(NOMINATIM);
    if (u.includes('open-meteo')) return json({ timezone: 'Europe/Lisbon' });
    return json({ elements: LANDMARKS });
  };
  const id = 'zz-porto-test';
  const root = mkdtempSync(join(tmpdir(), 'citycore-'));
  const dir = new URL(`file://${root}/${id}/`);
  try {
    const { profile, notes } = await lookupCity({ name: 'Porto', country: 'PT' });
    assert.deepEqual(profile.bounds, [[41.13, -8.7], [41.19, -8.55]]);
    assert.deepEqual(profile.osmArea, { name: 'Porto', adminLevel: 7, relation: 3372453 });
    assert.equal(profile.timezone, 'Europe/Lisbon');
    assert.ok(notes.some((n) => n.includes('relation 3372453')));
    assert.ok(asked.every((h) => ['nominatim.openstreetmap.org', 'overpass-api.de', 'api.open-meteo.com'].includes(h)));

    const p = { id, name: 'Porto', country: 'PT', locales: ['en', 'nl'], ...profile };
    const file = renderCityFile(readFileSync(new URL('../cities/_template/city.js', import.meta.url), 'utf8'), p);
    assert.ok(!file.includes('TODO(new-city)'), 'everything was found, so nothing is left to do');
    assert.match(file, /relation: 3372453/);
    assert.match(file, /viewbox: \[-8\.7, 41\.19, -8\.55, 41\.13\]/);
    assert.match(file, /add 'pt' once locales\/pt\.json exists/);
    mkdirSync(dir, { recursive: true });
    writeFileSync(new URL('city.js', dir), file);
    writeFileSync(new URL('DATA.md', dir), renderDataNotes(readFileSync(new URL('../cities/_template/DATA.md', import.meta.url), 'utf8'), p, notes));
    const { issues } = await validateCity(id, { citiesDir: root });
    assert.deepEqual(issues.filter((i) => i.level === 'error'), []);
  } finally {
    globalThis.fetch = realFetch;
    rmSync(root, { recursive: true, force: true });
  }
});

test('without a look-up every unknown value is marked, and the check lists each one', async () => {
  const id = 'zz-offline-test';
  const root = mkdtempSync(join(tmpdir(), 'citycore-'));
  const dir = new URL(`file://${root}/${id}/`);
  try {
    const file = renderCityFile(readFileSync(new URL('../cities/_template/city.js', import.meta.url), 'utf8'), { id, name: 'Nowhere', country: 'XX', locales: ['en'] });
    mkdirSync(dir, { recursive: true });
    writeFileSync(new URL('city.js', dir), file);
    const { issues } = await validateCity(id, { citiesDir: root });
    const unfinished = issues.filter((i) => i.problem.startsWith('unfinished'));
    assert.ok(unfinished.length >= 6, `${unfinished.length} TODO lines reported`);
    assert.ok(unfinished.some((i) => /bounds/.test(i.problem)) && unfinished.some((i) => /emergency/.test(i.problem)));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// Runs fn with fetch answered by `answer(url)`; Overpass is down (as it often is) unless answer handles it.
async function withFetch(answer, fn) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => { const a = answer(new URL(String(url))); if (a === undefined) throw new Error('down'); return json(a); };
  try { return await fn(); } finally { globalThis.fetch = real; }
}

test('Overpass is down: the boundary and the landmarks come from Nominatim', async () => {
  const kinds = { townhall: LANDMARKS[0], station: LANDMARKS[2], attraction: LANDMARKS[3], museum: null, park: LANDMARKS[4] };
  const { profile, notes } = await withFetch((u) => {
    if (u.host.includes('open-meteo')) return { timezone: 'Europe/Lisbon' };
    if (!u.host.includes('nominatim')) return undefined;
    const kind = /^\[\w+=(\w+)\]$/.exec(u.searchParams.get('q') || '')?.[1];
    if (!kind) return [NOMINATIM[0], { ...NOMINATIM[1], osm_id: 77 }]; // not 3372453: its Overpass answer is still cached
    const e = kinds[kind];
    return e ? [{ lat: String(e.lat ?? e.center.lat), lon: String(e.lon ?? e.center.lon), name: e.tags.name, namedetails: { name: e.tags.name }, extratags: { wikidata: e.tags.wikidata } }] : [];
  }, () => lookupCity({ name: 'porto', country: 'PT' }));
  assert.deepEqual(profile.osmArea, { name: 'Porto', adminLevel: 7, relation: 77 });
  assert.equal(profile.tryHere.length, 4);
  assert.ok(notes.some((n) => /through Nominatim/.test(n)));
});

const rel = (id, over) => ({ osm_type: 'relation', osm_id: id, category: 'boundary', type: 'administrative', lat: '1', lon: '1', boundingbox: ['0.9', '1.1', '0.9', '1.1'], ...over });

test('the city wins over the state, the suburb and the county of the same name, in any language', () => {
  const list = [
    rel(1, { addresstype: 'state', importance: 0.9, name: 'Munich' }), rel(2, { addresstype: 'suburb', importance: 0.95, name: 'Munich' }),
    rel(3, { addresstype: 'city', importance: 0.5, name: 'München', namedetails: { name: 'München', 'name:en': 'Munich' } }),
    rel(4, { addresstype: 'city', importance: 0.99, name: 'Somewhere else' }),
  ];
  assert.equal(pickBoundary(list, 'munich').osm_id, 3);
  assert.equal(pickBoundary([rel(5, { addresstype: 'city', name: 'São Paulo' })], 'Sao Paulo').osm_id, 5, 'accents do not matter');
});

test('a city known only as a point is found through the boundary in its address', async () => {
  const point = { osm_type: 'node', osm_id: 9, category: 'place', type: 'city', name: 'Athens', lat: '37.97', lon: '23.73', address: { municipality: 'Municipality of Athens' } };
  const { profile } = await withFetch((u) => {
    if (!u.host.includes('nominatim')) return undefined;
    const asked = u.searchParams.get('q');
    if (asked.startsWith('[')) return [];
    return asked === 'Municipality of Athens' ? [rel(10, { addresstype: 'municipality', name: 'Municipality of Athens', namedetails: { name: 'Δήμος Αθηναίων' }, extratags: { admin_level: '7' } })] : [point];
  }, () => lookupCity({ name: 'Athens', country: 'GR' }));
  assert.deepEqual(profile.osmArea, { name: 'Δήμος Αθηναίων', adminLevel: 7, relation: 10 });
  assert.deepEqual(profile.center, [37.97, 23.73], 'the point, not the middle of the area');
});

test('a box too large for one city is said, and left to narrow by hand', async () => {
  const { profile, notes } = await withFetch((u) => (u.host.includes('nominatim') ? (u.pathname === '/lookup'
    ? [rel(11, { name: 'Tokyo', boundingbox: ['20.2', '35.9', '135.8', '154.2'], extratags: { admin_level: '4' } })] : []) : undefined),
  () => lookupRelation({ relation: 11, name: 'Tokyo', country: 'JP' }));
  assert.ok(profile.huge && notes.some((n) => /too large for one city/.test(n)));
  assert.ok(Math.abs(boxKm([[0, 0], [1, 1]])[0] - 111) < 1);
  const file = renderCityFile(readFileSync(new URL('../cities/_template/city.js', import.meta.url), 'utf8'), { id: 'zz-t', country: 'JP', locales: ['en'], ...profile });
  assert.match(file, /bounds: .*TODO\(new-city\): this box is too large/);
});

test('a country without a line of its own still gets its language and time zone, never an emergency number', () => {
  assert.deepEqual(countryInfo('KE'), { lang: ['sw'], tz: 'Africa/Nairobi', known: false });
  assert.deepEqual(countryInfo('BR').lang, ['pt']);
  assert.equal(countryInfo('BR').tz, undefined, 'more than one zone: looked up by coordinates');
  assert.deepEqual(countryInfo('BE').lang, ['nl', 'fr']);
});

test('a city starts with the layers of its region, and only its region', async () => {
  const packs = await loadRegions();
  const ids = (p) => regionsFor(p, packs).map((m) => m.REGION.id);
  assert.deepEqual(ids({ country: 'GB', iso: ['GB-ENG', 'GB-MAN'] }), ['gb-england']);
  assert.deepEqual(ids({ country: 'GB', iso: ['GB-SCT'] }), []);
  assert.deepEqual(ids({ country: 'BE', iso: ['BE-WAL'] }), ['be-wallonia']);
  assert.deepEqual(ids({ country: 'BE', iso: ['BE-BRU'] }), []);
  assert.deepEqual(ids({ country: 'GB' }), [], 'region unknown: nothing is guessed');

  const id = 'zz-region-test';
  const root = mkdtempSync(join(tmpdir(), 'citycore-'));
  try {
    const p = { id, name: 'Mechelen', country: 'BE', locales: ['en', 'nl', 'fr'], center: [51.028, 4.48], bounds: [[50.99, 4.37], [51.08, 4.55]], osmArea: { name: 'Mechelen', adminLevel: 8, relation: 412864 },
      tryHere: [1, 2, 3].map((n) => ({ name: `Spot ${n}`, lat: 51.028, lon: 4.48 })), regions: regionsFor({ country: 'BE', iso: ['BE-VLG'] }, packs).map((m) => m.REGION) };
    const file = renderCityFile(readFileSync(new URL('../cities/_template/city.js', import.meta.url), 'utf8'), p);
    assert.match(file, /import \* as flanders from '..\/..\/regions\/be-flanders\.js';/);
    assert.match(file, /export const REGIONS = \[flanders\];/);
    assert.match(file, /export const WITHOUT = \['buildingheights', 'buildingage'\];/);
    mkdirSync(join(root, id));
    writeFileSync(join(root, id, 'city.js'), file.replace('../../regions/', new URL('../regions/', import.meta.url).href));
    writeFileSync(join(root, id, 'DATA.md'), 'notes');
    const { issues } = await validateCity(id, { citiesDir: root });
    assert.deepEqual(issues.filter((i) => !i.where.startsWith('data/osm/')), [], 'nothing left to do for the region layers: checked, documented, translated');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
