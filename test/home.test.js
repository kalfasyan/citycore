// The Home stratum (js/home.js): the price, rent and safety cards and the price map, rendered for
// fixed spots and compared with a saved copy, so a change to the shared code that alters what
// Leuven's visitors see fails here. A deliberate change? Regenerate the copy:
//   UPDATE_HOME_SNAPSHOT=1 node --test test/home.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY } from '../js/config.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT = join(ROOT, 'test', 'fixtures', 'home-cards.leuven.json');
const LEUVEN_ONLY = { skip: CITY.id !== 'leuven' && 'Leuven-only: run with the default city' };

// The page fetches its saved files by path; here they come from disk.
globalThis.fetch = async (url) => {
  const file = join(ROOT, String(url).replace(/^\.?\//, ''));
  return existsSync(file)
    ? { ok: true, status: 200, json: async () => JSON.parse(readFileSync(file, 'utf8')) }
    : { ok: false, status: 404, json: async () => { throw new Error('404'); } };
};

// A spot inside a municipality: the middle of its outline's box, when that lies inside it.
function spotIn(areas, name, municipalityAt) {
  const f = areas.features.find((x) => x.properties.name === name);
  const pts = JSON.stringify(f.geometry.coordinates).match(/-?\d+\.\d+,-?\d+\.\d+/g).map((p) => p.split(',').map(Number));
  const lons = pts.map((p) => p[0]); const lats = pts.map((p) => p[1]);
  const lat = (Math.min(...lats) + Math.max(...lats)) / 2; const lon = (Math.min(...lons) + Math.max(...lons)) / 2;
  return municipalityAt(areas, lat, lon) === name ? { lat: +lat.toFixed(5), lon: +lon.toFixed(5) } : null;
}

async function render() {
  const { homeCards, priceLayer, loadHousing, municipalityAt } = await import('../js/home.js');
  const { esc } = await import('../js/dom.js');
  const data = await loadHousing();
  const names = ['Leuven', 'Herent', 'Bierbeek', 'Tienen', 'Kortenaken', 'Aarschot'];
  const spots = { outside: { lat: 50.5, lon: 3.5 }, ...Object.fromEntries(names.map((n) => [n, spotIn(data.areas, n, municipalityAt)]).filter(([, p]) => p)) };
  const out = { cards: {}, layers: {} };
  for (const [where, { lat, lon }] of Object.entries(spots)) {
    const cards = {};
    const card = (stratum, key, title, source, checks) => {
      const c = (cards[key] = { stratum, title, source, checks, html: null });
      return { set: (h) => { c.html = h; }, fail: (msg, link) => { c.fail = { msg, link }; } };
    };
    homeCards({ card, esc, lat, lon, alive: () => true });
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    out.cards[where] = { lat, lon, cards };
  }
  // A stand-in for Leaflet that records what each area of the price map would show.
  const L = { geoJSON: (areas, o) => ({ areas: areas.features.map((f) => { let tip; o.onEachFeature(f, { bindTooltip: (t) => { tip = t; } }); return { name: f.properties.name, style: o.style(f), tip }; }) }) };
  for (const id of Object.keys(data.prices.types)) {
    const g = priceLayer(L, data, id, esc);
    out.layers[id] = { label: g._label, legend: g._legend, areas: g.areas };
  }
  return out;
}

test('the Home cards and price map for Leuven are unchanged', LEUVEN_ONLY, async () => {
  const now = JSON.parse(JSON.stringify(await render()));
  if (process.env.UPDATE_HOME_SNAPSHOT || !existsSync(SNAPSHOT)) writeFileSync(SNAPSHOT, `${JSON.stringify(now, null, 1)}\n`);
  const saved = JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
  assert.ok(Object.keys(saved.cards).length >= 5, 'the snapshot covers several spots');
  assert.deepEqual(now, saved);
});
