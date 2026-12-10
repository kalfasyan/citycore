// The one home of the small geometry helpers: distance, bearing, line length, point in a ring or a
// box. No browser globals; used by the map, the library and the scripts.

/** A coordinate rounded to 5 decimals (about 1 m), to keep saved files and cache keys small. */
export const r5 = (v) => Math.round(v * 1e5) / 1e5;

/** Earth radius in metres. */
export const EARTH_R = 6371000;
const RAD = Math.PI / 180;

/** Metres between two points given as numbers (equirectangular: plenty at city scale). */
export function flatMetres(lat1, lon1, lat2, lon2) {
  const x = (lon2 - lon1) * RAD * Math.cos(((lat1 + lat2) / 2) * RAD);
  const y = (lat2 - lat1) * RAD;
  return Math.sqrt(x * x + y * y) * EARTH_R;
}

/** Distance in metres between { lat, lon } points (equirectangular: plenty at city scale). */
export const distance = (a, b) => flatMetres(a.lat, a.lon, b.lat, b.lon);

/** The same, for [lat, lon] pairs. */
export const distanceLatLon = (a, b) => flatMetres(a[0], a[1], b[0], b[1]);

/** Great-circle (haversine) distance in metres between { lat, lon } points. */
export function haversine(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.sqrt(x));
}

/** Length of one [[lat, lon], ...] line in metres. */
export const lineMetres = (l) => l.reduce((s, p, i) => s + (i ? distanceLatLon(l[i - 1], p) : 0), 0);

/** Compass bearing from a to b ([lat, lon] pairs), degrees clockwise from north. */
export function bearing(a, b) {
  const y = Math.sin((b[1] - a[1]) * RAD) * Math.cos(b[0] * RAD);
  const x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos((b[1] - a[1]) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Ray casting over [x, y] rings (GeoJSON: [lon, lat]); with holes, fold the rings with `!==`. */
export function pointInRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Is the point inside bounds [[south, west], [north, east]]? */
export const inBox = (lat, lon, [[s, w], [n, e]]) => lat >= s && lat <= n && lon >= w && lon <= e;
