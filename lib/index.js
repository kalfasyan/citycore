// citycore: ask what public data says about any point in the chosen city (CITY in js/config.js).
//
//   import { query } from 'citycore';        // or './lib/index.js'
//   const r = await query({ lat: 50.8798, lon: 4.7005 }, { radius: 500, datasets: ['places', 'flood', 'soil'] });
//   const r2 = await query({ x: 173347, y: 174434, crs: 31370 });   // Belgian Lambert 72 works too
//
// Every answer comes live from the publishers (or from the local cache), through the same polite,
// rate-limited fetch layer as the map (js/net.js). See docs/API.md for the full reference.

import { SOURCES, CITY, STRATA, PLACES, TRAVEL } from '../js/config.js';
import { normalizePoint } from './coords.js';
import { DATASETS, EXTRA_SOURCES, reachArea } from './datasets.js';

export { toWgs84, fromWgs84, normalizePoint } from './coords.js';
export { geocode, reverseGeocode, reachArea, WORLDCOVER } from './datasets.js';
export { setUserAgent } from '../js/net.js';
export { setCacheDir } from './cache.js';

export const VERSION = '0.1.0';
export const MAX_RADIUS = 5000;
export const DEFAULT_RADIUS = 500;

// Datasets asked for when the caller names none: everything that describes the place itself.
// Weather and air change by the hour and the address costs a Nominatim call, so they are opt-in;
// reach needs a travel mode.
const OPT_IN = new Set(['satellite', 'weather', 'air', 'address', 'reach', 'departures']);
export const DEFAULT_DATASETS = DATASETS.filter((d) => !OPT_IN.has(d.id)).map((d) => d.id);

const allSources = () => ({ ...SOURCES, ...EXTRA_SOURCES });

// What can be asked, for documentation and for apps that build their own pickers.
export function listDatasets() {
  const src = allSources();
  return DATASETS.map((d) => ({
    id: d.id, group: d.group, kind: d.kind, title: d.title, about: d.about, default: DEFAULT_DATASETS.includes(d.id),
    source: { id: d.source, title: src[d.source]?.title, publisher: src[d.source]?.publisher, licence: src[d.source]?.licence },
  }));
}
export const listPlaceKinds = () => PLACES.map((p) => ({ id: p.id, name: p.name, ...(p.points ? { source: p.source } : { osm_tag: p.tag }) }));
export const listTravelModes = () => TRAVEL.filter((t) => t.costing).map((t) => ({ id: t.id, name: t.name, kmh: t.kmh }));
export const listGroups = () => [...new Set(DATASETS.map((d) => d.group))].map((id) => ({ id, name: STRATA.find((s) => s.id === id)?.name || id, datasets: DATASETS.filter((d) => d.group === id).map((d) => d.id) }));

// Turn a list like ['water', 'places', 'all'] into dataset ids: group names expand to their datasets.
export function resolveDatasets(list) {
  if (!list || (Array.isArray(list) && !list.length)) return [...DEFAULT_DATASETS];
  const items = (Array.isArray(list) ? list : String(list).split(',')).map((s) => String(s).trim()).filter(Boolean);
  const out = new Set();
  for (const it of items) {
    if (it === 'all') DATASETS.forEach((d) => out.add(d.id));
    else if (it === 'default') DEFAULT_DATASETS.forEach((d) => out.add(d));
    else if (DATASETS.some((d) => d.id === it)) out.add(it);
    else if (DATASETS.some((d) => d.group === it)) DATASETS.filter((d) => d.group === it).forEach((d) => out.add(d.id));
    else throw new Error(`Unknown dataset or group "${it}". Run \`citycore datasets\` to see them.`);
  }
  return [...out];
}

function insideCityArea({ lat, lon }) {
  const [[s, w], [n, e]] = CITY.bounds;
  const m = 0.06; // about 5 km of slack around the city box
  return lat >= s - m && lat <= n + m && lon >= w - m && lon <= e + m;
}

