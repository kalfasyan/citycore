// A small street graph for walking and cycling distances, with no dependencies, so the weekly
// refresh (Node) builds it and the map (browser) reads it.
//
//   buildGraph(elements)   Overpass ways + nodes  ->  compact JSON, saved as data/osm/<id>/graph.json
//   new Graph(json)        that JSON, ready to use:
//     g.snap(lat, lon, mode)                    nearest point on the mode's main network of streets and paths
//     g.fromPoint(snap, mode, maxMetres)        one Dijkstra outward: distances to every junction
//     g.reach(tree, snap)                       distance from the start to another snapped point
//     g.path(tree, snap)                        the street-following line to it
//     g.kNearest(sourceSnaps, mode, k, max)     the k nearest sources of every junction (one sweep)
//     g.cellNearest(labels, snap, k)            the k nearest sources of a snapped point, from those labels
//
// Junctions are the graph's nodes (crossings and dead ends); everything between two junctions is
// one edge with its length, a few flags and the shape in between. Modes: 'walk', 'wheel' (walking
// ways without steps; only in graphs saved with `v` 2 or later, see Graph.knowsSteps) and 'bike'.
// Bike one-ways are stored pointing forward (a -> b); walking ignores them.

export const FOOT = 1;
export const BIKE = 2;
const ONEWAY = 4; // for bikes, a -> b only
export const QUIET = 8; // no motor traffic: footway, path, cycleway, track, pedestrian, steps, living street
export const BUSY = 16; // main roads: trunk, primary, secondary, tertiary
export const NO_WHEEL = 32; // steps, or tagged wheelchair=no: a wheelchair cannot pass
// The version written by buildGraph(). Version 1 graphs have no NO_WHEEL flag.
const GRAPH_VERSION = 2;

import { flatMetres as metres } from './geo.js';

const RAD = Math.PI / 180;

// ---------- which ways, and for whom ----------
export const HIGHWAYS = ['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link',
  'unclassified', 'residential', 'living_street', 'service', 'pedestrian', 'track', 'footway', 'path', 'cycleway', 'steps', 'bridleway', 'road'];
const QUIET_HW = new Set(['footway', 'path', 'cycleway', 'track', 'pedestrian', 'steps', 'living_street', 'bridleway']);
const BUSY_HW = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link']);
const NO = new Set(['no', 'private']);
const YES = new Set(['yes', 'designated', 'permissive', 'destination']);

/** Flags for one OpenStreetMap way's tags (0: nobody walks or cycles there). */
export function wayFlags(t = {}) {
  const hw = t.highway;
  if (!HIGHWAYS.includes(hw) || t.area === 'yes') return 0;
  const closed = NO.has(t.access);
  let foot = !(hw === 'trunk' || hw === 'trunk_link') && !closed;
  if (t.foot) foot = YES.has(t.foot) || (!NO.has(t.foot) && foot);
  if (t.sidewalk && /both|left|right|yes/.test(t.sidewalk) && t.foot !== 'no') foot = true;
  let bike = !['steps', 'footway', 'pedestrian', 'trunk', 'trunk_link'].includes(hw) && !closed;
  if (t.bicycle) bike = YES.has(t.bicycle) || (!NO.has(t.bicycle) && bike);
  if (t.bicycle === 'dismount') bike = false;
  let f = (foot ? FOOT : 0) | (bike ? BIKE : 0);
  if (!f) return 0;
  if (QUIET_HW.has(hw) || (hw === 'service' && t.motor_vehicle === 'no')) f |= QUIET;
  if (BUSY_HW.has(hw)) f |= BUSY;
  // Steps stop a wheelchair unless OpenStreetMap says otherwise (a ramp beside them: wheelchair=yes).
  if ((hw === 'steps' && !YES.has(t.wheelchair) && t.wheelchair !== 'limited') || t.wheelchair === 'no') f |= NO_WHEEL;
  return f;
}
/** 1: one-way a -> b for bikes, -1: b -> a, 0: both ways. */
export function bikeOneway(t = {}) {
  if (t['oneway:bicycle'] === 'no' || /opposite/.test(`${t.cycleway || ''}${t['cycleway:left'] || ''}${t['cycleway:right'] || ''}${t['cycleway:both'] || ''}`)) return 0;
  const v = t['oneway:bicycle'] || t.oneway || (t.junction === 'roundabout' ? 'yes' : '');
  if (v === 'yes' || v === '1' || v === 'true') return 1;
  if (v === '-1' || v === 'reverse') return -1;
  return 0;
}

