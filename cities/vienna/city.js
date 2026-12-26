// Vienna, AT: everything that makes the map about Vienna. Made by scripts/new-city.mjs from
// cities/_template/city.js. Check with `npm run check-city -- vienna`.
//
// The city's layers were checked against the live service on 2026-12-26: see DATA.md.

import * as austria from '../../regions/at.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'vienna',
  name: 'Vienna',
  aliases: ['wien', 'wenen', 'vienne', 'viena'], // German, Danish and Swedish; Dutch; French; Spanish and Portuguese
  country: 'AT',
  region: 'Vienna', // where the regional layers apply, for messages (e.g. the region or country)
  center: [48.208, 16.373], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  bounds: [[48.11, 16.18], [48.33, 16.58]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Wien', adminLevel: 4, relation: 109166 },
  timezone: 'Europe/Vienna',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'at', viewbox: [16.18, 48.33, 16.58, 48.11] }, // west, north, east, south
  languages: ['en', 'de'],
  // Places to start from. Coordinates from OpenStreetMap, through Nominatim (2026-12-26).
  tryHere: [
    { name: '⛪ Stephansdom', lat: 48.20849, lon: 16.37313 }, // way/212496461
    { name: '🎡 Riesenrad, by the Prater', lat: 48.21836, lon: 16.39267 }, // node/3862775877, the tram stop next to it
    { name: '🏰 Schönbrunn Palace', lat: 48.18499, lon: 16.31157 }, // way/8756754
    { name: '🏝️ Donauinsel', lat: 48.22661, lon: 16.41224 }, // way/183963191
    { name: '⛰️ Kahlenberg', lat: 48.27634, lon: 16.33307 }, // node/195763017
  ],
  welcomeLayers: ['zones', 'landuse', 'floods', 'landscape'], // offered on the welcome card
  surprise: '🎲 Somewhere in Vienna…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [austria];
