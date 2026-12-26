// The start map's own rules (js/start.js): what the address says, which country the map is over, which city
// is the "anchor" (the one that lights up and can be opened), and where the names go so none overlap.
// Pure functions, no DOM and no network. Nothing here may import js/config.js or js/city.js: that would load
// a whole city, and the start map is quick because it loads none.
import { distance, pointInRing } from './geo.js';

/** The start map's address: #c=<country>&l=<layer>&p=<lat>,<lon>. Unknown values are dropped. */
export function parseStart(hash, countries) {
  const h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const c = (h.get('c') || '').toUpperCase();
  const country = Object.hasOwn(countries, c) ? c : null;
  const l = h.get('l') || '';
  const p = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(h.get('p') || '');
  const spot = country && p && Math.abs(p[1]) <= 85 && Math.abs(p[2]) <= 180 ? { lat: Number(p[1]), lon: Number(p[2]) } : null;
  return { country, layer: country && /^[a-z0-9_-]+$/i.test(l) ? l : null, spot };
}
const at = ({ lat, lon }) => `${lat.toFixed(5)},${lon.toFixed(5)}`;
export function formatStart({ country, layer, spot }) {
  if (!country) return '';
  return `#c=${country}${layer ? `&l=${layer}` : ''}${spot ? `&p=${at(spot)}` : ''}`;
}

/** A city's address from the site root. A layer that is on goes along when the city has it too, and a spot opens its core sample there. */
export function cityHref(city, layer, spot) {
  const h = [spot && `p=${at(spot)}`, layer && city.layers.includes(layer) && `l=${layer}`].filter(Boolean).join('&');
  return `${encodeURIComponent(city.id)}/${h ? `#${h}` : ''}`;
}

/** The cities grouped by country code, in the order given. */
export function byCountry(cities) {
  const out = {};
  for (const c of cities) (out[c.country] ||= []).push(c);
  return out;
}

/** The country (its code) a point is in, or null. `outlines`: { BE: { rings: [[[lon, lat], ...], ...] } }. */
export function countryAt(lat, lon, outlines) {
  for (const [code, o] of Object.entries(outlines)) if (o.rings.some((r) => pointInRing(r, lon, lat))) return code;
  return null;
}

export const inBox = (lat, lon, [[s, w], [n, e]]) => lat >= s && lat <= n && lon >= w && lon <= e;

/**
 * The city the map is resting on: the nearest one to the middle of the visible map, if it is close enough to
 * be what someone means. `points`: [{ id, x, y, inside }] in pixels, `inside` when the middle lies in its box.
 */
export function anchorAt(points, middle, reach = 90) {
  let best = null;
  for (const p of points) {
    const d = Math.hypot(p.x - middle.x, p.y - middle.y);
    if ((d <= reach || p.inside) && (!best || d < best.d)) best = { id: p.id, d };
  }
  return best?.id ?? null;
}

const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Points inside a country where its name can go, the deepest inland first: [[lat, lon], ...]. The middle of a
 * country's box will not do: Norway's lies in Sweden. `rings`: [[[lon, lat], ...], ...]; only the largest part counts.
 */
export function inlandSpots(rings, steps = 12) {
  const boxOf = (r) => { const xs = r.map((p) => p[0]); const ys = r.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const size = ([w, s, e, n]) => (e - w) * (n - s);
  const ring = rings.reduce((a, b) => (size(boxOf(b)) > size(boxOf(a)) ? b : a));
  const [w, s, e, n] = boxOf(ring);
  const k = Math.cos(((s + n) / 2) * Math.PI / 180); // a degree east is shorter than a degree north
  const depth = (x, y) => {
    let d = Infinity;
    for (let i = 1; i < ring.length; i++) {
      const ax = (ring[i - 1][0] - x) * k; const ay = ring[i - 1][1] - y;
      const dx = (ring[i][0] - x) * k - ax; const dy = ring[i][1] - y - ay;
      const f = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      d = Math.min(d, Math.hypot(ax + f * dx, ay + f * dy));
    }
    return d;
  };
  const out = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
    const x = w + ((i + 0.5) / steps) * (e - w); const y = s + ((j + 0.5) / steps) * (n - s);
    if (pointInRing(ring, x, y)) out.push({ at: [y, x], d: depth(x, y) });
  }
  return out.length ? out.sort((a, b) => b.d - a.d).map((p) => p.at) : [[(s + n) / 2, (w + e) / 2]];
}

/**
 * Where each country's name goes, and whether there is room to write it out: { id: { x, y, full } }. All start
 * small (a flag), so that every country is there and none covers another; then the names that fit are written out.
 * `items`: [{ id, spots: [{ x, y }], small, full, h, size, weight }] in pixels: `small` and `full` are widths, `size`
 * is how large the country is (the smallest choose first, they have the fewest places to go) and the highest
 * `weight` is written out first. `area`: { left, top, right, bottom }, the part of the map that can be seen.
 */