// ---------- building (weekly refresh) ----------
const E5 = (v) => Math.round(v * 1e5);

/**
 * The compact graph from Overpass elements (ways with tags and node lists, nodes with lat/lon).
 * Small islands (fewer than `minEdges` edges, such as a footway inside a private garden) are left out,
 * so a point never snaps onto a path that leads nowhere.
 */
export function buildGraph(elements, { minEdges = 20 } = {}) {
  const pos = new Map();
  const ways = [];
  for (const el of elements) {
    if (el.type === 'node') pos.set(el.id, [el.lat, el.lon]);
    else if (el.type === 'way' && el.nodes?.length > 1) {
      const flags = wayFlags(el.tags);
      if (flags) ways.push({ nodes: el.nodes, flags, one: flags & BIKE ? bikeOneway(el.tags) : 0 });
    }
  }
  // A node is a junction when two stretches meet there or a way ends there.
  const uses = new Map();
  for (const w of ways) {
    w.nodes.forEach((n, i) => uses.set(n, (uses.get(n) || 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)));
  }
  const index = new Map();
  const nodes = [];
  const edges = [];
  const idx = (n) => {
    if (!index.has(n)) { index.set(n, nodes.length); nodes.push(pos.get(n)); }
    return index.get(n);
  };
  for (const w of ways) {
    const ns = w.nodes.filter((n) => pos.has(n));
    let start = 0;
    let len = 0;
    for (let i = 1; i < ns.length; i++) {
      const p = pos.get(ns[i - 1]); const q = pos.get(ns[i]);
      len += metres(p[0], p[1], q[0], q[1]);
      if (uses.get(ns[i]) >= 2 || i === ns.length - 1) {
        if (ns[i] !== ns[start] || len > 0) {
          let a = ns[start]; let b = ns[i];
          let shape = ns.slice(start + 1, i).map((n) => pos.get(n));
          let flags = w.flags;
          if (w.one) flags |= ONEWAY;
          if (w.one === -1) { [a, b] = [b, a]; shape = shape.reverse(); }
          edges.push({ a: idx(a), b: idx(b), len: Math.max(1, Math.round(len)), flags, shape });
        }
        start = i;
        len = 0;
      }
    }
  }
  // Keep the connected parts big enough to matter.
  const parent = nodes.map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (const e of edges) parent[find(e.a)] = find(e.b);
  const size = new Map();
  for (const e of edges) size.set(find(e.a), (size.get(find(e.a)) || 0) + 1);
  const keepEdges = edges.filter((e) => size.get(find(e.a)) >= minEdges);
  // Renumber the nodes that are still used, and write everything as small integers.
  const remap = new Map();
  const outNodes = [];
  let plat = 0; let plon = 0;
  const id = (i) => {
    if (!remap.has(i)) {
      remap.set(i, remap.size);
      const [lat, lon] = nodes[i];
      outNodes.push(E5(lat) - plat, E5(lon) - plon);
      plat = E5(lat); plon = E5(lon);
    }
    return remap.get(i);
  };
  const outEdges = [];
  const shapes = [];
  for (const e of keepEdges) {
    const a = id(e.a); const b = id(e.b);
    outEdges.push(a, b, e.len, e.flags);
    if (!e.shape.length) { shapes.push(0); continue; }
    let [la, lo] = nodes[e.a].map(E5);
    const s = [];
    for (const [lat, lon] of e.shape) { s.push(E5(lat) - la, E5(lon) - lo); la = E5(lat); lo = E5(lon); }
    shapes.push(s);
  }
  return { v: GRAPH_VERSION, nodes: outNodes, edges: outEdges, shapes };
}

// ---------- a binary heap of (cost, value) pairs ----------
class Heap {
  constructor() { this.c = []; this.v = []; }
  get size() { return this.c.length; }
  push(cost, val) {
    const { c, v } = this;
    let i = c.length; c.push(cost); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (c[p] <= cost) break;
      c[i] = c[p]; v[i] = v[p]; i = p;
    }
    c[i] = cost; v[i] = val;
  }
  pop() {
    const { c, v } = this;
    const top = [c[0], v[0]];
    const lc = c.pop(); const lv = v.pop();
    if (c.length) {
      let i = 0;
      for (;;) {
        let m = 2 * i + 1;
        if (m >= c.length) break;
        if (m + 1 < c.length && c[m + 1] < c[m]) m++;
        if (c[m] >= lc) break;
        c[i] = c[m]; v[i] = v[m]; i = m;
      }
      c[i] = lc; v[i] = lv;
    }
    return top;
  }
}

