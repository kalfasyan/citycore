// Dublin, IE: everything that makes the map about Dublin. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- dublin`.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'dublin',
  name: 'Dublin',
  country: 'IE',
  region: 'Dublin city', // where the regional layers apply, for messages (e.g. the region or country)
  center: [53.349, -6.261], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[53.29, -6.39], [53.42, -6.11]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Dublin', adminLevel: 7, relation: 1109531 },
  timezone: 'Europe/Dublin',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'ie', viewbox: [-6.39, 53.42, -6.11, 53.29] }, // west, north, east, south
  languages: ['en'], // add 'ga' once locales/ga.json exists (AGENTS.md step 6; see DATA.md, "Local touches")
  aliases: ['dublino'], // its name in Italian; the Irish one is in DATA.md, "Local touches"
  tryHere: [ // coordinates from OpenStreetMap, through Nominatim, 2026-12-26
    { name: '🏰 Dublin Castle', lat: 53.34266, lon: -6.267 },
    { name: '🌳 St Stephen\'s Green', lat: 53.33805, lon: -6.25902 },
    { name: '🌉 Ha\'penny Bridge', lat: 53.34633, lon: -6.26309 },
    { name: '🏛️ Kilmainham Gaol', lat: 53.34169, lon: -6.30957 },
    { name: '🌿 National Botanic Gardens', lat: 53.37224, lon: -6.27215 },
  ],
  welcomeLayers: ['zoning', 'conservation'], // offered on the welcome card
  // "Surprise me" stays on land, west of the bay.
  surpriseBounds: [[53.32, -6.33], [53.39, -6.23]],
  surprise: '🎲 Somewhere in Dublin…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  dcc_plan: {
    title: 'Dublin City Development Plan 2022-2028: zoning', publisher: 'Dublin City Council', licence: 'CC BY',
    url: 'https://data.smartdublin.ie/dataset/development-plan-dcc-2022-2028', via: 'GeoJSON files, saved weekly in cities/dublin/feeds/ by scripts/fetch-feeds.mjs',
    note: 'What each piece of land in the city may be used for. The council says its open data may not hold every later change to the plan.',
  },
  dcc_aca: {
    title: 'Architectural Conservation Areas', publisher: 'Dublin City Council', licence: 'CC BY',
    url: 'https://data.gov.ie/dataset/dcc-development-plan-2016-2022', via: 'WMS (live)',
    note: 'The outlines come from the 2016-2022 plan. North Great Georges Street, made a conservation area in 2021, is missing from them.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/dublin/ by scripts/fetch-buildings.py',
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

// Zoning: the council publishes one file per zone. Names of the zones: chapter 14 of the plan, table 14-1
// (https://www.dublincity.ie/dublin-city-development-plan-2022-2028/written-statement/chapter-14-land-use-zoning).
// There is no Z13. Z15 is published only as a zipped shapefile, which the map cannot read (DATA.md).
const PLAN = 'https://data.smartdublin.ie/dataset/6180e6ed-9e00-4554-bb65-39729fa319a7/resource';
const ZONES = [ // number, id of the file, colour, name, what the plan wants there, in plain words
  [1, 'fd854b80-3cf1-4625-8116-0cee5faf8535', '#fde047', 'Homes', 'A residential neighbourhood. The plan protects and improves living there.'],
  [2, '12b83d50-a40b-4146-a33b-a7824182e350', '#f59e0b', 'Homes in a conservation area', 'A residential street or area whose historic look is protected.'],
  [3, 'a42cd68a-5880-4869-a395-be2664d768b3', '#fb7185', 'Neighbourhood centre', 'Local shops and services for the streets around.'],
  [4, 'c2e51369-ab40-405e-9251-a04f4c342bac', '#e11d48', 'Urban village', 'A larger local centre with shops, services, offices and homes.'],
  [5, '31f3ab53-3df2-4823-b3e7-a9dd7709b6ab', '#991b1b', 'City centre', 'The heart of the city: shops, offices, culture, hotels and homes.'],
  [6, 'd7df1679-6b3d-4d59-a54b-1cbc601ef07f', '#a78bfa', 'Business and jobs', 'Kept for companies and jobs.'],
  [7, 'e98a4a77-8bd0-486d-8e1f-db4f4b05b1b6', '#6d28d9', 'Industry and port', 'Kept for heavier industry, including port work.'],
  [8, '7f10fd59-ee20-4c07-b106-d7b31e90f406', '#b45309', 'Georgian conservation area', 'Georgian streets and squares whose architecture is protected. Only limited expansion is allowed.'],
  [9, '90e8e391-6c93-409a-ab65-4519ae7143dc', '#16a34a', 'Parks and open space', 'Kept for recreation, open space and nature.'],
  [10, '62844ab2-a8a4-4d27-9414-a2168c2f0906', '#f97316', 'Mixed uses', 'Inner-city and inner-suburban sites meant for a mix of homes and other uses.'],
  [11, 'fe679997-27cc-463d-ad98-0de6771b3f24', '#0ea5e9', 'Rivers, canals and coast', 'Waterways and their banks, protected and improved.'],
  [12, 'e75a6d62-70dd-4f8b-b883-bb9623f888eb', '#2563eb', 'Institutional land', 'Land of institutions. If it is redeveloped, mostly for homes, its green setting is to be protected.'],
  [14, '246a3f0f-8764-4227-865b-1cb86f29fceb', '#0d9488', 'Regeneration area', 'A large area to be renewed with a mix of uses, mostly homes.'],
];
const zoneFile = (n) => `cities/dublin/feeds/zone-z${n}.json`;
/** One saved zone file as areas for the map: every shape in it has the same zone. */
export function dublinZone(n, file) {
  const [, , color, name, info] = ZONES.find(([z]) => z === n);
  return (file.areas || []).map((a) => ({ key: `z${n}`, label: `${name} (Z${n})`, color, info, polygons: a.polygons }));
}

export const OVERLAYS = [
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'zoning', group: 'rules', name: 'Zoning (city development plan)', kind: 'areas', source: 'dcc_plan', query: true, opacity: 0.4,
    loadAreas: async ({ getJson }) => (await Promise.all(ZONES.map(async ([n]) => dublinZone(n, await getJson(zoneFile(n)))))).flat(),
    none: 'No zone on this map at this spot. It can be a street or water, land outside the city council\'s area, or land for schools, hospitals and other community services (zone Z15), which the council does not publish in a form this map can read.',
    legend: {
      lead: 'What the plan of 2022-2028 wants the land to be used for, not always what is there now.',
      items: ZONES.map(([n, , c, name]) => ({ c, label: `${name} (Z${n})` })),
      note: 'Zone Z15 (schools, hospitals and other community services) is missing. For information only: ask the city council before you build or buy.',
    },
    explain: 'What each piece of land may be used for, from the Dublin City Development Plan 2022-2028. Later changes to the plan may be missing.' },
  // The layer has no colours of its own: the service draws every area grey with a black line.
  { id: 'conservation', group: 'rules', name: 'Architectural conservation areas', kind: 'wms', source: 'dcc_aca',
    url: 'https://data.smartdublin.ie/geoserver/sd/wms', layer: 'ACA_2157', opacity: 0.6,
    query: true, infoFormat: 'application/json', fields: ['ACA'],
    none: 'Not in an architectural conservation area on this map. The building itself can still be a protected structure: that list is not on this map.',
    explain: 'Streets and areas whose historic character is protected, such as O\'Connell Street. Changes to the outside of buildings there can need planning permission. The outlines date from the 2016-2022 plan.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 or 999 first.' },
  },
};

