// Google polyline encoding, the way MOTIS (Transitous) and Valhalla send route shapes.
// `precision` is the number of decimals the encoder kept: 5 for Google's own, 6 for Valhalla and
// MOTIS 2's /api/v6, 7 for MOTIS 1. The answer says which one it used, so pass that, not a guess.

/** Decodes a polyline into [[lat, lon], ...]. Bad or empty input gives []. */
export function decodePolyline(str, precision = 5) {
  const out = [];
  if (typeof str !== 'string') return out;
  const f = 10 ** precision;
  let i = 0; let lat = 0; let lon = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0; let res = 0; let b;
      do {
        if (i >= str.length) return out; // cut off in the middle of a point: keep what is whole
        b = str.charCodeAt(i++) - 63;
        res += (b & 0x1f) * 2 ** shift; // not <<: a 7-digit longitude needs more than 31 bits
        shift += 5;
      } while (b >= 0x20);
      const d = res % 2 ? -(res + 1) / 2 : res / 2;
      if (k === 0) lat += d; else lon += d;
    }
    out.push([lat / f, lon / f]);
  }
  return out;
}
