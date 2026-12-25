// Copenhagen, DK: everything that makes the map about Copenhagen. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- copenhagen`.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'copenhagen',
  name: 'Copenhagen',
  aliases: ['kobenhavn', 'koebenhavn', 'kopenhagen', 'copenhague'], // its Danish name, two spellings; German and Dutch; French and Spanish
  country: 'DK',
  region: 'Copenhagen Municipality', // the city's own map server covers the municipality only (not Frederiksberg)
  center: [55.687, 12.57], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[55.61, 12.45], [55.74, 12.74]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Københavns Kommune', adminLevel: 7, relation: 2192363 },
  timezone: 'Europe/Copenhagen',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'dk', viewbox: [12.45, 55.74, 12.74, 55.61] }, // west, north, east, south
  languages: ['en', 'da'],
  // Danish has no list in js/stopwords.js yet: little words the search box ignores, and legal forms.
  stopWords: { da: { search: 'en et den det de der er hvor find vis naermeste taet pa ved i til af og jeg min mig her', name: 'den det de og i ved af aps a/s as ivs' } },
  tryHere: [ // picked from OpenStreetMap; swap in better-known spots if you know them
    { name: '🏛️ Københavns Rådhus', lat: 55.67526, lon: 12.56979 },
    { name: '🚆 Nørreport', lat: 55.68385, lon: 12.57276 },
    { name: '🏰 Rosenborg Slot', lat: 55.68569, lon: 12.57742 },
    { name: '🏰 Amagertorv', lat: 55.67879, lon: 12.579 },
    { name: '🖼️ Statens Naturhistoriske Museum', lat: 55.68739, lon: 12.57699 },
  ],
  welcomeLayers: ['noise', 'listed', 'localplans'], // offered on the welcome card
  surprise: '🎲 Somewhere in Copenhagen…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