export const WITHOUT = ['buildingheights']; // until data/buildings/vienna/ is there

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  wien: {
    title: 'Open Government Data of the City of Vienna', publisher: 'City of Vienna (Stadt Wien)',
    licence: 'CC BY 4.0', url: 'https://digitales.wien.gv.at/open-data/', via: 'WMS (live)',
    note: 'Datenquelle: Stadt Wien – data.wien.gv.at. Plans, protected areas, floods and ground heat, from the city’s own departments.',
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
const WMS = 'https://data.wien.gv.at/daten/wms';
// Where nothing is mapped the service answers text/plain with an error and text/xml with an empty list, so both are asked.
// A 3 m box keeps the click on one area: js/wms.js reads one record per answer, and near a border the service sends two.
const CLICK = { query: true, infoFormat: ['text/plain', 'text/xml'], radius: 3, radiusForScale: true };
const key = (pairs) => pairs.map(([c, label]) => ({ c, label }));

export const OVERLAYS = [
  // Colours and class names from the service's own legend (GetLegendGraphic), 2026-12-26.
  // Zoomed out, the outlines of the small areas turn the inner city black.
  { id: 'landuse', group: 'rules', name: 'Land-use plan', kind: 'wms', source: 'wien',
    url: WMS, layer: 'GENFLWIDMUNGOGD', opacity: 0.6, minZoom: 14, ...CLICK, fields: ['widmungsklasse_txt', 'WIDMUNG_TXT'],
    legend: {
      lead: 'What the city means each area for.',
      items: key([['#FDA84D', 'homes'], ['#A56F05', 'homes, with subsidised housing'], ['#FF584C', 'homes and shops'], ['#FF7C82', 'homes and shops, with subsidised housing'],
        ['#BF8061', 'mixed: homes and businesses'], ['#855A49', 'mixed, with subsidised housing'], ['#D982F7', 'mixed: mainly businesses'], ['#9F171B', 'mixed: shopping area'],
        ['#E74B01', 'mixed: shopping area with subsidised housing'], ['#9501FF', 'industry'], ['#FFBFA4', 'garden homes'], ['#FFF7CB', 'countryside and farming'],
        ['#4ECDA0', 'protected green'], ['#AEFF26', 'recreation, such as parks and sports grounds'], ['#A5FC79', 'cemetery'], ['#CD9B28', 'special use'], ['#B5B5B5', 'roads and railways']]),
      note: 'A simplified version of the plan.',
    },
    explain: 'What each part of the city is meant for: homes, businesses, parks or green. A simplified version: how high and how close you may build is in the full plan.' },
  { id: 'zones', group: 'rules', name: 'Protected townscape', kind: 'wms', source: 'wien',
    url: WMS, layer: 'SCHUTZZONEOGD', opacity: 0.6, ...CLICK, fields: ['SLANG'],
    none: 'Not in a protected zone at this spot. A single building can still be a protected monument: that is a separate list.',
    explain: 'Areas where the look of the streets is protected by the city. Pulling down or changing a building there needs special care and a permit.' },
  { id: 'worldheritage', group: 'rules', name: 'World Heritage area', kind: 'wms', source: 'wien',
    url: WMS, layer: 'WELTKULTERBEOGD', opacity: 0.5, ...CLICK, fields: ['BEZEICHNUNG'],
    explain: 'The parts of the city on the UNESCO World Heritage list, and the zones around them.' },
  // Map only. The flood areas lie on top of each other, and js/wms.js cannot read an answer with several records: with two it
  // would say "nothing mapped". For floods that would be dangerous, so the card does not ask.
  { id: 'floods', group: 'water', name: 'River floods', kind: 'wms', source: 'wien',
    url: WMS, layer: 'HWASSERFLUTOGD', opacity: 0.7, query: false,
    legend: {
      lead: 'Land that can be under water, by how often it happens.',
      items: key([['#0077F5', 'about once in 30 years'], ['#5EC7F6', 'about once in 100 years'], ['#FFA900', 'about once in 300 years']]),
      note: 'Rivers and streams only. No colour does not mean no risk: heavy rain and rising groundwater are not on this map.',
    },
    explain: 'Where the Danube, the Wien river and the streams can flood. Look at the colour on the map for this spot. Heavy rain and rising groundwater are not on it.' },
  { id: 'waterprotection', group: 'water', name: 'Drinking water and spring protection', kind: 'wms', source: 'wien',
    url: WMS, layer: 'WASSERSCHUTZOGD', opacity: 0.8, query: false, // its areas overlap too
    explain: 'Areas where the ground is kept clean to protect wells and springs. The dark stripes are the stricter zones, the light ones a wider area with fewer rules.' },
  { id: 'landscape', group: 'outdoors', name: 'Protected landscapes', kind: 'wms', source: 'wien',
    url: WMS, layer: 'LANDSCHUTZGEBOGD', opacity: 0.6, ...CLICK, fields: ['BEZEICHNUNG'],
    explain: 'Green areas kept open for nature and for people to enjoy, such as the hills of the Vienna Woods and the Prater. Building there needs special permission.' },
  { id: 'reserves', group: 'outdoors', name: 'Nature reserves', kind: 'wms', source: 'wien',
    url: WMS, layer: 'NATURSCHUTZGEBOGD', opacity: 0.6, ...CLICK, fields: ['BEZEICHNUNG'],
    explain: 'Strictly protected nature. Stay on the paths and check the rules on the signs, for example for dogs.' },
  { id: 'natura', group: 'outdoors', name: 'European nature areas (Natura 2000)', kind: 'wms', source: 'wien',
    url: WMS, layer: 'NATURA2TOGD', opacity: 0.8, ...CLICK, fields: ['BEZEICHNUNG'],
    explain: 'Places protected under European law for rare animals and plants.' },
  { id: 'groundheat', group: 'underground', name: 'Heat from the ground', kind: 'wms', source: 'wien',
    url: WMS, layer: 'ERDWAERMEPOTOGD', opacity: 0.6, ...CLICK, fields: ['WLF_200m', 'TYP'],
    legend: {
      lead: 'How well the ground passes on heat, down to 200 m (watts per metre per degree).',
      items: key([['#BA713A', '1.7'], ['#CB9A58', '1.75'], ['#E5BF80', '1.8'], ['#F4E9AB', '1.85'], ['#E5F1A7', '1.9'], ['#AED07C', '1.95'], ['#7FB057', '2 to 2.05'], ['#548F25', '2.05'], ['#1F7700', '2.1']]),
    },
    explain: 'How well the ground passes on heat. The higher the number, the more a heat pump with a deep borehole can draw from it.' },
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
// Seen live, or in the service's own legend, 2026-12-26.
export const GLOSSARY = {
  widmungsklasse_txt: 'meant for', widmung_txt: 'in detail', slang: 'zone', bezeichnung: 'name',
  wlf_200m: 'heat conductivity to 200 m (W/m/K)', typ: 'rule for drilling',
  wohngebiet: 'homes', 'gemischtes baugebiet': 'mixed: homes and businesses', industriegebiet: 'industry', gartensiedlungsgebiet: 'garden homes',
  'ländliches gebiet': 'countryside and farming', schutzgebiet: 'protected green', erholungsgebiet: 'recreation', friedhof: 'cemetery',
  sondergebiet: 'special use', verkehrsband: 'roads and railways',
  'erholungsgebiet sport- und spielplätze': 'sports grounds and playgrounds', parkschutzgebiet: 'protected park',
  'schutzgebiet wald und wiesengürtel': 'protected belt of woods and meadows', 'schutzgebiet landwirtschaftliche nutzung': 'protected farmland',
  bewilligungspflicht: 'a permit is needed',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'ViennaGIS (the city’s own maps)', url: () => 'https://www.wien.gv.at/viennagis/' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  de: {
    'Land-use plan': 'Flächenwidmung',
    'Protected townscape': 'Schutzzonen',
    'World Heritage area': 'Weltkulturerbe',
    'River floods': 'Hochwasser an Flüssen',
    'Drinking water and spring protection': 'Wasserschutz- und Schongebiete',
    'Protected landscapes': 'Landschaftsschutzgebiete',
    'Nature reserves': 'Naturschutzgebiete',
    'European nature areas (Natura 2000)': 'Europäische Schutzgebiete (Natura 2000)',
    'Heat from the ground': 'Erdwärme',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  landuse: ['flächenwidmung', 'widmung', 'bebauungsplan'],
  zones: ['schutzzone', 'ensembleschutz', 'altstadt'],
  worldheritage: ['weltkulturerbe', 'welterbe', 'unesco'],
  floods: ['hochwasser', 'überschwemmung', 'überflutung', 'hq100'],
  waterprotection: ['wasserschutz', 'wasserschutzgebiet', 'trinkwasser'],
  landscape: ['landschaftsschutz', 'landschaftsschutzgebiet'],
  reserves: ['naturschutzgebiet', 'naturschutz'],
  natura: ['natura 2000', 'ffh'],
  groundheat: ['erdwärme', 'geothermie', 'wärmepumpe'],
};
