// How hilly a route is: the heights along it, its total climb and its steepest stretch.
// No network and no browser globals: js/myroutes.js asks the elevation service and draws the result.
//
//   samplePoints(lines, max)        -> per line, points every few metres (at most `max` in all)
//   encode6(points)                 -> the points as a polyline with 6 decimals (Valhalla's format)
//   heightQuery(points, opts)       -> the request body for Valhalla's /height service
//   climbStats(rangeHeights)        -> { metres, ascent, descent, min, max, up, down, profile } or null
//   gradeLevel(percent)             -> 'flat' | 'gentle' | 'some' | 'steep'
//   profileSvg(profile, opts)       -> a small height chart as an SVG string (numbers only, no text)
//   profileScale(profile, opts)     -> the chart's scales, for drawing on top of it
//   heightAt(profile, metres)       -> { h, pct } at a distance along the route
//   routeKey(lines)                 -> changes whenever the route's line changes (to keep answers)
import { distanceLatLon } from '../js/geo.js';

/** Spacing of the heights we ask for: never closer than this. The elevation data is about 30 m. */
export const MIN_STEP_M = 20;
/**
 * How the heights are read depends on how good they are.
 * - fine: a LiDAR terrain model of the bare ground (a city's own, js/heights.js), right to a few
 *   centimetres. Light smoothing, a rise counts from 1 m, steepness over 100 m.
 * - coarse: Valhalla's worldwide model, cells of about 30 m from radar and satellite surveys. Where
 *   the cells mix in roofs and treetops it reads several metres high (8 m on a Flemish city square,
 *   checked against the Flemish LiDAR model on 2026-12-07), and that error goes up and down along a street.
 *   So: smoothing over about 150 m, a rise counts only from 5 m, steepness over 200 m.
 * `smooth` is the half-width of the running mean in metres.
 */
export const QUALITY = {
  fine: { smooth: 10, noise: 1, over: 100 },
  coarse: { smooth: 75, noise: 5, over: 200 },
};
/** Bump this when the way a climb is worked out changes: saved climbs of older versions are asked again. */
export const CLIMB_VERSION = 2;
export const GRADE_OVER_M = QUALITY.fine.over;
export const NOISE_M = QUALITY.fine.noise;

const lineMetres = (l) => l.reduce((s, p, i) => s + (i ? distanceLatLon(l[i - 1], p) : 0), 0);

/** Points along each line at an even spacing, `max` in all at most, with the line's own ends kept. */
export function samplePoints(lines, max = 200) {
  const usable = lines.filter((l) => l.length > 1);
  const total = usable.reduce((s, l) => s + lineMetres(l), 0);
  if (!total) return [];
  const step = Math.max(MIN_STEP_M, total / Math.max(1, max - usable.length));
  return usable.map((l) => {
    const out = [l[0]];
    let carry = 0; // metres walked since the last sample
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1]; const b = l[i];
      const seg = distanceLatLon(a, b);
      let at = step - carry;
      while (at < seg) {
        const f = at / seg;
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        at += step;
      }
      carry = seg - (at - step);
    }
    const last = l[l.length - 1];
    const prev = out[out.length - 1];
    if (prev[0] !== last[0] || prev[1] !== last[1]) out.push(last);
    return out.map(([la, lo]) => [Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6]);
  });
}

/** Google's polyline encoding at 6 decimals, as Valhalla reads and writes it. */
export function encode6(points) {
  let out = ''; let plat = 0; let plon = 0;
  const enc = (v) => {
    let x = v < 0 ? ~(v << 1) : v << 1;
    let s = '';
    while (x >= 0x20) { s += String.fromCharCode((0x20 | (x & 0x1f)) + 63); x >>= 5; }
    return s + String.fromCharCode(x + 63);
  };
  for (const [lat, lon] of points) {
    const a = Math.round(lat * 1e6); const b = Math.round(lon * 1e6);
    out += enc(a - plat) + enc(b - plon);
    plat = a; plon = b;
  }
  return out;
}

/**
 * The /height request for one line. `compact` sends the points as an encoded polyline with one
 * decimal of height; otherwise it sends them as a plain list, the form every Valhalla answers.
 */
