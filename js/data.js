// Live data from JSON APIs: OpenStreetMap (Overpass: places, routes, boundary), Open-Meteo, RainViewer.
import { PLACES, ROUTES, CITY, ROUTING, routeKind } from './config.js';
import { politeFetch } from './net.js';
import { fetchWithTimeout } from './wms.js';
import { buildStreets, AREA_PLACES } from './streets.js';
import { buildGraph, HIGHWAYS } from '../lib/graph.js';
import { r5, distance } from '../lib/geo.js';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const DAY = 24 * 3600 * 1000;

function cacheEntry(key, maxAge) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    if (v && Date.now() - v.t < maxAge) return v;
  } catch { /* storage unavailable */ }
  return null;
}
const cacheGet = (key, maxAge) => cacheEntry(key, maxAge)?.d ?? null;
// `at` is when the data itself was read from its source, if earlier than now (a saved copy).
function cacheSet(key, d, at) {
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d, ...(at ? { at } : {}) })); } catch { /* full or blocked */ }
}

// `ms` is how long to wait for one server; keep it above the query's own [timeout:…].
export async function overpass(query, ms = 60000) {
  let err;
  for (const ep of OVERPASS) {
    try {
      const r = await fetchWithTimeout(ep, { method: 'POST', body: new URLSearchParams({ data: query }) }, ms);
      if (r.ok) {
        // A query that fails before its output starts (a timeout, too little memory) comes back as a
        // 200 XML page with the reason in a <remark>; keep that reason, not just "not valid JSON".
        const text = await r.text();
        let j;
        try { j = JSON.parse(text); } catch {
          const why = (/<remark>([\s\S]*?)<\/remark>/.exec(text)?.[1] || text.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 200);
          throw new Error(`Overpass answered no JSON: ${why}`);
        }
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

// The city in OpenStreetMap, as an Overpass filter. Every city-wide query runs inside it.
// `osmArea.relation` (the boundary's OSM relation id) is exact and preferred; name + admin_level is
// the fallback and can match several places that share a name. `osmArea.also` lists more boundaries
// (neighbouring municipalities or their sections) that the map covers as part of the city; a name
// lookup for those is limited to the box the map may pan to, so a namesake elsewhere never matches.
const relSel = ({ name, adminLevel, relation }, box) => relation
  ? `rel(${Number(relation)})`
  : `rel["boundary"="administrative"]["admin_level"="${adminLevel}"]["name"="${name}"]${box ? `(${box.flat().join(',')})` : ''}`;
export const CITY_AREAS = [CITY.osmArea, ...(CITY.osmArea.also || [])];
export const CITY_REL = CITY_AREAS.length === 1
  ? relSel(CITY.osmArea)
  : `(${[relSel(CITY.osmArea), ...CITY.osmArea.also.map((a) => relSel(a, CITY.maxBounds || CITY.bounds))].join(';')};)`;
const AREA = `${CITY_REL};map_to_area->.a;`;
// Browser storage keys are prefixed with the city, so two cities on one domain never mix. With
// `osmArea.also` the extra areas are part of the prefix: changing what the city covers starts afresh
// instead of showing a visitor's copy of the old area for weeks.
const AREA_KEY = (CITY.osmArea.also || []).map((a) => a.relation || a.name).join('+');
const K = (key) => `${CITY.id}${AREA_KEY ? `+${AREA_KEY}` : ''}.${key}`;

// ---------- saved copies of the city-wide OpenStreetMap layers ----------
// A city-wide Overpass query takes from a few seconds to over a minute, and fails when the public
// servers are busy. So scripts/fetch-osm.mjs asks Overpass once (a scheduled GitHub Action runs it
// every week) and saves each layer as data/osm/<city id>/<name>.json, served with the site. The map
// reads that small file first, and asks Overpass live only when the copy is missing or older than
// SNAPSHOT_MAX_DAYS. Whatever it got is kept in the browser as before.
// OSM_DATES[name] is when the data on screen was read from OpenStreetMap (ISO time), for the
// "as of" line next to each layer.
export const OSM_DATES = {};
export const snapshotUrl = (name) => `data/osm/${CITY.id}/${name}.json`;
const IN_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined';
export const SNAPSHOT_MAX_DAYS = CITY.snapshotMaxDays ?? 30;
let useSnapshots = IN_BROWSER;
// The refresh script turns saved copies off, so it always asks OpenStreetMap itself.
export function setSnapshots(on) { useSnapshots = !!on; }

export async function readSnapshot(name) {
  if (!useSnapshots) return null;
  try {
    // From the site root (this file sits in js/), also on a city's own page, <id>/index.html.
    const r = await politeFetch(new URL(`../${snapshotUrl(name)}`, import.meta.url).href, {}, 15000);
    if (!r.ok) return null;
    const j = await r.json();
    const age = Date.now() - Date.parse(j.fetched);
    if (!(age < SNAPSHOT_MAX_DAYS * DAY) || j.data == null) return null;
    return j;
  } catch { return null; }
}

// Browser storage, then the saved copy, then Overpass live. `live()` throws when Overpass fails.
// A saved copy is not kept in localStorage: the browser's HTTP cache already holds it, and a large one
// (a city's places can be several MB) would fill the few MB a site gets, so nothing else could be kept.
// One stored by an earlier version (it has `at`) is removed, to give that room back.
async function layered(name, key, maxAge, live) {
  const hit = cacheEntry(K(key), maxAge);
  if (hit?.at) { try { localStorage.removeItem(K(key)); } catch { /* storage unavailable */ } }
  else if (hit) { OSM_DATES[name] = new Date(hit.t).toISOString(); return hit.d; }
  const snap = await readSnapshot(name);
  if (snap) {
    OSM_DATES[name] = snap.fetched;
    return snap.data;
  }
  const d = await live();
  OSM_DATES[name] = new Date().toISOString();
  cacheSet(K(key), d);
  return d;
}

// Overpass filter for one PLACES tag: `key=value`, `key!=value` or a bare `key`, several joined by `;`.
const conds = (tag) => tag.split(';').map((c) => { const m = /^([^!=]+)(!?=)?(.*)$/.exec(c.trim()); return [m[1], m[2] || '', m[3]]; });
export function tagFilter(tag) {
  return conds(tag).map(([k, op, v]) => (op ? `["${k}"${op}"${v}"]` : `["${k}"]`)).join('');
}
export function hasTag(t, tag) {
  return conds(tag).every(([k, op, v]) => (op === '=' ? t[k] === v : op === '!=' ? t[k] !== v : t[k] !== undefined));
}
// A PLACES entry's `tag` may be one tag or a list of alternatives.
const tagsOf = (p) => [].concat(p.tag || []);
export const matchesPlace = (t, p) => tagsOf(p).some((tag) => hasTag(t, tag));
// Overpass element filters for a PLACES entry, e.g. ['node["amenity"="waste_basket"]'].
export const placeSelectors = (p) => tagsOf(p).map((tag) => `${p.type || 'nwr'}${tagFilter(tag)}`);

// Kinds kept in config.js (`points`), in the same shape as OpenStreetMap places. `extraPoints` adds
// hand-kept places to a kind OpenStreetMap also covers, each with the OSM element it came from.
export const bundledPoints = (p) => [].concat(p.points || [], p.extraPoints || []).map(({ lat, lon, name, tags, osm, link }) => ({ lat, lon, name, tags: { ...tags }, osm, link }));
// The recycling parks are mapped on OpenStreetMap too, sometimes with glass or clothes tags: those
// are not street containers, so they are left out of the container layers.
const PARKS = PLACES.filter((p) => p.points && p.id === 'recycling_park').flatMap((p) => p.points);
export const isRecyclingPark = (t, pt) => t.amenity === 'recycling' && PARKS.some((k) => (pt.osm && k.osm === pt.osm) || (t.recycling_type === 'centre' && distance(k, pt) < 150));

// All everyday places inside the city, grouped by PLACES id: {id: [{lat, lon, name, tags}]}.
// If OpenStreetMap does not answer, the kinds kept in config.js are still returned, with
// `failed: true` and nothing cached, so the map can say which layers are missing.
export async function loadPlaces() {
  const out = Object.fromEntries(PLACES.map((p) => [p.id, bundledPoints(p)]));
  let osm;
  try { osm = await layered('places', 'places.v9', DAY, livePlaces); } catch { return { ...out, failed: true }; }
  // Kinds the city keeps itself (`points`) are not mixed with OpenStreetMap, even when an older
  // saved copy or browser cache still has them. Hand-kept extras (`extraPoints`) are: once
  // OpenStreetMap has the same element, the OSM copy wins and the extra is not shown twice.
  const own = new Set(PLACES.filter((p) => p.points).map((p) => p.id));
  for (const [id, pts] of Object.entries(osm)) {
    if (!out[id] || own.has(id)) continue;
    const have = new Set(out[id].map((q) => q.osm).filter(Boolean));
    out[id].push(...pts.filter((q) => !q.osm || !have.has(q.osm)));
  }
  return out;
}

// The OpenStreetMap part of loadPlaces(), straight from Overpass: {id: [...]} for kinds without
// `points`. Throws when Overpass does not answer.
export async function livePlaces() {
  const osmKinds = PLACES.filter((p) => !p.points);
  const out = Object.fromEntries(osmKinds.map((p) => [p.id, []]));
  const body = osmKinds.flatMap(placeSelectors).map((s) => `${s}(area.a);`).join('');
  // About 40 kinds of place in one query: in a large municipality (150 km² and more) it needs more than the
  // default 90 s server time, like the street list (180 s), so the script that saves the copy
  // (scripts/fetch-osm.mjs, in Node) gives it 180 s and waits a little longer. A visitor's browser only asks
  // live when no copy is saved yet; it keeps the short wait, so the card says it failed instead of digging on.
  const saving = !IN_BROWSER;
  const j = await overpass(`[out:json][timeout:${saving ? 180 : 90}];${AREA}(${body});out center tags;`, saving ? 200000 : undefined);
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null) continue;
    const pt = { lat, lon, osm: `${el.type}/${el.id}` };
    const park = isRecyclingPark(t, pt);
    // One element can be several things at once (a bench that is also a viewpoint).
    for (const p of osmKinds) {
      if ((p.type || 'nwr') !== 'nwr' && p.type !== el.type) continue;
      if (!matchesPlace(t, p)) continue;
      if (park) continue;
      const name = t['name:en'] || t.name || t.rcn_ref || t.rwn_ref || '';
      out[p.id].push({ ...pt, name, tags: pickTags(t) });
    }
  }
  return out;
}

// What a recycling point takes, in plain words, from OpenStreetMap's recycling:*=yes tags.
const MATERIALS = {
  glass_bottles: 'glass bottles and jars', glass: 'glass', clothes: 'clothes', shoes: 'shoes', textiles: 'textiles',
  batteries: 'batteries', paper: 'paper', cardboard: 'cardboard', cans: 'cans', plastic_packaging: 'plastic packaging',
  plastic_bottles: 'plastic bottles', metal_packaging: 'metal packaging', cartons: 'drink cartons', plastic: 'plastic',
  organic: 'food and garden waste', food_waste: 'food waste', green_waste: 'garden waste', waste: 'household rubbish', rest: 'household rubbish',
  cooking_oil: 'cooking oil', kitchen_oil: 'cooking oil', vegetable_oil: 'cooking oil', oil: 'oil', engine_oil: 'engine oil',
  scrap_metal: 'scrap metal', metal: 'metal', iron: 'iron', steel: 'steel', electrical_appliances: 'electrical appliances',
  small_appliances: 'small appliances', low_energy_bulbs: 'energy-saving bulbs', printer_cartridges: 'printer cartridges',
  books: 'books', corks: 'corks', cork: 'corks', mobile_phones: 'mobile phones', bulky_waste: 'bulky waste', wood: 'wood',
};
const PLUGS = { type2: 'Type 2', type2_combo: 'CCS fast', chademo: 'CHAdeMO', type2_cable: 'Type 2 cable', schuko: 'household socket' };
export function recyclingTakes(t) {
  const out = [];
  for (const [k, v] of Object.entries(t)) {
    if (!k.startsWith('recycling:') || v !== 'yes') continue;
    const m = k.slice(10);
    const word = MATERIALS[m] || m.replace(/_/g, ' ');
    if (!out.includes(word)) out.push(word);
  }
  // "glass" next to "glass bottles and jars" says nothing more.
  if (out.includes('glass bottles and jars')) return out.filter((w) => w !== 'glass');
  return out;
}

export function pickTags(t) {
  const keep = ['opening_hours', 'wheelchair', 'fee', 'barrier', 'surface', 'access', 'description', 'website', 'indoor', 'route_ref', 'backrest', 'capacity', 'covered', 'bicycle_parking', 'network', 'operator'];
  const out = {};
  if (t.amenity === 'recycling') out.takes = recyclingTakes(t).join(', ') || 'not recorded on OpenStreetMap';
  if (t.amenity === 'charging_station') {
    const plugs = Object.entries(PLUGS).filter(([k]) => t[`socket:${k}`] && t[`socket:${k}`] !== 'no')
      .map(([k, name]) => (/^\d+$/.test(t[`socket:${k}`]) ? `${name} ×${t[`socket:${k}`]}` : name));
    if (plugs.length) out.plugs = plugs.join(', ');
  }
  for (const k of keep) if (t[k]) out[k] = t[k];
  return out;
}

// Shops, food and services (BUSINESSES in config.js), one group at a time and only when someone
// switches it on: [{lat, lon, name, tags, osm}], kept in localStorage for a day per group. They
// come from the saved copy when there is one; otherwise Overpass is asked once for the whole city,
// through the same one-at-a-time queue as everything else.
export const loadBusinesses = (kind) => layered(kind.id, `biz.v1.${kind.id}`, DAY, () => liveBusinesses(kind));
export async function liveBusinesses(kind) {
  const body = kind.osm.map((f) => `nwr${f}(area.a);`).join('');
  // One kind of business across the whole municipality: the saving script (Node) gives Overpass 180 s and
  // waits a little longer, a visitor's browser (asking only when no copy is saved) keeps the short wait.
  const saving = !IN_BROWSER;
  const j = await overpass(`[out:json][timeout:${saving ? 180 : 90}];${AREA}(${body});out center tags;`, saving ? 200000 : undefined);
  const out = [];
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || !(t.name || t.brand)) continue; // unnamed shops say little to a visitor
    out.push({ lat: r5(lat), lon: r5(lon), name: t.name || t.brand, tags: businessTags(t), osm: `${el.type}/${el.id}` });
  }
  return out;
}

