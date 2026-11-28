// Live data from JSON APIs: OpenStreetMap (Overpass: places, routes, boundary), Open-Meteo, RainViewer.
import { PLACES, ROUTES, LEUVEN, ROUTING } from './config.js';
import { politeFetch } from './net.js';
import { fetchWithTimeout } from './wms.js';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const DAY = 24 * 3600 * 1000;

function cacheGet(key, maxAge) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    if (v && Date.now() - v.t < maxAge) return v.d;
  } catch { /* storage unavailable */ }
  return null;
}
function cacheSet(key, d) {
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch { /* full or blocked */ }
}

export async function overpass(query) {
  let err;
  for (const ep of OVERPASS) {
    try {
      const r = await fetchWithTimeout(ep, { method: 'POST', body: new URLSearchParams({ data: query }) }, 60000);
      if (r.ok) {
        const j = await r.json();
        // A busy server can answer 200 with a "runtime error" remark and few or no elements:
        // that is a failure, not an empty answer, and must not be cached.
        if (j.remark && /error|timed out|out of memory|too many/i.test(j.remark)) throw new Error(`Overpass: ${j.remark}`);
        return j;
      }
      err = new Error(`Overpass HTTP ${r.status}`);
    } catch (e) { err = e; }
  }
  throw err;
}

const AREA = 'area["boundary"="administrative"]["admin_level"="8"]["name"="Leuven"]->.a;';

// Overpass filter for a PLACES entry: `key=value` or a bare `key`.
export function tagFilter(tag) {
  const [k, v] = tag.split('=');
  return v === undefined ? `["${k}"]` : `["${k}"="${v}"]`;
}
export function hasTag(t, tag) {
  const [k, v] = tag.split('=');
  return v === undefined ? t[k] !== undefined : t[k] === v;
}

// All everyday places inside Leuven, grouped by PLACES id: {id: [{lat, lon, name, tags}]}
export async function loadPlaces() {
  const cached = cacheGet('leuven.places.v3', DAY);
  if (cached) return cached;
  const body = PLACES.map((p) => `${p.type || 'nwr'}${tagFilter(p.tag)}(area.a);`).join('');
  const j = await overpass(`[out:json][timeout:90];${AREA}(${body});out center tags;`);
  const out = Object.fromEntries(PLACES.map((p) => [p.id, []]));
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null) continue;
    // One element can be several things at once (a bench that is also a viewpoint).
    for (const p of PLACES) {
      if ((p.type || 'nwr') !== 'nwr' && p.type !== el.type) continue;
      if (!hasTag(t, p.tag)) continue;
      const name = t['name:en'] || t.name || t.rcn_ref || t.rwn_ref || '';
      out[p.id].push({ lat, lon, name, tags: pickTags(t), osm: `${el.type}/${el.id}` });
    }
  }
  cacheSet('leuven.places.v3', out);
  return out;
}

export function pickTags(t) {
  const keep = ['opening_hours', 'wheelchair', 'fee', 'barrier', 'surface', 'access', 'description', 'website', 'recycling_type', 'indoor', 'route_ref', 'backrest', 'capacity', 'covered', 'bicycle_parking'];
  return Object.fromEntries(keep.filter((k) => t[k]).map((k) => [k, t[k]]));
}

const r5 = (v) => Math.round(v * 1e5) / 1e5;

