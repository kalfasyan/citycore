// Where to put the little direction arrows along a drawn route. Works in screen pixels, so the
// arrows keep their spacing at every zoom and point the way the line is drawn. No browser globals.

/**
 * `pts` are [x, y] screen points along the route in the direction of travel. Returns
 * [{ x, y, angle, at }]: a point about every `spacing` px, `angle` in degrees (0 = right, clockwise on
 * screen) and `at` = segment index + fraction (to compare with a stop's place on the path). An arrow
 * within `clear` px of a point in `avoid` (stop dots) slides along the line to a free place, or is left out.
 */
export function arrowsAlong(pts, { spacing = 100, avoid = [], clear = 16, look = 7 } = {}) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  if (!(total > 0)) return [];
  const find = (s) => {
    let lo = 0; let hi = pts.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid - 1; }
    return lo;
  };
  const point = (s) => {
    s = Math.min(Math.max(s, 0), total);
    const i = find(s);
    const len = cum[i + 1] - cum[i];
    const f = len > 0 ? (s - cum[i]) / len : 0;
    return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, at: i + f };
  };
  const out = [];
  const near = (p) => avoid.some((a) => Math.hypot(a[0] - p.x, a[1] - p.y) < clear);
  for (let s = spacing / 2; s < total - 8; s += spacing) {
    for (const off of [0, 14, -14, 28, -28]) {
      if (s + off < 8 || s + off > total - 8) continue;
      const p = point(s + off);
      if (near(p)) continue;
      // The heading over a short stretch around the point, so a jittery vertex does not turn the arrow.
      const a = point(s + off - look); const b = point(s + off + look);
      out.push({ x: p.x, y: p.y, at: p.at, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI });
      break;
    }
  }
  return out;
}