// Licences read in the publisher's catalogue records on 2026-12-25 (see DATA.md).
export const SOURCES = {
  kk: {
    title: 'Copenhagen open data (plans, listed buildings, parking, water, green areas)', publisher: 'City of Copenhagen (Københavns Kommune)',
    licence: 'CC BY 4.0', url: 'https://www.opendata.dk/city-of-copenhagen', via: 'WMS (live)',
    note: "The city's own maps, from the map server behind Københavnerkortet.",
  },
  kk_noise: {
    title: 'Road noise 2022', publisher: 'City of Copenhagen (Københavns Kommune)',
    licence: 'CC0 1.0', url: 'https://www.opendata.dk/city-of-copenhagen/vejstoej_2022', via: 'WMS (live)',
    note: 'Road traffic noise worked out by computer for 2022, with the European CNOSSOS method. A new version comes every five years.',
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
// One server for all of them: the city's GeoServer. It draws every area in the same grey with a black
// outline, so the classes are read by clicking. text/plain and text/html only: its JSON answers carry
// whole outlines (hundreds of thousands of points for noise).
const KK = 'https://wfs-kbhkort.kk.dk/k101/ows';
const PLAIN = ['text/plain', 'text/html'];
export const OVERLAYS = [
  { id: 'localplans', group: 'rules', name: 'Local plans', kind: 'wms', source: 'kk',
    url: KK, layer: 'lokalplaner_kk', opacity: 0.5, query: true, infoFormat: PLAIN,
    fields: ['plannavn', 'plannr', 'lp_status', 'anvendelse', 'lp_vedtaget_br'],
    explain: 'Areas with their own plan for what may be built and how the buildings may be used. Old, cancelled plans are on this map too, so check the status. No plan here? Then the general city plan applies.' },
  { id: 'listed', group: 'rules', name: 'Listed and valuable buildings', kind: 'wms', source: 'kk',
    url: KK, layer: 'fredede_bygninger_save', opacity: 0.6, query: true, minZoom: 15, infoFormat: PLAIN,
    fields: ['adresse', 'fredet', 'bevaringsvaerdi', 'bevarings_beskriv', 'opfoerelse_aar'],
    explain: 'How much each building is worth keeping, on a scale from 1 (highest) to 9 (lowest), and whether it is listed. Changing a listed building needs permission. All buildings look the same on the map: click one to read its value.' },
  { id: 'noise', group: 'rules', name: 'Road traffic noise (2022)', kind: 'wms', source: 'kk_noise',
    url: KK, layer: 'vejstoej_2022_cnossos', opacity: 0.5, query: true, minZoom: 15, infoFormat: PLAIN,
    // The layer holds a day-and-night average (Lden) and a night average (Lnight) on top of each other; the
    // first is the higher one, and the card shows the highest. isov1 is where the 5 dB step starts.
    classes: { field: 'isov1', values: { 50: '50–55 dB', 55: '55–60 dB', 60: '60–65 dB', 65: '65–70 dB', 70: '70–75 dB', 75: '75 dB or more' } },
    explain: 'How loud road traffic is on average over a day and night, worked out by computer, not measured. Lines mark steps of 5 decibels, louder towards the road: click to read the level. Ten decibels more sounds about twice as loud.' },
  { id: 'parkingzones', group: 'rules', name: 'Parking zones', kind: 'wms', source: 'kk',
    url: KK, layer: 'p_zoner_kbh', opacity: 0.45, query: true, infoFormat: PLAIN,
    fields: ['kategori', 'beskrivelse'],
    explain: 'Where parking costs money, and where residents can park with a permit. Zones can lie on top of each other. Signs in the street always win.' },
  { id: 'cloudburst', group: 'water', name: 'Cloudburst areas', kind: 'wms', source: 'kk',
    url: KK, layer: 'f_skp_skybrudsoplande_kk', opacity: 0.5, query: true, infoFormat: PLAIN,
    fields: ['opland'],
    explain: 'The seven areas the city uses to plan for very heavy rain. Within one area the rain runs the same way, over the ground and in the drains. It does not say whether a spot floods.' },
  { id: 'greenareas', group: 'outdoors', name: 'Green areas', kind: 'wms', source: 'kk',
    url: KK, layer: 'park_groent_omr_oversigtskort', opacity: 0.5, query: true, infoFormat: PLAIN,
    fields: ['objekt_type'],
    explain: "Parks and other green areas on the city's own overview map." },
  { id: 'groundwater', group: 'underground', name: 'Groundwater level (2021)', kind: 'wms', source: 'kk',
    url: KK, layer: 'grundvand_potentialelinjer_2021', opacity: 0.8, query: true, infoFormat: PLAIN,
    // Lines, not areas: a wide click box, so that a line a few hundred metres off still answers.
    radius: 2000, radiusForScale: true,
    value: { field: 'kote', unit: 'm', digits: 1, of: 'Groundwater level above sea level, on a mapped line near this spot.' },
    explain: 'Each line joins places where the deep groundwater stands equally high. Measured in April, when it is expected to be highest. This is the main groundwater layer, not puddles or damp near the surface.' },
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
  // field names (underscores read as spaces)
  plannavn: 'plan', plannr: 'plan number', 'lp status': 'status', anvendelse: 'use', 'lp vedtaget br': 'adopted on',
  adresse: 'address', bevaringsvaerdi: 'conservation value (1 highest, 9 lowest)', 'bevarings beskriv': 'in words', 'opfoerelse aar': 'year built',
  kategori: 'kind', beskrivelse: 'zone', opland: 'area', 'objekt type': 'kind',
  // values, as the server answered them
  'vedtaget i br': 'adopted by the city council', aflyst: 'cancelled', 'boliger og serviceerhverv m.v.': 'homes and services', 'se dokument': 'see the plan itself',
  fredet: 'listed', 'højt bevaringsværdi': 'high conservation value',
  betalingszone: 'paid parking', beboerzone: 'resident permit zone', adressebeboerzone: 'resident permit zone, by address', 'rød betalingszone': 'red zone',
  'indre by': 'inner city', park: 'park',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'Københavnerkortet (the city map viewer)', url: () => 'https://kbhkort.kk.dk/spatialmap' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  da: {
    'Local plans': 'Lokalplaner',
    'Listed and valuable buildings': 'Fredede og bevaringsværdige bygninger',
    'Road traffic noise (2022)': 'Vejstøj (2022)',
    'Parking zones': 'Parkeringszoner',
    'Cloudburst areas': 'Skybrudsoplande',
    'Green areas': 'Grønne områder',
    'Groundwater level (2021)': 'Grundvandsstand (2021)',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {}; // { hospital: ['wilhelmina'], university: ['uu'] }
