// Geometry along a route, for the map and the route panel. No network, no browser globals.
//
//   lineMetres(line)                 -> length of one [[lat, lon], ...] line in metres
//   routeLength(lines)               -> length of all lines together
//   pointAlong(lines, metres)        -> { lat, lon, bearing } at that distance from the start
//   marksAlong(lines, every)         -> [{ at, lat, lon, bearing }] every so many metres (not at 0)
//   markStep(metres)                 -> a readable spacing for kilometre marks on a route this long
//   reverseRoute(route)              -> the same route the other way round (points, snap, lines, climb)
//   closeLoop(points, snap)          -> control points that return to the start
//   outAndBack(points, snap)         -> control points that go out and come back the same way
import { distanceLatLon } from '../js/geo.js';

export const lineMetres = (l) => l.reduce((s, p, i) => s + (i ? distanceLatLon(l[i - 1], p) : 0), 0);
export const routeLength = (lines) => lines.reduce((s, l) => s + lineMetres(l), 0);

const rad = Math.PI / 180;
/** Compass bearing from a to b, degrees clockwise from north. */
export function bearing(a, b) {
  const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
  const x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** The point `metres` along the route (lines one after another), clamped to its ends. */
export function pointAlong(lines, metres) {
  let left = Math.max(0, metres);
  let last = null;
  for (const l of lines) {
    for (let i = 1; i < l.length; i++) {
      const seg = distanceLatLon(l[i - 1], l[i]);
      last = [l[i - 1], l[i]];
      if (left <= seg && seg > 0) {
        const f = left / seg;
        return { lat: l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f, lon: l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f, bearing: bearing(l[i - 1], l[i]) };
      }
      left -= seg;
    }
  }
  if (!last) return null;
  return { lat: last[1][0], lon: last[1][1], bearing: bearing(last[0], last[1]) };
}

/** Points every `every` metres along the route, each with its distance and the way the route goes. */
export function marksAlong(lines, every) {
  const total = routeLength(lines);
  const out = [];
  if (!(every > 0)) return out;
  for (let at = every; at < total - every * 0.25; at += every) out.push({ at, ...pointAlong(lines, at) });
  return out;
}

/** Kilometre marks: every km up to 10 km, then every 2, 5 or 10 km so there are no more than about 10. */
export function markStep(metres) {
  for (const step of [1000, 2000, 5000, 10000, 20000, 50000]) if (metres / step <= 10) return step;
  return 100000;
}

/** The route the other way round. Its climb swaps up and down and its profile runs backwards. */
export function reverseRoute(r) {
  const out = { ...r, lines: r.lines.slice().reverse().map((l) => l.slice().reverse()) };
  if (r.points) out.points = r.points.slice().reverse();
  if (r.snap) out.snap = r.snap.slice().reverse();
  if (r.climb) {
    const c = r.climb;
    const end = c.metres;
    out.climb = {
      ...c,
      ascent: c.descent, descent: c.ascent,
      up: { pct: c.down.pct, at: Math.max(0, Math.round(end - c.down.at - 100)) },
      down: { pct: c.up.pct, at: Math.max(0, Math.round(end - c.up.at - 100)) },
      profile: c.profile.slice().reverse().map(([d, h]) => [Math.round(end - d), h]),
    };
    delete out.climb.key; // the caller sets it from the reversed lines
  }
  return out;
}

/** Control points that end back at the start: the last leg follows paths like the one before it. */
export function closeLoop(points, snap) {
  if (points.length < 2) return { points, snap };
  const first = points[0]; const last = points[points.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return { points, snap };
  return { points: [...points, first.slice()], snap: [...snap, snap.length ? snap[snap.length - 1] : true] };
}

/** Out and back: the same control points again in reverse after the last one. */
export function outAndBack(points, snap) {
  if (points.length < 2) return { points, snap };
  return { points: [...points, ...points.slice(0, -1).reverse().map((p) => p.slice())], snap: [...snap, ...snap.slice().reverse()] };
}
