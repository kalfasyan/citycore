// Train journeys and train details, read from iRail (NMBS/SNCB, Belgium) and Transitous (MOTIS,
// worldwide) into one plain shape for the "Train times" panel (js/journeys.js). No browser globals;
// tested in Node with answers saved from the live services (test/journeys.test.js).
//
// Journey = { provider, dep, arr (ISO, planned), depDelay, arrDelay (minutes or null), duration (s),
//             transfers, cancelled, legs: [Leg] }
// Leg     = { walk, mode, line, vehicle (iRail id, or ''), tripId (Transitous, or ''), towards,
//             from: Call, to: Call, stops: [Call] (in between), occupancy ('low'|'medium'|'high'|null),
//             cancelled, realtime, path: [[lat, lon]] }
// Call    = { name, lat, lon, time (ISO, planned), delay (minutes or null), platform, platformChanged, cancelled }

import { decodePolyline } from './polyline.js';
import { foldText } from '../js/text.js';

const num = (v) => (v === undefined || v === null || v === '' ? NaN : Number(v));
const isoOf = (unix) => (Number.isFinite(num(unix)) ? new Date(num(unix) * 1000).toISOString() : null);
const minutes = (seconds) => (Number.isFinite(num(seconds)) ? Math.round(num(seconds) / 60) : null);
const yes = (v) => v === '1' || v === 1 || v === true;
const OCC = ['low', 'medium', 'high'];
const occ = (o) => (OCC.includes(o?.name) ? o.name : null);

// ---------- iRail ----------

const irailCall = (n, { time = n.time, delay = n.delay } = {}) => ({
  name: n.station || n.stationinfo?.name || '',
  lat: num(n.stationinfo?.locationY), lon: num(n.stationinfo?.locationX), id: n.stationinfo?.id || '',
  time: isoOf(time), delay: minutes(delay),
  platform: n.platform && n.platform !== '?' ? String(n.platform) : '',
  platformChanged: n.platforminfo?.normal === '0',
  cancelled: yes(n.canceled),
});
const irailStop = (s) => ({
  ...irailCall(s, { time: s.scheduledArrivalTime || s.scheduledDepartureTime || s.time, delay: s.arrivalDelay ?? s.departureDelay ?? s.delay }),
  cancelled: yes(s.arrivalCanceled) || yes(s.departureCanceled) || yes(s.canceled),
});
function irailLeg(dep, arr) {
  const walk = yes(dep.walking);
  const stops = (dep.stops?.stop || []).map(irailStop);
  const from = irailCall(dep); const to = irailCall(arr);
  return {
    walk, mode: walk ? 'walk' : 'rail',
    line: walk ? '' : dep.vehicleinfo?.shortname || String(dep.vehicle || '').replace(/^BE\.NMBS\./, ''),
    vehicle: walk ? '' : dep.vehicleinfo?.name || dep.vehicle || '', tripId: '',
    towards: dep.direction?.name || '',
    from, to, stops,
    occupancy: occ(dep.occupancy), cancelled: yes(dep.canceled) || yes(arr.canceled), realtime: true,
    path: [from, ...stops, to].filter((c) => Number.isFinite(c.lat)).map((c) => [c.lat, c.lon]),
  };
}

/** The answer of iRail /connections as journeys. */
export function parseIrailConnections(j) {
  return (j?.connection || []).map((c) => {
    const vias = c.vias?.via || [];
    const legs = [];
    let dep = c.departure;
    for (const v of vias) { legs.push(irailLeg(dep, v.arrival)); dep = v.departure; }
    legs.push(irailLeg(dep, c.arrival));
    const rides = legs.filter((l) => !l.walk);
    return {
      provider: 'irail',
      dep: legs[0].from.time, arr: legs[legs.length - 1].to.time,
      depDelay: legs[0].from.delay, arrDelay: legs[legs.length - 1].to.delay,
      duration: num(c.duration) || 0, transfers: Math.max(0, rides.length - 1),
      cancelled: legs.some((l) => l.cancelled), legs,
    };
  }).filter((x) => x.dep && x.arr);
}

/** The answer of iRail /vehicle: the train and every stop it calls at, with live delays. */
export function parseIrailVehicle(j) {
  const v = j?.vehicleinfo || {};
  const stops = (j?.stops?.stop || []).map((s) => ({
    ...irailCall(s, { time: s.scheduledDepartureTime || s.time, delay: s.departureDelay ?? s.delay }),
    arrival: isoOf(s.scheduledArrivalTime || s.time), arrivalDelay: minutes(s.arrivalDelay ?? s.delay),
    departure: isoOf(s.scheduledDepartureTime || s.time), departureDelay: minutes(s.departureDelay ?? s.delay),
    left: yes(s.left), arrived: yes(s.arrived), occupancy: occ(s.occupancy),
    cancelled: yes(s.canceled) || (yes(s.arrivalCanceled) && yes(s.departureCanceled)),
  }));
  return { line: v.shortname || '', vehicle: v.name || j?.vehicle || '', stops };
}

