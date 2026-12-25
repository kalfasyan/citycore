// Areas from a city's own GeoJSON file, in the shape the map draws (the same as parseKmlAreas in lib/kml.js).
// No dependencies, no network: used by scripts/fetch-feeds.mjs and the tests.
//
//   parseGeojsonAreas(text, { fields, tolerance, bounds }) -> [{ name, data, polygons: [[outer, ...holes]] }]
//
// Coordinates must be longitude, latitude (WGS84), as GeoJSON says. `fields` keeps only those properties, and
// joins the areas that then say the same into one. `tolerance` (metres) leaves out points that close to the line
// without them. Together they make a land-use map of thousands of blocks light enough for a phone.
// `bounds` ([[south, west], [north, east]]) guards against a file in another grid or with the two swapped:
// it throws when most of the areas lie far outside, so such a file never replaces a good copy.

const ringOf = (r) => {
  const pts = (r || []).filter((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])).map(([lon, lat]) => [lat, lon]);
  return pts.length >= 3 ? pts : null;
};
const polygonOf = ([outer, ...holes] = []) => {
  const o = ringOf(outer);
  return o ? [o, ...holes.map(ringOf).filter(Boolean)] : null;
};

/** The polygons of a GeoJSON geometry, rings as [lat, lon]; points and lines give none. */
export function geojsonPolygons(g) {
  if (g?.type === 'Polygon') return [polygonOf(g.coordinates)].filter(Boolean);
  if (g?.type === 'MultiPolygon') return g.coordinates.map(polygonOf).filter(Boolean);
  if (g?.type === 'GeometryCollection') return (g.geometries || []).flatMap(geojsonPolygons);
  return [];
}

/** A ring without the points that lie within `tolerance` metres of the line through the others (Douglas-Peucker). */
export function simplifyRing(ring, tolerance) {
  const last = ring.length - 1;
  if (!tolerance || ring.length < 5) return ring;
  const k = Math.cos((ring[0][0] * Math.PI) / 180);
  const pts = ring.map(([lat, lon]) => [lon * 111320 * k, lat * 111320]);
  const apart = (i, j) => Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
  // A closed ring starts and ends at one point: split it at the point farthest from there.
  let far = 0;
  for (let i = 1; i < last; i++) if (apart(i, 0) > apart(far, 0)) far = i;
  const keep = new Set([0, far, last]);
  const todo = [[0, far], [far, last]];
  while (todo.length) {
    const [a, b] = todo.pop();
    const len = apart(a, b);
    let worst = tolerance; let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = len ? Math.abs((pts[b][0] - pts[a][0]) * (pts[a][1] - pts[i][1]) - (pts[a][0] - pts[i][0]) * (pts[b][1] - pts[a][1])) / len : apart(i, a);
      if (d > worst) { worst = d; at = i; }
    }
    if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); }
  }
  return keep.size < 4 ? ring : ring.filter((_, i) => keep.has(i)); // never a flat ring
}

export function parseGeojsonAreas(text, { fields = null, tolerance = 0, bounds = null, pad = 0.5 } = {}) {
  let fc;
  try { fc = JSON.parse(text); } catch { throw new Error(`not GeoJSON: ${String(text).trim().slice(0, 80).replace(/\s+/g, ' ')}`); }
  if (!Array.isArray(fc?.features)) throw new Error('not a GeoJSON list of features');
  const out = [];
  for (const f of fc.features) {
    const polygons = geojsonPolygons(f.geometry);
    if (!polygons.length) continue;
    const all = Object.entries(f.properties || {}).filter(([, v]) => v !== null && v !== '');
    out.push({ name: '', data: Object.fromEntries(fields ? all.filter(([k]) => fields.includes(k)) : all), polygons: polygons.map((p) => p.map((r) => simplifyRing(r, tolerance))) });
  }
  if (bounds && out.length) {
    const [[s, w], [n, e]] = bounds;
    const near = out.filter((a) => { const [lat, lon] = a.polygons[0][0][0]; return lat > s - pad && lat < n + pad && lon > w - pad && lon < e + pad; }).length;
    if (near < out.length / 2) throw new Error(`${out.length - near} of ${out.length} areas lie far outside the city: not longitude, latitude (WGS84)?`);
  }
  if (!fields) return out;
  const same = new Map();
  for (const a of out) {
    const k = JSON.stringify(a.data);
    if (same.has(k)) same.get(k).polygons.push(...a.polygons); else same.set(k, a);
  }
  return [...same.values()];
}
