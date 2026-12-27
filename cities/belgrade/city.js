// Belgrade, RS: everything that makes the map about Belgrade. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- belgrade`.

// Serbia's national map services do not allow reuse, so the layers here are the worldwide ones and regions/rs.js:
// see DATA.md.

import * as rs from '../../regions/rs.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'belgrade',
  name: 'Belgrade',
  aliases: ['beograd', 'belgrad', 'belgrado'], // Serbian (Latin letters); German; Italian, Spanish, Dutch and Portuguese
  country: 'RS',
  region: 'Serbia', // where the regional layers apply, for messages (e.g. the region or country)
  center: [44.815, 20.446], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  bounds: [[44.68, 20.22], [44.95, 20.63]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap: the built-up city (its urban settlements, 1.2 million people), not the whole
  // administrative City of Belgrade, which reaches 60 km south. The relation has no admin_level tag; `relation`
  // is what finds it, and 8 only fills the required field.
  osmArea: { name: 'Београд', adminLevel: 8, relation: 2728438 },
  timezone: 'Europe/Belgrade',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'rs', viewbox: [20.22, 44.95, 20.63, 44.68] }, // west, north, east, south
  languages: ['en', 'sr'],
  // Serbian is not in js/stopwords.js: little words the search box ignores, and legal forms. In both alphabets, as
  // people type both (lowercase, Latin letters without accents).
  stopWords: { sr: {
    search: 'је су где има у на код до од за и најближи најближа најближе близу овде тражим желим мени мој je su gde ima u na kod do od za i najblizi najbliza najblize blizu ovde trazim zelim meni moj',
    name: 'и у на код доо ад пр i u na kod d.o.o. doo a.d. ad pr',
  } },
  // Coordinates from OpenStreetMap, through Nominatim (2026-12-27).
  tryHere: [
    { name: '🏛️ Republic Square (Trg republike)', lat: 44.81622, lon: 20.4603 }, // node/6760759093
    { name: '🏰 Belgrade Fortress, Kalemegdan', lat: 44.8235, lon: 20.44976 }, // way/450824126
    { name: '⛪ Church of Saint Sava', lat: 44.79805, lon: 20.46919 }, // way/89808919
    { name: '🎻 Skadarlija', lat: 44.8181, lon: 20.46476 }, // way/392994845
    { name: '🏖️ Ada Ciganlija', lat: 44.78444, lon: 20.38104 }, // relation/14675466
  ],
  surprise: '🎲 Somewhere in Belgrade…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [rs];
// Until its saved file is in data/buildings/belgrade/.
export const WITHOUT = ['buildingheights'];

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
    defibrillator: { note: 'In an emergency call 194 (ambulance) first.' },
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