/** iRail /composition as a short summary of the first part of the train: what a traveller wants to know. */
export function summariseComposition(j) {
  const seg = j?.composition?.segments?.segment?.[0];
  const units = seg?.composition?.units?.unit || [];
  if (!units.length) return null;
  const n = (u, k) => num(u[k]) || 0;
  const cars = units.filter((u) => n(u, 'seatsFirstClass') + n(u, 'seatsSecondClass') + n(u, 'standingPlacesSecondClass') > 0);
  return {
    from: seg.origin?.name || '', to: seg.destination?.name || '',
    carriages: cars.length,
    length: units.reduce((s, u) => s + n(u, 'lengthInMeter'), 0),
    seatsFirst: units.reduce((s, u) => s + n(u, 'seatsFirstClass') + n(u, 'seatsCoupeFirstClass'), 0),
    seatsSecond: units.reduce((s, u) => s + n(u, 'seatsSecondClass') + n(u, 'seatsCoupeSecondClass'), 0),
    bikes: cars.filter((u) => yes(u.hasBikeSection)).length,
    toilets: cars.some((u) => yes(u.hasToilets)),
    wheelchair: cars.some((u) => yes(u.hasPrmSection)),
    airco: cars.length > 0 && cars.every((u) => yes(u.hasAirco)),
    // Each carriage as a small picture: which have first class, a bike area, a wheelchair area.
    cars: cars.map((u) => ({ first: n(u, 'seatsFirstClass') > 0, bike: yes(u.hasBikeSection), wheelchair: yes(u.hasPrmSection), toilet: yes(u.hasToilets) })),
  };
}

// ---------- Transitous (MOTIS) ----------

const MOTIS_RAIL = new Set(['RAIL', 'HIGHSPEED_RAIL', 'LONG_DISTANCE', 'NIGHT_RAIL', 'REGIONAL_FAST_RAIL', 'REGIONAL_RAIL', 'SUBURBAN', 'SUBWAY', 'METRO', 'TRAM']);
const isoMs = (v) => (v ? Date.parse(v) : NaN);
const late = (live, plan) => (Number.isFinite(isoMs(live)) && Number.isFinite(isoMs(plan)) ? Math.round((isoMs(live) - isoMs(plan)) / 60e3) : null);
function motisCall(p, which, realtime) {
  const plan = which === 'arr' ? p.scheduledArrival || p.arrival : p.scheduledDeparture || p.departure;
  const live = which === 'arr' ? p.arrival : p.departure;
  const track = p.track || p.scheduledTrack || '';
  return {
    name: p.name || '', lat: p.lat, lon: p.lon, id: p.stopId || '',
    time: plan ? new Date(plan).toISOString() : null, delay: realtime ? late(live, plan) : null,
    platform: track ? String(track) : '', platformChanged: !!(p.track && p.scheduledTrack && p.track !== p.scheduledTrack),
    cancelled: !!p.cancelled,
  };
}

/**
 * The answer of Transitous /api/v6/plan as journeys. Station to station (the trains panel) the short
 * walks at either end are dropped; door to door (`walks`), they are kept, with their minutes and metres,
 * and a walk-only answer (`direct`) comes first when there is one.
 */