const word = (v) => String(v).split(';')[0].replace(/_/g, ' ');
// The few details a visitor wants about a business, in a fixed order.
function businessTags(t) {
  const out = {};
  const what = t.shop || t.amenity || t.healthcare || t.office || t.craft || t.tourism;
  if (what) out.what = word(what) + (t.cuisine ? `, ${t.cuisine.split(';').slice(0, 3).map(word).join(', ')}` : '');
  const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  if (street) out.address = street;
  for (const k of ['opening_hours', 'phone', 'website', 'wheelchair']) {
    const v = t[k] || t[`contact:${k}`];
    if (v) out[k] = v;
  }
  if (t.diet_vegan === 'yes' || t['diet:vegan'] === 'yes' || t['diet:vegan'] === 'only') out.vegan = 'yes';
  else if (t['diet:vegetarian'] === 'yes' || t['diet:vegetarian'] === 'only') out.vegetarian = 'yes';
  return out;
}


// Signposted routes crossing the city, grouped by ROUTES id:
// {id: [{name, ref, network, osm, km, round, from, to, lines: [[[lat, lon], ...], ...]}], junctions: {id: [{lat, lon, ref}]}}.
// Geometry is clipped to the city box, and `km` is the length inside it. `from` and `to` are the
// junction numbers at the ends of a junction-network leg, when its ref says ("23-41").
// The query uses the city box rather than the boundary: an area filter on relations is slow on
// Overpass, and that query timed out in the weekly refresh.
export const loadRoutes = () => layered('routes', 'routes.v3', 7 * DAY, liveRoutes);
// `out body geom` gives each relation its tags and its member ways with their points; `out tags`
// would leave the members (and a node's position) out, and every route would come back empty.
export function routesQuery(bounds = CITY.bounds) {
  const kinds = [...new Set(ROUTES.flatMap((r) => r.route))].join('|');
  const [[s, w], [n, e]] = bounds;
  const box = `${s},${w},${n},${e}`;
  const junctionTags = ROUTES.filter((r) => r.junction).map((r) => `node["${r.junction}"](${box});`).join('');
  return `[out:json][timeout:170];rel["type"="route"]["route"~"^(${kinds})$"](${box});out body geom(${box});${junctionTags ? `(${junctionTags});out body;` : ''}`;
}
export async function liveRoutes() {
  const j = await overpass(routesQuery(), 180000);
  return parseRoutes(j.elements || []);
}

