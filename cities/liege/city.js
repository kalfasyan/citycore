// Liège, BE: everything that makes the map about Liège (Luik, Lüttich). Made by scripts/new-city.mjs from
// cities/_template/city.js. How each value and layer was checked: cities/liege/DATA.md.
import * as wallonia from '../../regions/be-wallonia.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'liege',
  name: 'Liège',
  aliases: ['luik', 'luttich'], // the Dutch and German names (Lüttich)
  country: 'BE',
  region: 'Wallonia', // where the regional layers apply, for messages (e.g. the region or country)
  center: [50.6447, 5.5731], zoom: 13, // Place Saint-Lambert
  bounds: [[50.56, 5.52], [50.69, 5.68]], // the municipality's Nominatim box (50.5610-50.6882 N, 5.5234-5.6753 E), rounded out
  // The boundary in OpenStreetMap: the municipality (admin_level 8), not the province or the
  // arrondissement, which carry the same name. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Liège', adminLevel: 8, relation: 1681788 },
  timezone: 'Europe/Brussels',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'be', viewbox: [5.52, 50.69, 5.68, 50.56] }, // west, north, east, south
  languages: ['en', 'fr', 'nl'],
  // Places to start from on the welcome card. Coordinates from OpenStreetMap Nominatim, 2026-12-22.
  tryHere: [
    { name: '🏛️ Place Saint-Lambert', lat: 50.64473, lon: 5.57308 },
    { name: '🪜 Montagne de Bueren', lat: 50.64735, lon: 5.57821 },
    { name: '🚆 Liège-Guillemins station', lat: 50.62455, lon: 5.56617 },
    { name: '🌳 Parc de la Boverie', lat: 50.62783, lon: 5.57685 },
    { name: '🌲 Sart Tilman', lat: 50.59117, lon: 5.57094 },
  ],
  welcomeLayers: ['flood', 'flood2021', 'noise', 'zoning', 'oldmines'],
  surprise: '🧇 Looking for the best gaufre de Liège…',
};

// ---------- 2. What this city shares with the rest of its region ----------
// The Walloon map services, their glossary and links, public transport and route heights: regions/be-wallonia.js.
export const REGIONS = [wallonia];

// ---------- 2b. Publishers of its own ----------
export const SOURCES = {
  spw_noise: { title: 'Strategic noise map of the large Walloon cities, 2022 report', publisher: 'Service public de Wallonie (SPW)', licence: 'CC BY 4.0', url: 'https://geoportail.wallonie.be/catalogue/a5803a06-8298-4d92-baea-8b97eb1a1364.html',
    via: 'WMS (live)', note: 'Noise from roads, railways, industry and aircraft in the municipality of Liège, calculated for the year 2021.' },
};