const MODE_FLAG = { walk: FOOT, wheel: FOOT, bike: BIKE };
const MODE_BLOCK = { walk: 0, wheel: NO_WHEEL, bike: 0 };
/** Whether a mode may use an edge with these flags. */
export const allows = (flags, mode) => (flags & MODE_FLAG[mode]) !== 0 && (flags & MODE_BLOCK[mode]) === 0;
// The index key of a cell as one number: text keys took most of the time to build a large city's index.
const cellKey = (i, j) => i * 1e6 + j;
const CELL = 0.002; // spatial index cell, in degrees (about 140 m by 220 m here)
/** A part of a mode's network smaller than this share of its biggest part is an island (see mainEdges). */
const ISLAND_SHARE = 0.1;

// ---------- using it ----------
export class Graph {
  constructor(json) {
    const n = json.nodes.length / 2;
    this.lat = new Float64Array(n);
    this.lon = new Float64Array(n);
    let la = 0; let lo = 0;
    for (let i = 0; i < n; i++) { la += json.nodes[2 * i]; lo += json.nodes[2 * i + 1]; this.lat[i] = la / 1e5; this.lon[i] = lo / 1e5; }
    const m = json.edges.length / 4;
    this.n = n; this.m = m;
    this.ea = new Int32Array(m); this.eb = new Int32Array(m); this.len = new Float64Array(m); this.flags = new Uint8Array(m);
    this.shape = new Array(m);
    for (let e = 0; e < m; e++) {
      this.ea[e] = json.edges[4 * e]; this.eb[e] = json.edges[4 * e + 1]; this.len[e] = json.edges[4 * e + 2]; this.flags[e] = json.edges[4 * e + 3];
      const s = json.shapes[e];
      if (!s) { this.shape[e] = null; continue; }
      const pts = [];
      let a = Math.round(this.lat[this.ea[e]] * 1e5); let b = Math.round(this.lon[this.ea[e]] * 1e5);
      for (let k = 0; k < s.length; k += 2) { a += s[k]; b += s[k + 1]; pts.push([a / 1e5, b / 1e5]); }
      this.shape[e] = pts;
    }
    this.adj = {};
    this.index = null;
    // Whether steps are marked (NO_WHEEL), so the 'wheel' mode can be trusted.
    this.knowsSteps = (json.v || 1) >= 2;
  }

  /** Every point of an edge from a to b: [[lat, lon], ...]. */
  geom(e) {
    return [[this.lat[this.ea[e]], this.lon[this.ea[e]]], ...(this.shape[e] || []), [this.lat[this.eb[e]], this.lon[this.eb[e]]]];
  }

  // Outgoing (or, reversed, incoming) edges per node for a mode, as CSR arrays.
  adjacency(mode, reverse = false) {
    const key = `${mode}${reverse ? '-r' : ''}`;
    if (this.adj[key]) return this.adj[key];
    const count = new Int32Array(this.n + 1);
    const add = (cb) => {
      for (let e = 0; e < this.m; e++) {
        const f = this.flags[e];
        if (!allows(f, mode)) continue;
        const one = mode === 'bike' && f & ONEWAY;
        // forward: a -> b always, b -> a unless one-way. Reversed: the same arrows turned round.
        if (!one || !reverse) cb(this.ea[e], this.eb[e], e);
        if (!one || reverse) cb(this.eb[e], this.ea[e], e);
      }
    };
    add((from) => { count[from + 1]++; });
    for (let i = 0; i < this.n; i++) count[i + 1] += count[i];
    const to = new Int32Array(count[this.n]);
    const edge = new Int32Array(count[this.n]);
    const fill = count.slice();
    add((from, t, e) => { to[fill[from]] = t; edge[fill[from]++] = e; });
    this.adj[key] = { start: count, to, edge };
    return this.adj[key];
  }

