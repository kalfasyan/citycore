// Munich, DE: everything that makes the map about Munich. Made by scripts/new-city.mjs from
// cities/_template/city.js. Check with `npm run check-city -- munich`.
//
// The Bavaria-wide layers come from regions/de-bavaria.js. Each was checked against the live service, at points
// in Munich, on 2026-12-25: see DATA.md.

import * as bavaria from '../../regions/de-bavaria.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'munich',
  name: 'Munich',
  aliases: ['muenchen', 'munchen'], // München without the ü, two spellings
  country: 'DE',
  region: 'Bavaria', // where the regional layers apply, for messages (e.g. the region or country)
  center: [48.137, 11.575], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  bounds: [[48.06, 11.36], [48.25, 11.73]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'München', adminLevel: 6, relation: 62428 },
  timezone: 'Europe/Berlin',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'de', viewbox: [11.36, 48.25, 11.73, 48.06] }, // west, north, east, south
  languages: ['en', 'de'],
  // Places to start from. Coordinates from OpenStreetMap, through Nominatim (2026-12-25).
  tryHere: [
    { name: '🏛️ Marienplatz and the New Town Hall', lat: 48.13779, lon: 11.57536 }, // picked by new-city
    { name: '🏄 Eisbach wave', lat: 48.14349, lon: 11.58776 }, // node/292913056
    { name: '🏞️ Flaucher, by the Isar', lat: 48.10937, lon: 11.55897 }, // way/4641748
    { name: '🏰 Nymphenburg Palace', lat: 48.15833, lon: 11.50329 }, // relation/2144986
    { name: '🗼 Olympic Tower', lat: 48.17442, lon: 11.55376 }, // way/164084344
  ],
  welcomeLayers: ['monuments', 'landuse', 'flood100', 'geology'], // offered on the welcome card
  surprise: '🎲 Somewhere in Munich…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [bavaria];
// A layer of the region that draws a file saved per city, not made for this one yet. check-city says when to take it off.
export const WITHOUT = ['buildingheights'];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  muc_fnp: {
    title: 'Land-use plan with landscape plan (Flächennutzungsplan)', publisher: 'City of Munich (Landeshauptstadt München)',
    licence: 'Data licence Germany, attribution 2.0 (dl-de/by-2-0)', url: 'https://opendata.muenchen.de/en/dataset/g_fnp', via: 'WMS (live)',
    note: "The city's long-term plan for the whole municipality: what each area is meant for. It binds the city, not each owner; what you may build is in the detailed local plans.",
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
// Colours and names from the plan's own legend (GetLegendGraphic as JSON), 2026-12-25, grouped for reading.
export const OVERLAYS = [
  { id: 'landuse', group: 'rules', name: 'Land-use plan', kind: 'wms', source: 'muc_fnp',
    url: 'https://geoportal.muenchen.de/geoserver/plan/g_fnp/ows', layer: 'g_fnp', opacity: 0.6, query: true, infoFormat: 'text/plain', fields: ['nutzung'],
    // The areas stop answering closer than 1:10 021, where the service switches to a scanned plan: a wider box keeps the
    // scale above it. The answer is still for the spot in the middle.
    radius: 150, radiusForScale: true,
    legend: {
      lead: 'What the city means each area for.',
      items: [['#FFD37F', 'homes only'], ['#FFC200', 'mainly homes'], ['#FF7800', 'homes in older mixed quarters'], ['#E59600', 'homes and businesses mixed'], ['#FF73DF', 'city centre: shops, offices, culture'],
        ['#E1E1E1', 'businesses'], ['#B2B2B2', 'industry'], ['#C29ED7', 'special use'], ['#73DBFF', 'public services, such as schools and churches'], ['#D3FFD4', 'public green'],
        ['#E9FFBE', 'sports, allotments, cemeteries'], ['#89CD66', 'woodland'], ['#FFFFBE', 'farming'], ['#78D7C2', 'land kept for nature'], ['#FFBEE8', 'railway']].map(([c, label]) => ({ c, label })),
      note: 'Striped areas and lines come from the landscape plan: places that need more green, and green links.',
    },
    explain: "What each part of the city is meant for: homes, businesses, schools or green. It is the city's long-term plan, not a building permit; the details are in local plans that are not on this map." },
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
// The land-use plan answers in codes. Their meaning is in the plan's own legend (GetLegendGraphic as JSON, 2026-12-25).
const SPECIAL = 'special use';
export const GLOSSARY = {
  nutzung: 'meant for',
  w: 'homes', ws: 'small homes with large gardens', wr: 'homes only', wa: 'mainly homes', wb: 'homes in an older mixed quarter',
  m: 'homes and businesses mixed', md: 'village area', mi: 'homes and businesses mixed', mk: 'city centre: shops, offices, culture',
  ge: 'businesses', gi: 'industry',
  ...Object.fromEntries(['so', 'sobv', 'soez', 'sof', 'sofm', 'soh', 'solv', 'som', 'soge', 'sogh', 'sogi', 'sok', 'sosp', 'sob'].map((k) => [k, SPECIAL])),
  gb: 'public services', gs: 'public services: health', e: 'public services: education', f: 'public services: social care', k: 'public services: culture',
  r: 'public services: religion', s: 'public services: safety', sp: 'public services: sport', v: 'public services: administration', wiss: 'public services: science',
  ve: 'water, energy or waste services', uehs: 'major through road', hst: 'main local road', p: 'public car park',
  fusb: 'pedestrian area with greenery', fuss: 'pedestrian area', bahn: 'railway',
  ag: 'public green', spor: 'sports ground', frie: 'cemetery', kg: 'allotment gardens', camp: 'campsite', sogr: 'green area with a special use',
  j: 'space for young people', sg: 'other green area', oeko: 'land kept for nature', wald: 'woodland', lw: 'farming', gar: 'market gardening',
  wass: 'water', uesg: 'flood area', kies: 'limited use, to protect soil, nature and landscape',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  muc_fnp: { text: 'GeoPortal München (open data maps)', url: () => 'https://geoportal.muenchen.de/portal/opendata' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = { de: { 'Land-use plan': 'Flächennutzungsplan' } };

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  landuse: ['flächennutzungsplan', 'fnp', 'bebauung', 'baugebiet'],
};
