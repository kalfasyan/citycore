// Checks one city folder (cities/<id>/) against everything the core expects, offline, and says
// how to fix each problem. Used by `npm run check-city -- <id>` (scripts/check-city.mjs) and by
// test/cities.test.js, which runs it for every city in the repository.
//
// Each issue is { level: 'error' | 'warn', where, problem, fix }.
//   error: the map, a script or a test will break, or a repository rule is broken. Must be fixed.
//   warn:  works, but something is missing or likely wrong. Fix it, or say why not in DATA.md.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CITY_PARTS, REGION_KEYS, resolveCity } from './city-parts.js';
import { HOUSING_PROVIDERS, housingProviderId } from '../js/housing.js';
import { STOP_WORD_LANGUAGES } from '../js/stopwords.js';

// Map grids lib/coords.js knows without a `def` (kept here so the check needs no proj4).
const BUILTIN_CRS = new Set([3857, 31370, 3812]);
const isUtm = (c) => (c >= 32601 && c <= 32660) || (c >= 32701 && c <= 32760) || (c >= 25828 && c <= 25838);
import { STRATUM_IDS, GLOBAL_PLACE_IDS, GLOBAL_OVERLAY_IDS, globalOverlaysFor, placesFor, BUSINESSES, ROUTES, GLOBAL_BASEMAPS } from '../js/config.js';
import { PROVIDERS } from '../js/transit.js';
import { countryInfo } from './countries.js';
import { inBox as boxHas } from './geo.js';
import { ALIAS_ID, reservedNames } from './city-pages.js';
import { unsavedLayers } from './regions.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CITIES = join(ROOT, 'cities');
export const TODO_MARK = 'TODO(new-city)';
const SOURCE_FIELDS = ['title', 'publisher', 'licence', 'url', 'via', 'note'];
const REQUIRED = ['id', 'name', 'country', 'region', 'center', 'zoom', 'bounds', 'osmArea', 'timezone', 'geocoder', 'languages', 'tryHere'];
const KNOWN_CITY_KEYS = new Set([...REQUIRED, 'maxBounds', 'weatherFallback', 'worldcover', 'surpriseBounds', 'aliases', 'formerIds', 'surprise', 'searchRadius', 'snapshotMaxDays', 'crs', 'welcomeLayers', 'stopWords', 'past']);
const SNAPSHOT_LAYERS = ['boundary', 'places', 'routes', ...BUSINESSES.map((b) => b.id), 'graph', 'access'];

/** City folders that hold a city.js, sorted. `_template` is included only when asked. */
export function listCities({ template = false, citiesDir = CITIES } = {}) {
  return readdirSync(citiesDir).filter((d) => (template || !d.startsWith('_')) && existsSync(join(citiesDir, d, 'city.js'))).sort();
}

