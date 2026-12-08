// The core sample in 3D (js/strata3d.js): the parts that need no browser, so the tests can run them.
//
//   sheetBox(lat, lon, metres)          the square of ground around a spot, in Web Mercator metres
//   toPixel(box, size, lat, lon)        where a point falls on a sheet drawn `size` pixels wide
//   wmsMapUrl(url, layer, box, size)    a WMS GetMap request for exactly that square
//   tileZoom(box, size, maxZoom)        the tile zoom that fills `size` pixels without upscaling much
//   tilesFor(box, size, z)              the tiles covering the square, each with where to draw it
//   fitTiles(box, size, maxZoom, max)   the sharpest full cover with at most `max` tiles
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

/**
 * The tiles to draw a layer with: the sharpest zoom (at most `maxZoom`) whose cover of the box needs
 * no more than `maxTiles` tiles. Never drops tiles from a cover, which would leave a strip blank.
 */
export function fitTiles(box, size, maxZoom = 19, maxTiles = 25) {
  for (let z = tileZoom(box, size, maxZoom); ; z--) {
    const tiles = tilesFor(box, size, z);
    if (tiles.length <= maxTiles || z <= 0) return tiles;
  }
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

// ---------- 3D buildings on the surface sheet ----------
// Footprints from OpenStreetMap (worldwide). Height from the `height` tag where mapped, else from
// `building:levels`, else a typical height for the kind of building, so every footprint stands up.
// Heights are drawn exaggerated (BUILDING_EXAGGERATION) so they read at the scale of a whole sheet.

export const BUILDING_EXAGGERATION = 2;
const LEVEL_M = 3; // metres per storey
const TYPICAL_M = {
  house: 7, detached: 7, semidetached_house: 7, terrace: 8, bungalow: 4, residential: 10, apartments: 13, dormitory: 13,
  church: 18, cathedral: 30, chapel: 8, mosque: 12, synagogue: 12, temple: 10,
  commercial: 10, retail: 8, office: 14, supermarket: 7, industrial: 9, warehouse: 9, hangar: 10,
  school: 11, university: 14, college: 12, hospital: 16, public: 11, civic: 11, government: 12, train_station: 12, hotel: 15,
  garage: 3, garages: 3, shed: 3, carport: 3, roof: 4, hut: 3, cabin: 3, greenhouse: 4, kiosk: 3, toilets: 3, service: 4, transformer_tower: 6,
};
const DEFAULT_M = 8;

/** A length tag in metres ("12", "12 m", "12.5", "40 ft"), or null. */
export function parseMetres(v) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(m|metres?|meters?|ft|feet|')?\s*$/i.exec(String(v ?? ''));
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  return /ft|feet|'/i.test(m[2] || '') ? n * 0.3048 : n;
}

/** { h (metres), from: 'height' | 'levels' | 'typical' } for a building's tags. */
export function buildingHeight(tags = {}) {
  const h = parseMetres(tags.height);
  if (h && h > 0 && h < 1000) return { h, from: 'height' };
  const lv = parseFloat(tags['building:levels']);
  if (lv > 0 && lv < 200) return { h: lv * LEVEL_M + (parseFloat(tags['roof:levels']) || 0) * LEVEL_M * 0.6 + 1, from: 'levels' };
  return { h: TYPICAL_M[tags.building] ?? DEFAULT_M, from: 'typical' };
}

/**
 * The Overpass query for every building way in a box: shapes without tags (light), and only the
 * three tags a height needs, through `convert` (a few bytes per building instead of every tag).
 */
export function buildingsQuery({ s, w, n, e }) {
  const bb = [s, w, n, e].map((v) => v.toFixed(6)).join(',');
  return `[out:json][timeout:40];way["building"](${bb})->.b;.b out ids geom qt;` +
    '.b convert t ::id=id(),building=t["building"],height=t["height"],levels=t["building:levels"],roof_levels=t["roof:levels"];out;';
}

/** Overpass's answer to buildingsQuery as [{ ring: [[lat, lon], ...], h, from }]. */
export function parseBuildings(json) {
  const tags = new Map();
  for (const el of json?.elements || []) {
    if (el.type === 't') {
      const t = el.tags || {};
      tags.set(el.id, { building: t.building, height: t.height, 'building:levels': t.levels, 'roof:levels': t.roof_levels });
    }
  }
  const out = [];
  for (const el of json?.elements || []) {
    if (el.type !== 'way' || !el.geometry || el.geometry.length < 4) continue;
    const ring = el.geometry.map((p) => [p.lat, p.lon]);
    out.push({ ring, ...buildingHeight(tags.get(el.id)) });
  }
  return out;
}

/** The lat/lon box of a Web Mercator box, for a query. */
export function boxLatLon(box) {
  const lat = (y) => (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / RAD;
  return { s: lat(box.miny), n: lat(box.maxy), w: box.minx / R / RAD, e: box.maxx / R / RAD };
}

/** Triangles of a simple polygon ([[x, y], ...], no repeated last point): index triples, by ear clipping. */
export function triangulate(pts) {
  const n = pts.length;
  if (n < 3) return [];
  let area = 0;
  for (let i = 0; i < n; i++) { const [x1, y1] = pts[i]; const [x2, y2] = pts[(i + 1) % n]; area += x1 * y2 - x2 * y1; }
  const idx = [...Array(n).keys()];
  if (area < 0) idx.reverse(); // counter-clockwise from here on
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  const tris = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length]; const i1 = idx[k]; const i2 = idx[(k + 1) % idx.length];
      const a = pts[i0]; const b = pts[i1]; const c = pts[i2];
      if (cross(a, b, c) <= 0) continue; // a reflex corner is no ear
      let ear = true;
      for (const j of idx) if (j !== i0 && j !== i1 && j !== i2 && inside(pts[j], a, b, c)) { ear = false; break; }
      if (!ear) continue;
      tris.push(i0, i1, i2); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break; // a self-touching outline: the rest is fanned below
  }
  for (let k = 1; k + 1 < idx.length; k++) tris.push(idx[0], idx[k], idx[k + 1]);
  return tris;
}

