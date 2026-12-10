// Where a trip's vehicle probably is, from its stop times. No browser globals; tested in Node.
//
// This is an ESTIMATE. Transitous gives each stop's arrival and departure (live where the operator
// sends delays, else the timetable), not a GPS position. So the bus is taken to wait at a stop from
// its arrival to its departure, and to run at an even pace in time between two stops, along the
// drawn path. The map and the card say so (`trip.estimate`).
//
// A trip is what `tripRoute` (js/transit.js) returns: { path: [[lat, lon]…], stops: [{ lat, lon,
// arrival, departure, scheduledArrival, scheduledDeparture, realtime, cancelled }] }.

const RAD = Math.PI / 180;
const R = 6371000;

/** The line to follow: the drawn path, or the stops joined in order when there is no path. */
export const tripLine = (trip) => (trip.path?.length > 1 ? trip.path : (trip.stops || []).map((s) => [s.lat, s.lon]));

/** A path measured once: running length at each point, and a way to ask for the point at a distance. */
export function measure(line) {
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + metres(line[i - 1], line[i]));
  const total = cum[cum.length - 1] || 0;
  const bearingOf = (i) => bearing(line[i], line[i + 1]);
  return {
    line, cum, total,
    /** { latlng, bearing, seg } at `d` metres from the start (clamped to the path). */
    at(d) {
      if (line.length < 2) return line[0] ? { latlng: line[0], bearing: 0, seg: 0 } : null;
      d = Math.min(Math.max(d, 0), total);
      let lo = 0; let hi = cum.length - 2; // the last segment that starts at or before d
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid - 1; }
      // A zero-length segment has no direction: look for the next one that has.
      let seg = lo;
      while (seg < cum.length - 2 && cum[seg + 1] - cum[seg] === 0) seg++;
      const len = cum[seg + 1] - cum[seg];
      const f = len > 0 ? (d - cum[seg]) / len : 0;
      const a = line[seg]; const b = line[seg + 1];
      return { latlng: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], bearing: bearingOf(seg), seg };
    },
  };
}

function metres(a, b) {
  const x = (b[1] - a[1]) * RAD * Math.cos(((a[0] + b[0]) / 2) * RAD);
  const y = (b[0] - a[0]) * RAD;
  return Math.sqrt(x * x + y * y) * R;
}
/** Compass bearing in degrees (0 = north, clockwise) from one [lat, lon] to another. */
export function bearing(a, b) {
  const dx = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * RAD);
  const dy = b[0] - a[0];
  if (dx === 0 && dy === 0) return 0;
  return (Math.atan2(dx, dy) / RAD + 360) % 360;
}

/**
 * For each stop, in order, where along the path it lies: `{ d, seg, f }` = metres from the start, the
 * segment, and the fraction inside it. Positions only move forward, so a loop that passes one place
 * twice gives the first pass to the early stop and the second to the late one: the best forward-only
 * choice over all stops at once (nearest to each stop, never going back).
 */
export function stopsOnPath(path, stops, measured = measure(path)) {
  const n = path.length - 1;
  if (n < 1 || !stops.length) return stops.map(() => ({ d: 0, seg: 0, f: 0 }));
  const { cum } = measured;
  const lat0 = path[0][0];
  const kx = Math.cos(lat0 * RAD) * RAD * R;
  const ky = RAD * R;
  const P = path.map((p) => [p[1] * kx, p[0] * ky]);
  // For each stop and segment: the nearest point of that segment to the stop.
  const cand = stops.map((s) => {
    const x = s.lon * kx; const y = s.lat * ky;
    return Array.from({ length: n }, (_, j) => {
      const [ax, ay] = P[j]; const [bx, by] = P[j + 1];
      const vx = bx - ax; const vy = by - ay;
      const L2 = vx * vx + vy * vy;
      const f = L2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / L2)) : 0;
      return { f, d: cum[j] + f * (cum[j + 1] - cum[j]), cost: Math.hypot(x - (ax + vx * f), y - (ay + vy * f)) };
    });
  });
  // Cheapest forward-only chain: best[k][j] = cost here + the cheapest earlier stop at or before here.
  const best = []; const from = [];
  for (let k = 0; k < stops.length; k++) {
    const row = new Array(n); const back = new Array(n).fill(-1);
    let pm = Infinity; let pj = -1; // cheapest of the previous stop over segments before j
    for (let j = 0; j < n; j++) {
      const c = cand[k][j];
      if (k === 0) { row[j] = c.cost; continue; }
      let m = pm; let mj = pj;
      const same = best[k - 1][j]; // same segment: only if it does not go back inside it
      if (cand[k - 1][j].d <= c.d + 1e-9 && same < m) { m = same; mj = j; }
      row[j] = m + c.cost; back[j] = mj;
      if (best[k - 1][j] < pm) { pm = best[k - 1][j]; pj = j; }
    }
    best.push(row); from.push(back);
  }
  let j = 0;
  best[stops.length - 1].forEach((v, i) => { if (v < best[stops.length - 1][j]) j = i; });
  const out = new Array(stops.length);
  for (let k = stops.length - 1; k >= 0; k--) {
    out[k] = { d: cand[k][j].d, seg: j, f: cand[k][j].f };
    j = from[k][j];
    if (j < 0 && k > 0) j = 0;
  }
  return out;
}