  buildIndex() {
    const idx = new Map();
    const put = (lat, lon, e, k) => {
      const key = cellKey(Math.floor(lat / CELL), Math.floor(lon / CELL));
      let list = idx.get(key);
      if (!list) idx.set(key, (list = []));
      const last = list.length - 2;
      if (last < 0 || list[last] !== e || list[last + 1] !== k) list.push(e, k);
    };
    for (let e = 0; e < this.m; e++) {
      const g = this.geom(e);
      for (let k = 1; k < g.length; k++) {
        const [la, lo] = g[k - 1]; const [lb, lob] = g[k];
        const steps = Math.max(1, Math.ceil(metres(la, lo, lb, lob) / 40));
        for (let s = 0; s <= steps; s++) put(la + ((lb - la) * s) / steps, lo + ((lob - lo) * s) / steps, e, k - 1);
      }
    }
    this.index = idx;
  }

  /**
   * Per edge, 1 where it belongs to the mode's main network. A mode sees fewer streets than the graph
   * holds (no bikes on footways and pedestrian streets, no wheelchair on steps), so its own streets can
   * fall apart into islands: a bike street boxed in by pedestrian streets, or a bike one-way into
   * streets with no way out by bike. A point snapped onto one would find no place at all and leave a
   * gap in the score map, so snap() skips them. The parts are strongly connected (every junction
   * reaches every other, one-ways included); parts at least ISLAND_SHARE of the biggest one stay.
   */
  mainEdges(mode) {
    this.main ||= {};
    if (this.main[mode]) return this.main[mode];
    const fwd = this.adjacency(mode); const back = this.adjacency(mode, true);
    // Kosaraju, without recursion: finishing order on the forward arrows, then parts on the reversed ones.
    const seen = new Uint8Array(this.n); const order = []; const stack = []; const at = new Int32Array(this.n);
    for (let r = 0; r < this.n; r++) {
      if (seen[r] || fwd.start[r] === fwd.start[r + 1]) continue;
      seen[r] = 1; stack.push(r); at[r] = fwd.start[r];
      while (stack.length) {
        const u = stack[stack.length - 1];
        if (at[u] < fwd.start[u + 1]) {
          const v = fwd.to[at[u]++];
          if (!seen[v]) { seen[v] = 1; at[v] = fwd.start[v]; stack.push(v); }
        } else { stack.pop(); order.push(u); }
      }
    }
    const part = new Int32Array(this.n).fill(-1); const size = [];
    for (let q = order.length - 1; q >= 0; q--) {
      const r = order[q];
      if (part[r] >= 0) continue;
      const id = size.length; let count = 0;
      part[r] = id; stack.push(r);
      while (stack.length) {
        const u = stack.pop(); count++;
        for (let j = back.start[u]; j < back.start[u + 1]; j++) { const v = back.to[j]; if (part[v] < 0) { part[v] = id; stack.push(v); } }
      }
      size.push(count);
    }
    const min = size.reduce((a, b) => Math.max(a, b), 0) * ISLAND_SHARE;
    const main = new Uint8Array(this.m);
    for (let e = 0; e < this.m; e++) {
      const p = part[this.ea[e]];
      if (allows(this.flags[e], mode) && p >= 0 && p === part[this.eb[e]] && size[p] >= min) main[e] = 1;
    }
    this.main[mode] = main;
    return main;
  }

  /**
   * The nearest point on an edge of the mode's main network (mainEdges), within `maxMetres`:
   * { e, off (metres from a along the edge), d (metres from the point), lat, lon } or null.
   */
  snap(lat, lon, mode = 'walk', maxMetres = 300) {
    if (!this.index) this.buildIndex();
    const main = this.mainEdges(mode);
    const ci = Math.floor(lat / CELL); const cj = Math.floor(lon / CELL);
    const kx = Math.cos(lat * RAD) * 111320; const ky = 110540;
    let best = null;
    for (let ring = 0; ring <= 3; ring++) {
      for (let i = ci - ring; i <= ci + ring; i++) {
        for (let j = cj - ring; j <= cj + ring; j++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue;
          const list = this.index.get(cellKey(i, j));
          if (!list) continue;
          for (let q = 0; q < list.length; q += 2) {
            const e = list[q]; const k = list[q + 1];
            if (!main[e]) continue;
            const g = this.geom(e);
            const [la, lo] = g[k]; const [lb, lob] = g[k + 1];
            const ax = (lo - lon) * kx; const ay = (la - lat) * ky; const bx = (lob - lon) * kx; const by = (lb - lat) * ky;
            const dx = bx - ax; const dy = by - ay; const L2 = dx * dx + dy * dy;
            const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
            const d = Math.hypot(ax + t * dx, ay + t * dy);
            if (best && d >= best.d) continue;
            best = { e, k, t, d, lat: la + (lb - la) * t, lon: lo + (lob - lo) * t };
          }
        }
      }
      // Once something is found, one more ring is enough to be sure it is the nearest.
      if (best && ring >= 1 && best.d < ring * CELL * kx) break;
    }
    if (!best || best.d > maxMetres) return null;
    // Offset along the edge, in the edge's own length units (its stored length, spread over its shape).
    const g = this.geom(best.e);
    let along = 0; let total = 0;
    for (let k = 1; k < g.length; k++) {
      const s = metres(g[k - 1][0], g[k - 1][1], g[k][0], g[k][1]);
      if (k - 1 < best.k) along += s;
      if (k - 1 === best.k) along += s * best.t;
      total += s;
    }
    const off = total ? (along / total) * this.len[best.e] : 0;
    return { e: best.e, off, d: best.d, lat: best.lat, lon: best.lon };
  }

