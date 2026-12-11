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
    if (!Number.isFinite(dep) || !Number.isFinite(arr) || arr < dep) continue;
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
      dep, arr, schedDep: ms(s.scheduledDeparture), schedArr: ms(s.scheduledArrival), path, m: null,
    };
    // The same ride between the same two stops can come twice (once per zoom band): keep one.
    if (!tr.segs.some((x) => x.dep === seg.dep && x.from.name === seg.from.name)) tr.segs.push(seg);
  }
  for (const tr of trips.values()) tr.segs.sort((a, b) => a.dep - b.dep);
  return trips;
}

const delayOf = (seg, which) => {
  const [live, plan] = which === 'arr' ? [seg.arr, seg.schedArr] : [seg.dep, seg.schedDep];
  return Number.isFinite(plan) ? Math.round((live - plan) / 60e3) : null;
};

/**
 * Where one trip is at `now`: { latlng, bearing, state: 'moving' | 'stopped', next, delay_min } or null
 * when it is not on the map's segments at that time. `next` is the stop it runs to (or stands at).
 */
export function vehicleAt(trip, now) {
  const segs = trip.segs;
  if (!segs.length) return null;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (now < s.dep) {
      // Before this segment: standing at its first stop, if it has arrived there (or is about to start).
      const prev = segs[i - 1];
      const waiting = prev ? now >= prev.arr : now >= s.dep - SHOW_BEFORE_MS;
      if (!waiting) return null;
      return { latlng: s.path[0], bearing: bearingOf(s), state: 'stopped', next: s.from, at: s.dep, delay_min: delayOf(s, 'dep') };
    }
    if (now <= s.arr) {
      s.m ||= measure(s.path);
      const f = s.arr > s.dep ? (now - s.dep) / (s.arr - s.dep) : 1;
      const p = s.m.at(f * s.m.total);
      return { latlng: p.latlng, bearing: p.bearing, state: 'moving', next: s.to, at: s.arr, delay_min: delayOf(s, 'arr') };
    }
  }
  return null; // past its last segment on screen
}
function bearingOf(s) {
  s.m ||= measure(s.path);
  return s.m.at(0)?.bearing || 0;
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