/** Where a city's data notes live: next to its city file. */
const dataNotesPath = (id, citiesDir = CITIES) => join(citiesDir, id, 'DATA.md');

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isLatLon = (p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
const isBox = (b) => Array.isArray(b) && b.length === 2 && isLatLon(b[0]) && isLatLon(b[1]);
const inBox = ([lat, lon], bounds) => boxHas(lat, lon, bounds);
const boxInBox = ([[s, w], [n, e]], outer) => inBox([s, w], outer) && inBox([n, e], outer);

// `citiesDir` lets tests check a city kept outside the repository.
export async function validateCity(id, { now = Date.now(), citiesDir = CITIES } = {}) {
  const issues = [];
  const add = (level, where, problem, fix) => issues.push({ level, where, problem, fix });
  const err = (...a) => add('error', ...a);
  const warn = (...a) => add('warn', ...a);
  const dir = join(citiesDir, id);
  const file = join(dir, 'city.js');
  const rel = `cities/${id}/city.js`;
  const result = { id, file: rel, issues };

  if (!existsSync(file)) {
    err(rel, 'the file does not exist', `create it: npm run new-city -- ${id} --name "<Name>" --country <CC>`);
    return result;
  }
  let mod;
  try { mod = await import(`${pathToFileURL(file).href}?check=${now}`); } catch (e) {
    err(rel, `the file does not load: ${e.message}`, 'fix the syntax error (run `node --check ' + rel + '`), or a missing import such as a feeds/ file');
    return result;
  }

  // ---- leftovers from the scaffold ----
  const text = readFileSync(file, 'utf8');
  text.split('\n').forEach((line, i) => {
    if (line.includes(TODO_MARK)) err(`${rel}:${i + 1}`, `unfinished: ${line.trim().slice(0, 140)}`, `look the value up as the comment says, set it, and delete the ${TODO_MARK} comment`);
  });

  // ---- exports ----
  for (const k of Object.keys(mod)) {
    if (k === k.toUpperCase() && /^[A-Z_]+$/.test(k) && !CITY_PARTS.includes(k) && !REGION_KEYS.includes(k)) warn(`${rel}: export ${k}`, 'the core does not read this export', `remove it, or use one of: ${[...CITY_PARTS, ...REGION_KEYS].join(', ')}`);
  }
  if (!('CITY' in mod)) err(`${rel}: CITY`, 'missing export CITY', 'copy section 1 of cities/_template/city.js');

  // ---- region packs ----
  const regions = Array.isArray(mod.REGIONS) ? mod.REGIONS : [];
  if (mod.REGIONS != null && (!Array.isArray(mod.REGIONS) || regions.some((r) => !r?.REGION?.id))) err('REGIONS', 'is not a list of region packs', "import * as england from '../../regions/gb-england.js'; export const REGIONS = [england];");
  for (const { REGION: r } of regions) if (r && mod.CITY && r.country !== mod.CITY.country) err(`REGIONS ${r.id}`, `is for ${r.country}, the city is in ${mod.CITY.country}`, 'remove it: its layers stop at the border');
  if (mod.WITHOUT != null) {
    const ids = new Set(regions.flatMap((r) => [...(r?.OVERLAYS || []), ...(r?.BASEMAPS || [])]).map((x) => x.id));
    if (!Array.isArray(mod.WITHOUT)) err('WITHOUT', 'is not a list', "layer ids of the region to leave out, e.g. ['buildingage']");
    else for (const w of mod.WITHOUT) if (!ids.has(w)) err(`WITHOUT ${w}`, 'is not a layer or base map of the city\'s regions', 'fix the id, or remove it');
    // Left out only because the saved file was missing: it is here now.
    for (const { REGION: r } of regions.filter((x) => x?.REGION?.saved)) {
      const missing = unsavedLayers(r, id);
      for (const w of [mod.WITHOUT].flat()) if (r.saved[w] && !missing.includes(w)) warn(`WITHOUT ${w}`, `${r.saved[w].replaceAll('{id}', id)} exists now, so the layer can be shown`, `remove '${w}' from WITHOUT`);
    }
  }
  // From here on: the city as the map sees it, its regions and the shared names included.
  const own = mod;
  mod = resolveCity(mod);
  const C = mod.CITY;
  if (!C || typeof C !== 'object') { err(`${rel}: CITY`, 'CITY is not an object', 'copy section 1 of cities/_template/city.js'); return result; }
  result.name = C.name;

  // ---- CITY ----
  const W = (k) => `CITY.${k}`;
  for (const k of REQUIRED) if (C[k] == null || C[k] === '') err(W(k), 'missing', 'see the comment next to it in cities/_template/city.js');
  for (const k of Object.keys(C)) if (!KNOWN_CITY_KEYS.has(k)) warn(W(k), 'unknown key, nothing reads it (typo?)', `known keys: ${[...KNOWN_CITY_KEYS].join(', ')}`);
  if (id !== '_template' && C.id !== id) err(W('id'), `is "${C.id}" but the folder is cities/${id}/`, `set id: '${id}' (the id and the folder name must match)`);
  if (typeof C.id === 'string' && !/^[a-z0-9][a-z0-9-]*$/.test(C.id)) err(W('id'), `"${C.id}" has characters other than a-z, 0-9 and -`, 'use lowercase letters, digits and dashes');
  if (C.aliases != null) {
    const at = W('aliases');
    if (!Array.isArray(C.aliases)) err(at, 'is not a list', "a list of other names in lowercase id form, e.g. ['antwerpen', 'anvers']");
    else {
      const others = {}; // every other city's id -> its aliases
      for (const other of listCities({ template: false, citiesDir })) {
        if (other === id) continue;
        try { others[other] = (await import(pathToFileURL(join(citiesDir, other, 'city.js')).href)).CITY?.aliases; } catch { others[other] = []; }
      }
      const reserved = reservedNames(ROOT);
      const seen = new Set();
      for (const a of C.aliases) {
        const hint = 'remove it, or pick another name';
        if (typeof a !== 'string' || !ALIAS_ID.test(a)) err(at, `${JSON.stringify(a)} is not a lowercase id`, 'use lowercase letters, digits and dashes, like a city id (no spaces, accents or capitals): "são" becomes "sao"');
        else if (a === C.id || a === id) err(at, `"${a}" is the city's own id`, 'remove it: the id already opens the city');
        else if (seen.has(a)) err(at, `"${a}" is listed twice`, 'remove the duplicate');
        else if (Object.hasOwn(others, a)) err(at, `"${a}" is the id of another city (cities/${a}/)`, hint);
        else if (Object.entries(others).some(([o, list]) => Array.isArray(list) && list.includes(a))) err(at, `"${a}" is already an alias of ${Object.entries(others).find(([, list]) => Array.isArray(list) && list.includes(a))[0]}`, hint);
        else if (reserved.has(a)) err(at, `"${a}" is the name of a file or folder at the top of the repository, and the alias's page <site>/${a}/ would clash with it`, hint);
        seen.add(a);
      }
    }
  }
  if (C.formerIds != null) {
    const at = W('formerIds');
    if (!Array.isArray(C.formerIds)) err(at, 'is not a list', "a list of the ids the city had before a rename, e.g. ['gent']");
    else {
      for (const f of C.formerIds) {
        if (typeof f !== 'string' || !ALIAS_ID.test(f)) err(at, `${JSON.stringify(f)} is not a lowercase id`, 'use the old folder name exactly as it was');
        else if (f === C.id || f === id) err(at, `"${f}" is the city's own id`, 'remove it: only ids the city no longer has belong here');
        else if (listCities({ template: false, citiesDir }).includes(f)) err(at, `"${f}" is the id of another city (cities/${f}/)`, 'remove it: two cities would share saved routes and reports');
        else if (!(C.aliases || []).includes(f)) warn(at, `"${f}" is not also in CITY.aliases, so old links (?city=${f}, <site>/${f}/) stop working`, `add '${f}' to CITY.aliases`);
      }
    }
  }
  if (C.country != null && !/^[A-Z]{2}$/.test(C.country)) err(W('country'), `"${C.country}" is not an ISO 3166-1 alpha-2 code`, 'two capital letters, e.g. NL, PT, US');
  if (C.zoom != null && !(Number.isInteger(C.zoom) && C.zoom >= 9 && C.zoom <= 17)) err(W('zoom'), `${C.zoom} is not a whole number from 9 to 17`, 'use 12 for a big city, 13 for most, 14 for a small town');
  const boxOk = isBox(C.bounds) && C.bounds[0][0] < C.bounds[1][0] && C.bounds[0][1] < C.bounds[1][1];
  if (C.bounds != null && !boxOk) err(W('bounds'), `${JSON.stringify(C.bounds)} is not [[south, west], [north, east]] with south < north and west < east`, 'swap the corners or the lat/lon order; lat comes first');
  if (boxOk) {
    const [[s, w], [n, e]] = C.bounds;
    if (n - s > 1.5 || e - w > 2.5) warn(W('bounds'), `the box is ${(n - s).toFixed(2)}° x ${(e - w).toFixed(2)}°, very large for a city`, 'draw it just around the municipality: city-wide OpenStreetMap queries get slow');
    if (n - s < 0.01 || e - w < 0.01) err(W('bounds'), 'the box is smaller than about 1 km', 'draw it around the whole municipality');
  }
  if (C.center != null && !isLatLon(C.center)) err(W('center'), `${JSON.stringify(C.center)} is not [lat, lon]`, 'e.g. [52.0907, 5.1214]');
  else if (boxOk && C.center && !inBox(C.center, C.bounds)) err(W('center'), 'lies outside CITY.bounds', 'check for swapped lat/lon in center or bounds');
  for (const k of ['maxBounds', 'surpriseBounds']) {
    if (C[k] == null) continue;
    if (!isBox(C[k])) err(W(k), 'is not [[south, west], [north, east]]', 'same shape as CITY.bounds');
    else if (k === 'maxBounds' && boxOk && !boxInBox(C.bounds, C[k])) err(W(k), 'does not contain CITY.bounds', 'make it larger than bounds, or remove it');
    else if (k === 'surpriseBounds' && boxOk && !boxInBox(C[k], C.bounds)) err(W(k), 'is not inside CITY.bounds', 'make it a box in the middle of town, or remove it');
  }
  if (C.osmArea != null) {
    const { name, adminLevel, relation } = C.osmArea;
    if (!name || typeof name !== 'string') err(W('osmArea.name'), 'missing', 'the exact `name` tag of the boundary relation on openstreetmap.org');
    if (!Number.isInteger(adminLevel) || adminLevel < 2 || adminLevel > 11) err(W('osmArea.adminLevel'), `${adminLevel} is not a whole number 2-11`, 'the `admin_level` tag of the boundary relation (8 for most European municipalities)');
    if (relation != null && !(Number.isInteger(relation) && relation > 0)) err(W('osmArea.relation'), `${relation} is not an OSM relation id`, 'the number in https://www.openstreetmap.org/relation/<id>');
    if (relation == null && id !== '_template') warn(W('osmArea.relation'), 'not set; the boundary is found by name + admin_level, which can match several places', 'add relation: <id> (npm run new-city fills it in; or the number from openstreetmap.org/relation/<id>)');
    const also = C.osmArea.also;
    if (also != null && !Array.isArray(also)) err(W('osmArea.also'), 'is not a list', 'a list of { name, adminLevel, relation? }, one per extra boundary the city covers');
    for (const [i, a] of (Array.isArray(also) ? also : []).entries()) {
      const at = `${W('osmArea.also')}[${i}]`;
      if (!a || typeof a.name !== 'string' || !a.name) err(at, 'has no name', 'the exact `name` tag of the boundary relation on openstreetmap.org');
      if (!Number.isInteger(a?.adminLevel) || a.adminLevel < 2 || a.adminLevel > 11) err(at, `adminLevel ${a?.adminLevel} is not a whole number 2-11`, 'the `admin_level` tag of the boundary relation on openstreetmap.org (a section of a municipality is often one level below it)');
      if (a?.relation != null && !(Number.isInteger(a.relation) && a.relation > 0)) err(at, `${a.relation} is not an OSM relation id`, 'the number in https://www.openstreetmap.org/relation/<id>');
    }
  }
  if (C.timezone != null) {
    try { new Intl.DateTimeFormat('en', { timeZone: C.timezone }); } catch { err(W('timezone'), `"${C.timezone}" is not an IANA time zone`, 'e.g. Europe/Lisbon (see en.wikipedia.org/wiki/List_of_tz_database_time_zones)'); }
  }
  if (C.geocoder != null) {
    const { countrycodes, viewbox } = C.geocoder;
    if (!countrycodes || !/^[a-z]{2}(,[a-z]{2})*$/.test(countrycodes)) err(W('geocoder.countrycodes'), `"${countrycodes}" is not lowercase ISO codes`, `e.g. '${(C.country || 'nl').toLowerCase()}'`);
    else if (C.country && !countrycodes.split(',').includes(C.country.toLowerCase())) warn(W('geocoder.countrycodes'), `does not include the city's country ${C.country}`, `add '${C.country.toLowerCase()}'`);
    if (!Array.isArray(viewbox) || viewbox.length !== 4 || !viewbox.every(isNum)) err(W('geocoder.viewbox'), 'is not [west, north, east, south]', 'the same box as CITY.bounds, in the order west, north, east, south');
    else if (boxOk) {
      const [[s, w], [n, e]] = C.bounds;
      const [vw, vn, ve, vs] = viewbox;
      if (!(vw < ve && vs < vn)) err(W('geocoder.viewbox'), `${JSON.stringify(viewbox)} is not in the order [west, north, east, south]`, `use [${w}, ${n}, ${e}, ${s}] (from CITY.bounds)`);
      else if (Math.abs(vw - w) > 0.2 || Math.abs(vn - n) > 0.2 || Math.abs(ve - e) > 0.2 || Math.abs(vs - s) > 0.2) warn(W('geocoder.viewbox'), 'differs a lot from CITY.bounds', `use [${w}, ${n}, ${e}, ${s}]`);
    }
  }
  if (C.languages != null) {
    // English is the fallback for any text a locale lacks, so it is always offered; the first language is the default.
    if (!Array.isArray(C.languages) || !C.languages.length || !C.languages.includes('en')) err(W('languages'), 'must be a list that includes \'en\'', "e.g. ['en', 'pt'], or ['pt', 'en'] to open in Portuguese");
    else for (const code of C.languages) {
      if (!existsSync(join(ROOT, 'locales', `${code}.json`))) err(W('languages'), `locales/${code}.json does not exist`, `cp locales/en.json locales/${code}.json, translate the values (keep keys and {placeholders}), run node scripts/i18n-check.mjs`);
    }
  }
  // Little words the search box ignores (js/stopwords.js): built in for some languages, else the city's own.
  const stop = C.stopWords;
  const words = (v) => typeof v === 'string' || (Array.isArray(v) && v.every((x) => typeof x === 'string'));
  if (stop != null && (typeof stop !== 'object' || Array.isArray(stop))) err(W('stopWords'), 'is not an object of { language: { search, name } }', "e.g. { hu: { search: 'a az egy hol van', name: 'a az es kft' } }");
  else if (stop) for (const [lc, v] of Object.entries(stop)) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some((k) => k !== 'search' && k !== 'name') || Object.values(v).some((x) => !words(x))) err(`${W('stopWords')}.${lc}`, 'is not { search, name }, each a string of words or a list', "e.g. { search: 'a az egy hol van', name: 'a az es kft' }");
    else if (!C.languages?.includes(lc)) warn(`${W('stopWords')}.${lc}`, `'${lc}' is not in CITY.languages, so these words are never used`, `add '${lc}' to CITY.languages, or drop them`);
  }
  for (const lc of Array.isArray(C.languages) ? C.languages : []) {
    if (!STOP_WORD_LANGUAGES.includes(lc) && !stop?.[lc]?.search) warn(W('languages'), `the search box has no little words to ignore in '${lc}' ("where is the nearest ..."), so searches typed in it match worse`, `add CITY.stopWords.${lc} = { search: '...', name: '...' } (articles, "where", "near"; legal forms such as Ltd for name), see js/stopwords.js`);
  }
  const local = countryInfo(C.country).lang;
  if (local.length && id !== '_template' && !local.some((c) => C.languages?.includes(c))) warn(W('languages'), `no local language is offered (${C.country}: ${local.join(' or ')})`, `cp locales/en.json locales/${local[0]}.json, translate it, then add '${local[0]}' to CITY.languages (AGENTS.md step 6)`);
  if (C.tryHere != null) {
    if (!Array.isArray(C.tryHere) || C.tryHere.length < 1) err(W('tryHere'), 'must be a list of { name, lat, lon }', 'add 3 to 5 landmarks');
    else {
      if (C.tryHere.length < 3 || C.tryHere.length > 5) warn(W('tryHere'), `has ${C.tryHere.length} places`, 'use 3 to 5 well-known spots');
      C.tryHere.forEach((p, i) => {
        if (!p?.name || !isNum(p?.lat) || !isNum(p?.lon)) err(`${W('tryHere')}[${i}]`, 'needs name, lat and lon', "e.g. { name: '⛪ Cathedral', lat: 41.1428, lon: -8.6111 }");
        else if (boxOk && !inBox([p.lat, p.lon], C.bounds)) err(`${W('tryHere')}[${i}] ${p.name}`, 'lies outside CITY.bounds', 'check the coordinates (lat first) or widen bounds');
      });
    }
  }
  if (C.worldcover != null) {
    const { file: f, bounds: b } = C.worldcover;
    if (!f || !existsSync(join(ROOT, f))) err(W('worldcover.file'), `${f} does not exist`, boxOk ? `make it: ${worldcoverCommand(C)}  (or remove CITY.worldcover to skip land cover)` : 'remove CITY.worldcover, or make the file with scripts/clip-worldcover.py');
    if (!isBox(b)) err(W('worldcover.bounds'), 'is not [[south, west], [north, east]]', 'the box the file was cut to (printed by scripts/clip-worldcover.py)');
    else if (boxOk && !boxInBox(C.bounds, b)) err(W('worldcover.bounds'), 'does not cover CITY.bounds', `cut a larger copy: ${worldcoverCommand(C)}`);
  }
  if (C.snapshotMaxDays != null && !(isNum(C.snapshotMaxDays) && C.snapshotMaxDays > 0)) err(W('snapshotMaxDays'), 'must be a positive number of days', 'leave it out for the default 30');
  if (C.crs != null && !Array.isArray(C.crs)) err(W('crs'), 'is not a list', "[{ id: 'rd', epsg: 28992, def: '+proj=...' }]: the map grids people give x/y in");
  for (const [i, c] of (Array.isArray(C.crs) ? C.crs : []).entries()) {
    const at = `${W('crs')}[${i}]`;
    if (!c?.id || !/^[a-z][a-z0-9]*$/.test(c.id)) err(at, `id "${c?.id}" is not a lowercase word`, "a short name for the output key, e.g. 'lambert72' or 'rd'");
    if (c?.epsg != null && !Number.isInteger(c.epsg)) err(at, `epsg ${c.epsg} is not a number`, 'the EPSG code, e.g. 28992');
    if (!c?.def && !BUILTIN_CRS.has(c?.epsg) && !isUtm(c?.epsg)) err(at, `EPSG:${c?.epsg} is not built into lib/coords.js`, `add def: the proj4 definition from https://epsg.io/${c?.epsg ?? '<code>'}.proj4`);
    if (c?.def && !/^\+proj=/.test(c.def)) err(at, 'def is not a proj4 definition', 'it starts with "+proj=" (copy it from epsg.io/<code>.proj4)');
  }

  // ---- SOURCES ----
  const sources = mod.SOURCES || {};
  const known = new Set(['osm', 'worldcover', 'sentinel2', 'openmeteo', 'valhalla', 'transitous', 'rainviewer', ...Object.keys(sources)]);
  for (const [sid, s] of Object.entries(sources)) {
    const missing = SOURCE_FIELDS.filter((f) => !s?.[f]);
    if (missing.length) err(`SOURCES.${sid}`, `missing ${missing.join(', ')}`, 'every source needs title, publisher, licence, url, via and note (rule 4 in AGENTS.md)');
    if (s?.url && !/^https?:\/\//.test(s.url)) err(`SOURCES.${sid}.url`, `"${s.url}" is not a web address`, 'link the publisher\'s page that states the licence');
  }

  // ---- OVERLAYS ----
  const overlays = Array.isArray(mod.OVERLAYS) ? mod.OVERLAYS : [];
  if (mod.OVERLAYS != null && !Array.isArray(mod.OVERLAYS)) err('OVERLAYS', 'must be a list', 'export const OVERLAYS = [];');
  const seen = new Set(GLOBAL_OVERLAY_IDS);
  for (const o of overlays) {
    const at = `OVERLAYS ${o?.id || '(no id)'}`;
    if (!o?.id) { err(at, 'has no id', 'add a short unique id, e.g. \'flood\''); continue; }
    if (seen.has(o.id)) err(at, 'id is used twice (or by a global layer)', 'pick another id');
    seen.add(o.id);
    if (!STRATUM_IDS.includes(o.group) || o.group === 'nearby' || o.group === 'home') err(`${at}.group`, `"${o.group}" is not a stratum for layers`, `one of: ${STRATUM_IDS.filter((g) => g !== 'nearby' && g !== 'home').join(', ')}`);
    if (!known.has(o.source)) err(`${at}.source`, `"${o.source}" is not in SOURCES`, 'add the publisher to SOURCES, or fix the id');
    if (!o.name) err(`${at}.name`, 'missing', 'a plain-words name, e.g. \'Flood-prone areas\'');
    if (!o.explain) err(`${at}.explain`, 'missing', 'one plain sentence for citizens on what the colours mean (rule 6)');
    if (o.kind === 'wms') {
      if (!/^https:\/\//.test(o.url || '')) err(`${at}.url`, `"${o.url}" is not an https WMS address`, 'the service URL without ?SERVICE=WMS...; https is needed on GitHub Pages');
      if (!o.layer && !o.match) err(`${at}.layer`, 'missing', 'the exact layer <Name> from GetCapabilities');
    } else if (o.kind === 'areas' && typeof o.loadAreas === 'function') {
      // areas asked live from a service: nothing saved to check
    } else if (o.kind === 'areas' && o.areasUrl) {
      if (typeof o.toAreas !== 'function') err(`${at}.toAreas`, 'missing', 'a function that turns the file at areasUrl into { label, color, polygons } areas');
      if (!existsSync(join(ROOT, o.areasUrl))) warn(`${at}.areasUrl`, `${o.areasUrl} does not exist yet`, 'the layer says "not saved yet" until the script that writes it has run');
    } else if (o.kind === 'areas') {
      if (!Array.isArray(o.areas)) err(`${at}.areas`, 'missing', 'the list of areas to draw, from a FEEDS file of kind \'kml-areas\'');
      else for (const [j, a] of o.areas.entries()) {
        if (!a.label || !/^#[0-9a-f]{6}$/i.test(a.color || '') || !a.polygons?.length) err(`${at}.areas[${j}]`, 'needs { label, color (#rrggbb), polygons }', 'see the parking zones in cities/leuven/city.js');
      }
    } else if (o.kind === 'buildings') {
      // Footprints coloured by height, from the city's saved copy (js/buildings-layer.js).
      if (!existsSync(join(ROOT, 'data', 'buildings', id, 'index.json'))) err(`${at}.kind`, `data/buildings/${id}/index.json does not exist`, `save the buildings first: see the top of scripts/fetch-buildings.py (or drop this layer)`);
    } else if (o.kind && !['wms', 'wmts', 'tiles', 'rainviewer', 'worldcover', 'sentinel'].includes(o.kind)) warn(`${at}.kind`, `"${o.kind}" is unusual`, 'city layers are normally kind: \'wms\'');
    if (o.opacity != null && !(o.opacity > 0 && o.opacity <= 1)) err(`${at}.opacity`, `${o.opacity} is not between 0 and 1`, 'e.g. 0.6');
    if (o.legend != null) {
      const lg = o.legend;
      const itemsOk = (xs) => xs == null || (Array.isArray(xs) && xs.every((it) => it && typeof it.label === 'string' && (it.kind || typeof it.c === 'string')));
      if (typeof lg !== 'object' || Array.isArray(lg)) err(`${at}.legend`, 'is not an object', '{ lead, items: [{ c: \'#rrggbb\', label }], note } (see the legend comment in cities/_template/city.js)');
      else if (!itemsOk(lg.items) || !itemsOk(lg.shapes)) err(`${at}.legend.items`, 'each item needs a label and a colour c (or a kind)', "{ c: '#rrggbb', label: 'Housing' }");
      else if (lg.ramp && !(Array.isArray(lg.ramp.colors) && Array.isArray(lg.ramp.ticks))) err(`${at}.legend.ramp`, 'needs colors and ticks lists', "{ colors: ['#c4f976', '#dea515'], ticks: ['15 m', '100 m'] }");
      else if (!lg.lead && !lg.items && !lg.ramp && !lg.image) warn(`${at}.legend`, 'has no lead, items or ramp, so the map key shows nothing for it', 'add the classes from the publisher\'s own legend, or drop legend');
    }
  }
  if (C.welcomeLayers != null) {
    if (!Array.isArray(C.welcomeLayers)) err(W('welcomeLayers'), 'must be a list of layer ids', "e.g. ['noise', 'soil', 'heritage']");
    else for (const id of C.welcomeLayers) if (!seen.has(id)) err(`${W('welcomeLayers')} ${id}`, 'is not a layer id', 'use the id of one of OVERLAYS, or remove it');
  }

  for (const b of mod.BASEMAPS || []) if (!known.has(b.source)) err(`BASEMAPS ${b.id}`, `source "${b.source}" is not in SOURCES`, 'add the publisher to SOURCES');

  // ---- PLACE_EXTRAS ----
  const extras = mod.PLACE_EXTRAS || {};
  const placeIds = new Set(GLOBAL_PLACE_IDS);
  for (const p of extras.add || []) {
    const at = `PLACE_EXTRAS.add ${p?.id || '(no id)'}`;
    if (!p?.id) { err(at, 'has no id', 'add a short unique id'); continue; }
    if (placeIds.has(p.id)) err(at, 'id is already a place kind', 'pick another id, or use PLACE_EXTRAS.patch to change the existing kind');
    if (p.after && !placeIds.has(p.after)) err(`${at}.after`, `"${p.after}" is not a place kind`, `one of: ${[...placeIds].join(', ')}`);
    placeIds.add(p.id);
    if (!p.points && !p.tag) err(at, 'has neither points nor an OSM tag', 'give points: [{ name, lat, lon, tags }] with a source, or tag: \'key=value\'');
    if (p.points && !known.has(p.source)) err(`${at}.source`, `"${p.source}" is not in SOURCES`, 'places kept by hand must name their source (rule 4)');
    if (Array.isArray(p.points) && boxOk) {
      const out = p.points.filter((q) => !inBox([q.lat, q.lon], C.maxBounds || C.bounds)).length;
      if (out) warn(`${at}.points`, `${out} of ${p.points.length} points lie outside the city box`, 'check for swapped lat/lon');
    }
  }
  for (const [pid, patch] of Object.entries(extras.patch || {})) {
    if (!placeIds.has(pid)) err(`PLACE_EXTRAS.patch.${pid}`, 'is not a place kind', `one of: ${[...placeIds].join(', ')}`);
    if (patch?.points && !known.has(patch.source)) err(`PLACE_EXTRAS.patch.${pid}.source`, `"${patch.source}" is not in SOURCES`, 'points from a city feed need a source');
    if (patch?.extraPoints && !known.has(patch.source)) err(`PLACE_EXTRAS.patch.${pid}.source`, `"${patch.source}" is not in SOURCES`, 'places kept by hand must name their source (rule 4)');
    if (Array.isArray(patch?.extraPoints) && boxOk) {
      const out = patch.extraPoints.filter((q) => !inBox([q.lat, q.lon], C.maxBounds || C.bounds)).length;
      if (out) warn(`PLACE_EXTRAS.patch.${pid}.extraPoints`, `${out} of ${patch.extraPoints.length} points lie outside the city box`, 'check for swapped lat/lon');
    }
  }

  // ---- TRANSLATIONS ----
  // The names this city gives its layers, base maps and place kinds (js/i18n.js tn()) fall back to
  // English when a language in CITY.languages has no entry, so say which names are missing.
  const tr = mod.TRANSLATIONS;
  // Names shown on the map: everything this city defines, plus the global layers, base maps,
  // place kinds and routes every city gets (js/config.js).
  const cityNames = [...new Set([
    ...overlays.map((o) => o?.name),
    ...(mod.BASEMAPS || []).map((b) => b?.name),
    ...(Array.isArray(C.past) ? C.past : []).map((m) => m?.name),
    ...(extras.add || []).map((p) => p?.name),
    ...Object.values(extras.patch || {}).map((p) => p?.name),
  ].filter((n) => typeof n === 'string' && n))].sort();
  const shownNames = new Set([
    ...cityNames,
    // The place kinds of the city being checked, not of the city this process loaded.
    ...placesFor(extras).map((p) => p.name),
    // The shared overlays of the city being checked, not of the city this process loaded.
    ...globalOverlaysFor(C, mod.TRANSIT).map((o) => o.name),
    ...ROUTES.map((r) => r.name),
    ...GLOBAL_BASEMAPS.map((b) => b.name),
  ]);
  if (tr != null && (typeof tr !== 'object' || Array.isArray(tr))) err('TRANSLATIONS', 'is not an object of { language: { name: translation } }', 'see cities/leuven/city.js');
  else {
    for (const [lc, table] of Object.entries(tr || {})) {
      if (!C.languages?.includes(lc)) warn(`TRANSLATIONS.${lc}`, `'${lc}' is not in CITY.languages, so no visitor sees it`, `add '${lc}' to CITY.languages, or drop these translations`);
      else if (!table || typeof table !== 'object' || Array.isArray(table)) err(`TRANSLATIONS.${lc}`, 'is not an object of { name: translation }', 'see cities/leuven/city.js');
      // Only the city's own lines: a region or the shared list may name what this city leaves out.
      else for (const n of Object.keys(own.TRANSLATIONS?.[lc] || {})) if (!shownNames.has(n)) warn(`TRANSLATIONS.${lc}`, `"${n}" is not a name on this map`, 'use the exact English name of a layer, base map or place kind, or drop the line');
    }
    for (const lc of (C.languages || []).filter((l) => l !== 'en')) {
      const shared = [...shownNames].filter((n) => !cityNames.includes(n) && n !== 'OpenStreetMap' && !tr?.[lc]?.[n]);
      if (shared.length) warn('TRANSLATIONS', `${shared.length} name(s) every city shows have no '${lc}' translation`, `add them to '${lc}' in lib/global-names.js, once for every city: ${shared.slice(0, 3).join(' | ')}${shared.length > 3 ? ` | +${shared.length - 3} more` : ''}`);
      const missing = cityNames.filter((n) => !tr?.[lc]?.[n]);
      if (missing.length) warn('TRANSLATIONS', `${missing.length} name(s) have no '${lc}' translation and stay in English on the map`, `add them to TRANSLATIONS.${lc} in cities/${id}/city.js: ${missing.slice(0, 3).join(' | ')}${missing.length > 3 ? ` | +${missing.length - 3} more` : ''}`);
    }
  }

  // ---- SEARCH_WORDS ----
  const sw = mod.SEARCH_WORDS;
  if (sw != null && (typeof sw !== 'object' || Array.isArray(sw))) err('SEARCH_WORDS', 'is not an object of { kind id: [words] }', "{ hospital: ['a local name'] } (see section 9 of cities/_template/city.js)");
  else for (const [k, ws] of Object.entries(sw || {})) {
    if (!Array.isArray(ws) || !ws.every((w) => typeof w === 'string' && w.trim())) err(`SEARCH_WORDS.${k}`, 'is not a list of words', `${k}: ['a local name']`);
  }

  // ---- FEEDS, TRANSIT, HOUSING, GLOSSARY, LOOKUP, HOSTS ----
  for (const f of mod.FEEDS || []) {
    const geojson = f.kind === 'geojson-areas'; // read by a script, never by the visitor's browser: http is fine
    if (!f.id || !['kml', 'kml-areas', 'geojson-areas'].includes(f.kind) || !(geojson ? /^https?:\/\// : /^https:\/\//).test(f.url || '') || !f.file) err(`FEEDS ${f.id || '(no id)'}`, 'needs { id, kind: \'kml\', \'kml-areas\' or \'geojson-areas\', url (https; http too for geojson-areas), file }', 'see the FEEDS comment in cities/_template/city.js');
    else if (geojson && !f.file.endsWith('.json')) err(`FEEDS ${f.id}.file`, `${f.file} is not a .json file`, `cities/${id}/feeds/${f.id}.json`);
    else if (!existsSync(join(ROOT, f.file))) {
      if (geojson) warn(`FEEDS ${f.id}.file`, `${f.file} does not exist yet`, `CITYCORE_CITY=${id} node scripts/fetch-feeds.mjs ${f.id} (or wait for the weekly refresh)`);
      else err(`FEEDS ${f.id}.file`, `${f.file} does not exist`, `create it as \`export default { fetched: '', url: '', ${f.kind === 'kml-areas' ? 'areas' : 'placemarks'}: [] };\` then run CITYCORE_CITY=${id} node scripts/fetch-feeds.mjs ${f.id}`);
    }
  }
  const providers = mod.TRANSIT?.providers;
  if (mod.TRANSIT != null && !Array.isArray(providers)) err('TRANSIT.providers', 'must be a list', "['transitous'] (or [] to hide the card)");
  for (const p of providers || []) if (!PROVIDERS[p]) err('TRANSIT.providers', `"${p}" is not a provider in js/transit.js`, `one of: ${Object.keys(PROVIDERS).join(', ')}`);
  if (Array.isArray(providers) && providers.includes('irail') && C.country !== 'BE') warn('TRANSIT.providers', 'irail only covers Belgian trains', "remove 'irail' outside Belgium");
  const trains = mod.TRANSIT?.trains;
  if (trains != null && !Array.isArray(trains)) err('TRANSIT.trains', 'must be a list', "['transitous'] (Belgian cities: ['irail', 'transitous'])");
  for (const p of trains || []) if (!PROVIDERS[p]) err('TRANSIT.trains', `"${p}" is not a provider in js/transit.js`, `one of: ${Object.keys(PROVIDERS).join(', ')}`);
  if (Array.isArray(trains) && trains.includes('irail') && C.country !== 'BE') warn('TRANSIT.trains', 'irail only covers Belgian trains', "remove 'irail' outside Belgium");
  if (mod.HOUSING) {
    const pid = housingProviderId(mod.HOUSING);
    const hp = HOUSING_PROVIDERS[pid];
    const forCountry = Object.entries(HOUSING_PROVIDERS).filter(([, p]) => p.countries.includes(C.country)).map(([k]) => k);
    if (!hp) err('HOUSING.provider', `"${pid}" is not a home price provider in js/housing.js`, `one of: ${Object.keys(HOUSING_PROVIDERS).join(', ')}; or set HOUSING = null`);
    else if (!hp.countries.includes(C.country)) {
      err('HOUSING', `${hp.name} only covers ${hp.countries.join(', ')}, and the core has ${forCountry.length ? `only ${forCountry.join(', ')}` : 'no home price provider'} for ${C.country}`,
        forCountry.length ? `set provider: '${forCountry[0]}'` : 'set HOUSING = null; another country needs a provider in js/housing.js first (AGENTS.md, "Out of scope")');
    } else {
      const H = mod.HOUSING;
      for (const k of ['prices', 'areas']) {
        if (typeof H[k] !== 'string' || !H[k]) err(`HOUSING.${k}`, 'missing', `the file the map reads, e.g. '${k === 'prices' ? `data/housing/${id}.json` : `data/housing/${id}-areas.geojson`}'`);
        else if (!existsSync(join(ROOT, H[k]))) warn(`HOUSING.${k}`, `${H[k]} does not exist`, `run CITYCORE_CITY=${id} node ${hp.script}, or set HOUSING = null`);
      }
      const types = Object.entries(H.types || {});
      if (!types.length) err('HOUSING.types', 'missing', '{ houses: { short, name, icon, url } }: one entry per property type the provider publishes');
      for (const [k, t] of types) if (!t?.short || !/^https:\/\//.test(t?.url || '')) err(`HOUSING.types.${k}`, 'needs short (a label) and url (https, where the figure can be checked)', "{ short: 'Apartment', icon: '🏢', url: 'https://...' }");
      if (!Array.isArray(H.colors) || H.colors.length !== 2) err('HOUSING.colors', 'needs two colours, cheapest and dearest', "['#fef3c7', '#be123c']");
      for (const c of H.compare || []) if (!c?.label || !c?.area) err('HOUSING.compare', 'each entry needs a label and an area name from the prices file', "{ label: 'Region', area: '<its name in the prices file>' }");
      for (const k of ['rent', 'safety']) {
        const c = H[k];
        if (c == null) continue;
        if (!c.source || !known.has(c.source)) err(`HOUSING.${k}.source`, `"${c.source}" is not in SOURCES`, 'add the publisher to SOURCES, or set this card to null');
        if (!Array.isArray(c.text) || !c.text.length) err(`HOUSING.${k}.text`, 'missing', 'a list of paragraphs (HTML), or set this card to null to hide it');
        for (const l of c.links || []) if (!l?.text || !/^https:\/\//.test(l?.href || '')) err(`HOUSING.${k}.links`, 'each link needs text and an https href', "{ text: 'Rent rules', href: 'https://...' }");
      }
    }
  }
  for (const k of Object.keys(mod.GLOSSARY || {})) if (k !== k.toLowerCase()) err(`GLOSSARY "${k}"`, 'keys must be lowercase', `use '${k.toLowerCase()}'`);
  for (const [k, l] of Object.entries(mod.LOOKUP || {})) {
    let href = null;
    try { href = l.url(C.center?.[0] ?? 0, C.center?.[1] ?? 0); } catch { /* reported below */ }
    if (!l?.text || typeof href !== 'string' || !/^https:\/\//.test(href)) err(`LOOKUP.${k}`, 'needs { text, url: (lat, lon) => "https://..." }', 'see the LOOKUP comment in cities/_template/city.js');
    if (k !== 'default' && !known.has(k) && Object.hasOwn(own.LOOKUP || {}, k)) warn(`LOOKUP.${k}`, 'is not a SOURCES id, so no layer uses it', 'name it after the source id of the layers it is for');
  }
  for (const [h, r] of Object.entries(mod.HOSTS || {})) {
    if (/[/:]/.test(h)) err(`HOSTS "${h}"`, 'must be a bare host name', `e.g. '${h.replace(/^https?:\/\//, '').split('/')[0]}'`);
    if (r && typeof r !== 'object') err(`HOSTS "${h}"`, 'must be { concurrency, gap, ttl }', 'see js/net.js');
  }

  // ---- files next to the city ----
  if (id !== '_template') {
    const notes = dataNotesPath(id, citiesDir);
    const notesRel = notes.startsWith(ROOT) ? notes.slice(ROOT.length + 1) : notes;
    if (!existsSync(notes)) err(notesRel, 'missing: every city keeps notes on its sources', `cp cities/_template/DATA.md ${notesRel} and fill it in`);
    else {
      const md = [notes, ...regions.map((r) => join(ROOT, 'regions', `${r?.REGION?.id}.md`)).filter((f) => existsSync(f))].map((f) => readFileSync(f, 'utf8')).join('\n');
      for (const o of overlays.filter((x) => x.kind === 'wms' && x.layer)) {
        if (!md.includes(o.layer)) warn(`${notesRel}`, `layer ${o.layer} (${o.id}) is not mentioned`, 'add its endpoint, layer, licence and the date you checked it (rule 8; a region pack keeps them in regions/<id>.md)');
      }
      if (md.includes(TODO_MARK)) warn(notesRel, `still has ${TODO_MARK} lines`, 'fill them in or delete them');
    }
    const snapDir = join(ROOT, 'data', 'osm', C.id || id);
    const missingSnaps = SNAPSHOT_LAYERS.filter((n) => !existsSync(join(snapDir, `${n}.json`)));
    if (missingSnaps.length === SNAPSHOT_LAYERS.length) warn(`data/osm/${C.id || id}/`, 'no saved OpenStreetMap copies: the map works but loads slowly, and the weekly refresh skips this city', `CITYCORE_CITY=${id} node scripts/fetch-osm.mjs, then commit data/osm/${C.id || id}/`);
    else {
      if (missingSnaps.length) warn(`data/osm/${C.id || id}/`, `missing ${missingSnaps.join(', ')}`, `CITYCORE_CITY=${id} node scripts/fetch-osm.mjs ${missingSnaps.join(' ')}`);
      const maxDays = C.snapshotMaxDays ?? 30;
      for (const n of SNAPSHOT_LAYERS.filter((x) => !missingSnaps.includes(x))) {
        const f = join(snapDir, `${n}.json`);
        let fetched = null;
        try { fetched = JSON.parse(readFileSync(f, 'utf8')).fetched; } catch { err(`data/osm/${C.id || id}/${n}.json`, 'is not valid JSON', `re-run CITYCORE_CITY=${id} node scripts/fetch-osm.mjs ${n}`); continue; }
        const age = (now - Date.parse(fetched)) / 864e5;
        if (!(age >= 0)) warn(`data/osm/${C.id || id}/${n}.json`, 'has no fetched date', `re-run CITYCORE_CITY=${id} node scripts/fetch-osm.mjs ${n}`);
        else if (age > maxDays) warn(`data/osm/${C.id || id}/${n}.json`, `is ${Math.round(age)} days old (limit ${maxDays}); the map ignores it and asks Overpass live`, `CITYCORE_CITY=${id} node scripts/fetch-osm.mjs`);
        if (statSync(f).size > 5e6) warn(`data/osm/${C.id || id}/${n}.json`, `is ${(statSync(f).size / 1e6).toFixed(1)} MB`, 'large for every visitor to download; consider tighter bounds');
      }
      // The outline should fit the box: search, routes and the walking-distance grid stop at the box.
      if (!missingSnaps.includes('boundary') && boxOk) {
        let lines = null;
        try { lines = JSON.parse(readFileSync(join(snapDir, 'boundary.json'), 'utf8')).data; } catch { /* reported above */ }
        const pts = Array.isArray(lines) ? lines.flat().filter((p) => Array.isArray(p) && isNum(p[0]) && isNum(p[1])) : [];
        if (pts.length && !pts.every((p) => inBox(p, C.bounds))) {
          const r = (v, up) => (up ? Math.ceil(v * 100) : Math.floor(v * 100)) / 100;
          const lat = pts.map((p) => p[0]), lon = pts.map((p) => p[1]);
          const fit = [[Math.min(r(Math.min(...lat)), C.bounds[0][0]), Math.min(r(Math.min(...lon)), C.bounds[0][1])], [Math.max(r(Math.max(...lat), 1), C.bounds[1][0]), Math.max(r(Math.max(...lon), 1), C.bounds[1][1])]];
          warn(W('bounds'), `the saved city outline (data/osm/${C.id || id}/boundary.json) reaches outside the box`, `widen bounds to ${JSON.stringify(fit)} (and geocoder.viewbox to match)`);
        }
      }
    }
  }
  return result;
}

/** The exact command that cuts the land cover copy for a city (0.1° margin around its box). */
function worldcoverCommand(C) {
  const [[s, w], [n, e]] = C.bounds;
  const r = (v) => Math.round(v * 100) / 100;
  return `.venv/bin/python scripts/clip-worldcover.py --bounds ${r(s - 0.1)} ${r(w - 0.1)} ${r(n + 0.1)} ${r(e + 0.1)} --out data/worldcover-${C.id}.tif`;
}

/** Plain-text report. */
export function formatReport({ id, file, name, issues }) {
  const errors = issues.filter((i) => i.level === 'error');
  const warns = issues.filter((i) => i.level === 'warn');
  const lines = [`${name || id} (${file}): ${errors.length} error(s), ${warns.length} warning(s)`];
  for (const i of [...errors, ...warns]) lines.push(`  ${i.level === 'error' ? 'ERROR' : 'warn '} ${i.where}: ${i.problem}\n        fix: ${i.fix}`);
  if (!issues.length) lines.push('  ok');
  return lines.join('\n');
}