// Signposted routes crossing Leuven, grouped by ROUTES id:
// {id: [{name, ref, network, lines: [[[lat, lon], ...], ...]}]}. Geometry is clipped to the Leuven box.
export async function loadRoutes() {
  const cached = cacheGet('leuven.routes.v2', 7 * DAY);
  if (cached) return cached;
  const kinds = ROUTES.flatMap((r) => r.route).join('|');
  const [[s, w], [n, e]] = LEUVEN.bounds;
  const j = await overpass(`[out:json][timeout:120];${AREA}rel["type"="route"]["route"~"^(${kinds})$"](area.a);out tags geom(${s},${w},${n},${e});`);
  const out = Object.fromEntries(ROUTES.map((r) => [r.id, []]));
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const kind = ROUTES.find((r) => r.route.includes(t.route));
    if (!kind) continue;
    const lines = [];
    for (const m of el.members || []) {
      if (m.type !== 'way' || !m.geometry) continue;
      // Points outside the box come back empty: split the way there.
      let cur = [];
      for (const g of m.geometry) {
        if (g && g.lat != null) cur.push([r5(g.lat), r5(g.lon)]);
        else { if (cur.length > 1) lines.push(cur); cur = []; }
      }
      if (cur.length > 1) lines.push(cur);
    }
    if (!lines.length) continue;
    out[kind.id].push({ name: t['name:en'] || t.name || t.ref || '', ref: t.ref || '', network: t.network || '', osm: `relation/${el.id}`, lines });
  }
  cacheSet('leuven.routes.v2', out);
  return out;
}

// The outline of one OpenStreetMap way or relation (a park, a playground, a station), fetched only
// when a visitor asks to see that one place, and remembered for 30 days so it is asked once.
// Returns [{closed, pts: [[lat, lon], ...]}]; nodes have no outline and give [].
export async function loadShape(osm) {
  const m = /^(way|relation)\/(\d+)$/.exec(osm || '');
  if (!m) return [];
  const key = `leuven.shape.v1.${osm}`;
  const cached = cacheGet(key, 30 * DAY);
  if (cached) return cached;
  const j = await overpass(`[out:json][timeout:25];${m[1] === 'way' ? 'way' : 'rel'}(${m[2]});out geom;`);
  const el = (j.elements || [])[0];
  if (!el) throw new Error('not found');
  const ways = el.type === 'way' ? [el.geometry || []]
    : (el.members || []).filter((mb) => mb.type === 'way' && mb.geometry && mb.role !== 'inner').map((mb) => mb.geometry);
  const out = ways.map((g) => g.filter((p) => p && p.lat != null).map((p) => [r5(p.lat), r5(p.lon)]))
    .filter((pts) => pts.length > 1)
    .map((pts) => ({ closed: pts.length > 3 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1], pts }));
  cacheSet(key, out);
  return out;
}

// The municipal boundary as a list of [lat, lon] lines (outer ways, unstitched).
export async function loadBoundary() {
  const cached = cacheGet('leuven.boundary.v1', 30 * DAY);
  if (cached) return cached;
  const j = await overpass('[out:json][timeout:60];rel["boundary"="administrative"]["admin_level"="8"]["name"="Leuven"];out geom;');
  const rel = (j.elements || [])[0];
  const lines = (rel?.members || []).filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry)
    .map((m) => m.geometry.map((g) => [g.lat, g.lon]));
  cacheSet('leuven.boundary.v1', lines);
  return lines;
}

const r2 = (v) => Math.round(v * 1e4) / 1e4;

// The exact API calls behind the Sky and Surface cards, so visitors can open the raw answer.
export const API_URLS = {
  weather: (lat, lon) => `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: r2(lat), longitude: r2(lon), timezone: 'Europe/Brussels', forecast_hours: '24',
    current: 'temperature_2m,precipitation,weather_code,wind_speed_10m,cloud_cover',
    hourly: 'precipitation_probability,precipitation,temperature_2m',
  })}`,
  air: (lat, lon) => `https://air-quality-api.open-meteo.com/v1/air-quality?${new URLSearchParams({
    latitude: r2(lat), longitude: r2(lon), timezone: 'Europe/Brussels', current: 'european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone',
  })}`,
  elevation: (lat, lon) => `https://api.open-meteo.com/v1/elevation?latitude=${r2(lat)}&longitude=${r2(lon)}`,
};