// Point maps your city publishes itself (optional), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file: 'cities/<id>/feeds/<name>.js' }. Import
// the saved file here and give a kind `points` and a `source` (see cities/leuven/city.js, EV charging).
// Before the first run, create the file as `export default { fetched: '', url: '', placemarks: [] };`.
// An area map (zones drawn as shapes) uses kind: 'kml-areas', starts as `{ fetched: '', url: '', areas: [] }`,
// and feeds an overlay of kind 'areas' (see cities/leuven/city.js, parking zones).
// A GeoJSON file of areas, http:// too, uses kind: 'geojson-areas' and a .json file (see cities/athens/city.js).
export const FEEDS = ZONES.map(([n, file]) => ({ id: `zone-z${n}`, kind: 'geojson-areas', file: zoneFile(n), fields: ['Zone'], tolerance: 1,
  url: `${PLAN}/${file}/download/zone-z${n}-dev-plan-2022-2028.shp.geojson` }));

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
export const GLOSSARY = { aca: 'conservation area' };

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  dcc_plan: { text: 'The plan on the city council\'s site', url: () => 'https://www.dublincity.ie/dublin-city-development-plan-2022-2028' },
};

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
export const SEARCH_WORDS = { zoning: ['zone', 'zoned', 'development plan', 'planning'], conservation: ['aca', 'heritage', 'georgian'] }; // { hospital: ['wilhelmina'], university: ['uu'] }
