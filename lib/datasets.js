// The datasets the library can answer for a point, built on the same source adapters as the map
// (js/config.js, js/data.js, js/wms.js, js/net.js), so the site and the library never disagree
// about where data comes from or how politely it is fetched.
//
// Each dataset has an id, the stratum it belongs to (same ids as the map's panel), the source
// it comes from (a key of SOURCES) and a run(ctx) that returns plain JSON.

import { OVERLAYS, PLACES, ROUTES, TRAVEL, SOURCES, CITY, TRANSIT, HOUSING, routeKind } from '../js/config.js';
import { housingProvider } from '../js/housing.js';
import { nearbyDepartures, PROVIDERS } from '../js/transit.js';
// The city box with about 5 km around it, as a Nominatim viewbox (west, north, east, south).
const pad = ([[s, w], [n, e]], m = 0.06) => [w - m, n + m, e + m, s - m].map((v) => v.toFixed(3)).join(',');
import { overpass, placeSelectors, matchesPlace, bundledPoints, isRecyclingPark, pickTags, weather, airQuality, elevation, isochrone, insideArea, distance } from '../js/data.js';
import { featureInfo, featureInfoUrl, BORING_FIELDS as BORING } from '../js/wms.js';
import { politeFetch } from '../js/net.js';
import { latestScene, vrestoLiteUrl } from '../js/satellite.js';
import { codeFromText, WORLDCOVER } from '../js/worldcover.js';
import { cached } from './cache.js';
import { pointInRing, toSegment } from './geo.js';
import { savedPlaces } from './saved.js';

const MIN = 60e3; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const at = (p, d) => `${round(p.lat, d)},${round(p.lon, d)}`;

// The land cover classes (js/worldcover.js), part of the library's API.
export { WORLDCOVER };
// Attribute names that are bookkeeping, not information: BORING_FIELDS in js/wms.js, shared with the map.

// ---------- WMS point lookups (one per queryable overlay on the map) ----------

function cleanFeature(f, cfg) {
  // Fields the map names on purpose are kept even if they look like bookkeeping (LBLBODBED).
  const keys = cfg.fields || Object.keys(f).filter((k) => !BORING.test(k));
  return Object.fromEntries(keys.filter((k) => f[k] != null && f[k] !== '' && String(f[k]).length < 300).map((k) => [k, f[k]]));
}

// The one field that answers the question, per layer, so apps need not know the Dutch schemas.
// Every feature's full attributes stay in `features`.
const PICK = {
  bbk: (f) => f.LBLBODBED || f['Raster.LBLBODBED'],
  dtm: (f) => {
    const v = Number(f.PixelValue ?? f['Pixel Value'] ?? f['Pixel value']);
    return Number.isFinite(v) && v > -1000 ? { value: Math.round(v * 100) / 100, unit: 'm' } : null;
  },
  soil: (f) => f.Bodemtype && `${f.Bodemtype}: ${f.Beknopte_omschrijving_bodemserie || f.Serie || ''}`.trim(),
  zoning: (f) => f.svnaam,
  // 'Lden7074' -> '70-74 dB', 'Lden75' or 'Lden75plus' -> '75+ dB'
  noise: (f) => {
    const m = String(f.categorie || '').match(/Lden(\d{2})(\d{2})?/i);
    return m ? (m[2] ? `${m[1]}-${m[2]} dB` : `${m[1]}+ dB`) : f.categorie;
  },
  gwvuln: (f) => f.kwetsbaarheidsschaal,
  heritage: (f) => f.naam,
  forests: (f) => f.domeinnaam,
  playzones: (f) => f.naam || f.typegebied,
  buildings: () => 'building',
};

