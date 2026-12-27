// Helsinki, FI: everything that makes the map about Helsinki. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- helsinki`.

import * as fi from '../../regions/fi.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'helsinki',
  name: 'Helsinki',
  country: 'FI',
  region: 'Finland', // where the regional layers apply, for messages
  aliases: ['helsingfors', 'helsinquia'], // Swedish (its other official name), Portuguese
  center: [60.1695, 24.9523], zoom: 13, // start view: Senaatintori, from OpenStreetMap
  bounds: [[59.92, 24.78], [60.3, 25.26]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Helsinki', adminLevel: 8, relation: 34914 },
  timezone: 'Europe/Helsinki',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'fi', viewbox: [24.78, 60.3, 25.26, 59.92] }, // west, north, east, south
  languages: ['en', 'fi', 'sv'], // Finnish and Swedish are both official here
  // Words the search box ignores, and legal forms that don't tell two place names apart (js/stopwords.js has neither language).
  stopWords: {
    fi: { search: 'missä on onko lähin lähimmät lähimpänä lähellä lähistöllä täällä tässä minä haluan etsin löydä näytä mikä ja tai jossa', name: 'ja oy oyj ab ky ry tmi osk' },
    sv: { search: 'en ett den det de och i på vid till av finns var är närmaste nära här jag vill hitta', name: 'och i på vid ab oy rf för' },
  },
  tryHere: [ // coordinates from OpenStreetMap (Nominatim), 2026-12-27
    { name: '⛪ Senaatintori', lat: 60.16951, lon: 24.95227 },
    { name: '🐟 Kauppatori', lat: 60.16720, lon: 24.95327 },
    { name: '📚 Oodi', lat: 60.17394, lon: 24.93798 },
    { name: '🪨 Temppeliaukion kirkko', lat: 60.17296, lon: 24.92523 },
    { name: '🏰 Suomenlinna', lat: 60.14439, lon: 24.98540 },
  ],
  surprise: '🎲 Somewhere a tram, a ferry or a swim away…',
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [fi]; // Finland: heritage, floods, groundwater, nature reserves, soil, bedrock

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
const CC = 'CC BY 4.0';
export const SOURCES = {
  hel_plans: {
    title: 'Town plans and plan index', publisher: 'Helsingin kaupunki, kaupunkimittauspalvelut (City of Helsinki, City Survey Services)', licence: CC,
    url: 'https://hri.fi/data/en/dataset/helsingin-ajantasa-asemakaava', via: 'WMS (live)',
    note: 'The detailed plans that say what may be built on each plot, and the plans still being prepared. Updated every working day.',
  },
  hel_noise: {
    title: 'Noise survey 2022', publisher: 'Helsingin kaupunki, ympäristöpalvelut (City of Helsinki, Environmental Services)', licence: CC,
    url: 'https://hri.fi/data/en/dataset/8f79e3bf-57b5-4512-9902-0d5a519e9760', via: 'WMS (live)',
    note: 'Traffic noise in the open air, worked out by computer. Redone every five years.',
  },
  hel_photo: {
    title: 'Aerial photo 2026', publisher: 'Helsingin kaupunki, kaupunkimittauspalvelut (City of Helsinki, City Survey Services)', licence: CC,
    url: 'https://www.hel.fi/en/decision-making/information-on-helsinki/maps-and-geospatial-data/make-better-use-of-geospatial-data/open-geographic-data', via: 'WMS (live)',
    note: 'The city photographed from a plane, corrected so that it fits the map.',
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
// One server for all of them: the city's GeoServer. Asked for text/plain, as its JSON carries whole outlines
// (over 100,000 points for noise). All checked 2026-12-27.
const HEL = 'https://kartta.hel.fi/ws/geoserver/avoindata/wms';
export const OVERLAYS = [
  { id: 'aerial', group: 'surface', name: 'Aerial photo (2026)', kind: 'wms', source: 'hel_photo',
    url: HEL, layer: 'avoindata:Ortoilmakuva_2026_5cm', opacity: 1,
    explain: 'Helsinki from the air in 2026, sharp enough to make out cars and trees. Military areas may be left out.' },
  { id: 'townplans', group: 'rules', name: 'Town plans in force', kind: 'wms', source: 'hel_plans',
    url: HEL, layer: 'avoindata:Kaavahakemisto_alue_kaava_voimassa', opacity: 0.4, minZoom: 13, query: true, infoFormat: 'text/plain',
    fields: ['kaavatunnus', 'luokka', 'voimaantulopvm'], none: 'No town plan in force at this spot. The city-wide master plan applies.',
    explain: 'Each area has its own plan that says what may be built there and how it may be used. The number is the one to look up at the city. Some plans in force are many decades old.' },
  { id: 'newplans', group: 'rules', name: 'Town plans being prepared', kind: 'wms', source: 'hel_plans',
    url: HEL, layer: 'avoindata:Kaavahakemisto_alue_kaava_vireilla', opacity: 0.7, query: true, infoFormat: 'text/plain',
    fields: ['kaavatunnus', 'luokka'], none: 'No new town plan is being prepared for this spot.',
    explain: 'Places where the city is working on a new plan, so something may change. This is the time to have your say.' },
  { id: 'planmap', group: 'rules', name: 'Town plan map', kind: 'wms', source: 'hel_plans',
    url: HEL, layer: 'avoindata:Ajantasa_asemakaava_maanpaallinen_varillinen', opacity: 0.8, minZoom: 15,
    explain: 'The plans themselves, with the letters and lines planners use. A is housing, K business, Y public buildings, V parks. Old plans have no colour.' },
  { id: 'noise', group: 'rules', name: 'Road traffic noise by day (2022)', kind: 'wms', source: 'hel_noise',
    url: HEL, layer: 'avoindata:Meluselvitys_2022_Helsinki_kadut_ja_maantiet_LAeq_7-22_NPM', opacity: 0.6, query: true, infoFormat: 'text/plain',
    classes: { field: 'db_lo', values: { 40: '40–45 dB', 45: '45–50 dB', 50: '50–55 dB', 55: '55–60 dB', 60: '60–65 dB', 65: '65–70 dB', 70: '70–75 dB', 75: '75 dB or more' } },
    none: 'Under 40 dB here, or not worked out.',
    // Colours read from a picture of the publisher's legend, 2026-12-27.
    legend: {
      lead: 'Average road noise between 7:00 and 22:00.',
      items: [['#dbff91', '40–45 dB'], ['#b9ff4c', '45–50 dB'], ['#46bc4a', '50–55 dB'], ['#ffff4d', '55–60 dB'], ['#fae68f', '60–65 dB'], ['#feba4f', '65–70 dB'], ['#f94f50', '70–75 dB'], ['#b94afe', '75 dB or more']].map(([c, label]) => ({ c, label })),
      note: 'Trams, metro, trains and planes are not included.',
    },
    explain: 'How loud streets and roads are by day, two metres above the ground, worked out by computer. Finland aims for at most 55 dB outside homes. Ten decibels more sounds about twice as loud.' },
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
  kaavatunnus: 'plan number', luokka: 'status', voimassa: 'in force', 'vireillä': 'being prepared', voimaantulopvm: 'in force since',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'Helsinki map service (kartta.hel.fi)', url: () => 'https://kartta.hel.fi/' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  fi: {
    'Aerial photo (2026)': 'Ilmakuva (2026)',
    'Town plans in force': 'Voimassa olevat asemakaavat',
    'Town plans being prepared': 'Vireillä olevat asemakaavat',
    'Town plan map': 'Asemakaavakartta',
    'Road traffic noise by day (2022)': 'Tieliikenteen melu päivällä (2022)',
  },
  sv: {
    'Aerial photo (2026)': 'Flygfoto (2026)',
    'Town plans in force': 'Gällande detaljplaner',
    'Town plans being prepared': 'Detaljplaner under beredning',
    'Town plan map': 'Detaljplanekarta',
    'Road traffic noise by day (2022)': 'Vägtrafikbuller dagtid (2022)',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  hospital: ['meilahti', 'hus', 'sairaala'], university: ['yliopisto', 'aalto'],
  townplans: ['asemakaava', 'kaava', 'detaljplan', 'zoning'], newplans: ['kaavoitus', 'vireillä'], planmap: ['asemakaava', 'kaavakartta'],
  noise: ['melu', 'liikennemelu', 'buller', 'trafikbuller'], aerial: ['ilmakuva', 'ortokuva', 'flygfoto'],
};