export async function weather(lat, lon) {
  const r = await fetchWithTimeout(API_URLS.weather(lat, lon));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function airQuality(lat, lon) {
  const r = await fetchWithTimeout(API_URLS.air(lat, lon));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function elevation(lat, lon) {
  const r = await fetchWithTimeout(API_URLS.elevation(lat, lon));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()).elevation?.[0];
}

export async function radarFrames() {
  const r = await fetchWithTimeout('https://api.rainviewer.com/public/weather-maps.json');
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  return { host: j.host, frames: j.radar?.past || [] };
}

// Distance in metres (equirectangular is plenty at city scale).
export function distance(a, b) {
  const k = Math.PI / 180;
  const x = (b.lon - a.lon) * k * Math.cos(((a.lat + b.lat) / 2) * k);
  const y = (b.lat - a.lat) * k;
  return Math.sqrt(x * x + y * y) * 6371000;
}

// The area reachable from a spot in `minutes`, following streets, as a list of polygons; each polygon
// is a list of rings of [lat, lon] (the first ring is the outline, the rest are holes).
// The spot is rounded to about 10 m so neighbouring clicks share one answer, and every answer is
// kept for a week: FOSSGIS asks for at most one request a second.
export function isochroneUrl(lat, lon, profile, minutes) {
  const q = {
    locations: [{ lat: r2(lat), lon: r2(lon) }], costing: profile.costing,
    ...(profile.options ? { costing_options: profile.options } : {}),
    contours: [{ time: minutes }], polygons: true, generalize: 15,
  };
  return `${ROUTING.isochrone}?json=${encodeURIComponent(JSON.stringify(q))}`;
}
export async function isochrone(lat, lon, profile, minutes) {
  const key = `leuven.reach.v1.${profile.id}.${minutes}.${r2(lat)},${r2(lon)}`;
  const cached = cacheGet(key, 7 * DAY);
  if (cached) return cached;
  const r = await politeFetch(isochroneUrl(lat, lon, profile, minutes), {}, 20000);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const g = (await r.json()).features?.find((f) => f.geometry)?.geometry;
  if (!g) throw new Error('no area');
  const polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : [];
  const out = polys.map((rings) => rings.map((ring) => ring.map(([x, y]) => [y, x])));
  if (!out.length) throw new Error('no area');
  cacheSet(key, out);
  return out;
}

// Is a point inside one of those polygons (even-odd rule, so holes count as outside)?
export function insideArea(pt, polys) {
  let inside = false;
  for (const rings of polys) {
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [yi, xi] = ring[i];
        const [yj, xj] = ring[j];
        if ((yi > pt.lat) !== (yj > pt.lat) && pt.lon < ((xj - xi) * (pt.lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
  }
  return inside;
}

// One kind of OpenStreetMap place near a point, for the "What are you looking for?" search
// (js/find.js). `selectors` are Overpass element filters such as ['node["amenity"="waste_basket"]'].
// A small query around the point (1.5 km, then 5 km if that finds fewer than three) is quick and
// light for Overpass. It is asked only when someone searches, and kept in localStorage for a day
// for that kind and a 1 km square, so nearby searches share it.
export async function loadNear(id, selectors, lat, lon) {
  const key = `leuven.near.${id}.${lat.toFixed(2)},${lon.toFixed(2)}.v1`;
  const cached = cacheGet(key, DAY);
  if (cached) return cached;
  let out = [];
  for (const radius of [1500, 5000]) {
    const body = selectors.map((s) => `${s}(around:${radius},${lat.toFixed(4)},${lon.toFixed(4)});`).join('');
    const j = await overpass(`[out:json][timeout:25];(${body});out center tags 300;`);
    out = [];
    for (const el of j.elements || []) {
      const t = el.tags || {};
      const elat = el.lat ?? el.center?.lat;
      const elon = el.lon ?? el.center?.lon;
      if (elat == null) continue;
      out.push({ lat: elat, lon: elon, name: t['name:en'] || t.name || t.brand || t.operator || t.rcn_ref || t.rwn_ref || '', tags: pickTags(t), osm: `${el.type}/${el.id}` });
    }
    if (out.length >= 3) break;
  }
  cacheSet(key, out);
  return out;
}

// Overpass element filters for a PLACES entry, for loadNear().
export const placeSelectors = (p) => [`${p.type || 'nwr'}${tagFilter(p.tag)}`];
