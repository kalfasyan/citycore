// The core sample in 3D (lib/strata3d.js): the square of ground, map requests, tiles, which layers
// go on which sheet, and the camera maths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetBox, toPixel, wmsMapUrl, tileZoom, tilesFor, fitTiles, tileUrl, chooseSheets, perspective, lookAt, multiply, orbitEye, project, SHEET_ORDER } from '../lib/strata3d.js';

const LAT = 50.8790; const LON = 4.7010;

test('the square around a spot', () => {
  const box = sheetBox(LAT, LON, 1200);
  const w = box.maxx - box.minx;
  assert.ok(Math.abs(w - 1200 / Math.cos(LAT * Math.PI / 180)) < 1e-6, 'Mercator metres are stretched by 1 / cos(lat)');
  const [x, y] = toPixel(box, 1024, LAT, LON);
  assert.ok(Math.abs(x - 512) < 1e-6 && Math.abs(y - 512) < 1e-6, 'the spot sits in the middle');
  const [, yn] = toPixel(box, 1024, LAT + 0.001, LON);
  assert.ok(yn < 512, 'north is up');
});

test('a WMS GetMap for exactly that square', () => {
  const box = sheetBox(LAT, LON, 1000);
  const u = new URL(wmsMapUrl('https://example.org/wms', 'a:b', box, 1024));
  assert.equal(u.searchParams.get('REQUEST'), 'GetMap');
  assert.equal(u.searchParams.get('CRS'), 'EPSG:3857');
  assert.equal(u.searchParams.get('WIDTH'), '1024');
  assert.equal(u.searchParams.get('LAYERS'), 'a:b');
  assert.equal(u.searchParams.get('BBOX').split(',').length, 4);
  assert.match(wmsMapUrl('https://example.org/wms?map=x', 'l', box, 8), /\?map=x&SERVICE=WMS/);
});

test('tiles cover the square without gaps', () => {
  const box = sheetBox(LAT, LON, 1200);
  const z = tileZoom(box, 1024);
  assert.ok(z >= 15 && z <= 17, `zoom ${z}`);
  const tiles = tilesFor(box, 1024, z);
  assert.ok(tiles.length >= 4 && tiles.length <= 25);
  const left = Math.min(...tiles.map((t) => t.dx)); const top = Math.min(...tiles.map((t) => t.dy));
  const right = Math.max(...tiles.map((t) => t.dx + t.dw)); const bottom = Math.max(...tiles.map((t) => t.dy + t.dw));
  assert.ok(left <= 0 && top <= 0 && right >= 1024 && bottom >= 1024, 'the whole sheet is covered');
  assert.equal(tileZoom(box, 1024, 7), 7, 'never past the layer\'s own zoom (rain radar)');
  assert.equal(tilesFor(box, 1024, 7).length, 1);
  assert.equal(tileUrl('https://t/{z}/{x}/{y}.png', { z: 3, x: 4, y: 5 }), 'https://t/3/4/5.png');
});

test('every square size gets a full cover of tiles, never a cut one', () => {
  // A cover cut short left the bottom of the base map blank (seen at Leuven, 2026-12-08).
  for (let m = 1000; m <= 3000; m += 100) {
    for (const lat of [LAT, 40.4, 59.3]) {
      const box = sheetBox(lat, LON, m);
      const tiles = fitTiles(box, 1024, 19, 25);
      assert.ok(tiles.length <= 25, `${m} m: ${tiles.length} tiles`);
      const right = Math.max(...tiles.map((t) => t.dx + t.dw)); const bottom = Math.max(...tiles.map((t) => t.dy + t.dw));
      const left = Math.min(...tiles.map((t) => t.dx)); const top = Math.min(...tiles.map((t) => t.dy));
      assert.ok(left <= 0 && top <= 0 && right >= 1024 && bottom >= 1024, `${m} m at ${lat}: the whole sheet is covered`);
    }
  }
});

