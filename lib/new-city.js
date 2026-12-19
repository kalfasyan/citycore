// The parts of scripts/new-city.mjs that can be tested offline: looking a city up in public
// services (OpenStreetMap Nominatim and Overpass, Open-Meteo for the time zone) and writing the
// city file from cities/_template/city.js.
import { politeFetch } from '../js/net.js';
import { COUNTRIES } from './countries.js';
import { TODO_MARK } from './validate-city.js';
import { r5 } from './geo.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
const down = (v) => Math.floor(v * 100) / 100;
const up = (v) => Math.ceil(v * 100) / 100;

/** Leaflet zoom that shows a box of this size on a laptop screen. */
export function zoomFor([[s, w], [n, e]]) {
  const span = Math.max(n - s, (e - w) * Math.cos(((s + n) / 2) * Math.PI / 180));
  return span > 0.4 ? 11 : span > 0.2 ? 12 : span > 0.08 ? 13 : 14;
}

async function getJson(url, opts) {
  const host = new URL(url).host;
  let r;
  try { r = await politeFetch(url, opts, 60000); } catch (e) {
    throw new Error(`could not reach ${host} (${e.cause?.code || e.cause?.message || e.message}). If this machine has no open internet `
      + '(a sandbox or proxy), look the values up another way and pass them with --profile, or use --offline');
  }
  if (!r.ok) throw new Error(`${new URL(url).host} answered HTTP ${r.status}`);
  return r.json();
}
const overpass = (q) => getJson('https://overpass-api.de/api/interpreter', {
  method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
});

/** Pick the municipality from Nominatim results: an administrative boundary relation. */
export function pickBoundary(results, name) {
  const admin = (results || []).filter((x) => x.osm_type === 'relation' && (x.category ?? x.class) === 'boundary' && x.type === 'administrative');
  const exact = admin.filter((x) => (x.name || '').toLowerCase() === name.toLowerCase());
  return exact[0] || admin[0] || null;
}