export function heightQuery(points, { compact = true } = {}) {
  return compact
    ? { range: true, height_precision: 1, encoded_polyline: encode6(points) }
    : { range: true, shape: points.map(([lat, lon]) => ({ lat, lon })) };
}

/** Heights with gaps (null: no data there) filled from their neighbours; null if most are missing. */
function fillGaps(rh) {
  const known = rh.filter(([, h]) => Number.isFinite(h)).length;
  if (known < 2 || known < rh.length / 2) return null;
  const out = rh.map(([d, h]) => [d, Number.isFinite(h) ? h : null]);
  for (let i = 0; i < out.length; i++) {
    if (out[i][1] !== null) continue;
    let j = i; while (j < out.length && out[j][1] === null) j++;
    const before = i > 0 ? out[i - 1] : null; const after = j < out.length ? out[j] : null;
    for (let k = i; k < j; k++) {
      if (before && after) out[k][1] = before[1] + (after[1] - before[1]) * ((out[k][0] - before[0]) / ((after[0] - before[0]) || 1));
      else out[k][1] = (before || after)[1];
    }
    i = j;
  }
  return out;
}

/** A light running mean over about 40 m, to soften the steps of whole-metre heights. */
function smooth(rh, half) {
  return rh.map(([d], i) => {
    let s = 0; let n = 0;
    for (let k = i; k >= 0 && d - rh[k][0] <= half; k--) { s += rh[k][1]; n++; }
    for (let k = i + 1; k < rh.length && rh[k][0] - d <= half; k++) { s += rh[k][1]; n++; }
    return [d, s / n];
  });
}

/**
 * Climb figures from one or more [[metresAlong, height], ...] lists (one per line of the route).
 * `up` and `down`: the steepest climb and descent, as a percentage over GRADE_OVER_M (or over the
 * whole line when it is shorter), with where they start in metres along the route.
 */
