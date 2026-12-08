// How far you get in N minutes, street by street: every street you can reach from a spot, cut into
// short pieces that each know how many metres along the streets they are from the start. No
// dependencies, no network: it runs on the street graph saved with the site (lib/graph.js).
//
//   walkshed(graph, snap, mode, maxMetres, pieceMetres)
//       one Dijkstra out to the largest distance the controls allow, then the pieces:
//       { mode, maxMetres, n, a: Float64Array [lat0, lon0, lat1, lon1, ...], m: Float64Array [m0, m1, ...] }
//   layerStep(minutes)
//       how many minutes each layer of the reach spans: 3 to 5 even layers, on whole minutes.
//   bands(shed, metresPerMinute, minutes, step)
//       the pieces within `minutes` at that speed, grouped in layers of `step` minutes (the last
//       piece of a street trimmed where the time runs out):
//       [{ minute (where the layer starts), lines: [[[lat, lon], [lat, lon]], ...], metres (of street) }]
//   strataColor(i, n, dark)
//       the colour of layer i of n, for the light or the dark look; colour-blind safe (see below).
//
// Changing the minutes or the speed only regroups the pieces (bands), so a slider can move freely
// without searching the graph again; only a new spot or a new mode (walk or bike) needs walkshed().

const R = 6371000;
const RAD = Math.PI / 180;
function metres(lat1, lon1, lat2, lon2) {
  const x = (lon2 - lon1) * RAD * Math.cos(((lat1 + lat2) / 2) * RAD);
  const y = (lat2 - lat1) * RAD;
  return Math.sqrt(x * x + y * y) * R;
}

/**
 * Every reachable street within `maxMetres` of a snapped start (graph.snap()), as short pieces.
 * `pieceMetres` sets how finely streets are cut, which is how sharply the colours change.
 */
export function walkshed(graph, start, mode = 'walk', maxMetres = 2400, pieceMetres = 20) {
  const tree = graph.fromPoint(start, mode, maxMetres);
  const a = []; const m = [];
  const need = mode === 'bike' ? 2 : 1; // FOOT, BIKE in lib/graph.js
  for (let e = 0; e < graph.m; e++) {
    if (!(graph.flags[e] & need)) continue;
    const da = tree.dist[graph.ea[e]]; const db = tree.dist[graph.eb[e]];
    const onStart = e === start.e;
    if (!onStart && !(da < maxMetres) && !(db < maxMetres)) continue;
    const g = graph.geom(e);
    // Where each shape point sits along the edge, scaled to the edge's stored length.
    const cum = [0];
    for (let k = 1; k < g.length; k++) cum.push(cum[k - 1] + metres(g[k - 1][0], g[k - 1][1], g[k][0], g[k][1]));
    const total = cum[cum.length - 1] || 1;
    const L = graph.len[e];
    // Metres from the start to the point s metres along the edge: in from either end, or straight
    // along the edge the start is on. (Bike one-ways count from the end they can be entered at;
    // walking ignores them, as the graph does.)
    const at = (s) => {
      let d = Math.min(da + s, db + (L - s));
      if (onStart) d = Math.min(d, Math.abs(s - start.off) + start.d);
      return d;
    };
    for (let k = 1; k < g.length; k++) {
      const s0 = (cum[k - 1] / total) * L; const s1 = (cum[k] / total) * L;
      const steps = Math.max(1, Math.ceil((s1 - s0) / pieceMetres));
      for (let q = 0; q < steps; q++) {
        const f0 = q / steps; const f1 = (q + 1) / steps;
        const m0 = at(s0 + (s1 - s0) * f0); const m1 = at(s0 + (s1 - s0) * f1);
        if (m0 > maxMetres && m1 > maxMetres) continue;
        const [la, lo] = g[k - 1]; const [lb, lob] = g[k];
        a.push(la + (lb - la) * f0, lo + (lob - lo) * f0, la + (lb - la) * f1, lo + (lob - lo) * f1);
        m.push(m0, m1);
      }
    }
  }
  return { mode, maxMetres, n: m.length / 2, a: Float64Array.from(a), m: Float64Array.from(m), tree };
}

/**
 * The pieces within `minutes` at `metresPerMinute`, one group per minute of travel (minute 0 is the
 * first minute). A piece that crosses the limit is cut where the time runs out.
 */
export function bands(shed, metresPerMinute, minutes, step = 1) {
  const limit = Math.min(minutes * metresPerMinute, shed.maxMetres);
  const out = Array.from({ length: Math.max(1, Math.ceil(minutes / step)) }, (_, i) => ({ minute: i * step, lines: [], metres: 0 }));
  const { a, m } = shed;
  for (let i = 0; i < shed.n; i++) {
    let m0 = m[2 * i]; let m1 = m[2 * i + 1];
    let la = a[4 * i]; let lo = a[4 * i + 1]; let lb = a[4 * i + 2]; let lob = a[4 * i + 3];
    if (m0 > limit && m1 > limit) continue;
    if (m0 > limit || m1 > limit) {
      // Keep the near part only: from the near end to where the distance reaches the limit.
      if (m0 > limit) { [m0, m1, la, lo, lb, lob] = [m1, m0, lb, lob, la, lo]; }
      const f = (limit - m0) / (m1 - m0);
      lb = la + (lb - la) * f; lob = lo + (lob - lo) * f; m1 = limit;
    }
    const band = out[Math.min(out.length - 1, Math.floor(((m0 + m1) / 2) / metresPerMinute / step))];
    band.lines.push([[la, lo], [lb, lob]]);
    band.metres += Math.abs(m1 - m0);
  }
  return out;
}

/** Metres along the streets from the walkshed's start to a snapped point, or Infinity. */
export function reachOf(graph, shed, snap) {
  return graph.reach(shed.tree, snap);
}

/** Minutes per layer: the smallest of 1, 2, 3, 5, 10 that splits `minutes` into at most 5 even layers. */
export function layerStep(minutes) {
  return [1, 2, 3, 5, 10].find((st) => minutes % st === 0 && minutes / st <= 5) || Math.ceil(minutes / 5);
}

// The layers of the reach, nearest first: five stops of matplotlib's magma colour map (Smith & van
// der Walt), whose lightness rises evenly, so the order survives every kind of colour blindness
// while the hue also walks from black through purple and magenta to coral. Each look uses the part
// of magma that stands out from the halo under the streets: light look, the dark half (magma
// 0.00-0.65), darkest near the spot; dark look, the bright half reversed (magma 1.00-0.50),
// brightest near the spot. test/walkshed.test.js checks both under simulated protanopia,
// deuteranopia and tritanopia (Machado et al. 2009, full and mild): neighbouring layers stay at
// least 0.07 apart in OKLab (about three times the smallest difference people notice), and every
// layer has 3:1 contrast with its halo.
export const LAYER_COLORS = {
  light: ['#000004', '#2a115c', '#6e1e81', '#b0357b', '#ed5a5f'],
  dark: ['#fcfdbf', '#fec488', '#fc8961', '#e75263', '#b73779'],
};
// Which of the five colours n layers use: always both ends, the rest spread between.
export const LAYER_PICK = { 1: [0], 2: [0, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] };
/** The colour of layer i (0 at the spot) out of n layers (1 to 5), for the light or dark look. */
export function strataColor(i, n, dark = false) {
  const pick = LAYER_PICK[Math.max(1, Math.min(5, n))];
  return LAYER_COLORS[dark ? 'dark' : 'light'][pick[Math.max(0, Math.min(pick.length - 1, i))]];
}