// A one-line reading of the answer where the map knows the legend.
function summarize(features, cfg) {
  if (PICK[cfg.id] && features[0]) {
    const v = PICK[cfg.id](features[0]);
    if (v != null && v !== '') return typeof v === 'object' ? { label: v.value, unit: v.unit } : { label: v };
  }
  if (cfg.id === 'worldcover') {
    const code = Object.values(features[0] || {}).map(Number).find((n) => WORLDCOVER[n]);
    return code ? { code, label: WORLDCOVER[code] } : null;
  }
  if (cfg.classes) {
    const codes = features.map((f) => Number(f[cfg.classes.field])).filter((n) => cfg.classes.values[n]);
    if (codes.length) { const code = Math.max(...codes); return { code, label: cfg.classes.values[code] }; }
  }
  return null;
}

function wmsDataset(cfg) {
  return {
    id: cfg.id, group: cfg.group, source: cfg.source, title: cfg.name, about: cfg.explain || '',
    kind: 'point',
    async run({ point }) {
      const half = cfg.radius || 15;
      const info = await cached(`wms.${cfg.id}.${at(point, 5)}`, HOUR, async () => {
        if (cfg.id === 'worldcover') {
          // Terrascope's answer is a small HTML page, not a table: pick the class code out of it.
          const r = await politeFetch(featureInfoUrl(cfg.url, cfg.layer, point.lat, point.lon, 5, 'text/html'));
          if (!r.ok) throw new Error(`live lookup HTTP ${r.status}`);
          const code = codeFromText(await r.text());
          return { features: code ? [{ class_code: code }] : [] };
        }
        const r = await featureInfo(cfg.url, cfg.layer, point.lat, point.lon, half, cfg.infoFormat ? [].concat(cfg.infoFormat) : undefined);
        if (r.error) throw new Error(`live lookup ${r.error}`);
        return r;
      });
      const features = info.features.map((f) => cleanFeature(f, cfg)).filter((f) => Object.keys(f).length);
      const s = summarize(info.features, cfg);
      return {
        found: info.features.length > 0,
        ...(s ? { value: s.label, ...(s.code != null ? { code: s.code } : {}), ...(s.unit ? { unit: s.unit } : {}) } : {}),
        features: features.slice(0, 5),
        // radiusForScale: a wider box only because the service answers only when zoomed out; the answer is for the point.
        searched_m: cfg.radius && !cfg.radiusForScale ? cfg.radius : undefined,
        layer: cfg.layer,
        check: featureInfoUrl(cfg.url, cfg.layer, point.lat, point.lon, half),
      };
    },
  };
}

// ---------- OpenStreetMap places and routes within a radius ----------

/** How long to wait for a live answer when a saved copy can answer most of the question. */
const LIVE_WAIT = 15e3;
function within(ms, promise) {
  let timer;
  return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new Error('the source timed out')), ms); })])
    .finally(() => clearTimeout(timer));
}

