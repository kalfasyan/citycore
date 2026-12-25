// Barcelona, ES: everything that makes the map about Barcelona. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- barcelona`.

import * as es from '../../regions/es.js';
import * as catalonia from '../../regions/es-catalonia.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'barcelona',
  name: 'Barcelona',
  country: 'ES',
  region: 'Barcelona and Catalonia', // where the regional layers apply, for messages (e.g. the region or country)
  center: [41.392, 2.166], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[41.31, 2.05], [41.47, 2.23]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Barcelona', adminLevel: 8, relation: 347950 },
  timezone: 'Europe/Madrid',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'es', viewbox: [2.05, 41.47, 2.23, 41.31] }, // west, north, east, south
  languages: ['en', 'ca', 'es'],
  // Catalan has no list in js/stopwords.js yet: little words the search box ignores, and legal forms.
  stopWords: { ca: { search: 'el la els les l un una uns unes d de del dels al als on es hi ha a prop proper propera mes aqui vull busco', name: 'el la els les l i de del dels d sl sa slu sccl' } },
  aliases: ['barcelone', 'barcellona'], // its name in French and in Italian
  // Coordinates from Nominatim, checked 2026-12-25.
  tryHere: [
    { name: '⛪ Sagrada Família', lat: 41.4035, lon: 2.17443 },
    { name: '🦎 Park Güell', lat: 41.41423, lon: 2.15246 },
    { name: '🏖️ Platja de la Barceloneta', lat: 41.37933, lon: 2.19297 },
    { name: '🏰 Castell de Montjuïc', lat: 41.36338, lon: 2.16614 },
    { name: '🎡 Tibidabo', lat: 41.42315, lon: 2.11994 },
  ],
  welcomeLayers: ['noise_day', 'zoning', 'heritage'], // offered on the welcome card
  // "Surprise me" stays on land, between the hills and the sea.
  surpriseBounds: [[41.375, 2.125], [41.435, 2.185]],
  surprise: '🎲 Somewhere in Barcelona…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [es, catalonia]; // in this order: Catalonia's geology map replaces the national one, which is empty here

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
// Licences read on 2026-12-25 (see DATA.md).
export const SOURCES = {
  bcn: {
    title: 'Barcelona city maps (noise, heritage, archaeology)', publisher: 'Barcelona City Council (Ajuntament de Barcelona)',
    licence: 'CC BY 4.0', url: 'https://www.barcelona.cat/geoportal/en/legal-notice', via: 'WMS (live)',
    note: "The city's own map services. Source of data: Barcelona City Council.",
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/barcelona/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
  icgc_geotech: {
    title: 'Geotechnical map of Barcelona, 1:25 000 (2000)', publisher: 'Institut Cartogràfic i Geològic de Catalunya (ICGC)',
    licence: 'ICGC legal notice: free reuse with credit', url: 'https://www.icgc.cat/en/Help/Legal-notice', via: 'WMS (live)',
    note: 'The ground under the city, mapped for builders. The groundwater level on it is from 1997.',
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
// The city's server answers clicks only as nested tables or its own XML, which js/wms.js cannot read, so these
// layers draw with a map key and are not asked about a spot (no `query`). See DATA.md.
const BCN = (service) => `https://w133.bcn.cat/${service}/service.svc/get`;
// Classes from the service's legend (GetLegendGraphic), read 2026-12-25; colours read off its picture.
const decibels = (lowest) => ({
  lead: 'How loud it is on average, in decibels (dB).',
  items: [['#aaffff', `up to ${lowest} dB`], ['#c8ff00', '44–49 dB'], ['#00cd00', '49–54 dB'], ['#ffff00', '54–59 dB'], ['#ffd200', '59–64 dB'], ['#ff7800', '64–69 dB'], ['#e00000', '69–74 dB'], ['#e614e6', '74–79 dB'], ['#000080', '79 dB or more']]
    .map(([c, label]) => ({ c, label })),
  note: 'Ten decibels more sounds about twice as loud.',
});
export const OVERLAYS = [
  { id: 'buildingheights', after: 'landcover_cat', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'noise_day', after: 'zoning', group: 'rules', name: 'Noise by day', kind: 'wms', source: 'bcn',
    url: BCN('WMSMAPAACUSTIC'), layer: 'Mapa_acústic_de_dia', opacity: 0.75, legend: decibels(45),
    explain: "How loud each street is on average during the day, on the city's noise map. The lines are streets; the filled shapes are courtyards, squares and parks. The city's service does not say which year it is from." },
  { id: 'noise_night', after: 'noise_day', group: 'rules', name: 'Noise at night', kind: 'wms', source: 'bcn',
    url: BCN('WMSMAPAACUSTIC'), layer: 'Mapa_acústic_de_nit', opacity: 0.75, legend: decibels(44),
    explain: "How loud each street is on average at night, on the city's noise map. The lines are streets; the filled shapes are courtyards, squares and parks. The city's service does not say which year it is from." },
  // Drawn only from 1:6 000 on (MaxScaleDenominator), so from zoom 17.
  { id: 'heritage', after: 'noise_night', group: 'rules', name: 'Protected buildings (heritage list)', kind: 'wms', source: 'bcn',
    url: BCN('WMSCATPATRI'), layer: 'Catàleg_de_patrimoni', opacity: 0.85, minZoom: 17,
    explain: 'Buildings and areas on the city heritage list. Zoom in close and a letter shows how strongly each is protected: A is of national interest, B of local interest, C matters for the look of the city, D must be recorded before it changes. E marks a historic shop.' },
  { id: 'archaeology', after: 'heritage', group: 'rules', name: 'Archaeology', kind: 'wms', source: 'bcn',
    url: BCN('WMSCARTAARQ'), layer: 'Carta_Arqueològica', opacity: 0.6, minZoom: 14,
    explain: 'Places where archaeologists have looked or found something, such as the Roman wall. The large pink areas are where remains of one period, for example the Bronze Age, are known.' },
  { id: 'groundwater', group: 'underground', name: 'Groundwater level (1997)', kind: 'wms', source: 'icgc_geotech',
    // Drawn only up to 1:4 725, so past zoom 16 its last tiles are enlarged.
    url: 'https://geoserveis.icgc.cat/icgc_geotecnicbcn25m/wms/service', layer: 'INFR_PA', opacity: 0.6, maxNativeZoom: 16,
    query: true, infoFormat: 'text/plain', fields: ['COTA'], none: 'No groundwater level mapped at this spot.',
    legend: {
      lead: 'How high the groundwater stood in 1997, in metres above the sea.',
      items: [['#d8d7f9', 'below sea level (-1 to 0 m)'], ['#cacef4', '0 to 1 m'], ['#bec1ee', '1 to 2 m'], ['#b0b8e9', '2 to 5 m'], ['#a3afe3', '5 to 10 m'], ['#98a8dc', '10 to 20 m'], ['#8ca1da', '20 to 40 m'], ['#8599d6', '40 to 60 m'], ['#7b96cd', '60 to 80 m'], ['#7393c6', '80 to 100 m'], ['#6e8bc5', '100 to 120 m'], ['#6788be', '120 to 140 m']]
        .map(([c, label]) => ({ c, label })),
    },
    explain: 'How high the groundwater stood in 1997, counted from sea level, not from the street. Take it away from the height of the ground to see roughly how deep you would dig before reaching water. It may have changed since.' },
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
  'lutites, llims i crostes (barcelona)': 'mudstone, silt and hard limy crusts', 'aqüífer porós en medi al·luvial-col·luvial': 'water between the grains of river and slope deposits',
  cota: 'groundwater level above the sea in 1997', 'de -1 a 0 m': 'below sea level, -1 to 0 m',
  ...Object.fromEntries([[0, 1], [1, 2], [2, 5], [5, 10], [10, 20], [20, 40], [40, 60], [60, 80], [80, 100], [100, 120], [120, 140]]
    .map(([a, b]) => [`de ${a} a ${b} m`, `${a} to ${b} m`])),
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'Barcelona urban planning portal (PIU)', url: () => 'https://ajuntament.barcelona.cat/informaciourbanistica/cerca/ca/' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  ca: {
    'Buildings by height': 'Edificis segons l\'altura',
    'Noise by day': 'Soroll de dia',
    'Noise at night': 'Soroll de nit',
    'Protected buildings (heritage list)': 'Edificis protegits (catàleg de patrimoni)',
    'Archaeology': 'Arqueologia',
    'Groundwater level (1997)': "Nivell de l'aigua subterrània (1997)",
  },
  es: {
    'Buildings by height': 'Edificios según la altura',
    'Noise by day': 'Ruido de día',
    'Noise at night': 'Ruido de noche',
    'Protected buildings (heritage list)': 'Edificios protegidos (catálogo de patrimonio)',
    'Archaeology': 'Arqueología',
    'Groundwater level (1997)': 'Nivel del agua subterránea (1997)',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  noise_day: ['soroll', 'mapa acústic', 'ruido', 'mapa de ruido'],
  noise_night: ['soroll nocturn', 'ruido nocturno'],
  heritage: ['patrimoni', 'edifici catalogat', 'patrimonio', 'edificio catalogado', 'modernisme', 'modernismo'],
  archaeology: ['arqueologia', 'muralla romana', 'arqueología'],
  groundwater: ['nivell freàtic', 'nivel freático'],
};
