// Where the buses, trams and trains on screen probably are right now, from Transitous's trip
// segments (GET /api/v6/map/trips, see js/transit.js vehiclesUrl). No browser globals; tested in Node
// (test/vehicles.test.js).
//
// A segment is one ride between two stops: its departure and arrival times (live where the operator
// sends delays, else the timetable) and the path between the stops. As in lib/trip-position.js, a
// vehicle is taken to run at an even pace in time along that path, and to wait at a stop between
// arriving and leaving. So this is an ESTIMATE: the map says so, and says which ones have live times.

import { decodePolyline } from './polyline.js';
import { measure } from './trip-position.js';

const MODE = {
  BUS: 'bus', TROLLEYBUS: 'bus', TRAM: 'tram', SUBWAY: 'metro', METRO: 'metro', COACH: 'coach', FERRY: 'ferry',
  AIRPLANE: 'air', CABLE_CAR: 'cable', AERIAL_LIFT: 'cable', FUNICULAR: 'cable', ODM: 'bus', FLEX: 'bus',
  RAIL: 'rail', HIGHSPEED_RAIL: 'rail', LONG_DISTANCE: 'rail', NIGHT_RAIL: 'rail', REGIONAL_FAST_RAIL: 'rail',
  REGIONAL_RAIL: 'rail', SUBURBAN: 'rail',
};
const hex = (c) => (c && /^#?[0-9a-f]{6}$/i.test(c) ? `#${c.replace('#', '')}` : null);
const ms = (v) => (v ? Date.parse(v) : NaN);
/** A vehicle waits at its first stop this long before leaving, and is shown there meanwhile. */
const SHOW_BEFORE_MS = 90e3;

/**
 * The segments as trips: Map tripId -> { tripId, line, mode, color, realtime, segs: [{ from, to,
 * dep, arr, schedDep, schedArr, path, m }] } with segs in time order. `precision` is the polyline's.
 */
export function tripsFromSegments(segments, precision = 5) {
  const trips = new Map();
  for (const s of segments || []) {
    const info = s?.trips?.[0];
    if (!info?.tripId || !s.from || !s.to) continue;
    const dep = ms(s.departure); const arr = ms(s.arrival);
    if (!Number.isFinite(dep) || !Number.isFinite(arr)) continue;
    let path = decodePolyline(s.polyline, precision);
    if (path.length < 2) path = [[s.from.lat, s.from.lon], [s.to.lat, s.to.lon]];
    if (!path.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) continue;
    let tr = trips.get(info.tripId);
    if (!tr) {
      tr = {
        tripId: info.tripId, line: info.displayName || info.routeShortName || '', mode: MODE[s.mode] || 'other',
        color: hex(s.routeColor), realtime: false, segs: [],
      };
      trips.set(info.tripId, tr);
    }
    tr.realtime ||= !!s.realTime;
    const seg = {
      from: { name: s.from.name || '', lat: s.from.lat, lon: s.from.lon },
      to: { name: s.to.name || '', lat: s.to.lat, lon: s.to.lon },
      // A segment that ends before it starts (a delay passed on in part) is kept, ending as it starts;
      // runsOf() then spreads the time so the vehicle does not hop.
      dep, arr: Math.max(arr, dep), schedDep: ms(s.scheduledDeparture), schedArr: ms(s.scheduledArrival), path, m: null,
    };
    // The same ride between the same two stops can come twice (once per zoom band): keep one.
    if (!tr.segs.some((x) => x.dep === seg.dep && x.from.name === seg.from.name)) tr.segs.push(seg);
  }
  for (const tr of trips.values()) tr.segs.sort((a, b) => a.dep - b.dep || a.arr - b.arr);
  return trips;
}

const delayOf = (seg, which) => {
  const [live, plan] = which === 'arr' ? [seg.arr, seg.schedArr] : [seg.dep, seg.schedDep];
  return Number.isFinite(plan) ? Math.round((live - plan) / 60e3) : null;
};
const sameStop = (a, b) => a.name === b.name || (Math.abs(a.lat - b.lat) < 3e-4 && Math.abs(a.lon - b.lon) < 4.5e-4);

/**
 * A trip's segments as runs of contiguous segments (each starting where the last one ended), each run a
 * timetable of knots along its distance: { segs, knots:
 * [{ d, t, seg, kind: 'dep' | 'arr' }] }, with times smoothed so the vehicle never covers distance in
 * no time.
 *
 * Why: the operators' times are to the minute, so two stops less than a minute apart share a time,
 * and a delay passed on only in part can do the same (seen live: 16 % of segments over the city took
 * zero minutes). Taken literally the vehicle would stand still, then hop to the next stop in an instant.
 * Instead, wherever times stand still while the distance grows, the run's knots from the last earlier
 * time to the next later one are retimed by distance, so it moves at an even pace through them.
 * A gap between runs (the vehicle left the area asked for) hides it rather than letting it jump.
 */
export function runsOf(trip) {
  const runs = [];
  for (const seg of trip.segs) {
    const run = runs[runs.length - 1];
    const prev = run?.segs[run.segs.length - 1];
    if (run && sameStop(prev.to, seg.from) && seg.dep >= prev.dep) run.segs.push(seg);
    else runs.push({ segs: [seg] });
  }
  for (const run of runs) {
    let d = 0;
    const knots = [];
    run.segs.forEach((seg, i) => {
      seg.m ||= measure(seg.path);
      knots.push({ d, t: seg.dep, seg: i, kind: 'dep' });
      d += seg.m.total;
      knots.push({ d, t: seg.arr, seg: i, kind: 'arr' });
    });
    // Times never run backwards.
    for (let i = 1; i < knots.length; i++) knots[i].t = Math.max(knots[i].t, knots[i - 1].t);
    // Distance covered in no time: retime from the last earlier knot to the next later one, by distance.
    for (let i = 1; i < knots.length; i++) {
      if (!(knots[i].t === knots[i - 1].t && knots[i].d > knots[i - 1].d)) continue;
      let a = i - 1;
      while (a > 0 && knots[a - 1].t === knots[i].t) a--;
      let b = i;
      while (b < knots.length - 1 && knots[b + 1].t === knots[i].t) b++;
      const lo = a > 0 ? a - 1 : a;
      const hi = b < knots.length - 1 ? b + 1 : b;
      const [d0, d1, t0, t1] = [knots[lo].d, knots[hi].d, knots[lo].t, knots[hi].t];
      if (d1 > d0 && t1 > t0) for (let k = lo + 1; k < hi; k++) knots[k].t = t0 + ((knots[k].d - d0) / (d1 - d0)) * (t1 - t0);
      i = b;
    }
    run.knots = knots;
  }
  return runs;
}

/** Where along a run, `d` metres from its start: { latlng, bearing, seg }. */
function placeOn(run, d) {
  let at = 0;
  for (let i = 0; i < run.segs.length; i++) {
    const seg = run.segs[i];
    if (d <= at + seg.m.total || i === run.segs.length - 1) return { ...seg.m.at(d - at), seg: i };
    at += seg.m.total;
  }
  return null;
}

/**
 * Where one trip is at `now`: { latlng, bearing, state: 'moving' | 'stopped', next, at, delay_min } or
 * null when it is not on the map's segments at that time. `next` is the stop it runs to (or stands at),
 * `at` when it gets there (or leaves).
 */
export function vehicleAt(trip, now) {
  if (!trip.segs.length) return null;
  trip.runs ||= runsOf(trip);
  for (const run of trip.runs) {
    const ks = run.knots;
    const first = ks[0]; const last = ks[ks.length - 1];
    if (now > last.t) continue;
    if (now < first.t) {
      // Shown at its first stop just before it leaves; hidden if that is a gap after an earlier run.
      if (now < first.t - SHOW_BEFORE_MS || trip.runs.indexOf(run) > 0) return null;
      const seg = run.segs[0];
      return { latlng: seg.path[0], bearing: placeOn(run, 0).bearing, state: 'stopped', next: seg.from, at: seg.dep, delay_min: delayOf(seg, 'dep') };
    }
    let i = 1;
    while (i < ks.length - 1 && ks[i].t < now) i++;
    const a = ks[i - 1]; const b = ks[i];
    const f = b.t > a.t ? (now - a.t) / (b.t - a.t) : 1;
    const d = a.d + (b.d - a.d) * f;
    const p = placeOn(run, d);
    const seg = run.segs[b.kind === 'arr' ? b.seg : a.seg];
    if (b.d === a.d) {
      // Standing at a stop between arriving and leaving.
      const next = run.segs[b.seg];
      return { latlng: p.latlng, bearing: p.bearing, state: 'stopped', next: next.from, at: next.dep, delay_min: delayOf(next, 'dep') };
    }
    return { latlng: p.latlng, bearing: p.bearing, state: 'moving', next: seg.to, at: seg.arr, delay_min: delayOf(seg, 'arr') };
  }
  return null; // past its last segment on screen
}

/** Every trip's estimated place at `now`, at most `limit` of them (trains first, then the rest). */
export function vehiclesAt(trips, now, limit = 400) {
  const out = [];
  for (const tr of trips.values()) {
    const v = vehicleAt(tr, now);
    if (v) out.push({ ...v, tripId: tr.tripId, line: tr.line, mode: tr.mode, color: tr.color, realtime: tr.realtime });
  }
  if (out.length <= limit) return out;
  const rank = (v) => (v.mode === 'rail' ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}
