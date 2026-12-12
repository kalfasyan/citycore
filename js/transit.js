// Public transport: the next departures from the stops near a spot.
//
// A transit provider is a small adapter that turns one publisher's API into the same plain shape,
// so the map, the library and the CLI never care where the times come from. A city picks its
// providers in `TRANSIT` (cities/<id>/city.js):
//
//   export const TRANSIT = { providers: ['transitous', 'irail'], radius: 400 };
//
// The providers are tried in order and the first one that finds stops near the spot answers. Put
// the one with the widest cover first and a national or local one after it as a fallback (or the
// other way round, if the local one is better). `providers: []` hides the departures card.
//
// Every provider here is keyless and allowed for a public, non-commercial, open-source site: the
// site is static, so it cannot keep a key secret. Each has a SOURCES entry (its `source`) and,
// where the publisher states limits, a rule in HOSTS (js/net.js).
//
// To add a provider (another country's open API, a city's own feed): add an entry to PROVIDERS
// with the same shape as the ones below, a SOURCES entry and a HOSTS rule, and a test with a saved
// answer in test/transit.test.js. Recipe: docs/NEW-CITY.md, "Public transport".
//
// The shape every provider returns:
//   { provider, stops: [{ id, name, lat, lon, distance_m, departures: [Departure] }] }
//   Departure = { line, headsign, mode, color, textColor, agency, scheduled, expected,
//                 delay_min, realtime, cancelled, track, tripId, to, longName }
//   (`tripId`, `to` = the trip's final stop and `longName` come only from Transitous; iRail rows lack them.
//   A row with a `tripId` can be followed along its route with tripRoute() below.)
// `scheduled` and `expected` are ISO date-times (UTC). `expected` is null when there is no live
// data for that ride; `delay_min` is then null too. `mode` is one of MODES below.

import { politeFetch } from './net.js';
import { distance } from './data.js';
import { decodePolyline } from '../lib/polyline.js';
import { irailWhen, legRoute, matchStations, parseIrailConnections, parseIrailVehicle, parseMotisPlan, parseMotisStops, summariseComposition } from '../lib/journeys.js';

export const MODES = {
  bus: '🚌', tram: '🚋', metro: '🚇', rail: '🚆', coach: '🚍', ferry: '⛴️', cable: '🚡', air: '✈️', other: '🚏',
};

