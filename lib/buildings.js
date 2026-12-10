// The city's saved buildings (data/buildings/<id>/, scripts/fetch-buildings.py), read without a browser:
// the cell grid, one cell decoded, how tall a building is, and which height class it falls in. The
// "Buildings by height" map layer (js/buildings-layer.js) and the optional 3D view both use it.
//
//   parseMetres(text)               a length tag ("12", "12 m", "40 ft") in metres, or null
//   buildingHeight(tags)            { h (metres), from: 'height' | 'levels' | 'typical' } for OSM-style tags
//   cellsFor(box, index)            the names of the saved cells a lat/lon box needs
//   decodeCell(json, index)         one saved cell as [{ ring, h, from, height, floors }]
//   heightClass(building)           0..4 by height, 5 when the height is not known
//   describeHeight(building)        what is known about one building: { kind, m, floors }
//
// Saved cells hold, per building, the height in decimetres (or 0) and the floors (or 0). A height is
// never invented for the map layer: `from` says where `h` came from, and 'typical' (a guess from the
// kind of building, only so a 3D block can stand up) counts as "not known" in colours and words.

export const LEVEL_M = 3; // metres per storey
export const TYPICAL_M = {
  house: 7, detached: 7, semidetached_house: 7, terrace: 8, bungalow: 4, residential: 10, apartments: 13, dormitory: 13,
  church: 18, cathedral: 30, chapel: 8, mosque: 12, synagogue: 12, temple: 10,
  commercial: 10, retail: 8, office: 14, supermarket: 7, industrial: 9, warehouse: 9, hangar: 10,
  school: 11, university: 14, college: 12, hospital: 16, public: 11, civic: 11, government: 12, train_station: 12, hotel: 15,
  garage: 3, garages: 3, shed: 3, carport: 3, roof: 4, hut: 3, cabin: 3, greenhouse: 4, kiosk: 3, toilets: 3, service: 4, transformer_tower: 6,
};
export const DEFAULT_M = 8;

/** The height classes, upper limits in metres: under 6, 6 to 12, 12 to 20, 20 to 35, 35 and over. */
export const HEIGHT_LIMITS = [6, 12, 20, 35];
/** The class of a building whose height is not known. */
export const UNKNOWN_CLASS = HEIGHT_LIMITS.length + 1;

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

/** The lat/lon box one saved cell covers, from its name ("7_6") and the index. */
export function cellBox(name, index) {
  const [r, c] = name.split('_').map(Number);
  const [s0, w0] = index.origin; const [dl, dw] = index.cell;
  return { s: s0 + r * dl, w: w0 + c * dw, n: s0 + (r + 1) * dl, e: w0 + (c + 1) * dw };
}

/**
 * One saved cell as [{ ring: [[lat, lon], ...], h, from, height, floors }]. `h` and `from` are
 * buildingHeight's; `height` is the measured height in metres or null, `floors` the storeys or 0.
 */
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
    return { ring, ...buildingHeight(tags), height: hdm ? hdm / 10 : null, floors: floors || 0 };
  });
}

// ---------- height classes ----------

/** 0 (under 6 m) to 4 (35 m and over); UNKNOWN_CLASS when no height or floors were saved for it. */
export function heightClass(b) {
  if (!b || b.from === 'typical') return UNKNOWN_CLASS;
  const i = HEIGHT_LIMITS.findIndex((limit) => b.h < limit);
  return i < 0 ? HEIGHT_LIMITS.length : i;
}

/**
 * What the data says about one building, for the words on the map:
 *   { kind: 'height', m, floors }   a measured height (floors 0 when not known)
 *   { kind: 'floors', floors }      floors only: the height is an estimate
 *   { kind: 'unknown' }             neither
 */
export function describeHeight(b) {
  if (b?.from === 'height') return { kind: 'height', m: Math.round(b.h), floors: b.floors || 0 };
  if (b?.from === 'levels' && b.floors > 0) return { kind: 'floors', floors: b.floors };
  return { kind: 'unknown' };
}

/** The class colours: five steps from low to tall, then grey for "not known". Light and dark maps. */
export const HEIGHT_COLOURS = {
  light: ['#f3e3a3', '#f0b45f', '#e3733c', '#b53a3d', '#6a2159', '#a5a2ad'],
  dark: ['#fff0a8', '#ffc26a', '#ff8a52', '#f2506f', '#b35bde', '#7c7a8c'],
};
/** The colour of a class, for the dark map or the light one. */
export const heightColour = (cls, dark) => HEIGHT_COLOURS[dark ? 'dark' : 'light'][cls];