export function climbStats(parts, quality = 'fine') {
  const q = QUALITY[quality] || QUALITY.fine;
  const lists = (Array.isArray(parts?.[0]?.[0]) ? parts : [parts]).map((p) => (Array.isArray(p) ? fillGaps(p) : null)).filter(Boolean);
  if (!lists.length) return null;
  let ascent = 0; let descent = 0; let min = Infinity; let max = -Infinity;
  let up = { pct: 0, at: 0 }; let down = { pct: 0, at: 0 };
  const profile = [];
  let offset = 0;
  for (const raw of lists) {
    const rh = smooth(raw, q.smooth);
    let anchor = rh[0][1];
    for (const [, h] of rh) {
      min = Math.min(min, h); max = Math.max(max, h);
      if (h - anchor >= q.noise) { ascent += h - anchor; anchor = h; } else if (anchor - h >= q.noise) { descent += anchor - h; anchor = h; }
    }
    const span = rh[rh.length - 1][0] - rh[0][0];
    const over = Math.min(q.over, span);
    if (over > 0) {
      for (let i = 0, j = 0; i < rh.length; i++) {
        while (j < rh.length - 1 && rh[j][0] - rh[i][0] < over) j++;
        const dist = rh[j][0] - rh[i][0];
        if (dist < over * 0.9) break;
        const pct = ((rh[j][1] - rh[i][1]) / dist) * 100;
        if (pct > up.pct) up = { pct, at: offset + rh[i][0] };
        if (-pct > down.pct) down = { pct: -pct, at: offset + rh[i][0] };
      }
    }
    for (const [d, h] of rh) profile.push([Math.round(offset + d), Math.round(h * 10) / 10]);
    offset += span;
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  return {
    metres: Math.round(offset), ascent: Math.round(ascent), descent: Math.round(descent), min: Math.round(min), max: Math.round(max),
    up: { pct: r1(up.pct), at: Math.round(up.at) }, down: { pct: r1(down.pct), at: Math.round(down.at) }, over: q.over, quality, v: CLIMB_VERSION,
    profile: thin(profile, 120),
  };
}

/** At most `n` points of a profile, evenly picked, ends kept. */
function thin(p, n) {
  if (p.length <= n) return p;
  const out = [];
  for (let i = 0; i < n; i++) out.push(p[Math.round((i * (p.length - 1)) / (n - 1))]);
  return out;
}

/**
 * How a cyclist would feel the steepest climb. Roughly: under 3 % most riders do not notice it,
 * 3 to 6 % is a gear change, 6 to 9 % is hard work on an ordinary bike, over 9 % many people walk.
 */
export function gradeLevel(pct) {
  if (pct < 3) return 'flat';
  if (pct < 6) return 'gentle';
  if (pct < 9) return 'some';
  return 'steep';
}
export const LEVEL_COLORS = { flat: '#15803d', gentle: '#a16207', some: '#c2410c', steep: '#b91c1c' };

/**
 * The chart's scales: x(metres) and y(height) in SVG units, metresAt(x) back again, and the
 * height range drawn (at least 10 m, so a flat route stays flat on the chart).
 */
export function profileScale(profile, { width = 260, height = 64, pad = 2 } = {}) {
  const d0 = profile[0][0]; const d1 = profile[profile.length - 1][0] || 1;
  let lo = Math.min(...profile.map((p) => p[1])); let hi = Math.max(...profile.map((p) => p[1]));
  // Never stretch small differences to fill the chart: the height range drawn is at least 15 m, and
  // at least 0.6 % of the distance (60 m for a 10 km route), so a flat route looks flat.
  const minRange = Math.max(15, ((d1 - d0) || 0) * 0.006);
  if (hi - lo < minRange) { const pad = (minRange - (hi - lo)) / 2; lo -= pad; hi += pad; }
  const w = width - 2 * pad; const span = (d1 - d0) || 1;
  return {
    lo, hi, d0, d1, width, height, pad,
    x: (d) => pad + ((d - d0) / span) * w,
    y: (h) => height - pad - ((h - lo) / (hi - lo)) * (height - 2 * pad),
    metresAt: (x) => d0 + Math.max(0, Math.min(1, (x - pad) / w)) * span,
  };
}

/** The height at `metres` along the profile, and the gradient (%) of the stretch it is on. */
export function heightAt(profile, metres) {
  if (!profile?.length) return null;
  if (metres <= profile[0][0]) return { h: profile[0][1], pct: 0 };
  for (let i = 1; i < profile.length; i++) {
    const [d0, h0] = profile[i - 1]; const [d1, h1] = profile[i];
    if (metres <= d1) {
      const run = d1 - d0;
      if (run <= 0) return { h: h1, pct: 0 };
      return { h: h0 + ((h1 - h0) * (metres - d0)) / run, pct: ((h1 - h0) / run) * 100 };
    }
  }
  return { h: profile[profile.length - 1][1], pct: 0 };
}

/** A height chart: the route's profile as a filled line, coloured by how steep each stretch is. */
export function profileSvg(profile, opts = {}) {
  if (!profile || profile.length < 2) return '';
  const sc = profileScale(profile, opts);
  const { width, height } = sc;
  const f = (v) => Math.round(v * 10) / 10;
  const pts = profile.map(([d, h]) => `${f(sc.x(d))},${f(sc.y(h))}`);
  const area = `M${f(sc.x(sc.d0))},${height} L${pts.join(' L')} L${f(sc.x(sc.d1))},${height} Z`;
  // Colour each stretch by its gradient (measured between the profile's own points).
  const segs = [];
  for (let i = 1; i < profile.length; i++) {
    const run = profile[i][0] - profile[i - 1][0];
    const pct = run > 0 ? ((profile[i][1] - profile[i - 1][1]) / run) * 100 : 0;
    const c = LEVEL_COLORS[gradeLevel(Math.abs(pct))];
    const last = segs[segs.length - 1];
    if (last && last.c === c) last.pts.push(pts[i]); else segs.push({ c, pts: [pts[i - 1], pts[i]] });
  }
  return `<svg class="climb-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="none" aria-hidden="true">`
    + `<path d="${area}" fill="currentColor" fill-opacity="0.12"/>`
    + segs.map((s) => `<polyline points="${s.pts.join(' ')}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')
    + '</svg>';
}

/** A short fingerprint of the route's line: the climb is asked again only when this changes. */
export function routeKey(lines) {
  const pts = lines.flat();
  if (!pts.length) return '';
  const first = pts[0]; const last = pts[pts.length - 1];
  return `${pts.length}:${Math.round(lines.reduce((s, l) => s + lineMetres(l), 0))}:${first.join(',')}:${last.join(',')}`;
}
