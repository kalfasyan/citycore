// Zagreb, HR: everything that makes the map about Zagreb. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- zagreb`.
//
// Heritage and buildings come from regions/hr.js, the rest from the city's own map services. Each was checked
// against the live service at points in Zagreb on 2026-12-26: see DATA.md.

import * as hr from '../../regions/hr.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'zagreb',
  name: 'Zagreb',
  aliases: ['zagabria', 'agram'], // Italian, and the older German name
  country: 'HR',
  region: 'Croatia', // where the regional layers apply, for messages (e.g. the region or country)
  center: [45.813, 15.977], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  bounds: [[45.61, 15.77], [45.97, 16.24]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Grad Zagreb', adminLevel: 4, relation: 226224 },
  timezone: 'Europe/Zagreb',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'hr', viewbox: [15.77, 45.97, 16.24, 45.61] }, // west, north, east, south
  languages: ['en', 'hr'],
  // Croatian is not in js/stopwords.js: little words the search box ignores, and legal forms (no accents, lowercase).
  stopWords: { hr: { search: 'je su gdje ima u na kod do od za i najblizi najbliza najblize blizu ovdje trazim zelim meni moj', name: 'i u na kod d.o.o. doo d.d. dd j.d.o.o. jdoo obrt' } },
  // Coordinates from OpenStreetMap, through Nominatim (2026-12-26).
  tryHere: [
    { name: '🏛️ Ban Jelačić Square', lat: 45.81309, lon: 15.97717 }, // way/105489682
    { name: '⛪ Zagreb Cathedral', lat: 45.81446, lon: 15.97986 }, // way/101182644
    { name: '🏰 St Mark’s Church, Upper Town', lat: 45.81639, lon: 15.97363 }, // way/734790615
    { name: '🚆 Main station (Glavni kolodvor)', lat: 45.80445, lon: 15.97883 }, // picked by new-city
    { name: '🌳 Maksimir Park', lat: 45.83152, lon: 16.01905 }, // relation/1147778
  ],
  welcomeLayers: ['plan', 'heritage', 'roadnoise', 'wellzones'], // offered on the welcome card
  surprise: '🎲 Somewhere in Zagreb…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [hr];
