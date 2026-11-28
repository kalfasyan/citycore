// Belgian map coordinates to and from GPS (WGS84) latitude/longitude, with no dependencies.
//
// - Lambert 72 (EPSG:31370): Belgian Datum 1972 on the Hayford 1924 ellipsoid. The datum shift to
//   WGS84 is the 7-parameter transformation EPSG uses for Belgium (the same one as proj4's
//   +towgs84 for 31370), good to about a metre, which is plenty for "what is around this house".
// - Lambert 2008 (EPSG:3812): on ETRS89, which equals WGS84 to well under a metre in Belgium.
//
// Both are Lambert Conformal Conic projections with two standard parallels.

const D = Math.PI / 180;
const SEC = D / 3600;

const HAYFORD = { a: 6378388, f: 1 / 297 };
const GRS80 = { a: 6378137, f: 1 / 298.257222101 };
const WGS84 = { a: 6378137, f: 1 / 298.257223563 };

const DEFS = {
  31370: {
    name: 'Lambert 72', ellps: HAYFORD,
    lat0: 90, lon0: 4.36748666666667, lat1: 51.1666672333333, lat2: 49.8333339, x0: 150000.013, y0: 5400088.438,
    // dx, dy, dz (m), rx, ry, rz (arc seconds, position vector), ds (ppm)
    towgs84: [-106.8686, 52.2978, -103.7239, 0.3366, -0.457, 1.8422, -1.2747],
  },
  3812: {
    name: 'Lambert 2008', ellps: GRS80,
    lat0: 50.797815, lon0: 4.35921583333333, lat1: 49.8333333333333, lat2: 51.1666666666667, x0: 649328, y0: 665262,
    towgs84: null,
  },
};
// Names people use for them.
const ALIASES = { 31370: 31370, l72: 31370, lambert72: 31370, 'epsg:31370': 31370, 3812: 3812, l08: 3812, l2008: 3812, lambert2008: 3812, 'epsg:3812': 3812 };

export function crsCode(crs) {
  const c = ALIASES[String(crs ?? '').trim().toLowerCase().replace(/[\s_-]/g, '')];
  if (!c) throw new Error(`Unknown coordinate system "${crs}". Use 31370 (Lambert 72) or 3812 (Lambert 2008).`);
  return c;
}

function lccConsts(p) {
  const { a, f } = p.ellps;
  const e = Math.sqrt(2 * f - f * f);
  const m = (phi) => Math.cos(phi) / Math.sqrt(1 - (e * Math.sin(phi)) ** 2);
  const t = (phi) => Math.tan(Math.PI / 4 - phi / 2) / ((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi))) ** (e / 2);
  const p1 = p.lat1 * D; const p2 = p.lat2 * D; const p0 = p.lat0 * D;
  const n = (Math.log(m(p1)) - Math.log(m(p2))) / (Math.log(t(p1)) - Math.log(t(p2)));
  const F = m(p1) / (n * t(p1) ** n);
  const r0 = a * F * (p.lat0 === 90 ? 0 : t(p0) ** n);
  return { a, e, n, F, r0, t };
}
const consts = Object.fromEntries(Object.entries(DEFS).map(([k, p]) => [k, lccConsts(p)]));

function lccInverse(p, k, x, y) {
  const { a, e, n, F, r0 } = k;
  const dx = x - p.x0; const dy = r0 - (y - p.y0);
  const r = Math.sign(n) * Math.hypot(dx, dy);
  const theta = Math.atan2(Math.sign(n) * dx, Math.sign(n) * dy);
  const tt = (r / (a * F)) ** (1 / n);
  let phi = Math.PI / 2 - 2 * Math.atan(tt);
  for (let i = 0; i < 10; i++) {
    const es = e * Math.sin(phi);
    const next = Math.PI / 2 - 2 * Math.atan(tt * ((1 - es) / (1 + es)) ** (e / 2));
    if (Math.abs(next - phi) < 1e-12) { phi = next; break; }
    phi = next;
  }
  return { lat: phi / D, lon: theta / n / D + p.lon0 };
}

function lccForward(p, k, lat, lon) {
  const { a, n, F, r0, t } = k;
  const r = a * F * t(lat * D) ** n;
  const theta = n * (lon - p.lon0) * D;
  return { x: p.x0 + r * Math.sin(theta), y: p.y0 + r0 - r * Math.cos(theta) };
}

// Geodetic <-> geocentric, and the 7-parameter (position vector) Helmert shift.
function toXYZ({ lat, lon }, { a, f }) {
  const e2 = 2 * f - f * f;
  const s = Math.sin(lat * D); const N = a / Math.sqrt(1 - e2 * s * s);
  return [N * Math.cos(lat * D) * Math.cos(lon * D), N * Math.cos(lat * D) * Math.sin(lon * D), N * (1 - e2) * s];
}
function fromXYZ([X, Y, Z], { a, f }) {
  const e2 = 2 * f - f * f; const p = Math.hypot(X, Y);
  let lat = Math.atan2(Z, p * (1 - e2));
  for (let i = 0; i < 10; i++) {
    const N = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
    lat = Math.atan2(Z + e2 * N * Math.sin(lat), p);
  }
  return { lat: lat / D, lon: Math.atan2(Y, X) / D };
}
function helmert([X, Y, Z], [dx, dy, dz, rx, ry, rz, ds], sign = 1) {
  const s = 1 + sign * ds * 1e-6; const Rx = sign * rx * SEC; const Ry = sign * ry * SEC; const Rz = sign * rz * SEC;
  return [
    sign * dx + s * (X - Rz * Y + Ry * Z),
    sign * dy + s * (Rz * X + Y - Rx * Z),
    sign * dz + s * (-Ry * X + Rx * Y + Z),
  ];
}

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const r2 = (v) => Math.round(v * 100) / 100;

// Belgian x/y (metres) to WGS84 {lat, lon}.
export function toWgs84(x, y, crs = 31370) {
  const c = crsCode(crs); const p = DEFS[c];
  const g = lccInverse(p, consts[c], Number(x), Number(y));
  const w = p.towgs84 ? fromXYZ(helmert(toXYZ(g, p.ellps), p.towgs84), WGS84) : g;
  return { lat: r6(w.lat), lon: r6(w.lon) };
}

// WGS84 lat/lon to Belgian x/y (metres).
export function fromWgs84(lat, lon, crs = 31370) {
  const c = crsCode(crs); const p = DEFS[c];
  const g = p.towgs84 ? fromXYZ(helmert(toXYZ({ lat, lon }, WGS84), p.towgs84, -1), p.ellps) : { lat, lon };
  const { x, y } = lccForward(p, consts[c], g.lat, g.lon);
  return { x: r2(x), y: r2(y) };
}

// Accepts {lat, lon} or {x, y, crs} and returns the point in all three systems.
export function normalizePoint(where) {
  if (!where || typeof where !== 'object') throw new Error('Give a point as {lat, lon} or {x, y, crs}.');
  let lat; let lon;
  if (where.lat != null && where.lon != null) {
    lat = Number(where.lat); lon = Number(where.lon);
  } else if (where.x != null && where.y != null) {
    ({ lat, lon } = toWgs84(where.x, where.y, where.crs ?? 31370));
  } else {
    throw new Error('Give a point as {lat, lon} or {x, y, crs}.');
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('That point is not a valid coordinate.');
  return { lat: r6(lat), lon: r6(lon), lambert72: fromWgs84(lat, lon, 31370), lambert2008: fromWgs84(lat, lon, 3812) };
}
