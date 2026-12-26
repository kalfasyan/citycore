// Prague, CZ: everything that makes the map about Prague. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- prague`.

import * as cz from '../../regions/cz.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'prague',
  name: 'Prague',
  country: 'CZ',
  region: 'Czechia', // where the regional layers apply, for messages
  center: [50.087, 14.421], zoom: 13, // start view: between Charles Bridge and the Old Town Square
  bounds: [[49.94, 14.22], [50.18, 14.71]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Praha', adminLevel: 4, relation: 435514 },
  timezone: 'Europe/Prague',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'cz', viewbox: [14.22, 50.18, 14.71, 49.94] }, // west, north, east, south
  languages: ['en', 'cs'],
  aliases: ['praha', 'prag', 'praga'],
  // js/stopwords.js has no Czech: the little words the search box ignores, and legal forms in names.
  stopWords: { cs: { search: 'a i v ve na u k ke o z ze do od pro je jsou kde kam nejblizsi blizko blizky tady tu zde chci najit hledam prosim muj moje', name: 'a u na v sro as spol ops zs' } },
  tryHere: [ // coordinates from OpenStreetMap (Nominatim), 2026-12-26
    { name: '🏰 Pražský hrad', lat: 50.09081, lon: 14.40052 },
    { name: '🌉 Karlův most', lat: 50.08663, lon: 14.41015 },
    { name: '🕰️ Staroměstské náměstí', lat: 50.08745, lon: 14.42097 },
    { name: '🗼 Petřínská rozhledna', lat: 50.08352, lon: 14.39509 },
    { name: '💃 Tančící dům', lat: 50.07543, lon: 14.41417 },
  ],
  surprise: '🎲 Somewhere among the hundred spires…',
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [cz]; // Czechia: aerial photo, topographic map, noise, terrain, geology, radon, building heights

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  vuv: {
    title: 'Flooded areas, 100-year flood', publisher: 'VÚV TGM (T. G. Masaryk Water Research Institute) for the Ministry of the Environment of the Czech Republic',
    licence: 'CC BY 4.0', url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/CZ-VUV-MD-FD-FA',
    via: 'Saved weekly in cities/prague/feeds/ by scripts/fetch-feeds.mjs',
    note: 'How far a 100-year flood of the Vltava and Berounka reaches, from the flood maps of 2013 for the EU floods directive. Small streams are not in it.',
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
/** The national map has one shape per river stretch and no words of its own. */
export const pragueFlood = ({ polygons }) => ({ key: 'q100', label: 'Within reach of a 100-year flood', color: '#0284c7', polygons,
  info: 'From the national flood maps of 2013. A flood can also go beyond this area, as in 2002.' });
export const OVERLAYS = [
  { id: 'flood', group: 'water', name: 'River floods (1 in 100 years)', kind: 'areas', source: 'vuv', opacity: 0.45, query: true,
    areasUrl: 'cities/prague/feeds/flood.json', toAreas: (f) => (f.areas || []).map(pragueFlood),
    none: 'Outside the official 100-year flood area. That does not mean safe: Kampa and Karlín are outside it too, and the flood of 2002 reached both. Small streams such as the Botič and Rokytka, and cloudbursts, are not on this map.',
    legend: { lead: 'Land a very large flood of the Vltava or Berounka could cover, one with a 1 in 100 chance each year.', items: [{ c: '#0284c7', label: 'could be under water' }],
      note: 'No colour does not mean safe: the flood of 2002 went further, and small streams and cloudbursts are not on this map.' },
    explain: 'How far the Vltava and Berounka could reach in a very large flood, one with a 1 in 100 chance each year. A bigger flood goes further: in 2002 the water also reached places outside this area, such as Kampa and Karlín.' },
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
// The publisher's server for this layer answers with shapes, not pictures, so the shape is saved every week.
// Only the river stretch that crosses the city; coordinates to about 1 m.
export const FEEDS = [
  { id: 'flood', kind: 'geojson-areas', file: 'cities/prague/feeds/flood.json', fields: [], tolerance: 2,
    url: "https://ags.vuv.cz/arcgis/rest/services/inspire/FD_FA/MapServer/0/query?where=EU_CD_HMP%3D%27CZ_5000_PVL-12-13-15%27&outFields=EU_CD_HMP&returnGeometry=true&outSR=4326&geometryPrecision=5&f=geojson" },
];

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
export const LOOKUP = {
  default: { text: 'Prague Geoportal', url: () => 'https://geoportalpraha.cz/en' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = { cs: { 'River floods (1 in 100 years)': 'Povodně na řekách (stoletá voda)' } };

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = { flood: ['povodeň', 'povodně', 'záplavy', 'záplavové území', 'stoletá voda'] };