test('which layers go on which sheet', () => {
  const overlays = [
    { id: 'radar', group: 'sky', kind: 'rainviewer' },
    { id: 'sat', group: 'surface', kind: 'sentinel' },
    { id: 'bld', group: 'surface', url: 'u', layer: 'l' },
    { id: 'zoning', group: 'rules', url: 'u', layer: 'l' },
    { id: 'noise', group: 'rules', url: 'u', layer: 'l' },
    { id: 'flood', group: 'water', url: 'u', layer: 'l' },
  ];
  const drawable = (o) => o.kind !== 'sentinel';
  const sheets = chooseSheets(['nearby', 'sky', 'surface', 'rules', 'water', 'underground', 'home'], overlays, new Set(['noise']), drawable);
  assert.deepEqual(sheets.map((s) => s.id), ['sky', 'surface', 'rules', 'water'], 'top to bottom; no sheet for a stratum with nothing to draw');
  assert.deepEqual(sheets.find((s) => s.id === 'rules').layers.map((o) => o.id), ['noise'], 'the layer switched on wins');
  assert.deepEqual(sheets.find((s) => s.id === 'water').layers.map((o) => o.id), ['flood'], 'else the first one');
  assert.deepEqual(sheets.find((s) => s.id === 'surface').layers, [], 'the surface carries the base map even with no layer on');
  assert.ok(SHEET_ORDER.indexOf('sky') < SHEET_ORDER.indexOf('underground'));
});

test('the camera puts the target in the middle of the screen', () => {
  const eye = orbitEye([0, 0, 0], 0.4, 0.6, 5);
  assert.ok(Math.abs(Math.hypot(...eye) - 5) < 1e-9);
  const m = multiply(perspective(0.8, 1.5, 0.1, 50), lookAt(eye, [0, 0, 0]));
  const [x, y, z] = project(m, [0, 0, 0], 300, 200);
  assert.ok(Math.abs(x - 150) < 1e-6 && Math.abs(y - 100) < 1e-6 && z > -1 && z < 1);
  const [, yUp] = project(m, [0, 1, 0], 300, 200);
  assert.ok(yUp < 100, 'up is up on screen');
});

// The feature must stay easy to switch off or remove (js/strata3d.js): outside its own files, it may
// only be named in js/site.js (the switch), between the markers in js/main.js, and in the repo map.
test('the 3D view stays removable: no mention outside its own files and two hooks', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const root = new URL('..', import.meta.url).pathname;
  const own = new Set(['js/strata3d.js', 'js/strata3d-view.js', 'lib/strata3d.js', 'css/strata3d.css', 'test/strata3d.test.js']);
  const files = [];
  for (const dir of ['js', 'lib', 'css', 'cli', 'scripts', 'cities', 'test']) {
    const walk = async (d) => {
      for (const e of await readdir(join(root, d), { withFileTypes: true })) {
        const rel = `${d}/${e.name}`;
        if (e.isDirectory()) await walk(rel);
        else if (/\.(js|mjs|css|html)$/.test(e.name)) files.push(rel);
      }
    };
    await walk(dir);
  }
  files.push('index.html');
  const stray = [];
  for (const f of files) {
    if (own.has(f)) continue;
    let text = await readFile(join(root, f), 'utf8');
    if (f === 'js/main.js') {
      const a = text.indexOf('// >>> strata3d'); const b = text.indexOf('// <<< strata3d');
      assert.ok(a >= 0 && b > a, 'js/main.js keeps the feature between its markers');
      text = text.slice(0, a) + text.slice(b + '// <<< strata3d'.length);
    }
    if (f === 'js/site.js') text = text.replace(/^.*strata3d.*$/gm, '');
    if (/strata3d|['"`]s3d\./.test(text)) stray.push(f);
  }
  assert.deepEqual(stray, [], 'mention the 3D view only in its own files, the js/site.js switch and the js/main.js block');
  // Its texts are all "s3d." keys, so removing them is one search.
  const en = JSON.parse(await readFile(join(root, 'locales/en.json'), 'utf8'));
  const view = await readFile(join(root, 'js/strata3d-view.js'), 'utf8') + await readFile(join(root, 'js/strata3d.js'), 'utf8');
  for (const k of view.match(/\bt\('([\w.]+)'/g).map((m) => m.slice(3, -1))) {
    if (k.startsWith('stratum.')) continue;
    assert.ok(k.startsWith('s3d.'), `${k}: the feature's own texts start with "s3d."`);
    assert.ok(en[k], `${k} is in locales/en.json`);
  }
});

test('a height for every building', async () => {
  const { buildingHeight, parseMetres } = await import('../lib/strata3d.js');
  assert.equal(parseMetres('12 m'), 12);
  assert.equal(parseMetres('12,5'), 12.5);
  assert.ok(Math.abs(parseMetres('10 ft') - 3.048) < 1e-9);
  assert.equal(parseMetres('tall'), null);
  assert.deepEqual(buildingHeight({ building: 'yes', height: '21' }), { h: 21, from: 'height' });
  assert.deepEqual(buildingHeight({ building: 'apartments', 'building:levels': '4' }), { h: 13, from: 'levels' });
  assert.equal(buildingHeight({ building: 'church' }).from, 'typical');
  assert.ok(buildingHeight({}).h > 0, 'an untagged building still stands up');
});

test('the buildings query asks only for shapes and the height tags', async () => {
  const { buildingsQuery, boxLatLon, parseBuildings } = await import('../lib/strata3d.js');
  const bb = boxLatLon(sheetBox(LAT, LON, 1000));
  assert.ok(bb.s < LAT && bb.n > LAT && bb.w < LON && bb.e > LON);
  const q = buildingsQuery(bb);
  assert.match(q, /out ids geom/);
  assert.match(q, /convert t .*building:levels/);
  const answer = { elements: [
    { type: 'way', id: 7, geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 1e-4 }, { lat: 1e-4, lon: 1e-4 }, { lat: 0, lon: 0 }] },
    { type: 't', id: 7, tags: { building: 'house', levels: '2' } },
    { type: 'way', id: 8, geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 1e-4 }] },
  ] };
  const b = parseBuildings(answer);
  assert.equal(b.length, 1, 'a way too short to enclose anything is skipped');
  assert.equal(b[0].from, 'levels');
});

