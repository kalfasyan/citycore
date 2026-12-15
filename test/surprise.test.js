// "Surprise me" only picks spots a visitor can walk to: never the sea, a river or a dock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { buildGraph, Graph } from '../lib/graph.js';
import { surpriseSpot, knownSpot, SURPRISE_REACH } from '../lib/surprise.js';

// A seeded random, so a failure can be replayed.
function seeded(seed = 1) {
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; };
}

// A coastal town: a 6 x 6 grid of streets in the south of the box, open water in the north three quarters.
const LAT0 = 40.60; const LON0 = 22.90; const STEP = 0.001;
function coast() {
  const els = []; const nid = (i, j) => 1000 + i * 10 + j; const ks = [...Array(6).keys()];
  for (const i of ks) for (const j of ks) els.push({ type: 'node', id: nid(i, j), lat: LAT0 + i * STEP, lon: LON0 + j * STEP * 1.3 });
  let w = 1;
  for (const i of ks) els.push({ type: 'way', id: w++, nodes: ks.map((j) => nid(i, j)), tags: { highway: 'residential' } });
  for (const j of ks) els.push({ type: 'way', id: w++, nodes: ks.map((i) => nid(i, j)), tags: { highway: 'footway' } });
  return new Graph(buildGraph(els));
}
const BOX = [[LAT0, LON0], [LAT0 + 0.02, LON0 + 0.0065]]; // the town is the bottom quarter
const SHORE = LAT0 + 5 * STEP; // the northernmost street

test('a draw in open water is thrown away and drawn again', () => {
  const g = coast();
  const snap = (la, lo, m) => g.snap(la, lo, 'walk', m);
  // First draw: the top of the box, far out at sea. Second: in town.
  const seq = [0.95, 0.5, 0.1, 0.5]; let k = 0;
  const p = surpriseSpot(BOX, { snap, random: () => seq[k++] });
  assert.equal(k, 4, 'the sea draw was rejected, the second one kept');
  assert.ok(p.lat <= SHORE + 1e-9, `${p.lat} is on land`);
});

test('every pick in a coastal town is on a street, none at sea', () => {
  const g = coast();
  const snap = (la, lo, m) => g.snap(la, lo, 'walk', m);
  const random = seeded(7);
  let raw = 0;
  for (let i = 0; i < 300; i++) {
    const p = surpriseSpot(BOX, { snap, random });
    assert.ok(p, 'found a spot');
    assert.ok(p.lat <= SHORE + 1e-9, `pick ${i} at ${p.lat} is out at sea`);
    assert.ok(g.snap(p.lat, p.lon, 'walk', 300).d < 1, `pick ${i} is on a walking street`);
    if (BOX[0][0] + random() * 0.02 > SHORE) raw++;
  }
  assert.ok(raw > 150, 'a plain random point in this box is usually at sea (what went wrong before)');
});

test('with no street graph there is no random pick, only a known spot', () => {
  assert.equal(surpriseSpot(BOX, {}), null);
  assert.equal(surpriseSpot(BOX, { snap: () => null, tries: 5 }), null, 'all water: give up, not guess');
  const known = [{ name: 'a', lat: 1, lon: 2 }, { name: 'b', lat: 3, lon: 4 }, { name: 'bad' }];
  assert.deepEqual(knownSpot(known, () => 0.99), known[1]);
  assert.equal(knownSpot([], Math.random), null);
});

// Every city that ships a street graph: picks land on its walking network, inside (or right at the
// edge of) the box the button draws from.
const OSM = new URL('../data/osm/', import.meta.url);
for (const id of readdirSync(OSM)) {
  const file = new URL(`${id}/graph.json`, OSM);
  const cityFile = new URL(`../cities/${id}/city.js`, import.meta.url);
  if (!existsSync(file) || !existsSync(cityFile)) continue;
  test(`${id}: surprise picks are on walkable streets`, async () => {
    const { CITY } = await import(cityFile);
    const g = new Graph(JSON.parse(readFileSync(file, 'utf8')).data);
    const box = CITY.surpriseBounds || CITY.bounds;
    const [[s, w], [n, e]] = box; const pad = 0.002;
    const snap = (la, lo, m) => g.snap(la, lo, 'walk', m);
    const random = seeded(42);
    for (let i = 0; i < 60; i++) {
      const p = surpriseSpot(box, { snap, random });
      assert.ok(p, `pick ${i}: found a spot`);
      assert.ok(p.lat > s - pad && p.lat < n + pad && p.lon > w - pad && p.lon < e + pad, `pick ${i} is near the box`);
      assert.ok(g.snap(p.lat, p.lon, 'walk', SURPRISE_REACH).d < 1, `pick ${i} is on a walking street or path`);
    }
  });
}
