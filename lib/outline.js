// Turns the saved city limits (data/osm/<id>/boundary.json: a pile of lines, in no order, with the borders
// between the municipalities a city is made of still in it) into closed outlines, small enough for the start
// map. Used by scripts/fetch-outlines.mjs; no network and no DOM.

const key = ([lat, lon]) => `${lat},${lon}`;

/**
 * The outer outline of each connected group of lines, as rings of [lat, lon].
 * Walks the outside: from the most western point, at every fork the line that turns most to one side. So the
 * borders inside (between a city and the neighbours the map covers with it) are left out.
 */
export function outerRings(lines) {
  const next = new Map(); // point -> the points it is joined to
  const point = new Map();
  const join = (a, b) => { const k = key(a); point.set(k, a); if (!next.has(k)) next.set(k, new Set()); next.get(k).add(key(b)); };
  for (const l of lines) for (let i = 1; i < l.length; i++) if (key(l[i - 1]) !== key(l[i])) { join(l[i - 1], l[i]); join(l[i], l[i - 1]); }
  const seen = new Set();
  const rings = [];
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const group = [start]; // everything joined to this point
    seen.add(start);
    for (const k of group) for (const n of next.get(k)) if (!seen.has(n)) { seen.add(n); group.push(n); }
    const first = group.reduce((a, b) => { const p = point.get(a); const q = point.get(b); return q[1] < p[1] || (q[1] === p[1] && q[0] < p[0]) ? b : a; });
    const ring = [point.get(first)];
    const angle = (from, to) => Math.atan2(point.get(to)[0] - point.get(from)[0], point.get(to)[1] - point.get(from)[1]);
    let at = first;
    let back = Math.PI; // nothing lies further west, so that is where we "came from"
    let step1 = null;
    for (let n = 0; n < group.length * 4 + 4; n++) {
      let best = null;
      for (const to of next.get(at)) {
        // How far to turn, counted from the way back; the way back itself comes last (a dead end).
        let turn = (angle(at, to) - back) % (2 * Math.PI);
        if (turn <= 1e-12) turn += 2 * Math.PI;
        if (!best || turn < best.turn) best = { to, turn };
      }
      if (at === first && best.to === step1) break; // round, and about to start again
      step1 ??= best.to;
      back = angle(best.to, at);
      at = best.to;
      ring.push(point.get(at));
    }
    if (ring.length > 3) rings.push(ring);
  }
  return rings;
}

/** A line with fewer points, never further than `tol` (in degrees of latitude) from the original (Douglas-Peucker). */
export function simplify(line, tol) {
  if (line.length < 3) return line;
  const k = Math.cos((line[0][0] * Math.PI) / 180);
  const keep = new Uint8Array(line.length);
  keep[0] = 1; keep[line.length - 1] = 1;
  const todo = [[0, line.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop();
    const [ay, ax] = [line[a][0], line[a][1] * k]; const dy = line[b][0] - ay; const dx = line[b][1] * k - ax;
    const len = dx * dx + dy * dy;
    let far = 0; let at = -1;
    for (let i = a + 1; i < b; i++) {
      const y = line[i][0] - ay; const x = line[i][1] * k - ax;
      const t = len ? Math.max(0, Math.min(1, (x * dx + y * dy) / len)) : 0;
      const d = Math.hypot(x - t * dx, y - t * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return line.filter((_, i) => keep[i]);
}

/** Rings with fewer points and rounded coordinates; specks (under 4 points once simplified) are dropped. */
export const smallRings = (rings, tol, digits) => rings.map((r) => simplify(r, tol).map((p) => p.map((v) => Number(v.toFixed(digits))))).filter((r) => r.length > 3);
