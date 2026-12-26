// The start map (index.html, js/start.js): its rules, its generated files and the links it must not break.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { START_CITIES, START_LAYERS } from '../js/start-cities.js';
import { anchorAt, byCountry, cityHref, countryAt, formatStart, inlandSpots, layersAt, nearestCity, parseStart, placeCountries, placeLabels } from '../lib/start-map.js';
import { outerRings, simplify } from '../lib/outline.js';
import { moduleGraph } from '../lib/preload.js';
import { loadRegions } from '../lib/regions.js';
import { pageCities, startModule } from '../scripts/brand.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const html = read('index.html');

test('js/start-cities.js lists the cities and layers of today (changed a city or a pack? run npm run brand)', async () => {
  const mods = await Promise.all(pageCities().map((id) => import(`../cities/${id}/city.js`)));
  assert.equal(read('js/start-cities.js'), startModule(mods, await loadRegions()), 'js/start-cities.js is out of date: run npm run brand');
});

test('every country with a city has its outline (new country? run npm run fetch-outlines)', () => {
  const countries = JSON.parse(read('data/start/countries.json'));
  for (const [code, cities] of Object.entries(byCountry(START_CITIES))) {
    assert.ok(countries[code]?.rings.length, `data/start/countries.json lacks ${code}: run npm run fetch-outlines`);
    assert.ok(existsSync(`${ROOT}data/start/${code}.json`), `data/start/${code}.json is missing: run npm run fetch-outlines`);
    const [[s, w], [n, e]] = countries[code].bounds;
    for (const c of cities) assert.ok(c.center[0] > s - 0.2 && c.center[0] < n + 0.2 && c.center[1] > w - 0.2 && c.center[1] < e + 0.2, `${c.id} is in the view of ${code}`);
  }
});