  // Where a snapped point joins the graph. Leaving it (reverse = false) on a bike one-way you can
  // only go on towards b; arriving at it (reverse = true) you can only have come from a.
  seeds(s, mode, reverse = false) {
    const one = mode === 'bike' && this.flags[s.e] & ONEWAY;
    const toA = { node: this.ea[s.e], cost: s.off + s.d };
    const toB = { node: this.eb[s.e], cost: this.len[s.e] - s.off + s.d };
    if (!one) return [toA, toB];
    return reverse ? [toA] : [toB];
  }

  /**
   * One Dijkstra from a snapped start, up to `max`: { dist, prev, mode, start }. With `cost(e)` (a
   * factor of 1 or more per edge, for quiet-street routing) `dist` is that weighted cost, not metres.
   */
  fromPoint(start, mode = 'walk', max = Infinity, cost = null) {
    const { start: st, to, edge } = this.adjacency(mode);
    const dist = new Float64Array(this.n).fill(Infinity);
    const prev = new Int32Array(this.n).fill(-1);
    const h = new Heap();
    for (const s of this.seeds(start, mode)) if (s.cost < dist[s.node]) { dist[s.node] = s.cost; prev[s.node] = -2; h.push(s.cost, s.node); }
    while (h.size) {
      const [c, u] = h.pop();
      if (c > dist[u] || c > max) continue;
      for (let i = st[u]; i < st[u + 1]; i++) {
        const v = to[i]; const nc = c + this.len[edge[i]] * (cost ? cost(edge[i]) : 1);
        if (nc < dist[v]) { dist[v] = nc; prev[v] = edge[i]; h.push(nc, v); }
      }
    }
    return { dist, prev, mode, start };
  }

  /** Metres from the tree's start to a snapped point (both snap offsets included), or Infinity. */
  reach(tree, s) {
    const one = tree.mode === 'bike' && this.flags[s.e] & ONEWAY;
    let best = this.dist(tree, s, one);
    const st = tree.start;
    // Both on the same edge: straight along it, when the direction allows.
    if (st.e === s.e && (!one || s.off >= st.off)) best = Math.min(best, Math.abs(s.off - st.off) + st.d + s.d);
    return best;
  }
  dist(tree, s, one) {
    const viaA = tree.dist[this.ea[s.e]] + s.off;
    const viaB = one ? Infinity : tree.dist[this.eb[s.e]] + this.len[s.e] - s.off;
    return Math.min(viaA, viaB) + s.d;
  }

  // The part of an edge between two offsets, as points (from -> to, in either direction).
  part(e, from, to) {
    const g = this.geom(e);
    const scale = this.len[e];
    const cum = [0];
    for (let k = 1; k < g.length; k++) cum.push(cum[k - 1] + metres(g[k - 1][0], g[k - 1][1], g[k][0], g[k][1]));
    const total = cum[cum.length - 1] || 1;
    const at = (off) => {
      const x = (off / scale) * total;
      let k = 1;
      while (k < g.length - 1 && cum[k] < x) k++;
      const t = cum[k] === cum[k - 1] ? 0 : (x - cum[k - 1]) / (cum[k] - cum[k - 1]);
      return [g[k - 1][0] + (g[k][0] - g[k - 1][0]) * t, g[k - 1][1] + (g[k][1] - g[k - 1][1]) * t];
    };
    const lo = Math.min(from, to); const hi = Math.max(from, to);
    const pts = [at(lo), ...g.filter((_, k) => cum[k] / total * scale > lo && cum[k] / total * scale < hi), at(hi)];
    return from <= to ? pts : pts.reverse();
  }