export function placeCountries(items, area, gap = 3) {
  const box = (p, w, h) => ({ x: p.x - w / 2 - gap / 2, y: p.y - h / 2 - gap / 2, w: w + gap, h: h + gap });
  const put = {};
  const free = (b, id) => Object.entries(put).every(([k, q]) => k === id || !overlap(b, q.box));
  const seen = (b) => b.x >= area.left && b.x + b.w <= area.right && b.y >= area.top && b.y + b.h <= area.bottom;
  for (const it of [...items].sort((a, b) => a.size - b.size)) {
    const home = it.spots[0];
    let p = it.spots.find((q) => free(box(q, it.small, it.h)));
    // No room inside: as close to home as it goes.
    for (let r = 4; !p && r <= 120; r += 4) {
      for (let a = 0; !p && a < 16; a++) {
        const q = { x: home.x + r * Math.cos(a * Math.PI / 8), y: home.y + r * Math.sin(a * Math.PI / 8) };
        if (free(box(q, it.small, it.h))) p = q;
      }
    }
    p ||= home;
    put[it.id] = { x: p.x, y: p.y, full: false, box: box(p, it.small, it.h) };
  }
  for (const it of [...items].sort((a, b) => b.weight - a.weight || b.size - a.size)) {
    const now = put[it.id];
    const fits = (q) => { const b = box(q, it.full, it.h); return free(b, it.id) && (seen(b) || !seen(now.box)); };
    const p = [now, ...it.spots].find(fits);
    if (p) put[it.id] = { x: p.x, y: p.y, full: true, box: box(p, it.full, it.h) };
  }
  return Object.fromEntries(Object.entries(put).map(([id, { x, y, full }]) => [id, { x, y, full }]));
}

/**
 * Which side of its dot each name goes on, so that names and dots do not cover each other: 'right', 'left',
 * 'top' or 'bottom'. `points`: [{ id, x, y, w, h }] in pixels (w, h: the size of the name). First come, first placed.
 */
export function placeLabels(points, gap = 9) {
  const box = (p, side) => {
    const x = side === 'right' ? p.x + gap : side === 'left' ? p.x - gap - p.w : p.x - p.w / 2;
    const y = side === 'top' ? p.y - gap - p.h : side === 'bottom' ? p.y + gap : p.y - p.h / 2;
    return { x, y, w: p.w, h: p.h };
  };
  const taken = points.map((p) => ({ x: p.x - gap, y: p.y - gap, w: 2 * gap, h: 2 * gap, id: p.id }));
  const out = {};
  for (const p of points) {
    let best = null;
    for (const side of ['right', 'left', 'top', 'bottom']) {
      const b = box(p, side);
      const cost = taken.reduce((s, q) => s + (q.id === p.id ? 0 : overlap(b, q)), 0);
      if (!best || cost < best.cost) best = { side, cost, b };
      if (!cost) break;
    }
    out[p.id] = best.side;
    taken.push(best.b);
  }
  return out;
}

/**
 * The layers that know something about a spot outside the cities: [{ cfg, pack }], from the country's region packs.
 * A pack whose region holds the spot gives every map service it can ask about one point; a pack of another region
 * only the layers it says cover the whole country (REGION.overview.country). `place`: { country, iso } as
 * OpenStreetMap gives it. Without a place only a pack for the whole country counts: a layer that may stop at a
 * border is not guessed. Layers drawn from files saved per city (other kinds than 'wms') have nothing out here.
 * Two packs can hold the same country-wide layer (each region's cities need it): the spot's own region gives it, once.
 */
export function layersAt(packs, country, place) {
  if (place && place.country !== country) return [];
  const asks = (pack) => pack.OVERLAYS.filter((o) => o.query && o.kind === 'wms');
  const holds = ({ REGION: { codes } }) => !codes || codes.some((c) => place?.iso.includes(c));
  const own = packs.filter(holds).flatMap((pack) => asks(pack).map((cfg) => ({ cfg, pack })));
  const has = new Set(own.map((l) => l.cfg.id));
  const wide = packs.filter((p) => !holds(p)).flatMap((pack) => asks(pack).filter((o) => pack.REGION.overview?.country?.includes(o.id) && !has.has(o.id)).map((cfg) => ({ cfg, pack })));
  return [...own, ...wide];
}

/** The nearest city to a spot: { city, km }. */
export function nearestCity(lat, lon, cities) {
  let best = null;
  for (const city of cities) {
    const km = distance({ lat, lon }, { lat: city.center[0], lon: city.center[1] }) / 1000;
    if (!best || km < best.km) best = { city, km };
  }
  return best;
}
