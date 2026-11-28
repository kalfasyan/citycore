// Live data from JSON APIs: OpenStreetMap (Overpass), Open-Meteo, RainViewer.
import { PLACES } from './config.js';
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

async function overpass(query) {
  let err;
  for (const ep of OVERPASS) {
    try {
      const r = await fetchWithTimeout(ep, { method: 'POST', body: new URLSearchParams({ data: query }) }, 60000);
      if (r.ok) return await r.json();
      err = new Error(`Overpass HTTP ${r.status}`);
    } catch (e) { err = e; }
  }
  throw err;
}

const AREA = 'area["boundary"="administrative"]["admin_level"="8"]["name"="Leuven"]->.a;';

// All everyday places inside Leuven, grouped by PLACES id: {id: [{lat, lon, name, tags}]}
export async function loadPlaces() {
  const cached = cacheGet('leuven.places.v1', DAY);
  if (cached) return cached;
  const body = PLACES.map((p) => `${p.q}(area.a);`).join('');
  const j = await overpass(`[out:json][timeout:90];${AREA}(${body});out center tags;`);
  const out = Object.fromEntries(PLACES.map((p) => [p.id, []]));
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null) continue;
    const id = classify(t);
    if (id) out[id].push({ lat, lon, name: t['name:en'] || t.name || '', tags: pickTags(t) });
  }
  cacheSet('leuven.places.v1', out);
  return out;
}

function classify(t) {
  if (t.leisure === 'dog_park') return 'dog_park';
  if (t.leisure === 'playground') return 'playground';
  if (t.amenity === 'drinking_water') return 'drinking_water';
  if (t.amenity === 'toilets') return 'toilets';
  if (t.leisure === 'picnic_table') return 'bench';
  if (t.amenity === 'bicycle_repair_station') return 'bicycle_repair';
  if (t.highway === 'bus_stop') return 'bus_stop';
  if (t.railway === 'station') return 'station';
  if (t.amenity === 'library') return 'library';
  if (t.emergency === 'defibrillator') return 'defibrillator';
  if (t.amenity === 'recycling') return 'recycling';
  if (t.leisure === 'park') return 'park';
  return null;
}

function pickTags(t) {
  const keep = ['opening_hours', 'wheelchair', 'fee', 'barrier', 'surface', 'access', 'description', 'website', 'recycling_type', 'indoor', 'route_ref'];
  return Object.fromEntries(keep.filter((k) => t[k]).map((k) => [k, t[k]]));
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

export async function weather(lat, lon) {
  const qs = new URLSearchParams({
    latitude: r2(lat), longitude: r2(lon), timezone: 'Europe/Brussels', forecast_hours: '24',
    current: 'temperature_2m,precipitation,weather_code,wind_speed_10m,cloud_cover',
    hourly: 'precipitation_probability,precipitation,temperature_2m',
  });
  const r = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${qs}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function airQuality(lat, lon) {
  const qs = new URLSearchParams({
    latitude: r2(lat), longitude: r2(lon), timezone: 'Europe/Brussels',
    current: 'european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone',
  });
  const r = await fetchWithTimeout(`https://air-quality-api.open-meteo.com/v1/air-quality?${qs}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function elevation(lat, lon) {
  const r = await fetchWithTimeout(`https://api.open-meteo.com/v1/elevation?latitude=${r2(lat)}&longitude=${r2(lon)}`);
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
