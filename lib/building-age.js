// When the homes in each neighbourhood were built, from the Belgian land register (cadastre).
//
// The construction year of a single building is not open data in Belgium: the cadastre keeps it per
// parcel for tax purposes, and only owners and notaries may see it. What FPS Finance (General
// Administration of Patrimonial Documentation) does publish, under CC BY 4.0, is the dataset
// "Characteristics of the cadastral parcels - Condition of the building": for every statistical
// sector (a neighbourhood of a few hundred homes), how many parcels were built in each period.
// scripts/fetch-building-age.mjs joins it with Statbel's sector outlines and saves the result as
// the city's BUILDING_AGE file; the map colours each sector by when its typical home was built.
//
// Pure functions only (no network, no DOM): used by the script, the map and the tests.

// The construction periods of the dataset, in its column order (FPS Finance technical
// specification BuildingState_20260101, attributes Built1849 to Built2021, read 2026-12-01).
export const PERIODS = [
  { col: 'Built1849', from: null, to: 1849, label: 'before 1850' },
  { col: 'Built1850', from: 1850, to: 1874, label: '1850–1874' },
  { col: 'Built1875', from: 1875, to: 1899, label: '1875–1899' },
  { col: 'Built1900', from: 1900, to: 1918, label: '1900–1918' },
  { col: 'Built1919', from: 1919, to: 1930, label: '1919–1930' },
  { col: 'Built1931', from: 1931, to: 1940, label: '1931–1940' },
  { col: 'Built1941', from: 1941, to: 1950, label: '1941–1950' },
  { col: 'Built1951', from: 1951, to: 1960, label: '1951–1960' },
  { col: 'Built1961', from: 1961, to: 1970, label: '1961–1970' },
  { col: 'Built1971', from: 1971, to: 1980, label: '1971–1980' },
  { col: 'Built1981', from: 1981, to: 1990, label: '1981–1990' },
  { col: 'Built1991', from: 1991, to: 2000, label: '1991–2000' },
  { col: 'Built2001', from: 2001, to: 2010, label: '2001–2010' },
  { col: 'Built2011', from: 2011, to: 2020, label: '2011–2020' },
  { col: 'Built2021', from: 2021, to: null, label: '2021 or later' },
];
// Parcels of these kinds are homes: houses (one family) and apartments (one parcel per apartment).
export const HOME_TYPES = ['TYPE_HOUSE', 'TYPE_APART'];

// The map's colour classes, by the period in which the middle (median) home was built.
// Viridis, old (dark) to new (light): readable for colour-blind viewers and in print.
export const CLASSES = [
  { to: 1899, label: 'Before 1900', color: '#440154' },
  { to: 1930, label: '1900 to 1930', color: '#414487' },
  { to: 1960, label: '1931 to 1960', color: '#2a788e' },
  { to: 1980, label: '1961 to 1980', color: '#22a884' },
  { to: 2000, label: '1981 to 2000', color: '#7ad151' },
  { to: Infinity, label: '2001 or later', color: '#fde725' },
];
export const FEW = { label: 'Too few homes to say', color: '#9ca3af' };
// Below this many homes with a known period, a sector is shown grey rather than coloured.
export const MIN_HOMES = 10;

// ---------- Belgian Lambert 2008 (EPSG:3812) to latitude/longitude (ETRS89 ≈ WGS 84) ----------
// Lambert Conic Conformal (2SP) on GRS80, as defined by EPSG. Statbel publishes its sector outlines
// in this system; ETRS89 and WGS 84 differ by well under a metre, far less than the map can show.
const A = 6378137;
const F_INV = 298.257222101;
const E = Math.sqrt((2 - 1 / F_INV) / F_INV);
const RAD = Math.PI / 180;
const DMS = (d, m, s) => d + m / 60 + s / 3600;
const L08 = { lat1: DMS(49, 50, 0), lat2: DMS(51, 10, 0), lat0: DMS(50, 47, 52.134), lon0: DMS(4, 21, 33.177), x0: 649328, y0: 665262 };
const mOf = (phi) => Math.cos(phi) / Math.sqrt(1 - (E * Math.sin(phi)) ** 2);
const tOf = (phi) => Math.tan(Math.PI / 4 - phi / 2) / ((1 - E * Math.sin(phi)) / (1 + E * Math.sin(phi))) ** (E / 2);
const LCC = (() => {
  const [p1, p2, p0] = [L08.lat1, L08.lat2, L08.lat0].map((d) => d * RAD);
  const n = (Math.log(mOf(p1)) - Math.log(mOf(p2))) / (Math.log(tOf(p1)) - Math.log(tOf(p2)));
  const F = mOf(p1) / (n * tOf(p1) ** n);
  return { n, F, r0: A * F * tOf(p0) ** n, lon0: L08.lon0 * RAD };
})();