/**
 * Buildings as triangles on a sheet (x and z from -1 to 1, north at z = -1, ground at y = 0):
 * { pos, nrm, tone (0 low .. 1 tall), count }. Buildings reaching outside the sheet's rounded
 * square are left out, and so are those under `minMetres` across. `corner` is the rounding radius, in
 * the same units.
 */
export function extrudeBuildings(buildings, box, { exaggeration = BUILDING_EXAGGERATION, corner = 0.09, tallest = 40, minMetres = 4 } = {}) {
  const cx = (box.minx + box.maxx) / 2; const cy = (box.miny + box.maxy) / 2; const half = (box.maxx - box.minx) / 2;
  const pos = []; const nrm = []; const tone = [];
  const inSquare = ([x, z]) => {
    const ax = Math.abs(x); const az = Math.abs(z);
    if (ax > 0.985 || az > 0.985) return false;
    const c = 1 - corner;
    return !(ax > c && az > c) || Math.hypot(ax - c, az - c) <= corner - 0.015;
  };
  for (const b of buildings) {
    const k = 1 / Math.cos(((b.ring[0][0]) * Math.PI) / 180); // Mercator stretch at this latitude
    let pts = b.ring.map(([lat, lon]) => { const [x, y] = toMercator(lat, lon); return [(x - cx) / half, -(y - cy) / half]; });
    if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts = pts.slice(0, -1);
    if (pts.length < 3 || !pts.every(inSquare)) continue;
    // Sheds and kiosks under `minMetres` across vanish at this scale anyway: leaving them out keeps phones fast.
    const xs = pts.map((p) => p[0]); const zs = pts.map((p) => p[1]);
    if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * half / k < minMetres) continue;
    const top = (b.h * k / half) * exaggeration;
    const t = Math.min(1, b.h / tallest);
    // Roof
    for (const i of triangulate(pts)) { pos.push(pts[i][0], top, pts[i][1]); nrm.push(0, 1, 0); tone.push(t); }
    // Walls, each facing outwards (the outline is made counter-clockwise in x, z first).
    let area = 0;
    for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i]; const [x2, z2] = pts[(i + 1) % pts.length]; area += x1 * z2 - x2 * z1; }
    const ring = area < 0 ? [...pts].reverse() : pts;
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i]; const [x2, z2] = ring[(i + 1) % ring.length];
      const len = Math.hypot(x2 - x1, z2 - z1) || 1;
      const nx = (z2 - z1) / len; const nz = -(x2 - x1) / len; // outward for a counter-clockwise outline in x, z
      for (const [x, y, z] of [[x1, 0, z1], [x2, 0, z2], [x2, top, z2], [x1, 0, z1], [x2, top, z2], [x1, top, z1]]) {
        pos.push(x, y, z); nrm.push(nx, 0, nz); tone.push(t * (y ? 1 : 0.55));
      }
    }
  }
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), tone: Float32Array.from(tone), count: pos.length / 3 };
}

// ---------- saved buildings (scripts/fetch-buildings.py) ----------
// A city's footprints are saved in cells of about 1 km (data/buildings/<id>/<row>_<col>.json) with an
// index.json that says where the grid starts, how big a cell is and which cells exist.

/** The names of the saved cells a lat/lon box needs, from the index. */
export function cellsFor({ s, w, n, e }, index) {
  const [s0, w0] = index.origin; const [dl, dw] = index.cell;
  const have = new Set(index.cells);
  const out = [];
  for (let r = Math.floor((s - s0) / dl); r <= Math.floor((n - s0) / dl); r++) {
    for (let c = Math.floor((w - w0) / dw); c <= Math.floor((e - w0) / dw); c++) {
      if (have.has(`${r}_${c}`)) out.push(`${r}_${c}`);
    }
  }
  return out;
}

/** One saved cell as [{ ring: [[lat, lon], ...], h, from }], heights as buildingHeight works them out. */
export function decodeCell(json, index) {
  const q = index.q || 1e5;
  return (json?.b || []).map((row) => {
    const [hdm, floors, cls, lat0, lon0] = row;
    const ring = [[lat0 / q, lon0 / q]];
    let la = lat0; let lo = lon0;
    for (let k = 5; k + 1 < row.length; k += 2) { la += row[k]; lo += row[k + 1]; ring.push([la / q, lo / q]); }
    const tags = { building: index.classes?.[cls] };
    if (hdm) tags.height = String(hdm / 10);
    if (floors) tags['building:levels'] = String(floors);
    return { ring, ...buildingHeight(tags) };
  });
}