export function parseRoutes(elements) {
  const out = Object.fromEntries(ROUTES.map((r) => [r.id, []]));
  out.junctions = Object.fromEntries(ROUTES.filter((r) => r.junction).map((r) => [r.id, []]));
  for (const el of elements) {
    const t = el.tags || {};
    if (el.type === 'node') {
      for (const r of ROUTES) if (r.junction && t[r.junction]) out.junctions[r.id].push({ lat: r5(el.lat), lon: r5(el.lon), ref: t[r.junction] });
      continue;
    }
    const kind = routeKind(t);
    if (!kind) continue;
    const lines = [];
    const seen = new Set();
    for (const m of el.members || []) {
      if (m.type !== 'way' || !m.geometry) continue;
      if (seen.has(m.ref)) continue; // a way listed twice (both directions) is one stretch of road
      seen.add(m.ref);
      // Points outside the box come back empty: split the way there.
      let cur = [];
      for (const g of m.geometry) {
        if (g && g.lat != null) cur.push([r5(g.lat), r5(g.lon)]);
        else { if (cur.length > 1) lines.push(cur); cur = []; }
      }
      if (cur.length > 1) lines.push(cur);
    }
    if (!lines.length) continue;
    const leg = /^\s*(\d+)\s*[-–]\s*(\d+)\s*$/.exec(t.ref || '');
    out[kind.id].push({
      name: t['name:en'] || t.name || (kind.network ? '' : t.ref) || '', ref: t.ref || '', network: t.network || '', osm: `relation/${el.id}`,
      km: Math.round(lineLength(lines) / 100) / 10, ...(t.roundtrip === 'yes' ? { round: true } : {}),
      ...(leg ? { from: leg[1], to: leg[2] } : {}), lines,
    });
  }
  return out;
}