// Its file is saved by a job on GitHub (buildings-snapshot.yml): remove this line when data/buildings/zagreb/ is there.
export const WITHOUT = ['buildingheights'];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
// "No conditions": the wording of the national metadata catalogue (NIPP) for each of these services, see DATA.md.
const OPEN = 'No conditions for access or use (national metadata catalogue, NIPP)';
const NIPP = (id) => `https://geoportal.nipp.hr/geonetwork/srv/hrv/catalog.search#/metadata/${id}`;
export const SOURCES = {
  zg_gup: {
    title: 'General Urban Plan (GUP) of Zagreb', publisher: 'City of Zagreb', licence: OPEN, url: NIPP('083f1948-17be-4fe4-baa8-0ac0c30c7d7c'), via: 'WMS (live)',
    note: 'The plan as published in the city gazette 28/2025. It covers the built-up city between Medvednica and the southern edge, not Sesvete, the mountain or the villages.',
  },
  zg_noise: {
    title: 'Strategic noise map of Zagreb', publisher: 'City of Zagreb', licence: OPEN, url: NIPP('6a586cec-3432-4dce-aa85-5d13aca4dfb2'), via: 'WMS (live)',
    note: 'Worked out by computer in 2017, for roads, railways and industry. A newer map (2024) is out as a report, not yet as this map service.',
  },
  zg_photo: {
    title: 'Aerial photo of Zagreb, 2018', publisher: 'City of Zagreb', licence: OPEN, url: NIPP('d65ccc1b-9f5f-4a68-8a9d-63a04fec679c'), via: 'WMS (live)',
    note: 'The whole city from the air in 2018, so before the earthquake of March 2020.',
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
const GUP = 'https://geoportal.zagreb.hr/Public/GUPZagreb_Public/MapServer/WMSServer';
const NOISE = 'https://geoportal.zagreb.hr/Public/StrategijskoPlaniranje_Public/MapServer/WMSServer';
// text/plain: the JSON answers carry whole outlines.
const PLAIN = 'text/plain';
const key = (lead, items, note) => ({ lead, items: items.map(([c, label]) => ({ c, label })), ...(note ? { note } : {}) });
// Colours and classes of the keys: the services' own legends (GetLegendGraphic as JSON), 2026-12-26.
const noiseKey = (lead) => key(lead, [['#ae7b2c', '55 dB'], ['#fe6136', '60 dB'], ['#c61712', '65 dB'], ['#891311', '70 dB'], ['#88136b', '75 dB'], ['#2474b9', '80 dB or more']],
  'In steps of 5 dB. No colour: quieter than the lowest step.');
export const OVERLAYS = [
  { id: 'plan', group: 'rules', name: 'What land is meant for (city plan)', kind: 'wms', source: 'zg_gup',
    url: GUP, layer: 'Namjena_GUP_Zg_2025', opacity: 0.6, query: true, infoFormat: PLAIN, fields: ['layer'],
    none: 'No use given here: a street, or a place outside this plan (Sesvete, Medvednica and the villages have their own).',
    legend: key('What the city plan of 2025 lets land be used for.', [['#ffff00', 'homes'], ['#c78500', 'mixed: homes, shops and offices'], ['#ff0000', 'public: schools, health, culture, churches'],
      ['#ff75e1', 'business, hotels and industry'], ['#4ce600', 'sport and recreation'], ['#267300', 'parks and squares'], ['#37a600', 'protective green'], ['#d0fcc0', 'green and utility corridors'],
      ['#00c8ff', 'water and river banks'], ['#ff87e3', 'special use'], ['#ffffff', 'infrastructure, markets and cemeteries']]),
    explain: 'What may be built or done where, from the General Urban Plan. The full rules, such as how high you may build, are in the text of the plan.' },
  { id: 'roadnoise', group: 'rules', name: 'Road noise at night', kind: 'wms', source: 'zg_noise',
    url: NOISE, layer: 'R3_Cestovni_promet_Lnight', opacity: 0.6, query: false, legend: noiseKey('How loud road traffic is outside at night.'),
    explain: 'How loud road traffic is outside at night, when it disturbs sleep. Worked out by computer in 2017, not measured.' },
  { id: 'railnoise', group: 'rules', name: 'Train noise at night', kind: 'wms', source: 'zg_noise',
    url: NOISE, layer: 'R3_Zeljeznicki_promet_Lnight', opacity: 0.6, query: true, infoFormat: PLAIN,
    none: 'No train noise mapped here: it is quieter than the lowest step of the map.',
    value: { field: 'lnight', unit: 'dB', digits: 0, valid: [40, 120], of: 'The step of the noise map this spot is in, at night. Steps of 5 dB.' },
    legend: noiseKey('How loud trains are outside at night.'),
    explain: 'How loud trains are outside at night. Worked out by computer in 2017, not measured.' },
  { id: 'aerial', group: 'surface', name: 'Aerial photo (2018)', kind: 'wms', source: 'zg_photo',
    url: 'https://geoportal.zagreb.hr/Public/Ortofoto2018_Public/MapServer/WMSServer', layer: 'ZGCDOF2018', opacity: 1, query: false,
    explain: 'The city seen from a plane in 2018, before the earthquake of 2020. Sharp enough to pick out cars and single trees.' },
  { id: 'nature', group: 'outdoors', name: 'Protected nature and parks', kind: 'wms', source: 'zg_gup',
    url: GUP, layer: 'Zastita_prirode_poligon_GUP_Zg_2025', opacity: 0.8, query: true, infoFormat: PLAIN, fields: ['layer'],
    none: 'No protected nature or valued park here in the city plan. Medvednica nature park is outside this plan.',
    legend: key('Green spaces the city plan protects. The pattern of the lines tells the kinds apart: tap one for its kind.', [['#267300', 'protected by law, such as park forests and historic parks'], ['#4ce600', 'valued by the city, such as landscapes and parks']]),
    explain: 'Park forests, historic parks, landscapes and other green places that the city plan protects from building.' },
  { id: 'wellzones', group: 'water', name: 'Drinking water protection', kind: 'wms', source: 'zg_gup',
    url: GUP, layer: 'Vodozastitno_podrucje_GUP_Zg_2025', opacity: 0.8, query: true, infoFormat: PLAIN, fields: ['zona', 'vodocrpili'],
    none: 'Outside the protection zones of the wells, or outside the city plan.',
    legend: key('Zones around the wells that Zagreb drinks from.', [['#7faef2', 'zone I: the wells themselves, strictest'], ['#badaff', 'zone II: close to the wells'], ['#ecf9ff', 'zone III: the wider area the water comes from']]),
    explain: 'Zagreb drinks groundwater from under the Sava plain. In these zones there are limits on what may be built, stored or spilled, so that it stays clean.' },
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
  layer: 'kind', zona: 'zone', vodocrpili: 'wells',
  'i.': 'the wells themselves, strictest rules', 'ii.': 'close to the wells', 'iii.': 'the wider area the water comes from',
  // City plan: every value seen in the service's answers, and those named in its legend.
  'stambena namjena - s': 'homes', 'mjesovita namjena - m': 'mixed use', 'mjesovita namjena - pretezito stambena - m1': 'mixed, mostly homes',
  'mjesovita namjena - pretezito poslovna - m2': 'mixed, mostly business', 'mjesovita namjena gradskog središta': 'city centre, mixed use',
  'javna i drustvena namjena - d': 'public use', 'javna i drustvena namjena - upravna - d1': 'public offices', 'javna i drustvena namjena - predskolska - d4': 'nurseries',
  'javna i drustvena namjena - skolska - d5': 'schools', 'javna i drustvena namjena - visoko uciliste i znanost_tehnoloski parkovi - d6': 'universities and science',
  'javna i drustvena namjena - kulturna - d7': 'culture', 'javna i drustvena namjena - vjerska - d8': 'churches and other places of worship',
  'gospodarska namjena - poslovna - k1': 'business', 'gospodarska namjena - ugostiteljsko turisticka - t': 'hotels, restaurants and tourism',
  'sportsko rekreacijska namjena - sport s gradnjom - r1': 'sport, with buildings', 'sportsko rekreacijska namjena - sport bez gradnje - r2': 'sport, without buildings',
  'javne zelene povrsine - javni park - z1': 'public park', 'javne gradske povrsine - tematske zone - z4': 'public city space with a theme',
  'zastitne zelene povrsine - z': 'protective green', 'površina zelenog i infrastruktirnog koridora': 'green and utility corridor', 'površine infrastriktirnih sustava': 'infrastructure',
  'vode i vodna dobra - povrsine pod vodom - v1': 'water', 'vode i vodna dobra - povrsine povremeno pod vodom - v2': 'land that is under water now and then',
  'zaštitni koridor vodotoka': 'strip kept free along a stream', groblje: 'cemetery', 'tržnica': 'market',
  // Nature: the kinds in the service's legend.
  'gradske park šume': 'city park forest', krajobraz: 'landscape', 'park šuma': 'park forest', 'parkovna arhitektura': 'designed park or garden', 'područja ekološke mreže': 'ecological network (Natura 2000)',
  'posebni rezervat šumske vegetacije': 'forest reserve', 'spomenik parkovne arhitekture': 'historic park, protected as a monument', 'vrijedne parkovne površine naselja': 'valued park of a neighbourhood',
  'značajni krajobraz': 'protected landscape',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'ZgGeoportal (the city’s map viewer)', url: () => 'https://geoportal.zagreb.hr/Karta/' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  hr: {
    'What land is meant for (city plan)': 'Namjena zemljišta (GUP)', 'Road noise at night': 'Buka cesta noću', 'Train noise at night': 'Buka vlakova noću',
    'Aerial photo (2018)': 'Snimka iz zraka (2018.)', 'Protected nature and parks': 'Zaštićena priroda i parkovi', 'Drinking water protection': 'Zaštita pitke vode',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  plan: ['gup', 'namjena', 'urbanistički plan', 'zoning'],
  roadnoise: ['buka', 'buka ceste', 'karta buke'],
  railnoise: ['buka vlaka', 'buka željeznice'],
  aerial: ['ortofoto', 'snimka iz zraka', 'zračna snimka'],
  nature: ['zaštita prirode', 'park šuma', 'zaštićena priroda'],
  wellzones: ['vodocrpilište', 'vodozaštitno područje', 'pitka voda', 'podzemna voda'],
};