const ms = (iso) => { const v = Date.parse(iso); return Number.isFinite(v) ? v : NaN; };
const memo = new WeakMap();
function prepared(trip) {
  let p = memo.get(trip);
  if (p) return p;
  const m = measure(tripLine(trip));
  const pos = stopsOnPath(m.line, trip.stops, m);
  for (let i = 1; i < pos.length; i++) if (pos[i].d < pos[i - 1].d) pos[i] = { ...pos[i - 1] }; // never backwards
  // Running stops only: a cancelled stop is skipped, and one without times cannot be placed in time.
  const run = [];
  let last = -Infinity;
  trip.stops.forEach((s, i) => {
    if (s.cancelled) return;
    let arr = ms(s.arrival ?? s.time); let dep = ms(s.departure ?? s.time);
    if (!Number.isFinite(arr) && Number.isFinite(dep)) arr = dep;
    if (!Number.isFinite(dep) && Number.isFinite(arr)) dep = arr;
    if (!Number.isFinite(arr)) return;
    // Live times can disagree by a minute: never let time run backwards.
    arr = Math.max(arr, last); dep = Math.max(dep, arr); last = dep;
    run.push({ i, arr, dep, d: pos[i].d });
  });
  p = { m, pos, run };
  memo.set(trip, p);
  return p;
}

/**
 * Where the vehicle is at `nowMs`:
 *  { state: 'before', stopIndex }            not yet left its first stop
 *  { state: 'at', stopIndex }                waiting at a stop (arrival to departure)
 *  { state: 'between', from, to, fraction, latlng, bearing }   running; fraction is in time
 *  { state: 'done' }                         arrived at the last stop
 * Indexes are into trip.stops. null when the trip has no usable times.
 */
export function positionAt(trip, nowMs) {
  const { m, run } = prepared(trip);
  if (!run.length) return null;
  if (nowMs < run[0].dep) return { state: 'before', stopIndex: run[0].i };
  const end = run[run.length - 1];
  if (nowMs >= end.arr) return { state: 'done' };
  for (let k = 0; k < run.length; k++) {
    const a = run[k];
    if (nowMs >= a.arr && nowMs < a.dep) return { state: 'at', stopIndex: a.i };
    const b = run[k + 1];
    if (b && nowMs >= a.dep && nowMs < b.arr) {
      const fraction = b.arr > a.dep ? (nowMs - a.dep) / (b.arr - a.dep) : 1;
      const spot = m.at(a.d + fraction * (b.d - a.d));
      return { state: 'between', from: a.i, to: b.i, fraction, latlng: spot.latlng, bearing: spot.bearing };
    }
  }
  return { state: 'done' };
}

/** { latlng, bearing } for drawing the vehicle in a state that has a place ('at' or 'between'), else null. */
export function spotOf(trip, pos) {
  if (!pos) return null;
  const { m, pos: where } = prepared(trip);
  if (pos.state === 'between') return { latlng: pos.latlng, bearing: pos.bearing };
  if (pos.state === 'at') return m.at(where[pos.stopIndex].d);
  return null;
}

/** The path from stop `i` onward (the part still ahead of someone waiting there), as [lat, lon] points. */
export function pathFrom(trip, i) {
  const { m, pos } = prepared(trip);
  if (i < 0 || !pos[i]) return m.line;
  const p = pos[i];
  return [m.at(p.d).latlng, ...m.line.slice(p.seg + 1)];
}

/** Where stop `i` is along the path, as a number that grows along the path (segment + fraction), or -1. */
export function pathPlace(trip, i) {
  const p = prepared(trip).pos[i];
  return p ? p.seg + p.f : -1;
}

/**
 * How late (minutes, negative = early) the vehicle is, or null when the feed has no live time for the
 * stop that matters (the next one it reaches, or the one it stands at or has yet to leave).
 */
export function delayMinutes(trip, pos) {
  if (!pos || pos.state === 'done') return null;
  const stop = trip.stops[pos.state === 'between' ? pos.to : pos.stopIndex];
  if (!stop || !stop.realtime) return null;
  const before = pos.state === 'before';
  const live = ms(before ? stop.departure : stop.arrival);
  const plan = ms(before ? stop.scheduledDeparture : stop.scheduledArrival);
  return Number.isFinite(live) && Number.isFinite(plan) ? Math.round((live - plan) / 60e3) : null;
}

/** Running stops between the vehicle and stop `idx`, counting `idx`: 0 when it is there or past it. */
export function stopsAway(trip, pos, idx) {
  if (!pos || idx < 0 || pos.state === 'done') return 0;
  const first = pos.state === 'between' ? pos.from : pos.stopIndex;
  let n = 0;
  for (let i = first + 1; i <= idx; i++) if (!trip.stops[i].cancelled) n++;
  return n;
}
