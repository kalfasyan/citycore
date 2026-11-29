// Street names for the search box. The city's named streets come from OpenStreetMap once a week
// (scripts/fetch-osm.mjs saves them as data/osm/<city id>/streets.json), so suggestions while
// typing are local: no request per key press (Nominatim forbids autocomplete). A full address with
// a house number still goes to Nominatim, on Enter only.
//
// No browser globals here, so the tests and the refresh script can use it in Node.

// Lowercase ASCII words: accents off, anything else a space. "Rue de l'Église" -> "rue de l eglise".
export const normStreet = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();

// A house number in the text ("Naamsestraat 96", "12 rue X", "Bus 2b"): then it is an address.
export const hasNumber = (s) => /(^|[\s,])\d+[a-z]?(\b|$)/i.test(String(s ?? ''));

// Highways that are not a street a visitor would look for.
export const SKIP_HIGHWAY = /^(proposed|construction|abandoned|razed|disused|platform|corridor|elevator|bus_stop|rest_area|services|emergency_bay)$/;
// The places a street is "in", so two streets with one name can be told apart.
export const AREA_PLACES = ['city', 'town', 'village', 'suburb', 'quarter', 'borough'];

const r5 = (v) => Math.round(v * 1e5) / 1e5;
const rad = Math.PI / 180;
function metres(a, b) {
  const x = (b[1] - a[1]) * rad * Math.cos(((a[0] + b[0]) / 2) * rad);
  const y = (b[0] - a[0]) * rad;
  return Math.sqrt(x * x + y * y) * 6371000;
}

// Douglas-Peucker on [lat, lon] points, tolerance in metres: a street line light enough to ship.
export function simplify(pts, tol = 4) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    let best = 0, at = -1;
    const a = pts[i], b = pts[j], ab = metres(a, b);
    for (let k = i + 1; k < j; k++) {
      // Distance from pts[k] to the segment a-b, on a local flat plane.
      const ak = metres(a, pts[k]), bk = metres(b, pts[k]);
      let d;
      if (ab < 0.01) d = ak;
      else {
        const s = (ak + bk + ab) / 2;
        const h = (2 * Math.sqrt(Math.max(0, s * (s - ak) * (s - bk) * (s - ab)))) / ab;
        d = ak * ak > bk * bk + ab * ab ? bk : bk * bk > ak * ak + ab * ab ? ak : h;
      }
      if (d > best) { best = d; at = k; }
    }
    if (best > tol) { keep[at] = 1; stack.push([i, at], [at, j]); }
  }
  return pts.filter((_, k) => keep[k]);
}

// Overpass elements (named highway ways with geometry, and place nodes) -> the street list:
// [{name, alt?, area, lat, lon, osm, lines: [[[lat, lon], ...], ...]}], one entry per street.
// Ways with the same name join into one street when they come within `join` metres of each other,
// so the two "Kerkstraat"s of two villages stay two entries. lat/lon is a point on the street near
// its middle, where the map goes when the street is picked.
export function buildStreets(elements, { join = 300, langs = [] } = {}) {
  const places = [];
  const byName = new Map();
  for (const el of elements || []) {
    const t = el.tags || {};
    if (el.type === 'node' && t.place && t.name && AREA_PLACES.includes(t.place)) { places.push([el.lat, el.lon, t.name]); continue; }
    if (el.type !== 'way' || !t.name || !t.highway || SKIP_HIGHWAY.test(t.highway) || !el.geometry) continue;
    const pts = el.geometry.filter((g) => g && g.lat != null).map((g) => [g.lat, g.lon]);
    if (pts.length < 2) continue;
    const alt = new Set([t.alt_name, t.official_name, ...langs.map((l) => t[`name:${l}`])].flatMap((v) => (v ? String(v).split(';') : []))
      .map((v) => v.trim()).filter((v) => v && v !== t.name));
    if (!byName.has(t.name)) byName.set(t.name, []);
    byName.get(t.name).push({ id: el.id, pts, alt });
  }
  const out = [];
  for (const [name, ways] of byName) {
    // Group the ways of one name that touch or nearly touch (single-link clusters).
    const groups = [];
    for (const w of ways) {
      const near = groups.filter((g) => g.some((o) => w.pts.some((p) => o.pts.some((q) => metres(p, q) < join))));
      const merged = [w, ...near.flat()];
      for (const g of near) groups.splice(groups.indexOf(g), 1);
      groups.push(merged);
    }
    for (const g of groups) {
      const all = g.flatMap((w) => w.pts);
      const c = [all.reduce((s, p) => s + p[0], 0) / all.length, all.reduce((s, p) => s + p[1], 0) / all.length];
      let mid = all[0];
      for (const p of all) if (metres(p, c) < metres(mid, c)) mid = p;
      let area = '';
      let ad = Infinity;
      for (const [lat, lon, n] of places) { const d = metres(mid, [lat, lon]); if (d < ad) { ad = d; area = n; } }
      const alt = [...new Set(g.flatMap((w) => [...w.alt]))];
      out.push({
        name, ...(alt.length ? { alt } : {}), area, lat: r5(mid[0]), lon: r5(mid[1]),
        osm: `way/${Math.min(...g.map((w) => w.id))}`,
        lines: g.map((w) => simplify(w.pts).map(([la, lo]) => [r5(la), r5(lo)])),
      });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name) || a.area.localeCompare(b.area));
}

