// Edinburgh, GB: everything that makes the map about Edinburgh. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- edinburgh`.

import * as scotland from '../../regions/gb-scotland.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'edinburgh',
  name: 'Edinburgh',
  country: 'GB',
  region: 'Scotland', // where the regional layers apply, for messages (e.g. the region or country)
  center: [55.953, -3.188], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  bounds: [[55.81, -3.45], [56.01, -3.07]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'City of Edinburgh', adminLevel: 6, relation: 1920901 },
  timezone: 'Europe/London',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'gb', viewbox: [-3.45, 56.01, -3.07, 55.81] }, // west, north, east, south
  languages: ['en'],
  aliases: ['edimbourg', 'edimburgo'], // its name in French, and in Italian, Spanish and Portuguese
  // Coordinates from Nominatim, checked 2026-12-27.
  tryHere: [
    { name: '🏰 Edinburgh Castle', lat: 55.94869, lon: -3.20043 },
    { name: "⛰️ Arthur's Seat", lat: 55.94407, lon: -3.1616 },
    { name: '🌿 Royal Botanic Garden', lat: 55.96529, lon: -3.20886 },
    { name: '🏛️ National Museum of Scotland', lat: 55.94707, lon: -3.18934 },
    { name: '🏖️ Portobello Beach', lat: 55.95581, lon: -3.11007 },
  ],
  welcomeLayers: ['listed', 'noise', 'flood'], // offered on the welcome card
  surpriseBounds: [[55.91, -3.29], [55.985, -3.1]], // the built-up city, without the Pentland Hills and the farmland in the west
  surprise: '🎲 Somewhere in Edinburgh…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [scotland]; // everything of regions/gb-scotland.js

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  edinburgh: {
    title: 'Council open map data: Low Emission Zone, parking zones and local nature sites', publisher: 'City of Edinburgh Council',
    licence: 'Open Government Licence v3.0', url: 'https://data.spatialhub.scot/dataset/local_nature_conservation_sites-ce', via: 'WMS (live)',
    note: 'Copyright City of Edinburgh Council, contains Ordnance Survey data © Crown copyright and database right 2026.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/edinburgh/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
  scot_lidar: {
    title: 'LiDAR for Scotland, phase 5: bare-ground height model (50 cm)', publisher: 'Scottish Government',
    licence: 'Open Government Licence', url: 'https://spatialdata.gov.scot/geonetwork/srv/api/records/03f38cce-d3c0-4003-ac5c-4a16da193e69', via: 'WMS (live)',
    note: 'Measured with a laser from the air in 2020 and 2021. Crown copyright Scottish Government and Fugro (2021).',
  },
};
const LIDAR = 'https://ows.remotesensing.data.gov.scot/geoserver/ows';
const DTM = 'scotland:scotland-lidar-5-dtm';
const COUNCIL = 'https://edinburghcouncilmaps.info/arcgis/services/Misc/INSPIRE/MapServer/WMSServer';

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
// The council's service numbers its layers, and the numbers move when it adds one: so its layers are found by their
// title (`match`), and `fallback` is the number on 2026-12-27, for when the list of layers does not answer.
export const OVERLAYS = [
  { id: 'heritageareas', explain: 'The Old Town and the New Town are a World Heritage Site: a place the United Nations counts as important to the whole world. Around them are many conservation areas, where you often need permission to change the outside of a building or to cut down a tree. Ask the council what applies to your home.' },
  { id: 'flood', explain: 'Land that a river, such as the Water of Leith, or the sea could flood, with a chance of about 1 in 200 in any year. SEPA made it to look at whole neighbourhoods, not to judge one house.' },
  // The answer names the zone "Proposed Low Emission Zone", its working title: it has been in force since 1 June 2024 (DATA.md).
  { id: 'lez', group: 'rules', name: 'Low Emission Zone', kind: 'wms', source: 'edinburgh',
    url: COUNCIL, match: /^Low Emission Zone$/i, fallback: '50', opacity: 0.7, query: true, infoFormat: 'application/geo+json', fields: [],
    classes: { field: 'OBJECTID', values: { 3: 'Inside the Low Emission Zone' } },
    none: 'Outside the Low Emission Zone.',
    explain: 'The part of the city centre that the most polluting vehicles may not enter, day and night, since 1 June 2024. Petrol cars and vans need Euro 4 or better, diesel ones Euro 6. Some vehicles are exempt. Check yours with the council before you drive in.' },
  { id: 'parkingzones', group: 'rules', name: 'Parking zones', kind: 'wms', source: 'edinburgh',
    url: COUNCIL, match: /^Controlled Parking Zones$/i, fallback: '48', opacity: 0.6, query: true, infoFormat: 'application/geo+json', fields: ['Zone_Type', 'Zone_No'],
    none: 'Not in a controlled parking zone. Yellow lines and other signs still count.',
    legend: { lead: 'Zones where parking on the street has rules.', items: [{ c: '#a9c6a9', label: 'controlled parking zone' }, { c: '#9db8dc', label: 'priority parking area' }], note: 'The signs in the street give the hours.' },
    explain: 'Where you need a permit or have to pay to park on the street at certain times. The signs in the street give the hours: they count, not this map.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (LiDAR)', kind: 'wms', source: 'scot_lidar',
    url: LIDAR, layer: DTM, opacity: 0.55, query: true, infoFormat: 'text/plain',
    none: 'No height measured at this spot.',
    value: { field: 'GRAY_INDEX', unit: 'm', digits: 1, valid: [-100, 1400], of: 'Height of the bare ground above sea level (Ordnance Datum Newlyn).' },
    legend: { lead: 'Height of the bare ground.', items: [{ c: '#471365', label: 'low' }, { c: '#21918c', label: 'higher' }, { c: '#a0da39', label: 'highest' }] },
    explain: 'Height of the bare ground above sea level, measured with a laser from the air, with buildings and trees taken out. The hills that old volcanoes left behind stand out.' },
  { id: 'localnature', group: 'outdoors', name: 'Local nature sites', kind: 'wms', source: 'edinburgh',
    url: COUNCIL, match: /^Local Nature Conservation Site$/i, fallback: '12', opacity: 0.7, query: true, infoFormat: 'application/geo+json', fields: ['Name'],
    none: 'Not in a local nature site.',
    explain: "Places the council's City Plan 2030 protects because they matter for wildlife or landscape here, such as river banks, hills and old railway lines." },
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
// Checked at Arthur's Seat, 2026-12-27 (DATA.md).
export const ROUTE_HEIGHTS = { kind: 'wms-point', url: LIDAR, layer: DTM, source: 'scot_lidar', service: 'the Scottish Government\'s remote sensing service', bounds: [[55.82, -3.44], [55.97, -3.08]] };

// ---------- 6. Glossary (optional) ----------
// Translates words that your region's map services answer in the local language:
// { 'woongebied': 'residential area' }. Keys are lowercase.
export const GLOSSARY = { 'zone type': 'kind of zone', 'zone no': 'zone' };

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  edinburgh: { text: 'Council page on the Low Emission Zone', url: () => 'https://www.edinburgh.gov.uk/low-emission-zone/lez-works' },
  scot_lidar: { text: 'Scottish Remote Sensing Portal', url: () => 'https://remotesensingdata.gov.scot/' },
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
export const SEARCH_WORDS = {
  lez: ['lez', 'low emission', 'low emission zone'], parkingzones: ['parking permit', 'cpz', 'parking zone'], localnature: ['wildlife site', 'nature site'],
}; // { hospital: ['wilhelmina'], university: ['uu'] }
