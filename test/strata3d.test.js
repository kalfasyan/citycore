// The core sample in 3D (lib/strata3d.js): the square of ground, map requests, tiles, which layers
// go on which sheet, and the camera maths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetBox, toPixel, wmsMapUrl, tileZoom, tilesFor, tileUrl, chooseSheets, perspective, lookAt, multiply, orbitEye, project, SHEET_ORDER } from '../lib/strata3d.js';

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