/** Choose 3-5 landmarks from Overpass elements: town hall, main station, then famous places. */
export function pickLandmarks(elements, max = 5) {
  const icon = (t) => (t.amenity === 'townhall' ? '🏛️' : t.railway === 'station' ? (['subway', 'light_rail'].includes(t.station) ? '🚇' : '🚆') : t.leisure === 'park' ? '🌳' : t.tourism === 'museum' ? '🖼️' : t.historic ? '🏰' : '📍');
  const rank = (t) => (t.amenity === 'townhall' ? 0 : t.railway === 'station' ? 1 : t.tourism === 'attraction' ? 2 : t.historic ? 3 : t.tourism === 'museum' ? 4 : 5);
  const pts = (elements || []).map((e) => ({ t: e.tags || {}, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon }))
    .filter((p) => p.t.name && Number.isFinite(p.lat) && Number.isFinite(p.lon) && (p.t.wikidata || p.t.amenity === 'townhall'))
    .sort((a, b) => rank(a.t) - rank(b.t) || a.t.name.localeCompare(b.t.name));
  const out = [];
  const seenKind = new Map();
  for (const p of pts) {
    const k = rank(p.t);
    if ((k <= 1 && seenKind.get(k)) || out.some((o) => o.name.endsWith(p.t.name))) continue; // one town hall, one station
    seenKind.set(k, true);
    out.push({ name: `${icon(p.t)} ${p.t.name}`, lat: r5(p.lat), lon: r5(p.lon) });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Look the city up. Returns { profile, notes } where profile has every CITY field it could find
 * and notes lists what was found where (for the agent's DATA.md). Throws with a clear message
 * when the city cannot be found.
 */
export async function lookupCity({ name, country }) {
  const cc = country.toLowerCase();
  const q = new URLSearchParams({ q: name, countrycodes: cc, format: 'jsonv2', limit: '10', addressdetails: '0' });
  const results = await getJson(`https://nominatim.openstreetmap.org/search?${q}`);
  const hit = pickBoundary(results, name);
  if (!hit) {
    const seen = (results || []).slice(0, 5).map((x) => `${x.osm_type}/${x.osm_id} ${x.category ?? x.class}=${x.type} "${x.display_name}"`).join('\n    ');
    throw new Error(`Nominatim found no administrative boundary called "${name}" in ${country}.${seen ? `\n  It found:\n    ${seen}` : ''}\n`
      + '  fix: try the official municipality name (as on openstreetmap.org), or pass --relation <id> from https://www.openstreetmap.org/relation/<id>');
  }
  return lookupRelation({ relation: Number(hit.osm_id), name, country, center: [Number(hit.lat), Number(hit.lon)], bbox: hit.boundingbox });
}

/** Same as lookupCity, from a known OSM relation id. */
export async function lookupRelation({ relation, name, country, center, bbox }) {
  const notes = [];
  const rel = await overpass(`[out:json][timeout:60];rel(${relation});out tags bb center;`);
  const el = rel.elements?.[0];
  if (!el) throw new Error(`OSM relation ${relation} does not exist. fix: check the id on https://www.openstreetmap.org/relation/${relation}`);
  const t = el.tags || {};
  if (t.boundary !== 'administrative') notes.push(`relation ${relation} is boundary=${t.boundary}, not administrative: check it is the municipality`);
  const b = bbox ? { minlat: +bbox[0], maxlat: +bbox[1], minlon: +bbox[2], maxlon: +bbox[3] } : el.bounds;
  const bounds = [[down(b.minlat), down(b.minlon)], [up(b.maxlat), up(b.maxlon)]];
  const c = center || [el.center?.lat, el.center?.lon];
  notes.push(`OpenStreetMap boundary: relation ${relation} "${t.name}" admin_level ${t.admin_level} (https://www.openstreetmap.org/relation/${relation})`);

  const info = COUNTRIES[country] || {};
  let timezone = info.tz || null;
  if (!timezone) {
    try {
      const j = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${r3(c[0])}&longitude=${r3(c[1])}&timezone=auto&current=temperature_2m`);
      timezone = j.timezone || null;
      if (timezone) notes.push(`Time zone ${timezone} from Open-Meteo (timezone=auto)`);
    } catch (e) { notes.push(`time zone lookup failed (${e.message})`); }
  }

  let tryHere = [];
  try {
    const lm = await overpass(`[out:json][timeout:90];rel(${relation});map_to_area->.a;(`
      + 'nwr["amenity"="townhall"]["name"](area.a);nwr["railway"="station"]["name"]["wikidata"](area.a);'
      + 'nwr["tourism"~"^(attraction|museum)$"]["name"]["wikidata"](area.a);nwr["historic"~"^(castle|monument|cathedral)$"]["name"]["wikidata"](area.a);'
      + 'nwr["leisure"="park"]["name"]["wikidata"](area.a););out tags center 200;');
    tryHere = pickLandmarks(lm.elements);
    notes.push(`Landmarks picked from OpenStreetMap (town hall, station, places with a Wikidata entry): ${tryHere.map((p) => p.name).join(', ') || 'none found'}`);
  } catch (e) { notes.push(`landmark lookup failed (${e.message})`); }

  return {
    profile: {
      name: name || t.name, center: [r3(c[0]), r3(c[1])], zoom: zoomFor(bounds), bounds,
      osmArea: { name: t.name, adminLevel: Number(t.admin_level), relation },
      timezone, tryHere,
    },
    notes,
  };
}

const js = (v) => JSON.stringify(v).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,(?=\S)/g, ', ');
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/**
 * The city file: cities/_template/city.js with section 1 (CITY) written from `p`. Every value that
 * is still unknown is a placeholder with a TODO(new-city) comment, which `npm run check-city`
 * reports until it is filled in.
 */
export function renderCityFile(template, p) {
  const T = (what) => ` // ${TODO_MARK}: ${what}`;
  const info = COUNTRIES[p.country] || {};
  const box = p.bounds;
  const center = p.center || (box ? [r3((box[0][0] + box[1][0]) / 2), r3((box[0][1] + box[1][1]) / 2)] : null);
  const langs = ['en', ...(info.lang || []).filter((c) => p.locales?.includes(c))];
  const missingLangs = (info.lang || []).filter((c) => !p.locales?.includes(c));
  const lines = [
    'export const CITY = {',
    `  id: ${q(p.id)},`,
    `  name: ${q(p.name)},`,
    `  country: ${q(p.country)},`,
    `  region: ${q(p.region || p.name)}, // where the regional layers apply, for messages (e.g. the region or country)`,
    center ? `  center: ${js(center)}, zoom: ${p.zoom ?? (box ? zoomFor(box) : 13)}, // start view: [lat, lon] and Leaflet zoom` : `  center: [0.5, 0.5], zoom: 13,${T('[lat, lon] of the city centre')}`,
    box ? `  bounds: ${js(box)}, // [[south, west], [north, east]] around the municipality` : `  bounds: [[0, 0], [1, 1]],${T('[[south, west], [north, east]] around the municipality')}`,
    '  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.',
    p.osmArea ? `  osmArea: { name: ${q(p.osmArea.name)}, adminLevel: ${p.osmArea.adminLevel}${p.osmArea.relation ? `, relation: ${p.osmArea.relation}` : ''} },`
      : `  osmArea: { name: ${q(p.name)}, adminLevel: 8 },${T('check name and admin_level on the boundary relation (openstreetmap.org), add relation: <id>')}`,
    p.timezone || info.tz ? `  timezone: ${q(p.timezone || info.tz)},` : `  timezone: 'UTC',${T('IANA time zone, e.g. Europe/Lisbon')}`,
    "  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.",
    box ? `  geocoder: { countrycodes: ${q(p.country.toLowerCase())}, viewbox: ${js([box[0][1], box[1][0], box[1][1], box[0][0]])} }, // west, north, east, south`
      : `  geocoder: { countrycodes: ${q(p.country.toLowerCase())}, viewbox: [0, 1, 1, 0] },${T('same box as bounds: west, north, east, south')}`,
    `  languages: ${js(langs)},${missingLangs.length ? ` // add ${missingLangs.map(q).join(', ')} once locales/${missingLangs[0]}.json exists (AGENTS.md step 6)` : ''}`,
  ];
  if (p.tryHere?.length >= 3) {
    lines.push('  tryHere: [ // picked from OpenStreetMap; swap in better-known spots if you know them');
    for (const t of p.tryHere) lines.push(`    { name: ${q(t.name)}, lat: ${t.lat}, lon: ${t.lon} },`);
    lines.push('  ],');
  } else {
    const c = center || [0.5, 0.5];
    lines.push(`  tryHere: [${T('3 to 5 well-known spots with coordinates (Nominatim)')}`);
    for (const n of ['🏛️ Town hall', '🚆 Main station', '🌳 Main park']) lines.push(`    { name: ${q(n)}, lat: ${c[0]}, lon: ${c[1]} },`);
    lines.push('  ],');
  }
  lines.push(`  surprise: ${q(`🎲 Somewhere in ${p.name}…`)}, // optional local joke for "Surprise me"`, '};');

  const start = template.indexOf('export const CITY = {');
  const end = template.indexOf('\n};\n', start);
  if (start < 0 || end < 0) throw new Error('cities/_template/city.js has no `export const CITY = { ... };` block');
  let out = template.slice(0, start) + lines.join('\n') + '\n' + template.slice(end + 4);
  // The header: this file is a city now, not the template.
  out = out.replace(/^(\/\/.*\n)+/, `// ${p.name}, ${p.country}: everything that makes the map about ${p.name}. Made by scripts/new-city.mjs from\n`
    + '// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- ' + p.id + '`.\n');
  const emergency = info.emergency;
  out = out.replace(/defibrillator: \{ note: 'In an emergency call 112 first\.' \}, \/\/ ✏️ your emergency number/,
    emergency ? `defibrillator: { note: 'In an emergency call ${emergency} first.' },` : `defibrillator: { note: 'In an emergency call 112 first.' },${T("the country's emergency number")}`);
  return out;
}

/** cities/<id>/DATA.md from cities/_template/DATA.md. */
export function renderDataNotes(template, p, notes = [], today = new Date().toISOString().slice(0, 10)) {
  return template.replaceAll('{{name}}', p.name).replaceAll('{{id}}', p.id).replaceAll('{{country}}', p.country).replaceAll('{{date}}', today)
    .replace('{{lookup}}', notes.length ? notes.map((n) => `- ${n}`).join('\n') : `- Profile filled in by hand (${TODO_MARK}: say where each value came from)`);
}