// The search side: each street with its normalised names, prepared once.
export function streetIndex(streets) {
  return (streets || []).map((s) => {
    const keys = [s.name, ...(s.alt || [])].map(normStreet).filter(Boolean);
    return { s, keys, words: keys.map((k) => k.split(' ')), compact: keys.map((k) => k.replace(/ /g, '')) };
  });
}

// How well typed words match one street: 0 (not at all) to 100 (the exact name).
function scoreStreet(e, q, qw) {
  let best = 0;
  for (let i = 0; i < e.keys.length; i++) {
    const key = e.keys[i];
    const sw = e.words[i];
    if (key === q) return 100;
    if (key.startsWith(q)) best = Math.max(best, 90 - Math.min(10, (key.length - q.length) / 3));
    // Every typed word starts a word of the name, in any order ("de bondgenoten", "straat naamse").
    else if (qw.every((w) => sw.some((x) => x.startsWith(w)))) best = Math.max(best, 75);
    // Inside a joined word ("stations" in "Stationsstraat" is a prefix; "straat naam" is not).
    else if (q.length >= 4 && e.compact[i].includes(q.replace(/ /g, ''))) best = Math.max(best, 55);
  }
  return best;
}

// Up to `n` streets for what the visitor typed, best first. A house number is left out of the
// match, so "Naamsestraat 96" still finds Naamsestraat. Fewer than 3 letters: nothing.
export function matchStreets(index, text, n = 4) {
  const q = normStreet(String(text ?? '').replace(/(^|[\s,])\d+[a-z]?(?=\s|,|$)/gi, ' ')).replace(/\b(bus|box|bte)\b/g, '').trim();
  if (q.replace(/ /g, '').length < 3) return [];
  const qw = q.split(' ');
  const hits = [];
  for (const e of index) {
    const sc = scoreStreet(e, q, qw);
    if (sc >= 55) hits.push({ s: e.s, sc });
  }
  return hits.sort((a, b) => b.sc - a.sc || a.s.name.length - b.s.name.length || a.s.name.localeCompare(b.s.name))
    .slice(0, n).map((h) => ({ ...h.s, score: h.sc }));
}

// Nominatim's long display name ("96, Naamsestraat, Centrum, Leuven, Vlaams-Brabant, ..., België")
// shortened to what helps tell results apart: the first parts, without region, postcode and country.
export function shortPlace(r) {
  const a = r.address || {};
  const road = [a.road || a.pedestrian || a.footway || a.path, a.house_number].filter(Boolean).join(' ');
  const where = a.suburb || a.village || a.town || a.city_district || a.city || '';
  if (road) {
    const title = r.name && r.name !== a.road ? r.name : road;
    return { title, sub: [title !== road ? road : '', where].filter(Boolean).join(', ') };
  }
  const parts = String(r.display_name || '').split(',').map((p) => p.trim()).filter(Boolean);
  return { title: parts[0] || '', sub: parts.slice(1, 3).join(', ') };
}
