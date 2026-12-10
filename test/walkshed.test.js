// How far you get in N minutes along the streets (lib/walkshed.js): one search, many time budgets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, Graph } from '../lib/graph.js';
import { walkshed, bands, frontOrder, layerStep, strataColor, PALETTES, DEFAULT_PALETTE, LAYER_PICK } from '../lib/walkshed.js';

// A 4 x 4 grid of streets about 111 m apart north-south and 105 m east-west (as in graph.test.js).
const LAT0 = 50.87; const LON0 = 4.70; const DLON = 0.0015;
const nid = (i, j) => 1000 + i * 10 + j;
function grid() {
  const els = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) els.push({ type: 'node', id: nid(i, j), lat: LAT0 + i * 0.001, lon: LON0 + j * DLON });
  let w = 1;
  for (let i = 0; i < 4; i++) els.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3].map((j) => nid(i, j)), tags: { highway: 'residential' } });
  for (let j = 0; j < 4; j++) els.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3].map((i) => nid(i, j)), tags: { highway: 'residential' } });
  return els;
}
const g = new Graph(buildGraph(grid(), { minEdges: 1 }));
const start = g.snap(LAT0, LON0, 'walk'); // the south-west corner
const linesOf = (bs) => bs.flatMap((b) => b.lines);
const length = (line) => {
  const [[a, b], [c, d]] = line;
  return Math.hypot((d - b) * 111320 * Math.cos(a * Math.PI / 180), (c - a) * 110540);
};

test('every piece knows how far it is from the start, and none is beyond the limit', () => {
  const shed = walkshed(g, start, 'walk', 250, 20);
  assert.ok(shed.n > 0);
  for (let i = 0; i < shed.n; i++) {
    const near = Math.min(shed.m[2 * i], shed.m[2 * i + 1]);
    assert.ok(near <= 250, `piece ${i} starts ${near} m away`);
    assert.ok(Math.abs(shed.m[2 * i] - shed.m[2 * i + 1]) <= 21, 'pieces are about 20 m long');
  }
});

test('more minutes reach more street, without searching again', () => {
  const shed = walkshed(g, start, 'walk', 800, 20);
  const perMin = 80; // 4.8 km/h
  const total = (min) => linesOf(bands(shed, perMin, min)).reduce((s, l) => s + length(l), 0);
  const two = total(2); const five = total(5);
  assert.ok(two > 0 && five > two, `${two} m in 2 min, ${five} m in 5 min`);
  // From a corner, 2 minutes is 160 m. East: 105 m to the first crossing, then 55 m on and 55 m
  // north (215 m). North: 111 m, then 49 m on and 49 m east (209 m). About 424 m of street in all.
  assert.ok(Math.abs(two - 424) < 15, `about 424 m of street in 2 minutes, got ${two}`);
});

test('pieces are grouped by the minute they are reached, cut where the time runs out', () => {
  const shed = walkshed(g, start, 'walk', 800, 20);
  const bs = bands(shed, 80, 3);
  assert.deepEqual(bs.map((b) => b.minute), [0, 1, 2]);
  assert.ok(bs.every((b) => b.lines.length > 0));
  // Nothing drawn is further from the corner than 240 m in a straight line (3 min at 80 m/min).
  for (const [, [lat, lon]] of linesOf(bs)) {
    const d = Math.hypot((lon - LON0) * 111320 * Math.cos(LAT0 * Math.PI / 180), (lat - LAT0) * 110540);
    assert.ok(d <= 241, `${d} m from the start`);
  }
});

test('the time budget never reaches past what was searched', () => {
  const shed = walkshed(g, start, 'walk', 100, 20);
  const far = linesOf(bands(shed, 80, 30)).reduce((s, l) => s + length(l), 0);
  assert.ok(far < 210, `limited to 100 m out along two streets, got ${far}`);
});

test('the time splits into a few even layers on whole minutes', () => {
  assert.equal(layerStep(5), 1);
  assert.equal(layerStep(10), 2);
  assert.equal(layerStep(15), 3);
  assert.equal(layerStep(20), 5);
  assert.equal(layerStep(30), 10);
  for (const m of [5, 10, 15, 20, 30]) assert.ok(m / layerStep(m) <= 5 && m % layerStep(m) === 0);
});

test('layers group the pieces and add up the street in each', () => {
  const shed = walkshed(g, start, 'walk', 800, 20);
  const perMin = 80;
  const layers = bands(shed, perMin, 6, 2);
  assert.deepEqual(layers.map((b) => b.minute), [0, 2, 4]);
  // The street in the layers together is the street of the per-minute grouping.
  const sum = (bs) => bs.reduce((s, b) => s + b.metres, 0);
  assert.ok(Math.abs(sum(layers) - sum(bands(shed, perMin, 6, 1))) < 1);
  // The first layer (2 min, 160 m out) holds the 424 m of street worked out above.
  assert.ok(Math.abs(layers[0].metres - 424) < 15, `${layers[0].metres}`);
});

test('layer colours run from the spot to the edge, in every palette and both looks', () => {
  assert.ok(PALETTES[DEFAULT_PALETTE]);
  for (const [id, p] of Object.entries(PALETTES)) {
    for (const look of ['light', 'dark']) {
      const dark = look === 'dark';
      assert.equal(p[look].length, 5, `${id} ${look}: five colours`);
      assert.equal(strataColor(0, 4, dark, id), p[look][0]);
      assert.equal(strataColor(3, 4, dark, id), p[look].at(-1));
      for (const n of [3, 4, 5]) assert.equal(new Set(Array.from({ length: n }, (_, i) => strataColor(i, n, dark, id))).size, n);
    }
  }
  assert.equal(strataColor(0, 3, false, 'no-such-palette'), PALETTES[DEFAULT_PALETTE].light[0], 'unknown palette: the default');
});