export function parseMotisPlan(j, { walks = false } = {}) {
  const list = walks ? [...(j?.direct || []).map((it) => ({ ...it, direct: true })), ...(j?.itineraries || [])] : (j?.itineraries || []);
  return list.map((it) => {
    const legs = (it.legs || []).map((l) => {
      const walk = l.mode === 'WALK' || l.mode === 'BIKE' || l.mode === 'CAR';
      const g = l.legGeometry || {};
      const path = decodePolyline(g.points, Number.isInteger(g.precision) ? g.precision : 6);
      const from = motisCall(l.from, 'dep', l.realTime); const to = motisCall(l.to, 'arr', l.realTime);
      const stops = (l.intermediateStops || []).map((p) => motisCall(p, 'arr', l.realTime));
      const hex = (c) => (c && /^#?[0-9a-f]{6}$/i.test(c) ? `#${c.replace('#', '')}` : null);
      // MOTIS names the two ends of a door-to-door trip START and END.
      if (from.name === 'START') from.name = '';
      if (to.name === 'END') to.name = '';
      return {
        walk, mode: walk ? 'walk' : MOTIS_RAIL.has(l.mode) ? (l.mode === 'TRAM' ? 'tram' : l.mode === 'SUBWAY' || l.mode === 'METRO' ? 'metro' : 'rail') : l.mode === 'FERRY' ? 'ferry' : 'bus',
        seconds: l.duration || Math.round((isoMs(l.endTime) - isoMs(l.startTime)) / 1000) || 0, metres: Math.round(l.distance || 0),
        color: hex(l.routeColor), textColor: hex(l.routeTextColor),
        line: walk ? '' : l.displayName || l.routeShortName || l.tripShortName || '', vehicle: '', tripId: l.tripId || '',
        towards: l.headsign || l.tripTo?.name || '',
        from, to, stops, occupancy: null, cancelled: !!l.cancelled, realtime: !!l.realTime,
        path: path.length > 1 ? path : [from, ...stops, to].map((c) => [c.lat, c.lon]),
      };
    });
    if (!legs.length) return null;
    // A short walk at either end (from the station's entrance to its platform) is not a leg a traveller counts.
    const rides = legs.filter((l) => !l.walk);
    const first = rides[0] || legs[0]; const last = rides[rides.length - 1] || legs[legs.length - 1];
    if (walks) {
      const a = legs[0]; const b = legs[legs.length - 1];
      return {
        provider: 'transitous', direct: !!it.direct, dep: a.from.time, arr: b.to.time, depDelay: a.from.delay, arrDelay: b.to.delay,
        duration: it.duration || Math.round((isoMs(b.to.time) - isoMs(a.from.time)) / 1000),
        transfers: Math.max(0, rides.length - 1), cancelled: legs.some((l) => l.cancelled),
        walking: legs.filter((l) => l.walk).reduce((n, l) => n + l.seconds, 0), legs,
      };
    }
    return {
      provider: 'transitous', dep: first.from.time, arr: last.to.time, depDelay: first.from.delay, arrDelay: last.to.delay,
      duration: Math.round((isoMs(last.to.time) - isoMs(first.from.time)) / 1000) || it.duration || 0,
      transfers: Math.max(0, rides.length - 1), cancelled: legs.some((l) => l.cancelled),
      legs: legs.filter((l, i) => !(l.walk && (i === 0 || i === legs.length - 1))),
    };
  }).filter(Boolean);
}

/** Geocoded stops from Transitous /api/v1/geocode, trains first: [{ id, name, lat, lon, rail }]. */
export function parseMotisStops(j) {
  return (Array.isArray(j) ? j : []).filter((p) => p.type === 'STOP' && Number.isFinite(p.lat))
    .map((p) => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, rail: (p.modes || []).some((m) => MOTIS_RAIL.has(m) && m !== 'TRAM'), where: (p.areas || []).find((a) => a.default)?.name || '' }))
    .sort((a, b) => Number(b.rail) - Number(a.rail))
    .filter((p, i, all) => all.findIndex((q) => q.name === p.name && Math.abs(q.lat - p.lat) < 0.005 && Math.abs(q.lon - p.lon) < 0.005) === i);
}

// ---------- Shared ----------

/** Stations whose name matches what was typed (accents and case ignored, any script), best first. */
export function matchStations(list, text, limit = 8) {
  const fold = foldText; // any script: "Θεσσαλονίκη" folds to "θεσσαλονικη", not to nothing
  const q = fold(text);
  if (!q) return [];
  const scored = [];
  for (const s of list) {
    const names = [s.name, s.alt].filter(Boolean).map(fold);
    let best = Infinity;
    for (const n of names) {
      if (n === q) best = Math.min(best, 0);
      else if (n.startsWith(q)) best = Math.min(best, 1);
      else if (n.split(' ').some((w) => w.startsWith(q))) best = Math.min(best, 2);
      else if (q.length >= 3 && n.includes(q)) best = Math.min(best, 3); // two letters inside a name match too much
    }
    if (best < Infinity) scored.push([best, s]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, limit).map(([, s]) => s);
}

/** A leg as a route that js/trip-map.js can draw, with a vehicle estimated from its stop times. */
export function legRoute(leg) {
  const at = (c) => (c.time && c.delay ? new Date(Date.parse(c.time) + c.delay * 60e3).toISOString() : c.time);
  const stop = (c) => ({ id: c.id || '', parentId: '', name: c.name, lat: c.lat, lon: c.lon, time: at(c), scheduled: c.time,
    arrival: at(c), departure: at(c), scheduledArrival: c.time, scheduledDeparture: c.time, realtime: c.delay !== null, cancelled: c.cancelled });
  const stops = [leg.from, ...leg.stops, leg.to].filter((c) => Number.isFinite(c.lat)).map(stop);
  return { line: leg.line, color: null, textColor: null, headsign: leg.towards, longName: '', realtime: leg.realtime, path: leg.path, stops };
}

/** iRail's date (ddmmyy) and time (HHMM) for a moment, in Belgian time. */
export function irailWhen(ms, timeZone = 'Europe/Brussels') {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.day}${p.month}${p.year}`, time: `${p.hour}${p.minute}` };
}
