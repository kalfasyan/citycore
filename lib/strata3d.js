// The core sample in 3D (js/strata3d.js): the parts that need no browser, so the tests can run them.
//
//   sheetBox(lat, lon, metres)          the square of ground around a spot, in Web Mercator metres
//   toPixel(box, size, lat, lon)        where a point falls on a sheet drawn `size` pixels wide
//   wmsMapUrl(url, layer, box, size)    a WMS GetMap request for exactly that square
//   tileZoom(box, size, maxZoom)        the tile zoom that fills `size` pixels without upscaling much
//   tilesFor(box, size, z)              the tiles covering the square, each with where to draw it
//   chooseSheets(strataIds, overlays, on, drawable)
//                                       which layers go on which sheet, top to bottom
//   perspective, lookAt, multiply, orbitEye, project
//                                       the little matrix maths a WebGL camera needs

/** The strata that become sheets, top to bottom. Nearby and Home have no map of their own. */
export const SHEET_ORDER = ['sky', 'surface', 'outdoors', 'rules', 'water', 'underground'];
/** How much ground a sheet shows: a square this many metres wide, centred on the spot. */
export const SHEET_METRES = 1200;

const R = 6378137;
const RAD = Math.PI / 180;
const WORLD = 2 * Math.PI * R;

export function toMercator(lat, lon) {
  return [R * lon * RAD, R * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2))];
}

/** The square `metres` wide on the ground around a spot, as a Web Mercator box. */
export function sheetBox(lat, lon, metres = SHEET_METRES) {
  const [x, y] = toMercator(lat, lon);
  const h = metres / 2 / Math.cos(lat * RAD); // Mercator metres are stretched by 1 / cos(latitude)
  return { minx: x - h, miny: y - h, maxx: x + h, maxy: y + h };
}

/** [x, y] in pixels on a sheet `size` pixels wide; north is up (y = 0). */
export function toPixel(box, size, lat, lon) {
  const [x, y] = toMercator(lat, lon);
  return [((x - box.minx) / (box.maxx - box.minx)) * size, ((box.maxy - y) / (box.maxy - box.miny)) * size];
}

/** WMS 1.3.0 GetMap for the box, as a transparent PNG. Keeps any parameters already in `url`. */
export function wmsMapUrl(url, layer, box, size) {
  const q = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: layer, STYLES: '', CRS: 'EPSG:3857',
    BBOX: [box.minx, box.miny, box.maxx, box.maxy].map((v) => v.toFixed(2)).join(','),
    WIDTH: String(size), HEIGHT: String(size), FORMAT: 'image/png', TRANSPARENT: 'true',
  });
  return `${url}${url.includes('?') ? (/[?&]$/.test(url) ? '' : '&') : '?'}${q}`;
}

/** The zoom whose 256-pixel tiles come closest to `size` pixels across the box, at most `maxZoom`. */
export function tileZoom(box, size, maxZoom = 19) {
  const z = Math.round(Math.log2((size * WORLD) / (256 * (box.maxx - box.minx))));
  return Math.max(0, Math.min(maxZoom, z));
}

/**
 * The tiles of zoom `z` that cover the box: { z, x, y, dx, dy, dw } with dx, dy, dw the place and
 * width (pixels) to draw each one on a sheet `size` pixels wide. Far zooms (one tile bigger than the
 * sheet, as for rain radar) give a single tile drawn larger than the sheet, cropped by the canvas.
 */
export function tilesFor(box, size, z) {
  const n = 2 ** z;
  const tw = WORLD / n; // metres per tile
  const col = (x) => (x + WORLD / 2) / tw;
  const row = (y) => (WORLD / 2 - y) / tw;
  const x0 = Math.floor(col(box.minx)); const x1 = Math.floor(col(box.maxx - 1e-6));
  const y0 = Math.floor(row(box.maxy)); const y1 = Math.floor(row(box.miny + 1e-6));
  const scale = size / (box.maxx - box.minx); // pixels per metre
  const dw = tw * scale;
  const out = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (y < 0 || y >= n) continue;
      const left = x * tw - WORLD / 2; const top = WORLD / 2 - y * tw;
      out.push({ z, x: ((x % n) + n) % n, y, dx: (left - box.minx) * scale, dy: (box.maxy - top) * scale, dw });
    }
  }
  return out;
}

/** A tile template ({z}, {x}, {y}) filled in. */
export const tileUrl = (tpl, { z, x, y }) => tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);

/**
 * Which layers go on which sheet. One sheet per stratum the city has (in SHEET_ORDER): the layers of
 * that stratum the visitor has switched on, else its first layer that can be drawn, so every sheet
 * shows something without asking. Sky and Surface always get a sheet (Surface carries the base map
 * even with no layer). Layers `drawable` refuses (a satellite search, for instance) are left out.
 */
export function chooseSheets(strataIds, overlays, on, drawable) {
  const have = new Set(strataIds);
  const sheets = [];
  for (const id of SHEET_ORDER) {
    if (!have.has(id) && id !== 'sky' && id !== 'surface') continue;
    const group = overlays.filter((o) => o.group === id && drawable(o));
    const chosen = group.filter((o) => on.has(o.id));
    const layers = chosen.length ? chosen : id === 'surface' ? [] : group.slice(0, 1);
    if (!layers.length && id !== 'surface' && id !== 'sky') continue;
    sheets.push({ id, layers, picked: chosen.length > 0 });
  }
  return sheets;
}

// ---------- camera maths (column-major 4 x 4, as WebGL wants) ----------
export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2); const nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = unit(sub(eye, target)); const x = unit(cross(up, z)); const y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
export function multiply(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
/** Where the camera sits: around `target`, `yaw` radians round (0: looking north), `pitch` above the ground. */
export function orbitEye(target, yaw, pitch, dist) {
  return [target[0] + dist * Math.cos(pitch) * Math.sin(yaw), target[1] + dist * Math.sin(pitch), target[2] + dist * Math.cos(pitch) * Math.cos(yaw)];
}
/** A point to screen pixels: [x, y, depth] (depth > 1 or < -1: behind the camera or too far). */
export function project(m, [x, y, z], w, h) {
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const cz = m[2] * x + m[6] * y + m[10] * z + m[14];
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [((cx / cw) + 1) / 2 * w, (1 - cy / cw) / 2 * h, cz / cw];
}