const iso = (v) => (v ? new Date(v).toISOString() : null);
const minutesBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60e3);
const hex = (c) => (c && /^#?[0-9a-f]{6}$/i.test(c) ? `#${c.replace('#', '')}` : null);

// Group departures by stop, nearest stop first, each stop's departures in time order.
export function groupByStop(rows, point, { stops = 3, perStop = 4 } = {}) {
  const by = new Map();
  for (const { stop, dep } of rows) {
    const key = stop.name.toLowerCase();
    if (!by.has(key)) by.set(key, { ...stop, distance_m: Math.round(distance(point, stop)), departures: [] });
    const s = by.get(key);
    // A stop with several bays (one per direction) is one stop for a citizen: keep the nearest bay's place.
    const d = Math.round(distance(point, stop));
    if (d < s.distance_m) Object.assign(s, { id: stop.id, lat: stop.lat, lon: stop.lon, distance_m: d });
    s.departures.push(dep);
  }
  const t = (d) => Date.parse(d.expected || d.scheduled);
  return [...by.values()]
    .sort((a, b) => a.distance_m - b.distance_m)
    .slice(0, stops)
    .map((s) => ({ ...s, departures: s.departures.sort((a, b) => t(a) - t(b)).slice(0, perStop) }));
}

// ---------- Transitous (MOTIS 2): worldwide, many feeds with live data ----------
// https://transitous.org/api/ : free for open-source, non-commercial, light use; no key. Browsers
// identify the app by Referer; outside a browser politeFetch sends a User-Agent with the project URL.
// Attribution: a visible link to https://transitous.org/sources/ (the card footer).
const TRANSITOUS = 'https://api.transitous.org';
const TRANSITOUS_MODE = {
  BUS: 'bus', TROLLEYBUS: 'bus', TRAM: 'tram', SUBWAY: 'metro', METRO: 'metro', COACH: 'coach', FERRY: 'ferry',
  AIRPLANE: 'air', CABLE_CAR: 'cable', AERIAL_LIFT: 'cable', FUNICULAR: 'cable', ODM: 'bus', FLEX: 'bus',
  RAIL: 'rail', HIGHSPEED_RAIL: 'rail', LONG_DISTANCE: 'rail', NIGHT_RAIL: 'rail', REGIONAL_FAST_RAIL: 'rail',
  REGIONAL_RAIL: 'rail', SUBURBAN: 'rail',
};

/** Stop times as rows. With `arrivals`, the times are arrivals and `headsign` is where the ride came from. */
export function parseTransitous(j, { arrivals = false } = {}) {
  return (j?.stopTimes || []).map((st) => {
    const p = st.place || {};
    const scheduled = arrivals ? iso(p.scheduledArrival || p.arrival || p.scheduledDeparture) : iso(p.scheduledDeparture || p.departure);
    const live = arrivals ? p.arrival : p.departure;
    const expected = st.realTime && live ? iso(live) : null;
    return {
      stop: { id: p.parentId || p.stopId || '', name: p.name || '', lat: p.lat, lon: p.lon },
      dep: {
        line: st.displayName || st.routeShortName || st.tripShortName || '',
        headsign: arrivals ? (st.tripFrom?.name || '') : (st.headsign || ''),
        mode: TRANSITOUS_MODE[st.mode] || 'other',
        color: hex(st.routeColor), textColor: hex(st.routeTextColor),
        agency: st.agencyName || '',
        scheduled, expected,
        delay_min: expected ? minutesBetween(scheduled, expected) : null,
        realtime: !!st.realTime,
        cancelled: !!(st.cancelled || st.tripCancelled || p.cancelled),
        track: p.track || p.scheduledTrack || '',
        tripId: st.tripId || '',
        to: st.tripTo?.name || '',
        longName: st.routeLongName || '',
      },
    };
  }).filter((r, i) => r.stop.name && r.dep.scheduled && Number.isFinite(r.stop.lat)
    // A ride that starts here has no arrival, and one that ends here no departure: not on that board.
    && (arrivals ? (j.stopTimes[i].place?.scheduledArrival || j.stopTimes[i].place?.arrival) : (j.stopTimes[i].place?.scheduledDeparture || j.stopTimes[i].place?.departure)));
}

const transitous = {
  id: 'transitous', source: 'transitous', modes: Object.keys(MODES),
  url: ({ lat, lon, radius, n = 40, lang }) => `${TRANSITOUS}/api/v6/stoptimes?${new URLSearchParams({
    center: `${lat.toFixed(5)},${lon.toFixed(5)}`, radius: String(Math.round(radius)), exactRadius: 'true', n: String(n), withAlerts: 'false', ...(lang ? { language: lang } : {}),
  })}`,
  async departures(q) {
    const r = await politeFetch(this.url({ ...q, lang: q.lang }));
    if (!r.ok) throw new Error(`Transitous HTTP ${r.status}`);
    return parseTransitous(await r.json());
  },
};

// ---------- One trip: where a tapped departure goes ----------
// GET /api/v6/trip?tripId=<id> answers with an Itinerary whose legs are the trip (one leg, or several
// when the vehicle changes route name and the rider stays seated). Each leg has `from`, `to` and
// `intermediateStops` (Places) and `legGeometry` ({ points, precision }). Shape: MOTIS openapi.yaml.
// Asked once per tap, never ahead of time, and remembered a few minutes per trip.
const TRIP_TTL = 5 * 60e3;
const tripCache = new Map();

// `time` and `scheduled` are the departure (the arrival at the last stop); `arrival` and `departure`
// keep both, live where the feed has delays, and the scheduled pair beside them (js/trip-position.js).
const stopOf = (p, realtime = false) => ({
  id: p.stopId || '', parentId: p.parentId || '', name: p.name || '', lat: p.lat, lon: p.lon,
  time: iso(p.departure || p.arrival || p.scheduledDeparture || p.scheduledArrival),
  scheduled: iso(p.scheduledDeparture || p.scheduledArrival || p.departure || p.arrival),
  arrival: iso(p.arrival || p.departure || p.scheduledArrival || p.scheduledDeparture),
  departure: iso(p.departure || p.arrival || p.scheduledDeparture || p.scheduledArrival),
  scheduledArrival: iso(p.scheduledArrival || p.scheduledDeparture),
  scheduledDeparture: iso(p.scheduledDeparture || p.scheduledArrival),
  realtime: !!realtime,
  cancelled: !!p.cancelled,
});

/** An Itinerary (answer of /api/v6/trip) as one route: the line, its colours, the drawn path and every stop in order. */
export function parseTrip(j) {
  const legs = (j?.legs || []).filter((l) => l && l.from && l.to && l.mode !== 'WALK' && l.mode !== 'BIKE' && l.mode !== 'CAR');
  if (!legs.length) return null;
  const path = [];
  const stops = [];
  for (const l of legs) {
    const g = l.legGeometry || {};
    const pts = decodePolyline(g.points, Number.isInteger(g.precision) ? g.precision : 6);
    const last = path[path.length - 1];
    path.push(...(last && pts.length && last[0] === pts[0][0] && last[1] === pts[0][1] ? pts.slice(1) : pts));
    for (const p of [l.from, ...(l.intermediateStops || []), l.to]) {
      if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
      const s = stopOf(p, l.realTime);
      const prev = stops[stops.length - 1];
      // Where one leg ends and the next begins is the same stop: keep it once, with the arrival
      // from the leg that ends there and the departure from the leg that goes on.
      if (prev && prev.name === s.name && prev.lat === s.lat && prev.lon === s.lon) {
        Object.assign(prev, { time: s.time, scheduled: s.scheduled, departure: s.departure, scheduledDeparture: s.scheduledDeparture,
          realtime: prev.realtime || s.realtime, cancelled: prev.cancelled || s.cancelled });
        continue;
      }
      stops.push(s);
    }
  }
  const first = legs[0];
  return {
    line: first.displayName || first.routeShortName || first.tripShortName || '',
    color: hex(first.routeColor), textColor: hex(first.routeTextColor),
    headsign: first.headsign || '', longName: first.routeLongName || '',
    realtime: legs.some((l) => l.realTime),
    path, stops,
  };
}

/** The route of one trip from Transitous, for a departure's `tripId`. Throws when it cannot be read.
 *  `fresh` skips the 5-minute memory (and the fetch cache) to read the live delays again; the card
 *  does that once a minute for a trip that is open, for 15 minutes at most. */
export async function tripRoute(tripId, { fresh = false, lang = '' } = {}) {
  const hit = tripCache.get(tripId);
  if (!fresh && hit && Date.now() - hit.t < TRIP_TTL) return hit.route;
  const r = await politeFetch(`${TRANSITOUS}/api/v6/trip?${new URLSearchParams({ tripId, ...(lang ? { language: lang } : {}) })}`, fresh ? { cache: 'no-store' } : {});
  if (!r.ok) throw new Error(`Transitous HTTP ${r.status}`);
  const route = parseTrip(await r.json());
  if (!route) throw new Error('Transitous: no route for this trip');
  tripCache.set(tripId, { t: Date.now(), route });
  if (tripCache.size > 30) tripCache.delete(tripCache.keys().next().value);
  return route;
}

/** The index of `here` ({ id, name, lat, lon }) among a route's stops, or -1. A stop that the trip
 *  passes twice is told apart by the time `at` (ISO) of this departure. */
export function stopIndex(route, here, at) {
  const same = (s) => (here.id && (s.id === here.id || s.parentId === here.id)) || s.name.toLowerCase() === (here.name || '').toLowerCase();
  let hits = route.stops.map((s, i) => (same(s) ? i : -1)).filter((i) => i >= 0);
  if (!hits.length) hits = route.stops.map((s, i) => (distance(here, s) < 150 ? i : -1)).filter((i) => i >= 0);
  if (hits.length < 2 || !at) return hits.length ? hits[0] : -1;
  const diff = (i) => Math.abs(Date.parse(route.stops[i].scheduled || route.stops[i].time) - Date.parse(at));
  return hits.sort((a, b) => diff(a) - diff(b))[0];
}

// ---------- iRail: Belgian trains (NMBS/SNCB), live ----------
// https://docs.irail.be/ : no key; at most 3 requests a second per address (HOSTS in js/net.js).
// Trains only, so it suits Belgian cities as a fallback or as the train part of a city's setup.
const IRAIL = 'https://api.irail.be/v1';
let irailStations = null;
async function stations(lang) {
  irailStations ||= (async () => {
    const r = await politeFetch(`${IRAIL}/stations/?format=json&lang=${lang}`);
    if (!r.ok) throw new Error(`iRail HTTP ${r.status}`);
    return parseIrailStations(await r.json());
  })().catch((e) => { irailStations = null; throw e; });
  return irailStations;
}
export const parseIrailStations = (j) => (j?.station || []).map((s) => ({ id: s.id, name: s.name || s.standardname, ...(s.standardname && s.standardname !== s.name ? { alt: s.standardname } : {}), lat: Number(s.locationY), lon: Number(s.locationX) }))
  .filter((s) => s.id && Number.isFinite(s.lat) && Number.isFinite(s.lon));

export function parseIrailLiveboard(j, stop, { arrivals = false } = {}) {
  return ((arrivals ? j?.arrivals?.arrival : j?.departures?.departure) || []).map((d) => {
    const scheduled = iso(Number(d.time) * 1000);
    const delay = Number(d.delay) || 0;
    const v = d.vehicleinfo || {};
    return {
      stop,
      dep: {
        line: v.shortname || String(d.vehicle || '').replace(/^BE\.NMBS\./, ''),
        vehicle: v.name || String(d.vehicle || ''),
        occupancy: ['low', 'medium', 'high'].includes(d.occupancy?.name) ? d.occupancy.name : null,
        headsign: d.station || '',
        mode: 'rail', color: null, textColor: null, agency: 'NMBS/SNCB',
        scheduled,
        expected: iso(Date.parse(scheduled) + delay * 1000),
        delay_min: Math.round(delay / 60),
        // The liveboard always carries NMBS's live delay (0 when on time).
        realtime: true,
        cancelled: d.canceled === '1' || d.canceled === 1 || d.canceled === true,
        track: d.platform || '',
      },
    };
  });
}

const irail = {
  id: 'irail', source: 'irail', modes: ['rail'],
  url: ({ stopId, lang = 'en' }) => `${IRAIL}/liveboard/?${new URLSearchParams({ id: stopId || '', format: 'json', lang, alerts: 'false' })}`,
  async departures({ lat, lon, radius, lang = 'en' }) {
    const lg = ['nl', 'fr', 'en', 'de'].includes(lang) ? lang : 'en';
    const near = (await stations(lg)).map((s) => ({ ...s, d: distance({ lat, lon }, s) })).filter((s) => s.d <= radius).sort((a, b) => a.d - b.d).slice(0, 2);
    const out = [];
    for (const s of near) {
      const r = await politeFetch(this.url({ stopId: s.id, lang: lg }));
      if (!r.ok) throw new Error(`iRail HTTP ${r.status}`);
      out.push(...parseIrailLiveboard(await r.json(), { id: s.id, name: s.name, lat: s.lat, lon: s.lon }));
    }
    return out;
  },
};

export const PROVIDERS = { transitous, irail };

// ---------- A station's board: the next departures or arrivals at one stop or station ----------
// Asked when a visitor opens a station's or a stop's popup (js/station-board.js). Transitous is asked
// for the stop times around the point: within RAIL_RADIUS of a train station (its platforms are spread
// out), limited to trains; within STOP_RADIUS of a bus stop, any mode. iRail answers for the nearest
// Belgian station. Rows are the same Departure shape as above; for arrivals `headsign` is where the
// ride came from and the times are arrival times.
const RAIL_MODES = ['RAIL', 'HIGHSPEED_RAIL', 'LONG_DISTANCE', 'NIGHT_RAIL', 'REGIONAL_FAST_RAIL', 'REGIONAL_RAIL', 'SUBURBAN'];
const RAIL_RADIUS = 250;
const STOP_RADIUS = 60;
const IRAIL_REACH = 500; // an iRail station this close to a station on the map is taken to be it

/** The Transitous request for a board. `rail` limits it to trains; `arrivals` asks for arrivals. */
export function boardUrl({ lat, lon, rail = false, arrivals = false, n = 12, lang = '' }) {
  const q = {
    center: `${lat.toFixed(5)},${lon.toFixed(5)}`, radius: String(rail ? RAIL_RADIUS : STOP_RADIUS), exactRadius: 'false', n: String(n), withAlerts: 'false',
    ...(lang ? { language: lang } : {}),
  };
  if (rail) q.mode = RAIL_MODES.join(',');
  // An arrivals board looks forward in time too (MOTIS looks back by default when arriveBy is set).
  if (arrivals) Object.assign(q, { arriveBy: 'true', direction: 'LATER' });
  return `${TRANSITOUS}/api/v6/stoptimes?${new URLSearchParams(q)}`;
}

/** Rows in time order, the same ride once (a station with several platforms lists it per platform). */
export function boardRows(rows, { n = 12, now = Date.now() } = {}) {
  const seen = new Set();
  const when = (d) => Date.parse(d.expected || d.scheduled);
  return rows.map((r) => r.dep ?? r)
    .filter((d) => when(d) >= now - 60e3)
    .sort((a, b) => when(a) - when(b))
    .filter((d) => {
      const k = d.tripId || `${d.line}|${d.headsign}|${d.scheduled}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

/**
 * The next departures (or `arrivals`) at a station or stop: { provider, source, rows, check }.
 * `rail` for a train station. Tries the city's providers in order; throws only when all failed.
 */
export async function stationBoard({ lat, lon, rail = false, arrivals = false }, { providers = ['transitous'], lang = 'en', n = 12 } = {}) {
  const errors = [];
  for (const id of providers) {
    try {
      if (id === 'transitous') {
        const url = boardUrl({ lat, lon, rail, arrivals, n: n * 2, lang });
        const r = await politeFetch(url);
        if (!r.ok) throw new Error(`Transitous HTTP ${r.status}`);
        const rows = boardRows(parseTransitous(await r.json(), { arrivals }), { n });
        if (rows.length) return { provider: id, source: transitous.source, rows, check: url };
      } else if (id === 'irail' && rail) {
        const lg = ['nl', 'fr', 'en', 'de'].includes(lang) ? lang : 'en';
        const near = (await stations(lg)).map((s) => ({ ...s, d: distance({ lat, lon }, s) })).filter((s) => s.d <= IRAIL_REACH).sort((a, b) => a.d - b.d)[0];
        if (!near) continue;
        const url = `${IRAIL}/liveboard/?${new URLSearchParams({ id: near.id, format: 'json', lang: lg, alerts: 'false', arrdep: arrivals ? 'arrival' : 'departure' })}`;
        const r = await politeFetch(url);
        if (!r.ok) throw new Error(`iRail HTTP ${r.status}`);
        const rows = boardRows(parseIrailLiveboard(await r.json(), { id: near.id, name: near.name, lat: near.lat, lon: near.lon }, { arrivals }), { n })
          .map((d) => ({ ...d, vehicle: d.vehicle || '' }));
        if (rows.length) return { provider: id, source: irail.source, rows, check: url };
      }
    } catch (e) {
      errors.push(`${id}: ${e.message}`);
    }
  }
  if (errors.length && errors.length >= providers.length) throw new Error(errors.join('; '));
  return { provider: null, source: null, rows: [], check: boardUrl({ lat, lon, rail, arrivals, n }) };
}

// ---------- Vehicles on the map: every trip moving through the area on screen ----------
// GET /api/v6/map/trips answers with TripSegments: one ride between two stops, with both times
// (live where the operator sends delays) and its path. MOTIS filters by zoom: far out, only long
// distance trains; close in, buses and trams too. lib/vehicles.js turns them into positions.
// Asked at most once a minute while the layer is on (js/vehicles-layer.js), for a few minutes ahead.

/** The Transitous request for the segments in a box ([[south, west], [north, east]]) and a time window. */
export function vehiclesUrl({ box, zoom, from, to, lang = '' }) {
  const z = Math.round(zoom);
  return `${TRANSITOUS}/api/v6/map/trips?${new URLSearchParams({
    zoom: String(z),
    min: `${box[0][0].toFixed(4)},${box[0][1].toFixed(4)}`,
    max: `${box[1][0].toFixed(4)},${box[1][1].toFixed(4)}`,
    startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString(),
    precision: String(z >= 11 ? 5 : z >= 8 ? 4 : 3),
    ...(lang ? { language: lang } : {}),
  })}`;
}
/** The raw segments for vehiclesUrl(q); lib/vehicles.js reads them. */
export async function vehicleSegments(q) {
  const url = vehiclesUrl(q);
  const r = await politeFetch(url);
  if (!r.ok) throw new Error(`Transitous HTTP ${r.status}`);
  const j = await r.json();
  return { url, segments: Array.isArray(j) ? j : [] };
}
export { TRANSITOUS_MODE };

// The next departures near a point, from the city's providers in order. Throws only when every
// provider failed; an answer with no stops means none of them knows a stop within the radius.
export async function nearbyDepartures({ lat, lon }, { providers = ['transitous'], radius = 400, stops = 3, perStop = 4, lang = 'en' } = {}) {
  // A name that is not a provider is skipped (npm run check-city flags it); only the real ones count
  // towards "every provider failed", so a typo never turns an empty answer into an error.
  const errors = [];
  let tried = 0;
  for (const id of providers) {
    const p = PROVIDERS[id];
    if (!p) continue;
    tried++;
    try {
      const rows = await p.departures({ lat, lon, radius, lang });
      const grouped = groupByStop(rows, { lat, lon }, { stops, perStop });
      if (grouped.length) return { provider: id, source: p.source, radius_m: radius, stops: grouped, check: p.url({ lat, lon, radius, stopId: grouped[0].id, lang }) };
    } catch (e) {
      errors.push(`${id}: ${e.message}`);
    }
  }
  if (tried && errors.length >= tried) throw new Error(errors.join('; '));
  const first = PROVIDERS[providers.find((id) => PROVIDERS[id])];
  return { provider: first?.id || null, source: first?.source || null, radius_m: radius, stops: [], check: first?.url({ lat, lon, radius, lang }) };
}

// ---------- Train journeys: from one station to another, like the operators' own planners ----------
// The "Train times" panel (js/journeys.js) asks these. A city lists the providers for trains in
// TRANSIT.trains (cities/<id>/city.js), in order; iRail first in Belgium (NMBS/SNCB's own live data:
// delays, platforms, how busy), Transitous elsewhere. lib/journeys.js reads both into one shape.

const irailLang = (lang) => (['nl', 'fr', 'en', 'de'].includes(lang) ? lang : 'en');

/**
 * Stations whose name starts like `text`: [{ id, name, lat, lon, provider }]. iRail's list of Belgian
 * stations (loaded once, searched here) when the city uses iRail; else Transitous's stop search.
 */
export async function stationSearch(text, { providers = ['transitous'], lang = 'en', near = null } = {}) {
  if (String(text).trim().length < 2) return [];
  for (const id of providers) {
    try {
      if (id === 'irail') {
        const hits = matchStations(await stations(irailLang(lang)), text, 8);
        if (hits.length) return hits.map((s) => ({ ...s, provider: 'irail' }));
      } else if (id === 'transitous') {
        const q = { text: String(text).trim(), type: 'STOP', ...(lang ? { language: lang } : {}), ...(near ? { place: `${near.lat.toFixed(4)},${near.lon.toFixed(4)}`, placeBias: '5' } : {}) };
        const r = await politeFetch(`${TRANSITOUS}/api/v1/geocode?${new URLSearchParams(q)}`);
        if (!r.ok) throw new Error(`Transitous HTTP ${r.status}`);
        const hits = parseMotisStops(await r.json()).slice(0, 8);
        if (hits.length) return hits.map((s) => ({ ...s, provider: 'transitous' }));
      }
    } catch { /* the next provider */ }
  }
  return [];
}

/** The request for journeys from `from` to `to` (stations from stationSearch) at `when` (ms). */
export function journeysUrl(provider, { from, to, when, arriveBy = false, lang = 'en', n = 6 }) {
  if (provider === 'irail') {
    const { date, time } = irailWhen(when);
    return `${IRAIL}/connections/?${new URLSearchParams({
      from: from.provider === 'irail' ? from.id : from.name, to: to.provider === 'irail' ? to.id : to.name,
      date, time, timesel: arriveBy ? 'arrival' : 'departure', format: 'json', lang: irailLang(lang), results: String(n), alerts: 'false',
    })}`;
  }
  const place = (s) => (s.provider === 'transitous' && s.id ? s.id : `${s.lat},${s.lon}`);
  return `${TRANSITOUS}/api/v6/plan?${new URLSearchParams({
    fromPlace: place(from), toPlace: place(to), time: new Date(when).toISOString(), arriveBy: String(arriveBy),
    transitModes: 'RAIL', numItineraries: String(n), joinInterlinedLegs: 'true', ...(lang ? { language: lang } : {}),
  })}`;
}

/**
 * Train journeys from `from` to `to`, leaving at `when` (or arriving by it, with `arriveBy`):
 * { provider, source, journeys, check }. The providers are tried in order; throws only when all failed.
 */
export async function journeys(q, { providers = ['transitous'], lang = 'en', n = 6 } = {}) {
  const errors = [];
  for (const id of providers.filter((p) => p === 'irail' || p === 'transitous')) {
    // iRail knows only Belgian stations: a station found elsewhere goes to Transitous.
    if (id === 'irail' && (q.from.provider !== 'irail' || q.to.provider !== 'irail')) continue;
    const url = journeysUrl(id, { ...q, lang, n });
    try {
      const r = await politeFetch(url, { cache: 'no-store' });
      if (!r.ok) throw new Error(`${id} HTTP ${r.status}`);
      const j = await r.json();
      const list = id === 'irail' ? parseIrailConnections(j) : parseMotisPlan(j);
      if (list.length) return { provider: id, source: PROVIDERS[id].source, journeys: list, check: url };
    } catch (e) {
      errors.push(e.message);
    }
  }
  if (errors.length) throw new Error(errors.join('; '));
  return { provider: null, source: null, journeys: [], check: '' };
}

/**
 * Everything known about one Belgian train (iRail): its stops with live delays and platforms, and its
 * composition (carriages, first class, bike areas, toilets, wheelchair area) when NMBS publishes it.
 * `vehicle` is iRail's id, such as "BE.NMBS.IC532"; `when` (ms) picks the day.
 */
export async function trainInfo(vehicle, { lang = 'en', when = Date.now() } = {}) {
  const { date } = irailWhen(when);
  const id = String(vehicle).replace(/^BE\.NMBS\./, '');
  const [v, c] = await Promise.allSettled([
    politeFetch(`${IRAIL}/vehicle/?${new URLSearchParams({ id: `BE.NMBS.${id}`, date, format: 'json', lang: irailLang(lang), alerts: 'false' })}`).then((r) => { if (!r.ok) throw new Error(`iRail HTTP ${r.status}`); return r.json(); }),
    politeFetch(`${IRAIL}/composition/?${new URLSearchParams({ id, format: 'json', lang: irailLang(lang) })}`).then((r) => (r.ok ? r.json() : null)),
  ]);
  if (v.status !== 'fulfilled') throw v.reason;
  const train = parseIrailVehicle(v.value);
  return { ...train, composition: c.status === 'fulfilled' ? summariseComposition(c.value) : null };
}

/**
 * A Belgian train's iRail id from its name, as boards and the map show it: "IC 3631" -> BE.NMBS.IC3631,
 * "S20 6481" -> BE.NMBS.S206481 (iRail joins the kind and the number, as its liveboard does). A name
 * without its number ("S20", as Transitous shows suburban trains) needs `number`. '' when unknown.
 */
export function irailVehicleId(name, number = '') {
  const t = String(name || '').trim().toUpperCase();
  let m = t.match(/^([A-Z]+\d*)\s+(\d{2,6})$/);
  if (!m) m = t.match(/^([A-Z]+)(\d{3,6})$/);
  if (!m && /^[A-Z]+\d*$/.test(t) && /^\d{2,6}$/.test(String(number))) m = [t, t, String(number)];
  return m ? `BE.NMBS.${m[1]}${m[2]}` : '';
}
export { legRoute };

/** The iRail station nearest to a point within `reach` metres, or null (Belgian cities only). */
export async function nearestIrailStation({ lat, lon }, { lang = 'en', reach = 3000 } = {}) {
  const list = await stations(irailLang(lang));
  let best = null;
  for (const s of list) { const d = distance({ lat, lon }, s); if (d <= reach && (!best || d < best.d)) best = { ...s, d }; }
  return best && { id: best.id, name: best.name, alt: best.alt, lat: best.lat, lon: best.lon, provider: 'irail' };
}

// ---------- Door to door: from where you are to an address, by bus, tram or train and on foot ----------
// For "bus to <address>" in the search box (js/get-there.js). Transitous plans the whole way: the walk to
// a stop, the rides, the changes and the walk to the door, and a walk-only way when that is short enough.

/** The Transitous request for a trip between two points, on the given MOTIS transit modes. */
export function doorToDoorUrl({ from, to, when = Date.now(), arriveBy = false, modes = ['TRANSIT'], cursor = '', lang = '', n = 5 }) {
  return `${TRANSITOUS}/api/v6/plan?${new URLSearchParams({
    fromPlace: `${from.lat.toFixed(6)},${from.lon.toFixed(6)}`, toPlace: `${to.lat.toFixed(6)},${to.lon.toFixed(6)}`,
    time: new Date(when).toISOString(), arriveBy: String(arriveBy), transitModes: modes.join(','), directModes: 'WALK',
    numItineraries: String(n), joinInterlinedLegs: 'true', ...(cursor ? { pageCursor: cursor } : {}), ...(lang ? { language: lang } : {}),
  })}`;
}
/** Ways from `from` to `to` ({ lat, lon }): { journeys (walks kept), earlier, later (page cursors), check }. */
export async function doorToDoor(q, { lang = 'en' } = {}) {
  const url = doorToDoorUrl({ ...q, lang });
  const r = await politeFetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Transitous HTTP ${r.status}`);
  const j = await r.json();
  return { journeys: parseMotisPlan(j, { walks: true }), earlier: j.previousPageCursor || '', later: j.nextPageCursor || '', check: url };
}