/** [lat, lon] in degrees for a point in Belgian Lambert 2008 metres. */
export function lambert2008ToLatLon(x, y) {
  const { n, F, r0, lon0 } = LCC;
  const dx = x - L08.x0;
  const dy = r0 - (y - L08.y0);
  const r = Math.sign(n) * Math.hypot(dx, dy);
  const t = (r / (A * F)) ** (1 / n);
  let phi = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 8; i++) {
    const es = E * Math.sin(phi);
    phi = Math.PI / 2 - 2 * Math.atan(t * ((1 - es) / (1 + es)) ** (E / 2));
  }
  return [phi / RAD, (Math.atan2(dx, dy) / n + lon0) / RAD];
}

/** Lambert 2008 metres for [lat, lon] in degrees (the forward projection; used by the tests). */
export function latLonToLambert2008(lat, lon) {
  const { n, F, r0, lon0 } = LCC;
  const r = A * F * tOf(lat * RAD) ** n;
  const theta = n * (lon * RAD - lon0);
  return [L08.x0 + r * Math.sin(theta), L08.y0 + r0 - r * Math.cos(theta)];
}

/** Douglas–Peucker: drop points closer than `tol` (same unit as the points) to the simplified line. */
export function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = pts[a];
    const [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    let max = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = len > 1e-9 ? Math.abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / len : Math.hypot(pts[i][0] - x1, pts[i][1] - y1);
      if (d > max) { max = d; at = i; }
    }
    if (max > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * Sum up one sector: `homes` is the number of homes per period, in PERIODS order, followed by the
 * number whose period is unknown. Returns totals, the period of the middle home and two shares.
 */
export function summarize(homes) {
  const counts = homes.slice(0, PERIODS.length);
  const unknown = homes[PERIODS.length] || 0;
  const known = counts.reduce((s, n) => s + n, 0);
  let median = null;
  if (known) {
    let run = 0;
    median = counts.findIndex((n) => (run += n) >= known / 2);
  }
  const share = (test) => (known ? counts.reduce((s, n, i) => s + (test(PERIODS[i]) ? n : 0), 0) / known : 0);
  return {
    total: known + unknown, known, unknown, median,
    before1919: share((p) => p.to != null && p.to <= 1918),
    since2001: share((p) => p.from != null && p.from >= 2001),
  };
}

/** The colour class of a summarized sector (FEW when it has too few homes). */
export function classOf(sum) {
  if (sum.known < MIN_HOMES || sum.median == null) return FEW;
  const p = PERIODS[sum.median];
  const year = p.to ?? p.from;
  return CLASSES.find((c) => year <= c.to);
}

const pct = (x) => `${Math.round(x * 100)}%`;
const fmt = (n) => n.toLocaleString('en-GB');

/** One plain-English sentence or three about a sector, for the core sample card. */
export function describe(sum) {
  if (!sum.known) return 'The land register has no construction dates for homes here.';
  const p = PERIODS[sum.median];
  const parts = [`${fmt(sum.total)} homes (houses and apartments).`];
  if (sum.known >= MIN_HOMES) parts.push(`Half of them were built ${p.from == null ? 'before 1850' : `by ${p.to ?? 'today'}`}: the middle home dates from ${p.label}.`);
  parts.push(`${pct(sum.before1919)} were built before 1919, ${pct(sum.since2001)} in 2001 or later.`);
  if (sum.unknown) parts.push(`${fmt(sum.unknown)} ${sum.unknown === 1 ? 'has' : 'have'} no known date.`);
  return parts.join(' ');
}

/**
 * The saved file (see scripts/fetch-building-age.mjs) as areas for an overlay of kind 'areas':
 * { label, color, polygons, info } per sector.
 */
export function buildingAgeAreas(file) {
  return (file?.sectors || []).map((s) => {
    const sum = summarize(s.homes);
    const c = classOf(sum);
    const where = s.name ? `${titleCase(s.name)}${s.sub && !s.name.includes(s.sub) ? ` (${titleCase(s.sub)})` : ''}` : s.code;
    return { key: c.label, label: `${where}: ${c === FEW ? c.label.toLowerCase() : `typical home built ${c.label.toLowerCase()}`}`,
      color: c.color, polygons: s.polygons, info: describe(sum) };
  });
}

/** The map key for the layer: every class, oldest first. */
export const buildingAgeLegend = () => [...CLASSES, FEW].map((c) => ({ c: c.color, label: c.label }));

// Statbel writes sector names in capitals ("LEUVEN CENTRUM"); show them as names.
export function titleCase(s) {
  return String(s).toLowerCase().replace(/(^|[\s\-'(./])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}