function placesDataset() {
  return {
    id: 'places', group: 'nearby', source: 'osm', kind: 'radius',
    title: 'Everyday places within the radius', about: `Counts, the nearest and the closest few of each kind: ${PLACES.map((p) => p.id).join(', ')}.`,
    async run({ point, radius, places, limit, reach, saved }) {
      const kinds = places?.length ? PLACES.filter((p) => places.includes(p.id)) : PLACES;
      if (!kinds.length) throw new Error(`unknown place kinds; choose from ${PLACES.map((p) => p.id).join(', ')}`);
      const r = Math.round(radius);
      const around = `(around:${r},${round(point.lat, 4)},${round(point.lon, 4)})`;
      const osmKinds = kinds.filter((p) => !p.points);
      const live = () => cached(`osm.places.v2.${osmKinds.map((k) => k.id).join('+')}.${r}.${at(point, 4)}`, DAY, () =>
        overpass(`[out:json][timeout:60];(${osmKinds.flatMap(placeSelectors).map((sel) => `${sel}${around};`).join('')});out center tags;`));
      // With `saved`, the weekly copy answers when it covers the whole circle. Near the city's edge it
      // cannot see the neighbours, so OpenStreetMap is asked first and the copy is the fallback.
      let copy = saved && osmKinds.length ? await savedPlaces(point, r, osmKinds.map((k) => k.id)) : null;
      let j = { elements: [] };
      if (osmKinds.length && !copy) j = await live();
      else if (copy && !copy.complete) {
        try { j = await within(LIVE_WAIT, live()); copy = null; } catch { /* the copy, marked as partial */ }
      }
      const out = {};
      for (const p of kinds) out[p.id] = { name: p.name, count: 0, nearest: null, items: [] };
      // Kinds kept in the map's own config (the recycling parks), no network needed.
      for (const p of kinds.filter((k) => k.points)) {
        for (const b of bundledPoints(p)) {
          const d = Math.round(distance(point, b));
          if (d > r) continue;
          const item = { name: b.name, lat: b.lat, lon: b.lon, distance_m: d, osm: b.osm, tags: b.tags, link: b.link?.href, source: p.source };
          if (reach) item.reachable = insideArea(b, reach.rings);
          out[p.id].items.push(item);
        }
      }
      for (const [id, items] of Object.entries(copy?.kinds || {})) {
        out[id].items.push(...items.map((i) => (reach ? { ...i, reachable: insideArea(i, reach.rings) } : i)));
      }
      for (const el of j.elements || []) {
        const t = el.tags || {};
        const lat = el.lat ?? el.center?.lat; const lon = el.lon ?? el.center?.lon;
        if (lat == null) continue;
        if (isRecyclingPark(t, { lat, lon, osm: `${el.type}/${el.id}` })) continue;
        for (const p of osmKinds) {
          if ((p.type || 'nwr') !== 'nwr' && p.type !== el.type) continue;
          if (!matchesPlace(t, p)) continue;
          const d = Math.round(distance(point, { lat, lon }));
          if (d > r) continue; // way centres can fall just outside
          const item = { name: t['name:en'] || t.name || t.rcn_ref || t.rwn_ref || '', lat, lon, distance_m: d, osm: `${el.type}/${el.id}`, tags: pickTags(t) };
          if (reach) item.reachable = insideArea({ lat, lon }, reach.rings);
          out[p.id].items.push(item);
        }
      }
      // Hand-kept extras on kinds OpenStreetMap also covers: the same OSM element is not counted twice.
      for (const p of kinds.filter((k) => !k.points && k.extraPoints)) {
        for (const b of bundledPoints(p)) {
          if (b.osm && out[p.id].items.some((i) => i.osm === b.osm)) continue;
          const d = Math.round(distance(point, b));
          if (d > r) continue;
          const item = { name: b.name, lat: b.lat, lon: b.lon, distance_m: d, osm: b.osm, tags: b.tags, link: b.link?.href, source: p.source };
          if (reach) item.reachable = insideArea(b, reach.rings);
          out[p.id].items.push(item);
        }
      }
      for (const k of Object.values(out)) {
        k.items.sort((a, b) => a.distance_m - b.distance_m);
        k.count = k.items.length;
        k.nearest = k.items[0] || null;
        if (reach) k.reachable_count = k.items.filter((i) => i.reachable).length;
        k.items = k.items.slice(0, limit);
      }
      return {
        radius_m: r, kinds: out,
        ...(copy ? { as_of: copy.fetched } : {}),
        ...(copy && !copy.complete ? { partial: `OpenStreetMap did not answer in time: only places inside ${CITY.name} are listed.` } : {}),
      };
    },
  };
}

