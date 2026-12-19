// The whole query path with the network replaced by canned answers, so it runs offline.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { CITY } from '../js/config.js';

// These canned answers are Leuven's (Flemish flood, zoning and soil services).
// Leuven-only checks run when the selected city is leuven (the default); other cities skip them.
const LEUVEN_ONLY = { skip: CITY.id !== 'leuven' && 'Leuven-only: run with the default city' };

process.env.CITYCORE_CACHE_DIR = 'off';
const calls = [];
const json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'content-type': 'application/json' } });
const HERE = { lat: 50.8798, lon: 4.7005 };

before(() => {
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    calls.push({ u, ua: opts.headers?.['User-Agent'] });
    if (u.includes('overpass')) {
      const q = decodeURIComponent(String(opts.body)).replace(/\+/g, ' ');
      if (q.includes('rel["type"="route"]')) {
        return json({ elements: [{ type: 'relation', id: 7, tags: { type: 'route', route: 'bicycle', name: 'Dijleroute', ref: 'D' }, members: [{ type: 'way', geometry: [{ lat: 50.8790, lon: 4.6990 }, { lat: 50.8790, lon: 4.7020 }] }] }] });
      }
      return json({ elements: [
        { type: 'node', id: 1, lat: 50.8805, lon: 4.7005, tags: { leisure: 'playground', name: 'Speeltuin' } },
        { type: 'way', id: 2, center: { lat: 50.8830, lon: 4.7005 }, tags: { leisure: 'playground' } },
        { type: 'node', id: 3, lat: 50.8799, lon: 4.7006, tags: { highway: 'bus_stop', name: 'Leuven Rector De Somerplein' } },
        { type: 'node', id: 4, lat: 50.95, lon: 4.9, tags: { highway: 'bus_stop' } },
      ] });
    }
    if (u.includes('valhalla')) {
      const d = 0.002; // a square of about 200 x 300 m around the point
      return json({ features: [{ geometry: { type: 'Polygon', coordinates: [[[HERE.lon - d, HERE.lat - d], [HERE.lon + d, HERE.lat - d], [HERE.lon + d, HERE.lat + d], [HERE.lon - d, HERE.lat + d], [HERE.lon - d, HERE.lat - d]]] } }] });
    }
    if (u.includes('elevation')) return json({ elevation: [29] });
    if (u.includes('waterinfo')) return new Response('<table><tr><th>OBJECTID</th><th>gridcode</th></tr><tr><td>1</td><td>2</td></tr></table>', { status: 200 });
    if (u.includes('bodemkaart')) return json({ features: [{ properties: { Bodemtype: 'Aba', Beknopte_omschrijving_bodemserie: 'Droge leembodems', fid: 3 } }] });
    if (u.includes('nominatim')) return json([{ lat: '50.8789', lon: '4.7012', display_name: 'Grote Markt 9, Leuven' }]);
    return new Response('', { status: 404 });
  };
});

test('query returns structured answers for each dataset', LEUVEN_ONLY, async () => {
  const { query } = await import('../lib/index.js');
  const r = await query(HERE, { radius: 500, datasets: ['elevation', 'flood', 'soil', 'places', 'routes'], places: ['playground', 'bus_stop'], travel: { mode: 'walk', minutes: 5 } });
  assert.equal(r.results.elevation.value, 29);
  assert.equal(r.results.flood.value, 'Small chance of flooding');
  assert.equal(r.results.soil.value, 'Aba: Droge leembodems');
  assert.equal(r.results.soil.features[0].fid, undefined, 'bookkeeping fields are dropped');
  const pg = r.results.places.kinds.playground;
  assert.equal(pg.count, 2);
  assert.equal(pg.nearest.name, 'Speeltuin');
  assert.equal(pg.nearest.reachable, true);
  assert.equal(pg.items[1].reachable, false);
  assert.equal(pg.reachable_count, 1);
  assert.equal(r.results.places.kinds.bus_stop.count, 1, 'answers outside the radius are dropped');
  assert.equal(r.results.routes.kinds.cycle_routes.items[0].name, 'Dijleroute');
  const d = r.results.routes.kinds.cycle_routes.items[0].distance_m;
  assert.ok(d > 80 && d < 100, `route 0.0008° south should be about 89 m, got ${d}`);
  assert.equal(r.results.reach.area.type, 'MultiPolygon');
  assert.ok(r.sources.osm && r.sources.vmm && r.sources.valhalla);
  assert.ok(calls.every((c) => c.ua && c.ua.startsWith('citycore')), 'every request names the app');
});

test('Lambert input gives the same point', async () => {
  const { query } = await import('../lib/index.js');
  const r = await query({ x: 173347.05, y: 174434.02, crs: 31370 }, { datasets: ['elevation'] });
  assert.ok(Math.abs(r.point.lat - HERE.lat) < 1e-5);
});

test('a failing source is reported, not thrown', LEUVEN_ONLY, async () => {
  const { query } = await import('../lib/index.js');
  const r = await query(HERE, { datasets: ['zoning'] });
  assert.equal(r.results.zoning.ok, false);
  assert.match(r.results.zoning.error, /HTTP 404|live lookup/);
});

test('groups expand and unknown names are rejected', LEUVEN_ONLY, async () => {
  const { resolveDatasets } = await import('../lib/index.js');
  assert.deepEqual(resolveDatasets('water'), ['flood', 'floodrain', 'gwlevel', 'gwvuln', 'raininfil', 'ghg', 'glg']);
  assert.throws(() => resolveDatasets('nope'), /Unknown dataset/);
});

test('geocode uses Nominatim once and caches', async () => {
  const { geocode } = await import('../lib/index.js');
  const n = calls.length;
  const a = await geocode('Grote Markt 9, Leuven');
  const b = await geocode('Grote Markt 9, Leuven');
  assert.equal(a.lat, 50.8789);
  assert.deepEqual(a, b);
  assert.equal(calls.slice(n).filter((c) => c.u.includes('nominatim')).length, 1);
});