  /** The street-following line from the tree's start to a snapped point, or null when out of reach. */
  path(tree, s) {
    const one = tree.mode === 'bike' && this.flags[s.e] & ONEWAY;
    const st = tree.start;
    const total = this.reach(tree, s);
    if (!Number.isFinite(total)) return null;
    if (st.e === s.e && Math.abs(total - (Math.abs(s.off - st.off) + st.d + s.d)) < 1e-6) return [[st.lat, st.lon], ...this.part(s.e, st.off, s.off), [s.lat, s.lon]];
    const viaA = tree.dist[this.ea[s.e]] + s.off;
    const viaB = one ? Infinity : tree.dist[this.eb[s.e]] + this.len[s.e] - s.off;
    const end = viaA <= viaB ? this.ea[s.e] : this.eb[s.e];
    const tail = viaA <= viaB ? this.part(s.e, 0, s.off) : this.part(s.e, this.len[s.e], s.off);
    // Walk back from `end` to the start edge.
    const chain = [];
    let u = end;
    let guard = 0;
    while (tree.prev[u] >= 0 && guard++ < this.n) {
      const e = tree.prev[u];
      const g = this.geom(e);
      const from = this.ea[e] === u ? this.eb[e] : this.ea[e];
      chain.push(this.ea[e] === u ? g.slice().reverse() : g);
      u = from;
    }
    chain.reverse();
    const head = u === this.ea[st.e] ? this.part(st.e, st.off, 0) : this.part(st.e, st.off, this.len[st.e]);
    return [[st.lat, st.lon], ...head, ...chain.flat(), ...tail, [s.lat, s.lon]];
  }

  /**
   * The k nearest sources of every junction, in one sweep from all of them (for the score grid).
   * `sources` are snapped points; distances run from a junction TO a source, so bike one-ways count.
   * Returns { cost: Float64Array(n*k), src: Int32Array(n*k) } sorted nearest first, -1 where none.
   */
  kNearest(sources, mode = 'walk', k = 3, max = Infinity) {
    const { start: st, to, edge } = this.adjacency(mode, true);
    const cost = new Float64Array(this.n * k).fill(Infinity);
    const src = new Int32Array(this.n * k).fill(-1);
    const count = new Uint8Array(this.n);
    const h = new Heap();
    // Heap values pack node and source: node * S + source.
    const S = sources.length + 1;
    sources.forEach((s, i) => { if (s) for (const seed of this.seeds(s, mode, true)) h.push(seed.cost, seed.node * S + i); });
    while (h.size) {
      const [c, packed] = h.pop();
      if (c > max) break;
      const u = Math.floor(packed / S); const i = packed - u * S;
      if (count[u] >= k) continue;
      let dup = false;
      for (let q = 0; q < count[u]; q++) if (src[u * k + q] === i) { dup = true; break; }
      if (dup) continue;
      cost[u * k + count[u]] = c; src[u * k + count[u]] = i; count[u]++;
      for (let j = st[u]; j < st[u + 1]; j++) {
        const v = to[j];
        if (count[v] < k) h.push(c + this.len[edge[j]], v * S + i);
      }
    }
    return { cost, src, k };
  }

  /** The k nearest sources of a snapped point (metres, nearest first), from kNearest's labels. */
  cellNearest(labels, s, mode = 'walk') {
    const { cost, src, k } = labels;
    const one = mode === 'bike' && this.flags[s.e] & ONEWAY;
    const best = new Map();
    const take = (node, extra) => {
      for (let q = 0; q < k; q++) {
        const i = src[node * k + q];
        if (i < 0) break;
        const c = cost[node * k + q] + extra + s.d;
        if (!(best.get(i) <= c)) best.set(i, c);
      }
    };
    // From a point on a one-way you leave towards b only.
    if (!one) take(this.ea[s.e], s.off);
    take(this.eb[s.e], this.len[s.e] - s.off);
    return [...best.values()].sort((a, b) => a - b).slice(0, k);
  }
}