test('the start map loads no city: that is what makes it quick', () => {
  const files = moduleGraph(ROOT, ['js/start.js', 'js/start-spot.js']); // the second on the first tap outside a city
  for (const f of files) assert.ok(existsSync(`${ROOT}${f}`), f);
  assert.deepEqual(files.filter((f) => /^(cities|regions)\//.test(f) || ['js/config.js', 'js/city.js', 'js/net.js'].includes(f)), []);
});

test('a layer of REGION.overview exists in its pack and draws far out', async () => {
  for (const { REGION: r, OVERLAYS } of await loadRegions()) {
    for (const id of [...(r.overview?.country || []), ...(r.overview?.region || [])]) {
      const o = OVERLAYS.find((x) => x.id === id);
      assert.ok(o?.url && o.layer && !o.minZoom, `${r.id}: "${id}" must be a WMS layer of the pack without a minZoom`);
    }
  }
  assert.ok(Object.keys(START_LAYERS).length);
  // One button and one address (#l=<id>) per layer: two regions' own terrain maps cannot both be 'dtm' here.
  for (const [c, packs] of Object.entries(START_LAYERS)) {
    const ids = packs.flatMap((p) => [...p.country, ...p.region]);
    assert.equal(new Set(ids).size, ids.length, `${c}: a layer is offered by two packs`);
  }
});

test('links from before the start map still open a city', () => {
  const script = /<script id="old-links">([\s\S]*?)<\/script>/.exec(html)[1];
  const go = (search, hash) => {
    let to = null;
    vm.runInNewContext(script, { URLSearchParams, location: { search, hash, replace: (u) => { to = u; } } });
    return to;
  };
  assert.equal(go('', '#p=50.87990,4.70050&l=flood'), 'city.html#p=50.87990,4.70050&l=flood');
  assert.equal(go('?city=porto', '#p=1,2'), 'city.html?city=porto#p=1,2');
  for (const k of ['trains', 'plan', 'ab', 'sky', 'ask']) assert.equal(go(`?${k}`, ''), `city.html?${k}`);
  assert.equal(go('', '#l=flood'), 'city.html#l=flood');
  // The start map's own addresses, and a visit from a newsletter, stay.
  for (const [s, h] of [['', ''], ['', '#c=BE'], ['', '#c=BE&l=radar'], ['', '#c=ES&p=41.65,-0.885'], ['?utm_source=x', ''], ['?lang=nl', '']]) assert.equal(go(s, h), null, s + h);
});

test('the address holds the open country and layer, and drops what it does not know', () => {
  const C = { BE: [], ES: [] };
  assert.deepEqual(parseStart('#c=BE&l=radar', C), { country: 'BE', layer: 'radar', spot: null });
  assert.deepEqual(parseStart('#c=be', C), { country: 'BE', layer: null, spot: null });
  assert.deepEqual(parseStart('#c=XX&l=radar&p=50,4', C), { country: null, layer: null, spot: null });
  assert.deepEqual(parseStart('#c=constructor', C), { country: null, layer: null, spot: null });
  assert.deepEqual(parseStart('#c=ES&l="><b>', C), { country: 'ES', layer: null, spot: null });
  assert.deepEqual(parseStart('#c=ES&p=41.65,-0.885', C).spot, { lat: 41.65, lon: -0.885 });
  for (const p of ['', '41.65', '91,4', '41,999', 'a,b', '41.65,-0.885x']) assert.equal(parseStart(`#c=ES&p=${p}`, C).spot, null, p);
  assert.equal(formatStart({ country: 'ES', layer: null, spot: { lat: 41.65, lon: -0.885 } }), '#c=ES&p=41.65000,-0.88500');
  assert.equal(formatStart({ country: 'BE', layer: 'radar' }), '#c=BE&l=radar');
  assert.equal(formatStart({ country: null, layer: 'radar' }), '');
});

test('a layer goes along to a city that has it, and to no other', () => {
  const c = { id: 'porto', layers: ['radar', 'flood'] };
  assert.equal(cityHref(c, 'flood'), 'porto/#l=flood');
  assert.equal(cityHref(c, 'soil'), 'porto/');
  assert.equal(cityHref(c, null), 'porto/');
  assert.equal(cityHref(c, 'flood', { lat: 41.1, lon: -8.6 }), 'porto/#p=41.10000,-8.60000&l=flood');
});

test('the anchor is the nearest city in reach, or the one whose box holds the middle', () => {
  const m = { x: 100, y: 100 };
  assert.equal(anchorAt([{ id: 'a', x: 150, y: 100 }, { id: 'b', x: 120, y: 100 }], m), 'b');
  assert.equal(anchorAt([{ id: 'a', x: 400, y: 100 }], m), null);
  assert.equal(anchorAt([{ id: 'a', x: 400, y: 100, inside: true }], m), 'a');
  assert.equal(anchorAt([], m), null);
});

test('a point is matched to its country', () => {
  const square = { XX: { rings: [[[0, 50], [2, 50], [2, 52], [0, 52], [0, 50]]] } };
  assert.equal(countryAt(51, 1, square), 'XX');
  assert.equal(countryAt(51, 3, square), null);
});

test('two cities side by side get their names on opposite sides', () => {
  const at = (id, x) => ({ id, x, y: 50, w: 60, h: 24 });
  assert.deepEqual(placeLabels([at('a', 100), at('b', 132)]), { a: 'left', b: 'right' });
  assert.deepEqual(placeLabels([at('a', 100)]), { a: 'right' });
});

test('the name of a country goes inside that country', () => {
  const countries = JSON.parse(read('data/start/countries.json'));
  for (const [code, { rings }] of Object.entries(countries)) for (const [lat, lon] of inlandSpots(rings)) assert.equal(countryAt(lat, lon, countries), code);
});

test('no country covers another, on any screen, and a name is written out where there is room', () => {
  const countries = JSON.parse(read('data/start/countries.json'));
  const rad = Math.PI / 180;
  for (const zoom of [3, 3.5, 4, 4.5, 5]) {
    const px = ([lat, lon]) => { const k = 256 * 2 ** zoom / 360; return { x: (lon + 40) * k, y: (100 - Math.log(Math.tan((45 + lat / 2) * rad)) / rad) * k }; };
    const items = Object.entries(countries).map(([id, { rings, bounds: [[s, w], [n, e]] }]) => ({ id, spots: inlandSpots(rings).map(px), small: 59, full: 150, h: 28, size: (n - s) * (e - w), weight: 1 }));
    const put = placeCountries(items, { left: 0, top: 0, right: 1e5, bottom: 1e5 });
    const boxes = Object.entries(put).map(([id, p]) => ({ id, ...p, w: p.full ? 150 : 59 }));
    for (const a of boxes) for (const b of boxes) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= 28, `${a.id} and ${b.id} at zoom ${zoom}`);
    if (zoom === 5) assert.ok(boxes.filter((b) => b.full).length > boxes.length / 2);
  }
  const one = [{ id: 'a', spots: [{ x: 50, y: 50 }], small: 30, full: 90, h: 20, size: 1, weight: 1 }];
  assert.equal(placeCountries(one, { left: 0, top: 0, right: 100, bottom: 100 }).a.full, true);
  assert.equal(placeCountries(one, { left: 20, top: 0, right: 100, bottom: 100 }).a.full, false, 'a name that would be cut off stays a flag');
});

test('loose lines become one closed outline, without the borders inside', () => {
  // Two squares side by side that share the line x = 1, given as five loose lines, one of them backwards.
  const lines = [[[0, 1], [0, 0], [1, 0]], [[1, 1], [1, 0]], [[0, 1], [1, 1]], [[0, 1], [0, 2], [1, 2]], [[1, 2], [1, 1]]];
  const [ring, ...more] = outerRings(lines);
  assert.equal(more.length, 0);
  assert.deepEqual(ring[0], ring.at(-1));
  assert.equal(new Set(ring.map(String)).size, 6, 'all six corners');
  const area = Math.abs(ring.slice(1).reduce((s, p, i) => s + ring[i][1] * p[0] - p[1] * ring[i][0], 0) / 2);
  assert.equal(area, 2);
  assert.equal(outerRings([...lines, [[5, 5], [5, 6], [6, 6], [5, 5]]]).length, 2, 'a part on its own gets its own outline');
});

test('simplify drops points that hardly matter and keeps the ends', () => {
  assert.deepEqual(simplify([[0, 0], [0.00001, 1], [0, 2]], 0.001), [[0, 0], [0, 2]]);
  assert.deepEqual(simplify([[0, 0], [1, 1], [0, 2]], 0.001), [[0, 0], [1, 1], [0, 2]]);
});

test('a spot gets the layers of its own region, and of another region only those for the whole country', async () => {
  const packs = await loadRegions();
  const of = (country) => packs.filter((p) => p.REGION.country === country);
  const ids = (country, place) => layersAt(of(country), country, place).map((l) => l.cfg.id);
  const flanders = ids('BE', { country: 'BE', iso: ['BE-VBR', 'BE-VLG'] });
  for (const id of ['airindex', 'soil', 'flood', 'zoning', 'plans']) assert.ok(flanders.includes(id), id);
  assert.ok(!flanders.includes('buildingage') && !flanders.includes('sewerareas'), 'layers saved or loaded per city have nothing out here');
  const wallonia = layersAt(of('BE'), 'BE', { country: 'BE', iso: ['BE-WNA', 'BE-WAL'] });
  assert.deepEqual([...new Set(wallonia.map((l) => l.pack.REGION.id))], ['be-wallonia'], 'Flemish maps say nothing about Wallonia');
  for (const id of ['airindex', 'soil', 'flood', 'zoning', 'natura']) assert.equal(wallonia.filter((l) => l.cfg.id === id).length, 1, `${id}, once`);
  assert.deepEqual(ids('BE', { country: 'BE', iso: ['BE-BRU'] }), ['airindex', 'no2', 'pm25', 'soot'], 'a region without a pack: what covers the whole country');
  assert.deepEqual(ids('BE', null), ['airindex', 'no2', 'pm25', 'soot'], 'region unknown: nothing is guessed');
  assert.deepEqual(ids('BE', { country: 'NL', iso: ['NL-LI'] }), [], 'across the border');
  assert.ok(ids('ES', { country: 'ES', iso: ['ES-AR'] }).includes('flood100'));
  assert.ok(ids('ES', null).includes('geology'), 'a pack for a whole country needs no region');
  assert.deepEqual(ids('GB', { country: 'GB', iso: ['GB-SCT'] }), []);
});

test('the nearest city to a spot', () => {
  const cities = [{ id: 'a', center: [50, 4] }, { id: 'b', center: [51, 4] }];
  const near = nearestCity(50.8, 4, cities);
  assert.equal(near.city.id, 'b');
  assert.ok(Math.abs(near.km - 22) < 1);
  assert.equal(nearestCity(50, 4, []), null);
});
