// A city's map grid coordinates (metres) to and from GPS (WGS84) latitude/longitude, with proj4
// (vendor/proj4, loaded the same way in Node and in a browser).
//
// Which grids a city uses is in its city file: CITY.crs = [{ id, epsg, name, aliases, def }]. The
// first is the default for {x, y} without a crs, and normalizePoint() answers in every one of them
// (keyed by `id`). `def` is the proj4 definition, from the EPSG register (epsg.io/<code>.proj4);
// it may be left out for the grids built in below. Any other grid works too when asked by its EPSG
// code (if built in) or by a proj4 definition string ("+proj=...").

await import('../vendor/proj4/proj4.js'); // a UMD build: sets globalThis.proj4 in Node and browsers
const proj4 = globalThis.proj4;
const { CITY } = await import('../js/city.js');

// Built in: the definitions as published by EPSG (towgs84: the 7-parameter shift EPSG gives).
const BUILTIN = {
  3857: { name: 'Web Mercator', def: 'EPSG:3857' }, // proj4's own definition
  31370: {
    name: 'Belgian Lambert 72',
    def: '+proj=lcc +lat_0=90 +lon_0=4.36748666666667 +lat_1=51.1666672333333 +lat_2=49.8333339 +x_0=150000.013 +y_0=5400088.438 +ellps=intl +towgs84=-106.8686,52.2978,-103.7239,0.3366,-0.457,1.8422,-1.2747 +units=m +no_defs',
  },
  3812: {
    name: 'Belgian Lambert 2008',
    def: '+proj=lcc +lat_0=50.797815 +lon_0=4.35921583333333 +lat_1=49.8333333333333 +lat_2=51.1666666666667 +x_0=649328 +y_0=665262 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs',
  },
};
// UTM zones: WGS 84 north (326zz) and south (327zz), and ETRS89 (258zz, zones 28 to 38).
function utm(code) {
  const z = code % 100;
  if (code >= 32601 && code <= 32660) return { name: `WGS 84 / UTM zone ${z}N`, def: `+proj=utm +zone=${z} +datum=WGS84 +units=m +no_defs` };
  if (code >= 32701 && code <= 32760) return { name: `WGS 84 / UTM zone ${z}S`, def: `+proj=utm +zone=${z} +south +datum=WGS84 +units=m +no_defs` };
  if (code >= 25828 && code <= 25838) return { name: `ETRS89 / UTM zone ${z}N`, def: `+proj=utm +zone=${z} +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs` };
  return null;
}

const key = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s_-]/g, '');
/** The city's grids, with their definitions filled in. */
export const CITY_CRS = (CITY.crs || []).map((c) => ({ ...c, def: c.def || BUILTIN[c.epsg]?.def || utm(c.epsg)?.def, name: c.name || BUILTIN[c.epsg]?.name || utm(c.epsg)?.name }));

/** The EPSG code (a number) or proj4 definition (a string) a crs names. Throws for one it does not know. */
export function crsCode(crs) {
  if (typeof crs === 'string' && crs.trim().startsWith('+proj=')) return crs.trim();
  const k = key(crs);
  const epsg = /^(epsg:)?\d+$/.test(k) ? Number(k.replace('epsg:', '')) : null;
  const own = CITY_CRS.find((c) => (epsg != null ? c.epsg === epsg : c.id === k || (c.aliases || []).map(key).includes(k)));
  if (own) return own.epsg ?? own.def;
  if (epsg != null && (BUILTIN[epsg] || utm(epsg))) return epsg;
  const known = [...CITY_CRS.map((c) => `${c.epsg ?? c.id} (${c.name})`), ...Object.keys(BUILTIN).filter((n) => !CITY_CRS.some((c) => c.epsg === Number(n)))];
  throw new Error(`Unknown coordinate system "${crs}". Use an EPSG code (${known.join(', ')}, or a UTM zone such as 32631), or a proj4 definition ("+proj=...").`);
}

function defOf(crs) {
  const c = crsCode(crs);
  if (typeof c === 'string') return c;
  return CITY_CRS.find((x) => x.epsg === c)?.def || BUILTIN[c]?.def || utm(c).def;
}

/** The crs that {x, y} without one is in: the city's first grid. */
export function defaultCrs() {
  if (!CITY_CRS.length) throw new Error(`Give the coordinate system of x/y (crs): ${CITY.name} names no default grid (CITY.crs).`);
  return CITY_CRS[0].epsg ?? CITY_CRS[0].def;
}

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const r2 = (v) => Math.round(v * 100) / 100;

// Grid x/y (metres) to WGS84 {lat, lon}, rounded to 6 decimals (about 10 cm). `{ round: false }`
// keeps every digit, for a caller that rounds itself or tests points against a line: rounding
// twice moves points, and a point on a boundary can then fall on the other side.
export function toWgs84(x, y, crs = defaultCrs(), { round = true } = {}) {
  const [lon, lat] = proj4(defOf(crs), 'EPSG:4326', [Number(x), Number(y)]);
  return round ? { lat: r6(lat), lon: r6(lon) } : { lat, lon };
}

// WGS84 lat/lon to grid x/y (metres).
export function fromWgs84(lat, lon, crs = defaultCrs()) {
  const [x, y] = proj4('EPSG:4326', defOf(crs), [Number(lon), Number(lat)]);
  return { x: r2(x), y: r2(y) };
}

// Accepts {lat, lon} or {x, y, crs} and returns the point in WGS84 and in each of the city's grids.
export function normalizePoint(where) {
  if (!where || typeof where !== 'object') throw new Error('Give a point as {lat, lon} or {x, y, crs}.');
  let lat; let lon;
  if (where.lat != null && where.lon != null) {
    lat = Number(where.lat); lon = Number(where.lon);
  } else if (where.x != null && where.y != null) {
    ({ lat, lon } = toWgs84(where.x, where.y, where.crs ?? defaultCrs()));
  } else {
    throw new Error('Give a point as {lat, lon} or {x, y, crs}.');
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('That point is not a valid coordinate.');
  return { lat: r6(lat), lon: r6(lon), ...Object.fromEntries(CITY_CRS.map((c) => [c.id, fromWgs84(lat, lon, c.epsg ?? c.def)])) };
}