/** Length in metres of a list of [[lat, lon], ...] lines. */
export function lineLength(lines) {
  let m = 0;
  for (const line of lines) for (let i = 1; i < line.length; i++) m += distance({ lat: line[i - 1][0], lon: line[i - 1][1] }, { lat: line[i][0], lon: line[i][1] });
  return m;
}

// The outline of one OpenStreetMap way or relation (a park, a playground, a station), fetched only
// when a visitor asks to see that one place, and remembered for 30 days so it is asked once.
// Returns [{closed, pts: [[lat, lon], ...]}]; nodes have no outline and give [].
export async function loadShape(osm) {
  const m = /^(way|relation)\/(\d+)$/.exec(osm || '');
  if (!m) return [];
  const key = K(`shape.v1.${osm}`);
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

// The city's named streets, for the search box (js/streets.js has the shape). Only from the saved
// copy: a city-wide street query is too heavy to send from every visitor's browser, so a city with
// no data/osm/<id>/streets.json yet simply offers no street suggestions, and Enter still asks
// Nominatim. Read once per page, and only when the visitor starts typing.
let streetsOnce;
export function loadStreets() {
  streetsOnce ||= readSnapshot('streets').then((snap) => {
    if (!snap) return [];
    OSM_DATES.streets = snap.fetched;
    return Array.isArray(snap.data) ? snap.data : [];
  });
  return streetsOnce;
}
export async function liveStreets() {
  const places = AREA_PLACES.join('|');
  const j = await overpass(`[out:json][timeout:180];${AREA}(way["highway"]["name"](area.a);node["place"~"^(${places})$"]["name"](area.a););out geom;`);
  return buildStreets(j.elements, { langs: CITY.languages || [] });
}

// The walking and cycling street graph (lib/graph.js), for distances along streets and paths.
// Only from the saved copy in the browser: the query is far too heavy to send from a visitor's
// browser, so a city without data/osm/<id>/graph.json falls back to straight lines.
let graphOnce;
export function loadGraphJson() {
  graphOnce ||= readSnapshot('graph').then((snap) => {
    if (!snap?.data?.edges) return null;
    OSM_DATES.graph = snap.fetched;
    return snap.data;
  });
  return graphOnce;
}
export async function liveGraph() {
  const j = await overpass(`[out:json][timeout:240];${AREA}way["highway"~"^(${HIGHWAYS.join('|')})$"](area.a);out body qt;>;out skel qt;`, 260000);
  return buildGraph(j.elements || []);
}

// The municipal boundary as a list of [lat, lon] lines (outer ways, unstitched). With `osmArea.also`,
// the outer lines of every boundary together: the areas do not overlap, so the even-odd "inside" test
// (insideLines) still holds, and the map draws the borders between them too.
export const loadBoundary = () => layered('boundary', 'boundary.v1', 30 * DAY, liveBoundary);
export async function liveBoundary() {
  const j = await overpass(`[out:json][timeout:90];${CITY_REL};out geom;`);
  let rels = (j.elements || []).filter((e) => e.type === 'relation');
  if (CITY_AREAS.length === 1) rels = rels.slice(0, 1);
  // One relation per configured area: fewer means a name did not match, more that one matched twice.
  else if (rels.length !== CITY_AREAS.length) {
    throw new Error(`expected ${CITY_AREAS.length} boundary relation(s) (${CITY_AREAS.map((a) => a.relation || a.name).join(', ')}), got ${rels.length}${rels.length ? ` (${rels.map((r) => `${r.id} ${r.tags?.name}`).join(', ')})` : ''}`);
  }
  const lines = rels.flatMap((rel) => (rel.members || []).filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry)
    .map((m) => m.geometry.map((g) => [g.lat, g.lon])));
  if (!lines.length) throw new Error('boundary not found');
  return lines;
}

