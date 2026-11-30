// Suggested round trips from a spot, worked out in the browser on the saved street graph
// (lib/graph.js). Not signposted routes: the map says so.
//
// For a target length L, a loop is a triangle: the start and two turning points at about
// L / 3.9 from it, 60 degrees apart, tried in 8 directions. Each leg follows the cheapest way,
// where a quiet path costs less than its length, a main road more, and an edge already used by
// an earlier leg of the same loop three times as much (so a loop does not walk back the way it
// came). The best three loops within 25 % of L are kept: short on main roads and on going back
// and forth, close to the length asked for, and pointing in different directions.
import { QUIET, BUSY } from './graph.js';

const RAD = Math.PI / 180;
const metres = (a, b) => {
  const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * RAD) * 111320;
  const y = (b[0] - a[0]) * 110540;
  return Math.hypot(x, y);
};
export const lineMetres = (line) => line.reduce((s, p, i) => s + (i ? metres(line[i - 1], p) : 0), 0);
const offset = ([lat, lon], d, bearing) => [lat + (d * Math.cos(bearing * RAD)) / 110540, lon + (d * Math.sin(bearing * RAD)) / (111320 * Math.cos(lat * RAD))];

/** The edges a tree's path to a snapped point runs along (the start and end edges included). */
function pathEdges(g, tree, s) {
  const viaA = tree.dist[g.ea[s.e]] + s.off;
  const viaB = tree.dist[g.eb[s.e]] + g.len[s.e] - s.off;
  const out = [s.e];
  let u = viaA <= viaB ? g.ea[s.e] : g.eb[s.e];
  let guard = 0;
  while (tree.prev[u] >= 0 && guard++ < g.n) {
    const e = tree.prev[u];
    out.push(e);
    u = g.ea[e] === u ? g.eb[e] : g.ea[e];
  }
  out.push(tree.start.e);
  return out;
}

/**
 * Up to `count` loops of about `target` metres from (lat, lon):
 * [{ line: [[lat, lon], ...], metres, busy (share on main roads), repeat (share walked twice), bearing }].
 * Empty when the spot is not near a street the mode may use.
 */
export function suggestLoops(g, lat, lon, { mode = 'walk', target = 5000, count = 3, directions = 8 } = {}) {
  const start = g.snap(lat, lon, mode, 300);
  if (!start) return [];
  const here = [start.lat, start.lon];
  const d = target / 3.9;
  const found = [];
  for (let k = 0; k < directions; k++) {
    const bearing = (360 / directions) * k;
    const turns = [offset(here, d, bearing - 30), offset(here, d, bearing + 30)].map(([a, b]) => g.snap(a, b, mode, 400));
    if (turns.some((x) => !x)) continue;
    const used = new Map();
    const cost = (e) => (g.flags[e] & QUIET ? 0.8 : g.flags[e] & BUSY ? 2 : 1) * (used.has(e) ? 3 : 1);
    const stops = [start, ...turns, start];
    const legs = [];
    let ok = true;
    for (let i = 0; i < 3 && ok; i++) {
      const tree = g.fromPoint(stops[i], mode, target * 3, cost);
      const line = g.path(tree, stops[i + 1]);
      if (!line) { ok = false; break; }
      for (const e of pathEdges(g, tree, stops[i + 1])) used.set(e, (used.get(e) || 0) + 1);
      legs.push(line);
    }
    if (!ok) continue;
    const line = legs.flat();
    const len = lineMetres(line);
    if (Math.abs(len - target) > 0.25 * target) continue;
    let busy = 0; let twice = 0; let all = 0;
    for (const [e, n] of used) {
      all += g.len[e] * n;
      if (g.flags[e] & BUSY) busy += g.len[e] * n;
      if (n > 1) twice += g.len[e] * (n - 1);
    }
    const busyShare = all ? busy / all : 0; const repeat = all ? twice / all : 0;
    found.push({ line, metres: len, busy: busyShare, repeat, bearing, rank: busyShare + 1.5 * repeat + Math.abs(len - target) / target });
  }
  found.sort((a, b) => a.rank - b.rank);
  // Different directions: skip a loop within 60 degrees of one already kept.
  const out = [];
  for (const f of found) {
    if (out.some((o) => Math.abs(((f.bearing - o.bearing + 540) % 360) - 180) < 60)) continue;
    out.push(f);
    if (out.length === count) break;
  }
  return out.map(({ rank, ...f }) => f);
}