test('footprints become closed blocks with walls facing out', async () => {
  const { triangulate, extrudeBuildings } = await import('../lib/strata3d.js');
  // An L-shape: 6 corners, 4 triangles, every one inside the shape.
  const L = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
  const tris = triangulate(L);
  assert.equal(tris.length / 3, 4);
  let area = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [L[tris[i]], L[tris[i + 1]], L[tris[i + 2]]];
    area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  }
  assert.equal(area, 3, 'the triangles cover the L exactly');
  assert.equal(triangulate([...L].reverse()).length, tris.length, 'either winding');

  const box = sheetBox(LAT, LON, 1000);
  const d = 0.0002;
  const square = [[LAT - d, LON - d], [LAT - d, LON + d], [LAT + d, LON + d], [LAT + d, LON - d], [LAT - d, LON - d]];
  const far = square.map(([la, lo]) => [la + 0.02, lo]);
  const g = extrudeBuildings([{ ring: square, h: 10 }, { ring: far, h: 10 }], box);
  assert.equal(g.count, 6 + 4 * 6, 'one block (roof of 2 triangles, 4 walls); the one off the sheet is left out');
  // Every wall normal points away from the block's centre.
  for (let v = 6; v < g.count; v += 6) {
    const [x, , z] = [g.pos[3 * v], 0, g.pos[3 * v + 2]];
    const [x2, z2] = [g.pos[3 * (v + 1)], g.pos[3 * (v + 1) + 2]];
    const mx = (x + x2) / 2; const mz = (z + z2) / 2;
    assert.ok(mx * g.nrm[3 * v] + mz * g.nrm[3 * v + 2] > 0, 'wall faces out');
  }
  const e = 0.00001; // about a metre
  const shed = [[LAT, LON], [LAT, LON + e], [LAT + e, LON + e], [LAT + e, LON], [LAT, LON]];
  assert.equal(extrudeBuildings([{ ring: shed, h: 3 }], box).count, 0, 'a 1 m shed is left out');
  const top = Math.max(...g.pos.filter((_, i) => i % 3 === 1));
  assert.ok(top > 0.02 && top < 0.1, `10 m, exaggerated, on a 1 km sheet: ${top}`);
});

test('saved building cells: which ones a square needs, and reading them back', async () => {
  const { cellsFor, decodeCell } = await import('../lib/strata3d.js');
  const index = { origin: [50.8, 4.6], cell: [0.01, 0.015], q: 1e5, classes: ['yes', 'house'], cells: ['7_6', '7_7', '8_6', '9_9'] };
  // A square around 50.879, 4.701 spans rows 7-8 and columns 6-7; only the cells that exist are asked for.
  assert.deepEqual(cellsFor({ s: 50.875, w: 4.695, n: 50.884, e: 4.708 }, index).sort(), ['7_6', '7_7', '8_6']);
  const cell = { b: [[105, 0, 1, 5087900, 470100, 10, 0, 0, 15, -10, 0], [0, 3, 1, 5088000, 470200, 5, 0, 0, 5, -5, 0], [0, 0, 0, 5088100, 470300, 5, 0, 0, 5, -5, 0]] };
  const [a, b, c] = decodeCell(cell, index);
  assert.deepEqual(a.ring, [[50.879, 4.701], [50.8791, 4.701], [50.8791, 4.70115], [50.879, 4.70115]]);
  assert.deepEqual([a.h, a.from], [10.5, 'height']);
  assert.deepEqual([b.h, b.from], [10, 'levels']);
  assert.equal(c.from, 'typical');
});