function routesDataset() {
  return {
    id: 'routes', group: 'nearby', source: 'osm', kind: 'radius',
    title: 'Signposted walking, cycle and mountain bike routes, and junction-network legs, within the radius', about: 'Each route with its distance from the point.',
    async run({ point, radius, limit }) {
      const r = Math.round(radius);
      const dLat = r / 110540; const dLon = r / (111320 * Math.cos(point.lat * Math.PI / 180));
      const [s, w, n, e] = [point.lat - dLat, point.lon - dLon, point.lat + dLat, point.lon + dLon].map((v) => round(v, 4));
      const kinds = [...new Set(ROUTES.flatMap((x) => x.route))].join('|');
      const j = await cached(`osm.routes.${r}.${at(point, 4)}`, 7 * DAY, () =>
        overpass(`[out:json][timeout:90];rel["type"="route"]["route"~"^(${kinds})$"](around:${r},${round(point.lat, 4)},${round(point.lon, 4)});out tags geom(${s},${w},${n},${e});`));
      const out = Object.fromEntries(ROUTES.map((x) => [x.id, { name: x.name, count: 0, items: [] }]));
      for (const el of j.elements || []) {
        const t = el.tags || {};
        const kind = routeKind(t);
        if (!kind) continue;
        let best = Infinity;
        for (const m of el.members || []) {
          const g = (m.geometry || []).filter((q) => q && q.lat != null).map((q) => [q.lat, q.lon]);
          for (let i = 1; i < g.length; i++) best = Math.min(best, toSegment(point, g[i - 1], g[i]));
          if (g.length === 1) best = Math.min(best, distance(point, { lat: g[0][0], lon: g[0][1] }));
        }
        if (best > r) continue;
        out[kind.id].items.push({ name: t['name:en'] || t.name || t.ref || '', ref: t.ref || '', network: t.network || '', distance_m: Math.round(best), osm: `relation/${el.id}` });
      }
      for (const k of Object.values(out)) {
        k.items.sort((a, b) => a.distance_m - b.distance_m);
        k.count = k.items.length;
        k.items = k.items.slice(0, limit);
      }
      return { radius_m: r, kinds: out };
    },
  };
}

// ---------- travel-time area (Valhalla, FOSSGIS) ----------

function travelProfile(mode) {
  const p = TRAVEL.find((t) => t.id === mode && t.costing);
  if (!p) throw new Error(`unknown travel mode "${mode}"; choose from ${TRAVEL.filter((t) => t.costing).map((t) => t.id).join(', ')}`);
  return p;
}

// The area reachable along streets, as {rings: [[[[lat, lon]...]...]...], geojson}.
export async function reachArea(point, mode, minutes) {
  const profile = travelProfile(mode);
  const m = Math.max(1, Math.min(60, Math.round(minutes)));
  const rings = await cached(`reach.${profile.id}.${m}.${at(point, 4)}`, 7 * DAY, () => isochrone(point.lat, point.lon, profile, m));
  const geojson = { type: 'MultiPolygon', coordinates: rings.map((poly) => poly.map((ring) => ring.map(([lat, lon]) => [lon, lat]))) };
  return { mode: profile.id, label: profile.name, minutes: m, rings, geojson };
}

function reachDataset() {
  return {
    id: 'reach', group: 'nearby', source: 'valhalla', kind: 'travel',
    title: 'Area you can reach along streets in N minutes', about: 'Needs travel: {mode, minutes}. Places then say whether each one is inside it.',
    async run({ reach }) {
      if (!reach) throw new Error('give travel {mode, minutes} (CLI: --travel walk:15)');
      return { mode: reach.mode, minutes: reach.minutes, area: reach.geojson };
    },
  };
}

// ---------- Open-Meteo, Nominatim ----------

const r4 = (p) => ({ lat: round(p.lat, 4), lon: round(p.lon, 4) });

