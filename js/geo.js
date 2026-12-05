// Small geometry helpers for city-scale distances. No browser globals; used by the map, the
// library and the scripts.

/** A coordinate rounded to 5 decimals (about 1 m), to keep saved files and cache keys small. */
export const r5 = (v) => Math.round(v * 1e5) / 1e5;

const RAD = Math.PI / 180;

/** Distance in metres between { lat, lon } points (equirectangular: plenty at city scale). */
export function distance(a, b) {
  const x = (b.lon - a.lon) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD);
  const y = (b.lat - a.lat) * RAD;
  return Math.sqrt(x * x + y * y) * 6371000;
}

/** The same, for [lat, lon] pairs. */
export const distanceLatLon = (a, b) => distance({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] });