// ---------- 3. Map layers ----------
// The noise map only covers the two largest Walloon cities, so it is here and not in the region's pack.
const NOISE = {
  group: 'rules', kind: 'wms', source: 'spw_noise', opacity: 0.55, query: true, infoFormat: 'application/geo+json',
  url: 'https://geoservices.wallonie.be/arcgis/services/INDUSTRIES_SERVICES/BRUITAGGLOMP_2022/MapServer/WMSServer',
  fields: ['Valeur de plage du niveau de bruit en dB (Eng)'],
};
export const OVERLAYS = [
  // The region's layers, with what they show here.
  { id: 'dtm', explain: 'Height of the bare ground above sea level, measured with a laser from a plane (2021–2022). The Meuse valley is low and flat; the Citadelle, Cointe and Sart Tilman sit well above it.' },
  { id: 'flood2021', explain: 'How deep the water stood in the floods of July 2021, calculated afterwards from measured points: darker blue is deeper. In Liège it shows Angleur, Chênée and the banks of the Ourthe and the Vesdre.' },
  { id: 'oldmines', explain: 'The wider area where old mine shafts may exist that nobody has located. It covers a large part of the hills around Liège, where coal was mined for centuries; being inside it does not mean there is a shaft under this spot.' },
  { id: 'soil', explain: 'What the soil is made of (loam, clay, stones) and how well water drains away. Built-up areas were never surveyed, so most of the city centre answers "man-made or not mapped".' },
  { id: 'natura', explain: 'Nature areas protected under European law for their plants and animals. Around Liège they lie along the Ourthe and in the woods to the south.' },
  // Its own.
  { id: 'noise', after: 'zoning', ...NOISE, name: 'Noise from all sources, day and night', layer: '1',
    legend: { lead: 'Average noise from roads, railways, industry and aircraft together, over a whole day, with evening and night noise counted extra (2021).',
      items: [{ c: '#d3ffbe', label: '50–54 dB' }, { c: '#fff272', label: '55–59 dB' }, { c: '#ffbf00', label: '60–64 dB' }, { c: '#ff7400', label: '65–69 dB' }, { c: '#a800e5', label: '70–74 dB' }, { c: '#0070ff', label: '75 dB or more' }],
      note: 'Not coloured: under 50 dB. Only covers the municipality of Liège.' },
    explain: 'Road, rail, industry and aircraft noise together, averaged over day, evening and night (calculated for 2021). The World Health Organization advises keeping road noise under 53 dB on this measure.' },
  { id: 'noisenight', after: 'noise', ...NOISE, name: 'Noise from all sources, at night', layer: '0',
    legend: { lead: 'Average noise at night from roads, railways, industry and aircraft together (2021).',
      items: [{ c: '#d3ffbe', label: '50–54 dB' }, { c: '#fff272', label: '55–59 dB' }, { c: '#ffbf00', label: '60–64 dB' }, { c: '#ff7400', label: '65–69 dB' }, { c: '#a800e5', label: '70 dB or more' }],
      note: 'Not coloured: under 50 dB. Only covers the municipality of Liège.' },
    explain: 'The same noise map for the night only (calculated for 2021). The World Health Organization advises keeping road noise at night under 45 dB, lower than the quietest class shown here.' },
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

// ---------- 5. Home prices (optional) ----------
// Statbel (js/housing.js) covers Liège too, but its files have not been fetched for this city: see DATA.md.
export const HOUSING = null;
// When homes were built, per neighbourhood (land register): scripts/fetch-building-age.mjs. Not fetched yet.
export const BUILDING_AGE = null;

// ---------- 6. Glossary (optional) ----------
// Only what the region's pack does not have: the noise map's words.
export const GLOSSARY = {
  'valeur de plage du niveau de bruit en db (eng)': 'noise level',
  'lden range from 50 to 54 db': '50–54 dB', 'lden range from 55 to 59 db': '55–59 dB: noticeable', 'lden range from 60 to 64 db': '60–64 dB: loud',
  'lden range from 65 to 69 db': '65–69 dB: very loud', 'lden range from 70 to 74 db': '70–74 dB: next to a main road or railway', 'lden value equal or greater than 75 db': '75 dB or more: right beside heavy traffic',
  'lnight range from 50 to 54 db': '50–54 dB at night', 'lnight range from 55 to 59 db': '55–59 dB at night: loud', 'lnight range from 60 to 64 db': '60–64 dB at night: very loud',
  'lnight range from 65 to 69 db': '65–69 dB at night: very loud', 'lnight value equal or greater than 70 db': '70 dB or more at night: right beside heavy traffic',
};

// ---------- 8. Translating the names on the map (optional) ----------
export const TRANSLATIONS = {
  fr: {
    'Noise from all sources, day and night': 'Bruit de toutes sources, jour et nuit',
    'Noise from all sources, at night': 'Bruit de toutes sources, la nuit',
  },
  nl: {
    'Noise from all sources, day and night': 'Geluid van alle bronnen, dag en nacht',
    'Noise from all sources, at night': 'Geluid van alle bronnen, \'s nachts',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {}; // { hospital: ['wilhelmina'], university: ['uu'] }
