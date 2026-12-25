// Paris, FR: everything that makes the map about Paris. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- paris`.

import * as fr from '../../regions/fr.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'paris',
  name: 'Paris',
  aliases: ['parijs', 'parigi', 'parisi'], // Dutch; Italian; Greek in Latin letters
  country: 'FR',
  region: 'Île-de-France',
  center: [48.853, 2.348], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[48.81, 2.22], [48.91, 2.47]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Paris', adminLevel: 6, relation: 71525 },
  timezone: 'Europe/Paris',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'fr', viewbox: [2.22, 48.91, 2.47, 48.81] }, // west, north, east, south
  languages: ['en', 'fr'],
  tryHere: [ // coordinates from OpenStreetMap (Nominatim)
    { name: '🏛️ Hôtel de Ville', lat: 48.85643, lon: 2.35253 },
    { name: '🗼 Tour Eiffel', lat: 48.85826, lon: 2.2945 },
    { name: '⛪ Sacré-Cœur, Montmartre', lat: 48.88681, lon: 2.34302 },
    { name: '🌳 Place des Vosges', lat: 48.85563, lon: 2.36553 },
    { name: '🏰 Cathédrale Notre-Dame', lat: 48.85294, lon: 2.34987 },
  ],
  welcomeLayers: ['riskplans', 'noise', 'zoning', 'heritage'], // offered on the welcome card
  surprise: '🎲 Somewhere in Paris…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [fr];
export const WITHOUT = ['buildingheights']; // until data/buildings/paris/ is saved (scripts/fetch-buildings.py)

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  drieat_noise: {
    title: 'Road noise 2022 (strategic noise map)', publisher: 'DRIEAT Île-de-France (French State, regional environment and transport office)',
    licence: 'Licence Ouverte / Open Licence 2.0', url: 'https://www.data.gouv.fr/datasets/lot-de-donnees-relatives-aux-cartes-de-bruit-strategiques-pour-paris', via: 'WMS (live)',
    note: 'Noise from the busy roads (over 3 million vehicles a year), worked out by computer for 2022. A new version comes every five years.',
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
// The address in the publisher's own catalogue record: the `map` part is the dataset.
const NOISE = 'https://ogc.geo-ide.developpement-durable.gouv.fr/wxs?map=/opt/data/stack/mapfiles/1.4/org_3954051/fr-120066022-orphan-63989501-bf01-4322-b948-5cd1b8b03e05.internet.map';
export const OVERLAYS = [
  { id: 'riskplans', explain: 'Where building has extra rules because of a danger. Along the Seine it is the flood plan. In the south and north it is the plan for old underground quarries, where the ground can sink. Click to read which applies. It does not say how deep the water could get.' },
  { id: 'noise', after: 'riskplans', group: 'rules', name: 'Road noise (2022)', kind: 'wms', source: 'drieat_noise',
    url: NOISE, layer: 'N_BRUIT_ZBR_INFRA_R_A_LD_S_075', opacity: 0.5, query: true, minZoom: 15, infoFormat: 'text/plain',
    // `legende` is where the 5 dB step starts. The server draws every step in the same grey.
    classes: { field: 'legende', values: { 55: '55–60 dB', 60: '60–65 dB', 65: '65–70 dB', 70: '70–75 dB', 75: '75 dB or more' } },
    none: 'Below 55 dB from the busy roads, or not on the map. Smaller streets are not counted.',
    explain: 'How loud the busy roads are on average over a day and night, worked out by computer, not measured. Lines mark steps of 5 decibels: click to read the level. Ten decibels more sounds about twice as loud.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' },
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
export const GLOSSARY = {
  // zones of the land use plan of 2026, and of the plan for the old centre
  'zone urbaine générale': 'general city zone: homes, shops and offices together',
  'zone urbaine verte': 'green city zone: parks, gardens, cemeteries and riverbanks',
  'zone urbaine des grands services urbains': 'large city services, such as stations, hospitals and depots',
  'zone urbaine sauvegardée': 'protected old quarter with its own strict plan',
  // risk plans
  'ppri du département de paris revisé': 'flood plan for the Seine',
  "pprmt dû à d'anciennes carrières à paris": 'plan for sinking ground above old underground quarries',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  drieat_noise: { text: 'Bruitparif noise map', url: () => 'https://carto.bruitparif.fr' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  fr: { 'Road noise (2022)': 'Bruit routier (2022)' },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  noise: ['bruit', 'bruit routier'],
  riskplans: ['inondation', 'inondations', 'zone inondable', 'ppri', 'crue', 'risques', 'carrières', 'catacombes'],
};
