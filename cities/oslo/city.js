// Oslo, NO: everything that makes the map about Oslo. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- oslo`.

import * as no from '../../regions/no.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'oslo',
  name: 'Oslo',
  country: 'NO',
  region: 'Norway', // where the regional layers apply, for messages
  center: [59.9142, 10.7375], zoom: 13, // start view: Karl Johans gate, from OpenStreetMap
  bounds: [[59.8, 10.48], [60.14, 10.96]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Oslo', adminLevel: 7, relation: 2775550 },
  timezone: 'Europe/Oslo',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'no', viewbox: [10.48, 60.14, 10.96, 59.8] }, // west, north, east, south
  languages: ['en', 'no'],
  // js/stopwords.js has no Norwegian: the little words the search box ignores, and legal forms in names.
  stopWords: { no: { search: 'en et ei den det de og i på ved til av er finnes hvor nærmeste nær her jeg vil finne', name: 'og i på ved as asa ans da ba sa' } },
  tryHere: [ // coordinates from OpenStreetMap (Nominatim), 2026-12-25
    { name: '🏛️ Oslo rådhus', lat: 59.91208, lon: 10.73372 },
    { name: '🎭 Operahuset', lat: 59.90752, lon: 10.75268 },
    { name: '🏰 Akershus festning', lat: 59.90760, lon: 10.73721 },
    { name: '🗿 Frognerparken', lat: 59.92659, lon: 10.70165 },
    { name: '🎿 Holmenkollbakken', lat: 59.96445, lon: 10.66679 },
  ],
  surprise: '🎲 Somewhere between the fjord and the forest…',
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [no]; // Norway: noise, heritage, quick clay, storm surge, river floods, protected nature, soil, bedrock
export const WITHOUT = ['flood200']; // no zone of today's climate in Oslo, only two for 2100 (DATA.md)

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  marka: {
    title: 'The Marka boundary (Markagrensen)', publisher: 'Klima- og miljødepartementet and Kartverket (Ministry of Climate and Environment, Norwegian Mapping Authority)',
    licence: 'CC BY 4.0', url: 'https://www.geonorge.no/geonetworktest/srv/api/records/4d0fd462-aa69-4d49-b773-52382dc0e450',
    via: 'WMS (live)', note: 'Where the Marka Act of 2009 applies: the forests around Oslo.',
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
  { id: 'marka', after: 'heritage', group: 'rules', name: 'Marka forest boundary', kind: 'wms', source: 'marka',
    url: 'https://wms.geonorge.no/skwms1/wms.markagrensen', layer: 'Markagrensen', opacity: 0.6, query: true, infoFormat: 'text/plain',
    fields: ['lovkortnavn', 'lovikrafttredelsesdato', 'geografiskvirkeomrade'],
    explain: 'The forests around Oslo have a law of their own, the Marka Act, that keeps them for walking, skiing and nature. Inside this line almost no new building is allowed.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In a medical emergency call 113 first.' },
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
  lovkortnavn: 'law', markaloven: 'the Marka Act', lovikrafttredelsesdato: 'in force since', geografiskvirkeomrade: 'covers',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = { no: { 'Marka forest boundary': 'Markagrensen' } };

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = { marka: ['marka', 'markagrensa', 'nordmarka', 'østmarka'] };