function jsonDatasets() {
  return [
    {
      id: 'elevation', group: 'surface', source: 'openmeteo', kind: 'point', title: 'Height above sea level', about: 'Copernicus DEM, 90 m grid. For 1 m detail use dtm.',
      async run({ point }) {
        const p = r4(point);
        const h = await cached(`elev.${at(p, 4)}`, 30 * DAY, () => elevation(p.lat, p.lon));
        return { value: h, unit: 'm' };
      },
    },
    {
      id: 'weather', group: 'sky', source: 'openmeteo', kind: 'point', title: 'Weather now and the next 24 hours', about: 'Temperature, rain chance and amount per hour.',
      async run({ point }) {
        const p = r4(point);
        const j = await cached(`weather.${at(p, 4)}`, 15 * MIN, () => weather(p.lat, p.lon));
        const h = j.hourly || {};
        return { current: j.current, hourly: (h.time || []).map((time, i) => ({ time, precipitation_probability: h.precipitation_probability?.[i], precipitation_mm: h.precipitation?.[i], temperature_c: h.temperature_2m?.[i] })) };
      },
    },
    {
      id: 'air', group: 'sky', source: 'openmeteo', kind: 'point', title: 'Air quality now', about: 'Copernicus CAMS model, about 10 km grid: European AQI, PM2.5, PM10, NO2, ozone.',
      async run({ point }) {
        const p = r4(point);
        const j = await cached(`air.${at(p, 4)}`, 15 * MIN, () => airQuality(p.lat, p.lon));
        return j.current;
      },
    },
    {
      id: 'address', group: 'place', source: 'nominatim', kind: 'point', title: 'Nearest street address', about: 'Reverse geocoding by OpenStreetMap Nominatim (1 request a second at most).',
      async run({ point }) { return reverseGeocode(point.lat, point.lon); },
    },
    {
      id: 'satellite', group: 'surface', source: 'sentinel2', kind: 'point', title: 'Latest Sentinel-2 satellite image', about: 'The newest Sentinel-2 L2A scene covering the point, from the public Earth Search catalogue: date, cloud cover and a link to the true-colour GeoTIFF. Any cloud cover unless maxCloud (CLI --max-cloud) is set. Searched only when asked for.',
      async run({ point, maxCloud = null }) {
        const s = await cached(`satellite.${at(point, 2)}.${maxCloud ?? 'any'}`, 3 * HOUR, () => latestScene(point.lat, point.lon, { maxCloud }));
        return s && { id: s.id, product: s.product, datetime: s.datetime, cloud_cover: s.cloud, tile: s.tile, platform: s.platform, epsg: s.epsg, visual_cog: s.visual, thumbnail: s.thumbnail, stac_item: s.item, vresto_lite: vrestoLiteUrl(point.lat, point.lon, 14, s, maxCloud) };
      },
    },
  ];
}

// Street address for a point (Nominatim reverse). Cached for 30 days, rounded to ~10 m.
export async function reverseGeocode(lat, lon) {
  const p = r4({ lat, lon });
  return cached(`nominatim.rev.${at(p, 4)}`, 30 * DAY, async () => {
    const r = await politeFetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${p.lat}&lon=${p.lon}`);
    if (!r.ok) throw new Error(`Nominatim HTTP ${r.status}`);
    const j = await r.json();
    const a = j.address || {};
    return { display_name: j.display_name || '', street: a.road || a.pedestrian || a.footway || a.path || a.square || '', house_number: a.house_number || '', postcode: a.postcode || '', area: a.suburb || a.village || a.city_district || a.town || a.city || '', municipality: a.city || a.town || a.village || '' };
  });
}

// Address or place name to a point (Nominatim search, in the city's country, the city first). One request per
// call, cached for 30 days. Not for autocomplete: Nominatim's policy forbids it.
export async function geocode(text) {
  const q = String(text || '').trim();
  if (!q) throw new Error('nothing to look up');
  return cached(`nominatim.search.${q.toLowerCase()}`, 30 * DAY, async () => {
    const qs = new URLSearchParams({ q, format: 'jsonv2', limit: '1', countrycodes: CITY.geocoder.countrycodes, viewbox: pad(CITY.bounds), addressdetails: '1' });
    const r = await politeFetch(`https://nominatim.openstreetmap.org/search?${qs}`);
    if (!r.ok) throw new Error(`Nominatim HTTP ${r.status}`);
    const hit = (await r.json())[0];
    if (!hit) throw new Error(`no match for "${q}"`);
    return { lat: Number(hit.lat), lon: Number(hit.lon), display_name: hit.display_name };
  });
}

