// Suggested routes from A to B: which routes to ask Valhalla for, how to read its answers, which ones
// are really different, and which deserve a label. No network and no browser globals: js/route-suggest.js
// asks and draws.
//
//   VARIANTS[mode]                        -> the routes asked for each activity, in order
//   suggestQuery(a, b, mode, variant)     -> the /route request body for one of them
//   tripsFrom(json)                       -> [{ line, metres, seconds }] for the main trip and its alternates
//   sameRoute(a, b, tol)                  -> true when two lines follow the same streets
//   mergeOptions(options)                 -> options with near-identical routes merged (their variants joined)
//   labelOptions(options)                 -> each option's labels: fastest, flattest, quietest
//   decode6(str)                          -> Valhalla's polyline6 as [[lat, lon], ...]
import { distanceLatLon } from '../js/geo.js';
import { samplePoints } from './climb.js';

/**
 * What each activity asks. `usual` is Valhalla's own idea of a good route, with up to two alternates
 * (Valhalla gives alternates only between two points, and may give fewer or none). `flat` keeps to
 * flatter ways where there is a choice (use_hills 0; Valhalla's defaults are 0.5 on foot and 0.25 by
 * bike). `quiet`, by bike only, keeps off roads with traffic where it can: cycleways, paths and
 * residential streets (use_roads 0; default 0.25). Hikes allow trails up to SAC T3, like the planner.
 */
export const VARIANTS = {
  walk: ['usual', 'flat'],
  hike: ['usual', 'flat'],
  bike: ['usual', 'flat', 'quiet'],
};

export function suggestQuery(a, b, mode, variant) {
  const opts = {};
  let costing = 'pedestrian';
  if (mode === 'bike') {
    costing = 'bicycle';
    if (variant === 'flat') opts.bicycle = { use_hills: 0 };
    if (variant === 'quiet') opts.bicycle = { use_roads: 0 };
  } else {
    const p = mode === 'hike' ? { max_hiking_difficulty: 3, use_tracks: 1 } : {};
    if (variant === 'flat') p.use_hills = 0;
    if (Object.keys(p).length) opts.pedestrian = p;
  }
  return {
    locations: [{ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }],
    costing,
    ...(Object.keys(opts).length ? { costing_options: opts } : {}),
    ...(variant === 'usual' ? { alternates: 2 } : {}),
    directions_options: { units: 'kilometers' },
    directions_type: 'none',
  };
}

export function decode6(str) {
  const out = []; let i = 0; let lat = 0; let lon = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0; let res = 0; let b;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = res & 1 ? ~(res >> 1) : res >> 1;
      if (k === 0) lat += d; else lon += d;
    }
    out.push([Math.round(lat / 10) / 1e5, Math.round(lon / 10) / 1e5]);
  }
  return out;
}

/** The main trip and any alternates ({ alternates: [{ trip }] }), each as one line with its length and time. */
export function tripsFrom(json) {
  const trips = [json?.trip, ...((json?.alternates || []).map((a) => a?.trip || a))].filter(Boolean);
  return trips.map((trip) => {
    const line = (trip.legs || []).flatMap((l, i) => { const pts = decode6(l.shape || ''); return i ? pts.slice(1) : pts; });
    return { line, metres: Math.round((trip.summary?.length || 0) * 1000), seconds: Math.round(trip.summary?.time || 0) };
  }).filter((t) => t.line.length > 1);
}

/** Share of points along `a` within `tol` metres of some point of `b`. */
function nearShare(a, b, tol) {
  const pa = samplePoints([a], 60)[0] || []; const pb = samplePoints([b], 200)[0] || [];
  if (!pa.length || !pb.length) return 0;
  let near = 0;
  for (const p of pa) if (pb.some((q) => distanceLatLon(p, q) <= tol)) near++;
  return near / pa.length;
}
/** Two lines follow the same streets when nearly all of each lies close to the other. */
export function sameRoute(a, b, tol = 30) {
  return nearShare(a, b, tol) >= 0.9 && nearShare(b, a, tol) >= 0.9;
}

/** Options with near-identical routes merged; the first keeps its line and gains the others' variants. */
export function mergeOptions(options) {
  const out = [];
  for (const o of options) {
    const same = out.find((x) => sameRoute(x.line, o.line));
    if (same) { for (const v of o.variants) if (!same.variants.includes(v)) same.variants.push(v); } else out.push({ ...o, variants: [...o.variants] });
  }
  return out;
}

/**
 * Labels, only when there is a choice (two options or more):
 * - fastest: the shortest time (with the climb in it, when every option has one);
 * - flattest: the least climb, once every option has its climb, and only if it saves at least 5 m;
 * - quietest: the option of the quiet variant, when it is not also the usual route (Valhalla's
 *   alternates are tagged 'alt', so a quiet route that matches one still counts).
 * Returns an array of label lists, one per option.
 */
export function labelOptions(options) {
  const labels = options.map(() => []);
  if (options.length < 2) return labels;
  const fastest = options.reduce((best, o, i) => (o.seconds < options[best].seconds ? i : best), 0);
  labels[fastest].push('fastest');
  if (options.every((o) => o.climb)) {
    const order = options.map((o, i) => i).sort((i, j) => options[i].climb.ascent - options[j].climb.ascent);
    const [low, next] = order;
    if (options[next].climb.ascent - options[low].climb.ascent >= 5) labels[low].push('flattest');
  }
  const quiet = options.findIndex((o) => o.variants.includes('quiet'));
  if (quiet >= 0 && !options[quiet].variants.includes('usual')) labels[quiet].push('quietest');
  return labels;
}

/** The control points to keep for a suggested route, so it can be edited: its corners, at most `max`. */
export function editPoints(line, simplifyFn, max = 60) {
  let tol = 10; let pts = simplifyFn(line, tol);
  while (pts.length > max && tol < 2000) { tol *= 1.6; pts = simplifyFn(line, tol); }
  return pts;
}

/** Straight-line distance, for a quick check that A and B are not the same spot. */
export const apart = (a, b) => distanceLatLon(a, b);