const r2 = (v) => Math.round(v * 1e4) / 1e4;

// The exact API calls behind the Sky and Surface cards, so visitors can open the raw answer.
const AIR_VARS = 'european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,european_aqi_pm2_5,european_aqi_pm10,european_aqi_nitrogen_dioxide,european_aqi_ozone';

export const API_URLS = {
  weather: (lat, lon) => `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: r2(lat), longitude: r2(lon), timezone: CITY.timezone, forecast_hours: '24',
    current: 'temperature_2m,precipitation,weather_code,wind_speed_10m,cloud_cover',
    hourly: 'precipitation_probability,precipitation,temperature_2m',
    // Rain every 15 minutes for the next 4 hours: the sky chip's close-up chart (lib/sky.js rainQuarters).
    minutely_15: 'precipitation', forecast_minutely_15: '16',
  })}`,
  air: (lat, lon) => `https://air-quality-api.open-meteo.com/v1/air-quality?${new URLSearchParams({
    latitude: r2(lat), longitude: r2(lon), timezone: CITY.timezone, current: AIR_VARS,
    // The last hours as well: when the model has no value for this hour yet, the latest one it has
    // is shown instead, with its time (js/air.js latestAir).
    hourly: AIR_VARS, past_hours: '6', forecast_hours: '1',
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

// Distance in metres: js/geo.js, re-exported here for the modules that already import it from data.js.
export { distance };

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
  const key = K(`reach.v1.${profile.id}.${minutes}.${r2(lat)},${r2(lon)}`);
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
  const key = K(`near.${id}.${lat.toFixed(2)},${lon.toFixed(2)}.v2`);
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

