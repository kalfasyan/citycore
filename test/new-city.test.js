// The new-city scaffold (scripts/new-city.mjs): look-up parsing and the written file, offline,
// with canned Nominatim / Overpass / Open-Meteo answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { lookupCity, renderCityFile, renderDataNotes, pickBoundary, pickLandmarks, zoomFor } from '../lib/new-city.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { validateCity } from '../lib/validate-city.js';

const json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'content-type': 'application/json' } });
const NOMINATIM = [
  { osm_type: 'node', osm_id: 1, category: 'place', type: 'city', name: 'Porto', lat: '41.15', lon: '-8.61', boundingbox: ['41.1', '41.2', '-8.7', '-8.5'], display_name: 'Porto' },
  { osm_type: 'relation', osm_id: 3372453, category: 'boundary', type: 'administrative', name: 'Porto', lat: '41.1494512', lon: '-8.6107884', boundingbox: ['41.1383507', '41.1859353', '-8.6912947', '-8.5526134'], display_name: 'Porto, Portugal' },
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
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    asked.push(new URL(u).host);
    if (u.includes('nominatim')) return json(NOMINATIM);
    if (u.includes('open-meteo')) return json({ timezone: 'Europe/Lisbon' });
    const q = decodeURIComponent(String(opts.body));
    if (q.includes('out tags bb center')) return json({ elements: [{ type: 'relation', id: 3372453, bounds: { minlat: 41.138, minlon: -8.691, maxlat: 41.186, maxlon: -8.553 }, center: { lat: 41.16, lon: -8.62 }, tags: { boundary: 'administrative', admin_level: '7', name: 'Porto' } }] });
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