// ---------- colour-blind check (the same maths as the palette was chosen with) ----------
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const unlin = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Machado, Oliveira & Fernandes (2009), linear RGB, severity 1.0 (full) and 0.6 (mild).
const MACHADO = {
  'protanopia': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'mild protanopia': [[0.385450, 0.769005, -0.154455], [0.100526, 0.829802, 0.069673], [-0.007442, -0.022190, 1.029632]],
  'deuteranopia': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  'mild deuteranopia': [[0.498864, 0.674741, -0.173605], [0.205199, 0.754872, 0.039929], [-0.011131, 0.030969, 0.980162]],
  'tritanopia': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
  'mild tritanopia': [[1.104996, -0.046633, -0.058363], [-0.032137, 0.971635, 0.060503], [0.001336, 0.317922, 0.680742]],
};
const seen = (h, m) => { const c = rgb(h).map(lin); return m ? m.map((row) => unlin(row[0] * c[0] + row[1] * c[1] + row[2] * c[2])) : rgb(h); };
function oklab([r, g, b]) {
  [r, g, b] = [r, g, b].map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// The halo each look draws under the streets: --panel in css/style.css.
const HALO = { light: '#fffdf9', dark: '#211a13' };

test('neighbouring layers stay apart for colour-blind people too', () => {
  for (const [id, p] of Object.entries(PALETTES)) for (const look of ['light', 'dark']) {
    for (const [who, m] of [['normal vision', null], ...Object.entries(MACHADO)]) {
      const pal = p[look].map((h) => oklab(seen(h, m)));
      for (const pick of Object.values(LAYER_PICK)) {
        for (let i = 1; i < pick.length; i++) {
          const d = Math.hypot(...pal[pick[i]].map((v, k) => v - pal[pick[i - 1]][k]));
          assert.ok(d >= 0.07, `${id}, ${look} look, ${who}: layers ${pick[i - 1]} and ${pick[i]} are only ${d.toFixed(3)} apart`);
        }
      }
      // Lightness alone keeps the order, whatever colours someone sees.
      const L = pal.map((p) => p[0]);
      assert.ok(L.every((v, i) => !i || (look === 'light' ? v > L[i - 1] : v < L[i - 1])), `${id}, ${look} look, ${who}: lightness out of order`);
    }
  }
});

test('every layer stands out from the halo under it (3:1, as for graphics)', () => {
  for (const [id, p] of Object.entries(PALETTES)) for (const look of ['light', 'dark']) {
    for (const h of p[look]) assert.ok(contrast(h, HALO[look]) >= 3, `${id}, ${look} look: ${h} is only ${contrast(h, HALO[look]).toFixed(2)}:1`);
  }
});

test('frontOrder: nearest first, near end first, cut at the limit, same layers as bands', () => {
  const shed = walkshed(g, start, 'walk', 400, 20);
  const perMin = 80; const minutes = 3; const step = 1; const limit = minutes * perMin;
  const list = frontOrder(shed, limit, perMin, step, minutes);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].m0 <= list[i].m0, 'sorted by near end');
  for (const p of list) {
    assert.ok(p.m0 <= p.m1 && p.m1 <= limit + 1e-9 && p.m0 < limit);
    assert.ok(p.band >= 0 && p.band < minutes);
  }
  // Same pieces, same lengths and same layers as bands().
  const bs = bands(shed, perMin, minutes, step);
  assert.equal(list.length, linesOf(bs).length);
  for (let b = 0; b < minutes; b++) {
    const mine = list.filter((p) => p.band === b);
    assert.equal(mine.length, bs[b].lines.length);
    assert.ok(Math.abs(mine.reduce((s, p) => s + (p.m1 - p.m0), 0) - bs[b].metres) < 1e-6);
  }
});

test('frontOrder: the far end is the end that is further from the start', () => {
  const shed = walkshed(g, start, 'walk', 400, 20);
  const list = frontOrder(shed, 250, 80, 1, 4);
  const d = (lat, lon) => Math.hypot((lon - LON0) * 111320 * Math.cos(LAT0 * Math.PI / 180), (lat - LAT0) * 110540);
  let farther = 0;
  for (const p of list) if (d(p.a[2], p.a[3]) >= d(p.a[0], p.a[1]) - 1e-6) farther++;
  assert.equal(farther, list.length);
});

test('frontOrder: a piece cut at the limit ends exactly there; a bigger limit adds more', () => {
  const shed = walkshed(g, start, 'walk', 400, 200); // long pieces, so some cross the limit
  const list = frontOrder(shed, 130, 130, 1, 1);
  assert.ok(list.some((p) => p.m1 === 130), 'some piece is cut at the limit');
  for (const p of list) if (p.m1 === 130 && p.m0 < 130) assert.ok(Math.abs(length([[p.a[0], p.a[1]], [p.a[2], p.a[3]]]) - (p.m1 - p.m0)) < 12);
  assert.ok(frontOrder(shed, 300, 130, 1, 3).length > list.length);
  assert.ok(frontOrder(shed, 0, 80, 1).every((p) => p.m1 === 0), 'nothing has length at limit 0');
});
