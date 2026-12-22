// Which pins a place layer draws (js/pins.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinLayer, visiblePins, world, CLUMP } from '../js/pins.js';

const WORLD = { x0: 0, y0: 0, x1: 256, y1: 256 };

test('world() is Web Mercator at zoom 0', () => {
  assert.deepEqual(world(0, 0).map(Math.round), [128, 128]);
  assert.deepEqual(world(85.0511287798, -180).map((v) => Math.round(v) + 0), [0, 0]);
});

test('only pins in the box, one per spot, all of them once zoomed in', () => {
  const pts = [[100, 100], [100.0001, 100.0001], [200, 200]];
  assert.deepEqual(visiblePins(pts, WORLD, 10), [0, 2]);
  assert.deepEqual(visiblePins(pts, WORLD, 21), [0, 1, 2]);
  assert.deepEqual(visiblePins(pts, { x0: 90, y0: 90, x1: 110, y1: 110 }, 21), [0, 1]);
});

test('panning never swaps a pin for its neighbour', () => {
  const pts = Array.from({ length: 500 }, (_, i) => [100 + ((i * 37) % 100) / 1000, 100 + ((i * 61) % 100) / 1000]);
  const all = new Set(visiblePins(pts, WORLD, 13));
  assert.ok(all.size < pts.length);
  // Away from the box's edge, a smaller box shows the same pins.
  const cell = CLUMP / 2 ** 13;
  const box = { x0: 100.02, y0: 100.02, x1: 100.08, y1: 100.08 };
  const inner = ([x, y]) => x > box.x0 + cell && x < box.x1 - cell && y > box.y0 + cell && y < box.y1 - cell;
  assert.deepEqual(visiblePins(pts, box, 13).filter((i) => inner(pts[i])), [...all].filter((i) => inner(pts[i])));
});

// As much of Leaflet as pinLayer touches.
function fakeLeaflet(view) {
  const L = { Layer: { extend: (proto) => function Pins() { Object.assign(this, proto); } } };
  const on = new Set();
  const map = {
    getZoom: () => 18, removeLayer: (m) => on.delete(m),
    getBounds: () => ({ pad: () => ({ getNorth: () => view.n, getSouth: () => view.s, getWest: () => view.w, getEast: () => view.e }) }),
  };
  const make = (p) => { const m = { p, open: false, isPopupOpen: () => m.open, addTo: () => { on.add(m); return m; } }; return m; };
  return { L, map, on, make };
}

test('the layer follows the view, keeps an open popup, and leaves nothing behind', () => {
  const view = { n: 51, s: 50, w: 4, e: 5 };
  const { L, map, on, make } = fakeLeaflet(view);
  let made = 0;
  const layer = pinLayer(L, [{ lat: 50.2, lon: 4.2 }, { lat: 50.4, lon: 4.4 }, { lat: 60, lon: 10 }], (p) => { made++; return make(p); });
  layer._map = map;
  layer.onAdd(map);
  assert.equal(on.size, 2);
  assert.equal(made, 2, 'a pin out of view is not even made');
  [...on][0].open = true;
  Object.assign(view, { n: 61, s: 59, w: 9, e: 11 });
  layer._sync();
  assert.deepEqual([...on].map((m) => m.p.lat), [50.2, 60]);
  layer.onRemove(map);
  assert.equal(on.size, 0);
});
