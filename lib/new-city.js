// The parts of scripts/new-city.mjs that can be tested offline: looking a city up in public
// services (OpenStreetMap Nominatim and Overpass, Open-Meteo for the time zone) and writing the
// city file from cities/_template/city.js.
import { politeFetch } from '../js/net.js';
import { countryInfo } from './countries.js';
import { importName, unsavedLayers } from './regions.js';
import { TODO_MARK } from './validate-city.js';
import { distanceLatLon, r5 } from './geo.js';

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

// What Nominatim calls a place the size of a city (its `addresstype`), best first. A state, county or country
// of the same name is only taken when there is nothing smaller, a suburb never before a city.
const CITY_TYPES = ['city', 'municipality', 'town', 'village'];
const sizeRank = (x) => { const i = CITY_TYPES.indexOf(x.addresstype); return i >= 0 ? 0 : ['state', 'province', 'region', 'county', 'country'].includes(x.addresstype) ? 2 : 1; };
const plain = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const namesOf = (x) => [x.name, ...Object.values(x.namedetails || {})].map(plain);

/** Pick the municipality from Nominatim results: an administrative boundary relation with this name in any language. */
export function pickBoundary(results, name) {
  const admin = (results || []).filter((x) => x.osm_type === 'relation' && (x.category ?? x.class) === 'boundary' && x.type === 'administrative');
  const exact = admin.filter((x) => namesOf(x).includes(plain(name)));
  const best = (list) => [...list].sort((a, b) => sizeRank(a) - sizeRank(b) || (b.importance ?? 0) - (a.importance ?? 0))[0];
  return best(exact) || best(admin) || null;
}

/** Wider or taller than this (km), a box is hardly one city: far-off islands, or a whole state. */
export const HUGE_KM = 80;
export const boxKm = ([[s, w], [n, e]]) => [distanceLatLon([s, w], [n, w]) / 1000, distanceLatLon([(s + n) / 2, w], [(s + n) / 2, e]) / 1000];

/** Choose 3-5 landmarks from OpenStreetMap elements: town hall, main station, then famous places near the centre. */
export function pickLandmarks(elements, max = 5, center = null, city = '') {
  const icon = (t) => (t.amenity === 'townhall' ? '🏛️' : t.railway === 'station' ? (['subway', 'light_rail'].includes(t.station) ? '🚇' : '🚆') : t.leisure === 'park' ? '🌳' : t.tourism === 'museum' ? '🖼️' : t.historic ? '🏰' : '📍');
  const rank = (t) => (t.amenity === 'townhall' ? 0 : t.railway === 'station' ? 1 : t.tourism === 'attraction' ? 2 : t.historic ? 3 : t.tourism === 'museum' ? 4 : 5);
  // A place with a Wikipedia article is better known; then the nearer to the centre the better.
  const famous = (t) => (t.wikipedia ? 0 : 1);
  // The main station usually carries the city's name; one that is just the name comes first.
  const named = (t) => (t.railway === 'station' && city ? (plain(t.name) === plain(city) ? 0 : plain(t.name).includes(plain(city)) ? 1 : 2) : 0);
  const far = (p) => (center ? distanceLatLon(center, [p.lat, p.lon]) : 0);
  const pts = (elements || []).map((e) => ({ t: e.tags || {}, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon }))
    .filter((p) => p.t.name && Number.isFinite(p.lat) && Number.isFinite(p.lon) && (p.t.wikidata || p.t.amenity === 'townhall'))
    .sort((a, b) => rank(a.t) - rank(b.t) || named(a.t) - named(b.t) || famous(a.t) - famous(b.t) || far(a) - far(b) || a.t.name.localeCompare(b.t.name));
  const out = [];
  const seenKind = new Map();
  // Two of each other kind at most, so five museums do not push the park out.
  for (const limit of [2, max]) {
    for (const p of pts) {
      if (out.length >= max) break;
      const k = rank(p.t);
      const seen = seenKind.get(k) || 0;
      if (seen >= (k <= 1 ? 1 : limit) || out.some((o) => o.name.endsWith(p.t.name))) continue; // one town hall, one station
      seenKind.set(k, seen + 1);
      out.push({ name: `${icon(p.t)} ${p.t.name}`, lat: r5(p.lat), lon: r5(p.lon) });
    }
  }
  return out;
}