/**
 * Ask about one point.
 * @param where   {lat, lon} in WGS84, or {x, y, crs} with crs 31370 (Lambert 72, default) or 3812 (Lambert 2008)
 * @param options.radius    metres for the radius datasets (places, routes, departures); default 500, max 5000 (departures: 1000)
 * @param options.datasets  ids or group names (see listDatasets()); default: DEFAULT_DATASETS
 * @param options.places    limit places to these kinds (see listPlaceKinds())
 * @param options.limit     at most this many items per place or route kind (default 10; counts stay complete)
 * @param options.saved     true: answer places from the saved weekly OpenStreetMap copy when it covers the circle
 *                          (instant; the answer then has `as_of`), instead of asking OpenStreetMap live
 * @param options.maxCloud  satellite only: skip Sentinel-2 scenes cloudier than this many % (default: any)
 * @param options.travel    {mode: 'walk'|'slow'|'wheel'|'bike'|'car', minutes} to add the reachable area,
 *                          and a `reachable` flag on every place
 * @returns {Promise<object>} plain JSON; every dataset answers {ok: true, ...} or {ok: false, error}
 */
export async function query(where, options = {}) {
  const point = normalizePoint(where);
  const radius = Math.min(MAX_RADIUS, Math.max(1, Number(options.radius ?? DEFAULT_RADIUS)));
  const limit = Math.max(0, Number(options.limit ?? 10));
  const ids = resolveDatasets(options.datasets);
  if (options.travel && !ids.includes('reach')) ids.push('reach');
  const warnings = [];
  if (!insideCityArea(point)) warnings.push(`This point is outside the ${CITY.name} area. Regional layers still answer anywhere in ${CITY.region || 'their region'}, OpenStreetMap anywhere; the rest may be empty.`);
  if (Number(options.radius) > MAX_RADIUS) warnings.push(`Radius capped at ${MAX_RADIUS} m to keep the OpenStreetMap queries light.`);

  // The travel area first, so places can say what is reachable.
  let reach = null; let reachError = null;
  if (options.travel) {
    try { reach = await reachArea(point, options.travel.mode, options.travel.minutes); } catch (e) { reachError = e.name === 'AbortError' ? 'the source timed out' : e.message || String(e); }
  }

  const maxCloud = options.maxCloud != null && Number.isFinite(Number(options.maxCloud)) ? Number(options.maxCloud) : null;
  const ctx = { point, radius, limit, places: options.places, reach, maxCloud, saved: options.saved === true };
  const results = {};
  const used = new Set();
  // politeFetch paces each host, so starting everything at once is safe and still fast.
  await Promise.all(ids.map(async (id) => {
    const d = DATASETS.find((x) => x.id === id);
    used.add(d.source);
    if (id === 'reach' && reachError) { results[id] = { ok: false, error: reachError }; return; }
    try {
      results[id] = { ok: true, ...(await d.run(ctx)) };
    } catch (e) {
      results[id] = { ok: false, error: e.name === 'AbortError' ? 'the source timed out' : e.message || String(e) };
    }
  }));
  if (reach && results.places?.ok) used.add('valhalla');

  const src = allSources();
  return {
    point,
    query: { radius_m: radius, datasets: ids, ...(options.places ? { places: options.places } : {}), ...(options.travel ? { travel: options.travel } : {}), ...(maxCloud != null ? { max_cloud: maxCloud } : {}) },
    results: Object.fromEntries(ids.map((id) => [id, results[id]])),
    sources: Object.fromEntries([...used].sort().map((s) => [s, src[s] ? { title: src[s].title, publisher: src[s].publisher, licence: src[s].licence, url: src[s].url } : { title: s }])),
    warnings,
    generated: new Date().toISOString(),
    library: `citycore ${VERSION}`,
  };
}

// Ask about many points, one after another (each source keeps its own pace). `points` may
// carry an `id`, which is copied to the answer. `onResult(r, i)` is called as each one is ready.
export async function queryMany(points, options = {}, onResult) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    let r;
    try { r = { id: p.id ?? i, ...(await query(p, options)) }; } catch (e) { r = { id: p.id ?? i, error: e.message || String(e) }; }
    out.push(r);
    if (onResult) await onResult(r, i);
  }
  return out;
}