// ---------- home prices (the city's HOUSING files, saved with the site; js/housing.js) ----------

let housingFiles;
async function loadHousingFiles() {
  housingFiles ||= (async () => {
    const urls = [HOUSING.prices, HOUSING.areas].map((p) => new URL(`../${p}`, import.meta.url));
    if (typeof window === 'undefined' && typeof process !== 'undefined') {
      const { readFile } = await import('node:fs/promises');
      return Promise.all(urls.map(async (u) => JSON.parse(await readFile(u, 'utf8'))));
    }
    return Promise.all(urls.map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }));
  })().catch(() => { housingFiles = null; throw new Error(`home prices are not in this copy yet (${HOUSING.prices})`); });
  return housingFiles;
}

function housingDataset() {
  const P = housingProvider(HOUSING);
  return {
    id: 'housing', group: 'home', source: P.source, kind: 'point', title: `Median sale prices in this ${P.area}`, about: P.about,
    async run({ point }) {
      const [prices, areas] = await loadHousingFiles();
      const f = areas.features.find((ft) => {
        const polys = ft.geometry.type === 'Polygon' ? [ft.geometry.coordinates] : ft.geometry.coordinates;
        return polys.some((rings) => rings.reduce((acc, r) => acc !== pointInRing(r, point.lon, point.lat), false));
      });
      if (!f) return { municipality: null, prices: {} };
      const name = f.properties.name; const qs = prices.quarters;
      const out = {};
      for (const [id, t] of Object.entries(prices.types)) {
        const vals = t.values[name] || [];
        for (let i = qs.length - 1; i >= Math.max(0, qs.length - 4); i--) {
          if (vals[i] != null) { out[id] = { median_eur: vals[i], quarter: qs[i], name: t.name, check: t.url }; break; }
        }
      }
      return { municipality: name, nis: f.properties.nis, prices: out, fetched: prices.fetched };
    },
  };
}

// ---------- public transport departures (js/transit.js, the city's TRANSIT providers) ----------

function transitDataset() {
  return {
    id: 'departures', group: 'nearby', source: PROVIDERS[TRANSIT.providers[0]]?.source || 'transitous', kind: 'radius',
    title: 'Next public transport departures from the stops within the radius (max 1000 m)',
    about: `Live where the operator shares it. Providers, tried in order: ${TRANSIT.providers.join(', ') || 'none'}.`,
    async run({ point, radius }) {
      if (!TRANSIT.providers.length) throw new Error('this city has no public transport provider (TRANSIT.providers is empty)');
      const r = Math.min(1000, Math.round(radius));
      // Not cached: departure times are only good for a minute (politeFetch keeps them that long).
      return nearbyDepartures(point, { ...TRANSIT, radius: r, stops: 5, perStop: 6 });
    },
  };
}

// ---------- the registry ----------

export const DATASETS = [
  ...jsonDatasets(),
  ...OVERLAYS.filter((o) => o.query && o.layer).map(wmsDataset),
  ...(HOUSING && housingProvider(HOUSING) ? [housingDataset()] : []),
  placesDataset(),
  routesDataset(),
  reachDataset(),
  ...(TRANSIT.providers.length ? [transitDataset()] : []),
];

// Sources the library uses beyond the map's own list.
export const EXTRA_SOURCES = {
  nominatim: { title: 'Nominatim', publisher: 'OpenStreetMap Foundation', licence: 'ODbL 1.0 (OpenStreetMap data)', url: 'https://operations.osmfoundation.org/policies/nominatim/', via: 'Geocoding API (live, max 1 request a second)' },
  statbel: SOURCES.statbel || { title: 'Real estate sales per municipality (be.STAT)', publisher: 'Statbel (Statistics Belgium)', licence: 'Open data, credit Statbel', url: 'https://bestat.statbel.fgov.be/bestat/', via: 'Saved with the site (the city\'s HOUSING.prices file)' },
};
