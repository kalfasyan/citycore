// Tirana, AL: everything that makes the map about Tirana. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- tirana`.

import * as al from '../../regions/al.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'tirana',
  name: 'Tirana',
  country: 'AL',
  region: 'Albania', // where the regional layers apply, for messages (e.g. the region or country)
  center: [41.328, 19.818], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[41.29, 19.75], [41.37, 19.88]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap: the city itself, not the much larger municipality (Bashkia Tiranë). `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Tiranë', adminLevel: 8, relation: 1250106 },
  timezone: 'Europe/Tirane',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'al', viewbox: [19.75, 41.37, 19.88, 41.29] }, // west, north, east, south
  languages: ['en', 'sq'],
  aliases: ['tirane'], // its name in Albanian
  // Albanian words the search box ignores, and legal forms that don't tell two place names apart (js/stopwords.js has no list for it).
  stopWords: { sq: {
    search: 'nje disa ne te tek prane afer ku eshte jane ka me i e se per nga dhe kerkoj dua gjej gjeni trego ketu afert',
    name: 'i e te dhe shpk sha',
  } },
  // Coordinates from OpenStreetMap, through Nominatim, 2026-12-27.
  tryHere: [
    { name: '🏛️ Skanderbeg Square', lat: 41.32814, lon: 19.81843 },
    { name: '🔺 Pyramid of Tirana', lat: 41.32302, lon: 19.82159 },
    { name: '🍅 New Bazaar (Pazari i Ri)', lat: 41.33025, lon: 19.82435 },
    { name: '🏰 Tirana Castle', lat: 41.32655, lon: 19.82257 },
    { name: '🌳 Grand Park', lat: 41.31149, lon: 19.82945 },
  ],
  welcomeLayers: ['landuseplan', 'rivers', 'geology'], // offered on the welcome card
  surprise: '🎲 Somewhere in Tirana…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [al]; // everything of regions/al.js

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  al_rivers: {
    title: 'Ecological state of the rivers, Ishëm basin', publisher: 'Water Resources Management Agency (AMBU)',
    licence: 'CC BY 4.0', url: 'https://geoportal.asig.gov.al/map/', via: 'WMS (live), National Geoportal (ASIG)',
    note: 'From the river basin management plan for the Ishëm, 2024 to 2029.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/tirana/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Regional map layers (optional) ----------
// WMS layers from your region's open map services. `group` is a stratum of the core sample:
// sky, surface, outdoors, rules, water, underground. Shape (see cities/leuven/city.js for 16 examples):
// { id, group, name, kind: 'wms', source, url, layer, opacity, query: true, fields: [...], explain }
// Optional `legend: { lead, items: [{ c: '#rrggbb', label }], note }` gives the layer a map key with
// the publisher's own classes (read them from its legend); without it the key shows `explain`.
export const BASEMAPS = [];
// Request rules for these hosts, if the publisher states limits: { 'host': { concurrency, gap, ttl } }.
// Hosts without a rule get the mild default (2 at a time, 0.15 s apart, cached 10 minutes).
export const HOSTS = {};
export const OVERLAYS = [
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  // Lines: the server finds one within a few pixels of the click, so the box is wide (about 20 m to a pixel).
  // In the city file, not in the pack: each river basin has a layer of its own, and this one holds the Ishëm's.
  { id: 'rivers', group: 'water', name: 'Health of the rivers', kind: 'wms', source: 'al_rivers',
    url: 'https://geoportal.asig.gov.al/service/ambu/wms', layer: 'trupa_ujore_siperfaqesore_ishem', opacity: 1, query: true, radius: 1000, radiusForScale: true,
    infoFormat: 'text/plain', fields: ['riv_name', 'stat_text', 'risk'],
    none: 'No river close to this spot. Turn the layer on and tap close to a line.',
    legend: { lead: 'How healthy each river is for fish, plants and insects.',
      items: [{ c: '#00ffd5', label: 'Very good' }, { c: '#00ff4c', label: 'Good' }, { c: '#fbff00', label: 'Moderate' }, { c: '#ff9500', label: 'Poor' }, { c: '#ff0000', label: 'Bad' }] },
    explain: 'The ecological state of the Lana, the Tirana river and the streams that join them, as judged in the river basin plan for 2024 to 2029. It is about life in the water, not about floods.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112, or 127 for an ambulance, first.' },
  },
};

// Point maps your city publishes itself (optional), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file: 'cities/<id>/feeds/<name>.js' }. Import
// the saved file here and give a kind `points` and a `source` (see cities/leuven/city.js, EV charging).
// Before the first run, create the file as `export default { fetched: '', url: '', placemarks: [] };`.
// An area map (zones drawn as shapes) uses kind: 'kml-areas', starts as `{ fetched: '', url: '', areas: [] }`,
// and feeds an overlay of kind 'areas' (see cities/leuven/city.js, parking zones).
// A GeoJSON file of areas, http:// too, uses kind: 'geojson-areas' and a .json file (see cities/athens/city.js).
export const FEEDS = [];

// ---------- 4b. Public transport (optional) ----------
// Next departures from the stops near a spot. Providers are tried in order (js/transit.js):
// 'transitous' works in every country Transitous covers (check yours at transitous.org/sources),
// 'irail' is Belgian trains. [] hides the card. radius in metres.
export const TRANSIT = { providers: ['transitous'], radius: 400 };

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. To show prices, the country needs a provider in js/housing.js
// (today: statbel for BE). Then, as in cities/leuven/city.js:
// { provider, prices: 'data/housing/<id>.json', areas: 'data/housing/<id>-areas.geojson',
//   types: { <id>: { short, name, icon, url } }, colors: [cheap, dear], outside: 'text',
//   compare: [{ label, area }], mergedAreas: { <area>: 'places that share its figure' },
//   rent: { source, links, text: [paragraphs], explain } or null, safety: (same) or null,
//   <provider>: { the provider's settings for this city, read by its script } }
export const HOUSING = null;
// When homes were built, per neighbourhood (Belgium only, from the land register): { file }, saved by
// scripts/fetch-building-age.mjs. See cities/leuven/city.js. null for every other country.
export const BUILDING_AGE = null;
// ✏️ optional: the country's own LiDAR terrain model (bare ground, a DTM) for the climb of My routes,
// when it answers WMS GetFeatureInfo with one value per point:
//   { kind: 'wms-point', url, layer, source: '<id in SOURCES>', service: 'who gets the points', bounds: [[s, w], [n, e]] }
// Check one point live and add its answer to test/route-heights.test.js. See cities/leuven/city.js.
// null: the climb uses FOSSGIS Valhalla's worldwide model (cells of about 30 m, reads high near
// buildings and trees).
export const ROUTE_HEIGHTS = null;

// ---------- 6. Glossary (optional) ----------
// Translates words that your region's map services answer in the local language:
// { 'woongebied': 'residential area' }. Keys are lowercase.
export const GLOSSARY = { 'riv name': 'river', 'stat text': 'ecological state', risk: 'risk of missing the goal for clean water' };

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  sq: { 'Buildings by height': 'Ndërtesat sipas lartësisë', 'Health of the rivers': 'Gjendja e lumenjve' },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = { rivers: ['river', 'lana', 'pollution', 'lumi', 'lumenjte', 'ndotja'] };