const NOMINATIM = 'https://nominatim.openstreetmap.org';
// English names in the answer, and every name and tag of the object itself in namedetails and extratags.
const DETAILS = { format: 'jsonv2', addressdetails: '1', extratags: '1', namedetails: '1', 'accept-language': 'en' };

/**
 * Look the city up. Returns { profile, notes } where profile has every CITY field it could find
 * and notes lists what was found where (for the agent's DATA.md). Throws with a clear message
 * when the city cannot be found.
 */
export async function lookupCity({ name, country }) {
  const cc = country.toLowerCase();
  const ask = (q) => getJson(`${NOMINATIM}/search?${new URLSearchParams({ ...q, countrycodes: cc, limit: '10', ...DETAILS })}`);
  const seen = [];
  // As typed; then as a settlement, which leaves out the shops and streets that can fill the first ten answers.
  for (const q of [{ q: name }, { q: name, featureType: 'settlement' }]) {
    const results = await ask(q);
    seen.push(...(results || []));
    const hit = pickBoundary(results, name);
    if (hit) return finish(hit, { name, country });
  }
  // Only a point is called that: its address names the boundary around it (as "Municipality of ..." does in Greece).
  const point = seen.find((x) => (x.category ?? x.class) === 'place' && namesOf(x).includes(plain(name)));
  const around = point?.address?.municipality || point?.address?.city;
  if (around && plain(around) !== plain(name)) {
    const hit = pickBoundary(await ask({ q: around }), around);
    // The centre is the place itself, not the middle of the area.
    if (hit) return finish({ ...hit, lat: point.lat, lon: point.lon }, { name, country });
  }
  const list = seen.slice(0, 5).map((x) => `${x.osm_type}/${x.osm_id} ${x.category ?? x.class}=${x.type} "${x.display_name}"`).join('\n    ');
  throw new Error(`Nominatim found no administrative boundary called "${name}" in ${country}.${list ? `\n  It found:\n    ${list}` : ''}\n`
    + '  fix: try the official municipality name (as on openstreetmap.org), or pass --relation <id> from https://www.openstreetmap.org/relation/<id>');
}

/** Same as lookupCity, from a known OSM relation id. */
export async function lookupRelation({ relation, name, country }) {
  const [hit] = await getJson(`${NOMINATIM}/lookup?${new URLSearchParams({ osm_ids: `R${relation}`, ...DETAILS })}`) || [];
  if (!hit) throw new Error(`Nominatim does not know OSM relation ${relation}. fix: check the id on https://www.openstreetmap.org/relation/${relation}`);
  return finish(hit, { name, country });
}

