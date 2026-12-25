// Template for a new city. Do not copy it by hand: `npm run new-city -- <id> --name <Name> --country <CC>`
// writes cities/<id>/city.js from it with the profile looked up for you. Then follow AGENTS.md.
// Preview this template itself with ?city=_template or CITYCORE_CITY=_template.
//
// It runs as it is: it is filled in for Utrecht (the Netherlands) as a worked example, using only
// the global sources every city gets for free (OpenStreetMap places, shops and routes, weather and
// air quality, travel-time areas, the latest satellite image). Regional layers (zoning, floods,
// soil...) are added in step 3 once you have found your region's map services.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'utrecht', // ✏️ lowercase, no spaces: used for browser storage keys
  name: 'Utrecht', // ✏️ as people write it
  // Optional: other names people type for the city, in lowercase id form (letters, digits, dashes).
  // Each opens this city (?city=<name>) and gets its own address, <site>/<name>/ (npm run brand).
  // aliases: ['utrecht-nl'],
  // Only after renaming the id: the old ids, so browser storage and reports kept under them carry over
  // (keep each in aliases too, so old links still work).
  // formerIds: ['utrecht-old'],
  country: 'NL', // ✏️ ISO 3166-1 alpha-2
  region: 'the Netherlands', // ✏️ where the regional layers below apply, for messages
  center: [52.0907, 5.1214], zoom: 13, // ✏️ start view: [lat, lon] and Leaflet zoom
  bounds: [[52.03, 5.0], [52.14, 5.2]], // ✏️ [[south, west], [north, east]] around the city
  // ✏️ The city's boundary in OpenStreetMap: its exact `name` tag and `admin_level` (8 for most
  // municipalities in Europe; check the boundary relation on openstreetmap.org). Add
  // `relation: <id>` (from openstreetmap.org/relation/<id>) to make it exact; new-city does this.
  // To cover neighbours as part of the city, add `also: [{ name, adminLevel, relation? }, ...]`.
  osmArea: { name: 'Utrecht', adminLevel: 8 },
  timezone: 'Europe/Amsterdam', // ✏️ IANA time zone
  // Optional: map grids people give x/y in (lib/coords.js), the first being the default. A grid that is
  // not built in needs its proj4 definition from epsg.io/<code>.proj4:
  // crs: [{ id: 'rd', epsg: 28992, name: 'RD New', def: '+proj=sterea ...' }],
  // Address search (Nominatim): the countries to search, comma-separated for a city on a border
  // ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'nl', viewbox: [5.0, 52.14, 5.2, 52.03] }, // ✏️ west, north, east, south
  languages: ['en', 'nl'], // ✏️ interface languages; each needs locales/<code>.json
  // stopWords: { hu: { search: 'a az egy hol van', name: 'a az es kft zrt' } }, // only for a language js/stopwords.js lacks
  tryHere: [ // ✏️ 3 to 5 well-known spots for the welcome card
    { name: '⛪ Dom Tower', lat: 52.09075, lon: 5.12133 },
    { name: '🚆 Utrecht Centraal', lat: 52.08897, lon: 5.11023 },
    { name: '🌳 Wilhelminapark', lat: 52.08417, lon: 5.13472 },
  ],
  surprise: '🚲 Cycling along the Oudegracht…', // ✏️ optional local joke for "Surprise me"
  // welcomeLayers: ['noise', 'heritage'], // ✏️ optional: up to 5 layer ids the welcome card offers to switch on
  // Optional: weatherFallback: { text, href }, worldcover: { file, bounds }, surpriseBounds, searchRadius (m).
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {};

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
export const OVERLAYS = [];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' }, // ✏️ your emergency number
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
export const GLOSSARY = {};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {}; // { nl: { 'Flood-prone areas': 'Overstromingsgevoelige gebieden' } }

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {}; // { hospital: ['wilhelmina'], university: ['uu'] }
