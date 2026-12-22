// London, GB: everything that makes the map about London. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- london`.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'london',
  name: 'London',
  country: 'GB',
  region: 'England', // where the regional layers apply, for messages (e.g. the region or country)
  // Start at Trafalgar Square (Nominatim, relation 3962877, checked 2026-12-20).
  center: [51.5085, -0.1284], zoom: 14,
  // The box around the eight areas below (their Nominatim boxes together: 51.4110-51.5755 N,
  // 0.2288 W-0.0099 E, checked 2026-12-22), rounded outwards.
  bounds: [[51.41, -0.23], [51.58, 0.01]],
  // The boundaries in OpenStreetMap. Central London has no boundary of its own, so the map covers the
  // City of Westminster and, in `also`, the City of London and the six boroughs that hold most of the
  // rest of the centre. Together: 98% of the land and river within 3 km of Charing Cross, 92% within 4 km.
  // Why these and not more: DATA.md, "Scope". Names, ids and admin_level from Nominatim, 2026-12-22.
  osmArea: {
    name: 'City of Westminster', adminLevel: 8, relation: 51781,
    also: [
      { name: 'City of London', adminLevel: 6, relation: 51800 },
      { name: 'London Borough of Camden', adminLevel: 8, relation: 51827 },
      { name: 'London Borough of Islington', adminLevel: 8, relation: 51821 },
      { name: 'London Borough of Lambeth', adminLevel: 8, relation: 184710 },
      { name: 'London Borough of Southwark', adminLevel: 8, relation: 8450265 },
      { name: 'London Borough of Tower Hamlets', adminLevel: 8, relation: 51805 },
      { name: 'Royal Borough of Kensington and Chelsea', adminLevel: 8, relation: 51793 },
    ],
  },
  // "Surprise me" stays in the centre, not in the far south of Lambeth and Southwark.
  surpriseBounds: [[51.48, -0.2], [51.55, -0.06]],
  timezone: 'Europe/London',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'gb', viewbox: [-0.23, 51.58, 0.01, 51.41] },
  languages: ['en'],
  // Coordinates from Nominatim, checked 2026-12-20 (Tower of London and Tate Modern 2026-12-22).
  tryHere: [
    { name: '🦁 Trafalgar Square', lat: 51.5085, lon: -0.1284 },
    { name: '🏰 Tower of London', lat: 51.5082, lon: -0.0762 },
    { name: '🎨 Tate Modern', lat: 51.5074, lon: -0.0993 },
    { name: '🌳 Hyde Park', lat: 51.5075, lon: -0.1622 },
    { name: '🕰️ Palace of Westminster', lat: 51.4994, lon: -0.1245 },
  ],
  surprise: '🎲 Somewhere in central London…', // optional local joke for "Surprise me"
};

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
// Licences read on the publishers' own pages, 2026-12-20 (see DATA.md).
export const SOURCES = {
  ea: {
    title: 'Flood Map for Planning and LIDAR terrain model', publisher: 'Environment Agency (Defra Data Services Platform)',
    licence: 'Open Government Licence v3.0',
    url: 'https://www.data.gov.uk/dataset/flood-map-for-planning-flood-zones1',
    via: 'WMS (live)',
    note: "England's official flood zones for rivers and the sea, and the 1 m bare-ground height model measured by laser from the air. © Environment Agency copyright and/or database right.",
  },
  bgs: {
    title: 'BGS Geology 625k (DiGMapGB-625)', publisher: 'British Geological Survey (UKRI)',
    licence: 'Open Government Licence v3.0',
    url: 'https://www.bgs.ac.uk/datasets/bgs-geology-625k-digmapgb/',
    via: 'WMS (live)',
    note: 'The rock under Great Britain and the loose deposits on top of it, mapped at 1:625 000. Contains British Geological Survey materials © UKRI.',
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
const EA = 'https://environment.data.gov.uk/spatialdata';
const BGS = 'https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms';
// Layer names from GetCapabilities, answers from GetFeatureInfo, all checked 2026-12-20 from
// https://citycore.dev (CORS: yes for all four). See DATA.md.
export const OVERLAYS = [
  { id: 'flood', group: 'water', name: 'Flood zones (rivers and sea)', kind: 'wms', source: 'ea',
    url: `${EA}/flood-map-for-planning-flood-zones/wms`, layer: 'Flood_Zones_2_3_Rivers_and_Sea', opacity: 0.6, query: true,
    infoFormat: 'application/json', fields: ['flood_zone', 'flood_source'],
    explain: 'Where the Thames or the sea could flood the land if there were no flood defences, from the official map used for planning. Zone 3 is the highest chance, zone 2 lower; places not shaded are zone 1, the lowest. Much of central London is protected by the Thames Barrier and river walls.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'ea',
    url: `${EA}/lidar-composite-digital-terrain-model-dtm-1m/wms`, layer: 'Lidar_Composite_Elevation_DTM_1m', opacity: 0.55, query: true,
    infoFormat: 'application/json', value: { field: 'Elevation', unit: 'm', digits: 1, of: 'Height of the bare ground above sea level (Ordnance Datum Newlyn).' },
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane, with buildings and trees taken out.' },
  { id: 'bedrock', group: 'underground', name: 'Bedrock geology', kind: 'wms', source: 'bgs',
    url: BGS, layer: 'GBR_BGS_625k_BLS', opacity: 0.5, query: true,
    infoFormat: 'text/plain', fields: ['LEX_D', 'RCS_D', 'MAX_TIME_D'],
    explain: 'The solid rock deep under the city, and how old it is. Most of central London sits on London Clay, part of the Thames Group.' },
  { id: 'superficial', group: 'underground', name: 'Loose deposits on top of the rock', kind: 'wms', source: 'bgs',
    url: BGS, layer: 'GBR_BGS_625k_SLS', opacity: 0.5, query: true,
    infoFormat: 'text/plain', fields: ['LEX_D', 'ROCK_D', 'MAX_TIME_D'],
    explain: 'The sand, gravel and clay that rivers and ice left on top of the rock in the last two million years, such as the Thames river terraces.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 999 or 112 first.' },
  },
};

// Point maps your city publishes itself (optional), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file: 'cities/<id>/feeds/<name>.js' }. Import
// the saved file here and give a kind `points` and a `source` (see cities/leuven/city.js, EV charging).
// Before the first run, create the file as `export default { fetched: '', url: '', placemarks: [] };`.
// An area map (zones drawn as shapes) uses kind: 'kml-areas', starts as `{ fetched: '', url: '', areas: [] }`,
// and feeds an overlay of kind 'areas' (see cities/leuven/city.js, parking zones).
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
  fz2: 'Flood Zone 2 (medium chance)', fz3: 'Flood Zone 3 (high chance)',
  sea: 'the sea (tidal Thames)',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  ea: { text: 'Flood map for planning', url: () => 'https://flood-map-for-planning.service.gov.uk/' },
  bgs: { text: 'BGS Geology Viewer', url: () => 'https://geologyviewer.bgs.ac.uk/' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names your layers, base maps and place
// kinds use, so visitors switching language do not see an English map. Keyed by the exact English
// name; anything left out falls back to English. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {}; // { nl: { 'Flood-prone areas': 'Overstromingsgevoelige gebieden' } }

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {}; // { hospital: ['wilhelmina'], university: ['uu'] }