/** The profile from a Nominatim result: everything but the landmarks needs no other service (Overpass is often busy). */
async function finish(hit, { name, country }) {
  const notes = [];
  const relation = Number(hit.osm_id);
  const osmName = hit.namedetails?.name || hit.name;
  const adminLevel = Number(hit.extratags?.admin_level) || null;
  if ((hit.category ?? hit.class) !== 'boundary' || hit.type !== 'administrative') notes.push(`relation ${relation} is ${hit.category ?? hit.class}=${hit.type}, not an administrative boundary: check it is the municipality`);
  const [s, n, w, e] = hit.boundingbox.map(Number);
  const bounds = [[down(s), down(w)], [up(n), up(e)]];
  const c = [Number(hit.lat), Number(hit.lon)];
  notes.push(`OpenStreetMap boundary, from Nominatim: relation ${relation} "${osmName}" admin_level ${adminLevel ?? 'unknown'} (https://www.openstreetmap.org/relation/${relation})`);
  const km = boxKm(bounds).map(Math.round);
  const huge = Math.max(...km) > HUGE_KM;
  if (huge) notes.push(`the box is ${km[0]} by ${km[1]} km, too large for one city (far-off islands, or a whole region): pick a smaller boundary with --relation, or narrow bounds by hand`);

  let timezone = countryInfo(country).tz || null;
  if (!timezone) {
    try {
      const j = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${r3(c[0])}&longitude=${r3(c[1])}&timezone=auto&current=temperature_2m`);
      timezone = j.timezone || null;
      if (timezone) notes.push(`Time zone ${timezone} from Open-Meteo (timezone=auto)`);
    } catch (err) { notes.push(`time zone lookup failed (${err.message})`); }
  }

  const { places, from, problem } = await landmarks(relation, c, osmName);
  if (problem) notes.push(problem);
  notes.push(`Landmarks from OpenStreetMap, through ${from} (town hall, station, places with a Wikidata entry): ${places.map((p) => p.name).join(', ') || 'none found'}`);

  // Which level holds the region differs per country: every code the address has.
  const iso = Object.entries(hit.address || {}).filter(([k]) => k.startsWith('ISO3166-2')).map(([, v]) => v);
  return {
    profile: {
      name: name || osmName, center: [r3(c[0]), r3(c[1])], zoom: zoomFor(bounds), bounds, huge,
      osmArea: adminLevel ? { name: osmName, adminLevel, relation } : null,
      timezone, tryHere: places, iso, region: hit.address?.state || undefined,
    },
    notes,
  };
}

/** Well-known places in the city: from Overpass, or from Nominatim around the centre when that does not answer. */
async function landmarks(relation, center, city) {
  try {
    const lm = await overpass(`[out:json][timeout:90];rel(${relation});map_to_area->.a;(`
      + 'nwr["amenity"="townhall"]["name"](area.a);nwr["railway"="station"]["name"]["wikidata"](area.a);'
      + 'nwr["tourism"~"^(attraction|museum)$"]["name"]["wikidata"](area.a);nwr["historic"~"^(castle|monument|cathedral)$"]["name"]["wikidata"](area.a);'
      + 'nwr["leisure"="park"]["name"]["wikidata"](area.a););out tags center 2000;');
    const places = pickLandmarks(lm.elements, 5, center, city);
    if (places.length) return { places, from: 'Overpass' };
  } catch { /* busy or unreachable: ask Nominatim */ }
  const [lat, lon] = center;
  const box = [lon - 0.05, lat + 0.035, lon + 0.05, lat - 0.035].map(r3).join(','); // about 4 km each way
  const found = [];
  let problem;
  for (const [key, value] of [['amenity', 'townhall'], ['railway', 'station'], ['tourism', 'attraction'], ['tourism', 'museum'], ['leisure', 'park']]) {
    try {
      const r = await getJson(`${NOMINATIM}/search?${new URLSearchParams({ q: `[${key}=${value}]`, viewbox: box, bounded: '1', limit: '40', ...DETAILS })}`);
      found.push(...(r || []).map((x) => ({ lat: Number(x.lat), lon: Number(x.lon), tags: { ...x.extratags, [key]: value, name: x.namedetails?.name || x.name } })));
    } catch (err) { problem = `landmark lookup failed (${err.message})`; break; }
  }
  return { places: pickLandmarks(found, 5, center, city), from: 'Nominatim', problem };
}

const js = (v) => JSON.stringify(v).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,(?=\S)/g, ', ');
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

// The line of the template that lists the region packs.
const REGIONS_LINE = 'export const REGIONS = [];';

/**
 * The city file: cities/_template/city.js with section 1 (CITY) written from `p`. Every value that
 * is still unknown is a placeholder with a TODO(new-city) comment, which `npm run check-city`
 * reports until it is filled in.
 */
export function renderCityFile(template, p) {
  const T = (what) => ` // ${TODO_MARK}: ${what}`;
  const info = countryInfo(p.country);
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
    box ? `  bounds: ${js(box)},${p.huge ? T('this box is too large for one city: narrow it to the built-up area, and geocoder.viewbox with it') : ' // [[south, west], [north, east]] around the municipality'}` : `  bounds: [[0, 0], [1, 1]],${T('[[south, west], [north, east]] around the municipality')}`,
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
  // The region packs that cover the city (regions/): imported, and listed after CITY.
  const packs = p.regions || [];
  if (packs.length) {
    out = out.replace(/^((?:\/\/.*\n)+)/, `$1\n${packs.map((r) => `import * as ${importName(r.id)} from '../../regions/${r.id}.js';\n`).join('')}`);
    const without = packs.flatMap((r) => unsavedLayers(r, p.id));
    out = out.replace(REGIONS_LINE, `export const REGIONS = [${packs.map((r) => importName(r.id)).join(', ')}]; // everything of ${packs.map((r) => `regions/${r.id}.js`).join(' and ')}`
      + (without.length ? `\n// Layers of the region that draw a file saved per city, not made for this one yet. check-city says when to take one off.\nexport const WITHOUT = ${js(without)};` : ''));
  }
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
