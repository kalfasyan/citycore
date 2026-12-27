// Belfast, GB: everything that makes the map about Belfast. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- belfast`.

import * as northernIreland from '../../regions/gb-northern-ireland.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'belfast',
  name: 'Belfast',
  country: 'GB',
  region: 'Northern Ireland', // where the regional layers apply, for messages (e.g. the region or country)
  center: [54.596, -5.93], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[54.53, -6.07], [54.67, -5.8]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Belfast City District', adminLevel: 7, relation: 19414244 },
  timezone: 'Europe/London',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'gb', viewbox: [-6.07, 54.67, -5.8, 54.53] }, // west, north, east, south
  languages: ['en'],
  tryHere: [ // coordinates from OpenStreetMap, through Nominatim, 2026-12-27
    { name: '🚢 Titanic Belfast', lat: 54.60814, lon: -5.90984 },
    { name: '🏛️ Belfast City Hall', lat: 54.59644, lon: -5.92951 },
    { name: '🧺 St George\'s Market', lat: 54.59589, lon: -5.92202 },
    { name: '🌿 Botanic Gardens', lat: 54.58062, lon: -5.93032 },
    { name: '🏰 Belfast Castle', lat: 54.64278, lon: -5.94216 },
  ],
  welcomeLayers: ['historicparks', 'bedrock'], // offered on the welcome card
  // "Surprise me" stays in the built-up city, off the lough and the hills.
  surpriseBounds: [[54.565, -5.98], [54.625, -5.87]],
  surprise: '🎲 Somewhere in Belfast…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [northernIreland];
export const WITHOUT = ['buildingheights']; // until data/buildings/belfast/ is saved

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  hed: {
    title: 'Historic environment map data', publisher: 'Department for Communities, Historic Environment Division', licence: 'Open Government Licence v3.0',
    url: 'https://admin.opendatani.gov.uk/dataset/historic-environment-division-esri-rest-api', via: 'ArcGIS service, saved weekly in cities/belfast/feeds/ by scripts/fetch-feeds.mjs',
    note: 'Protected monuments, places where old remains are likely in the ground, and historic parks and gardens. The department updates it every month.',
  },
  niea: {
    title: 'Protected nature and landscape areas', publisher: 'Northern Ireland Environment Agency (DAERA)', licence: 'Open Government Licence v3.0',
    url: 'https://admin.opendatani.gov.uk/organization/northern-ireland-environment-agency-natural-environment-division', via: 'ArcGIS service, saved weekly in cities/belfast/feeds/ by scripts/fetch-feeds.mjs',
    note: 'Areas of Special Scientific Interest, Special Protection Areas for birds, and Areas of Outstanding Natural Beauty.',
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
// Names come in capitals, or half in capitals ("GLENCAIRN and FERNHILL"); the map shows "Glencairn and Fernhill".
const SMALL = new Set(['and', 'of', 'the', 'in', 'at', 'with', 'de']);
const KEEP = new Set(['WWII', 'IHR']); // World War II; the Industrial Heritage Record
export const niceName = (s) => String(s || '').trim().replace(/\s+/g, ' ').replace(/[A-Z][A-Z']+/g, (w, i) => {
  if (KEEP.has(w)) return w;
  return i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase();
});
export const belfastMonument = ({ data = {}, polygons }) => ({ key: 'monument', label: niceName(data.EDITED_TYP) || 'Protected monument', color: '#b45309', polygons,
  info: data.TOWNLAND ? `Townland: ${niceName(data.TOWNLAND)}.` : '' });
export const belfastArchaeology = ({ data = {}, polygons }) => ({ key: 'aap', label: `Area of archaeological potential: ${niceName(data.LOCATION) || 'Belfast'}`, color: '#9333ea', polygons, info: '' });
export const belfastHistoricPark = ({ data = {}, polygons }) => ({ key: 'park', label: niceName(data.SITE) || 'Historic park or garden', color: '#15803d', polygons, info: '' });
export const belfastNature = ({ data = {}, polygons }) => ({ key: 'assi', label: `${niceName(data.NAME)} (ASSI)`, color: '#16a34a', polygons, info: '' });
export const belfastBirds = ({ data = {}, polygons }) => ({ key: 'spa', label: `${niceName(data.NAME)} (SPA)`, color: '#0284c7', polygons, info: '' });
export const belfastLandscape = ({ data = {}, polygons }) => ({ key: 'aonb', label: `${niceName(data.NAME)} (AONB)`, color: '#65a30d', polygons, info: '' });

const saved = (id, source, toArea) => ({ kind: 'areas', source, query: true, areasUrl: `cities/belfast/feeds/${id}.json`, toAreas: (f) => (f.areas || []).map(toArea) });
export const OVERLAYS = [
  { id: 'monuments', group: 'rules', name: 'Protected monuments (scheduled)', ...saved('monuments', 'hed', belfastMonument), opacity: 0.5,
    none: 'Not on a scheduled monument. A listed building can still stand here: that list is not on this map.',
    legend: { lead: 'Old forts, burial places and other remains protected by law.', items: [{ c: '#b45309', label: 'Protected monument' }], note: 'Many are small: zoom in to see them.' },
    explain: 'Old forts, burial places, historic industry and other remains that the law protects. Digging or building there needs the consent of the Department for Communities.' },
  { id: 'archaeology', group: 'rules', name: 'Old remains likely in the ground', ...saved('archaeology', 'hed', belfastArchaeology), opacity: 0.3,
    none: 'Outside the mapped area of archaeological potential. Remains can still turn up anywhere.',
    legend: { lead: 'The oldest parts of towns, where remains are likely below the streets.', items: [{ c: '#9333ea', label: 'Area of archaeological potential' }], note: 'The outlines were drawn for the Belfast Metropolitan Area Plan 2015.' },
    explain: 'The historic core, where digging is likely to meet remains of the old town. A builder there can be asked to have the ground looked at first.' },
  { id: 'historicparks', group: 'outdoors', name: 'Historic parks and gardens', ...saved('historicparks', 'hed', belfastHistoricPark), opacity: 0.4,
    none: 'Not in a historic park or garden on this map.',
    legend: { lead: 'Parks, gardens and grounds of old houses with historic value.', items: [{ c: '#15803d', label: 'Historic park or garden' }], note: 'Not all of them are open to visitors.' },
    explain: 'Parks, gardens and grounds of old houses that the Department for Communities lists for their history, such as the Botanic Gardens. Some are private.' },
  { id: 'nature', group: 'outdoors', name: 'Protected nature sites (ASSI)', ...saved('nature', 'niea', belfastNature), opacity: 0.45,
    none: 'Not in an Area of Special Scientific Interest.',
    legend: { lead: 'The best places for plants, animals or rocks, protected by law.', items: [{ c: '#16a34a', label: 'Area of Special Scientific Interest' }] },
    explain: 'Areas of Special Scientific Interest (ASSI): places protected by law for their plants, animals or rocks. Damaging them is an offence.' },
  { id: 'birds', group: 'outdoors', name: 'Protected bird areas (SPA)', ...saved('birds', 'niea', belfastBirds), opacity: 0.35,
    none: 'Not in a Special Protection Area for birds.',
    legend: { lead: 'Water and shores that matter most for rare and migrating birds.', items: [{ c: '#0284c7', label: 'Special Protection Area' }] },
    explain: 'Special Protection Areas (SPA): places protected for rare birds and for birds that stop here on their journeys, such as the mudflats of Belfast Lough.' },
  { id: 'landscape', group: 'outdoors', name: 'Protected landscape (AONB)', ...saved('landscape', 'niea', belfastLandscape), opacity: 0.3,
    none: 'Not in an Area of Outstanding Natural Beauty.',
    legend: { lead: 'Countryside protected for how it looks.', items: [{ c: '#65a30d', label: 'Area of Outstanding Natural Beauty' }] },
    explain: 'Areas of Outstanding Natural Beauty (AONB): countryside protected for its scenery. The Lagan Valley reaches into the south of the city.' },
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
// The publishers' servers answer with shapes, not map pictures, so the shapes that touch the city's box are saved every week.
const HED = 'https://services2.arcgis.com/BdBkthNLO9mzGAMO/arcgis/rest/services/Historic_Environment_Division_GIS_Data/FeatureServer';
const NIEA = 'https://gis.daera-ni.gov.uk/server/rest/services';
const feed = (id, layer, fields) => ({ id, kind: 'geojson-areas', file: `cities/belfast/feeds/${id}.json`, fields, tolerance: 2,
  url: `${layer}/query?where=1%3D1&geometry=-6.07,54.53,-5.8,54.67&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=${fields.join(',')}&outSR=4326&geometryPrecision=6&f=geojson` });
export const FEEDS = [
  feed('monuments', `${HED}/10`, ['EDITED_TYP', 'TOWNLAND']),
  feed('archaeology', `${HED}/6`, ['LOCATION']),
  feed('historicparks', `${HED}/9`, ['SITE']),
  feed('nature', `${NIEA}/ASSI/MapServer/0`, ['NAME']),
  feed('birds', `${NIEA}/SPA/MapServer/0`, ['NAME']),
  feed('landscape', `${NIEA}/AONB/MapServer/0`, ['NAME']),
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
  dfi_rivers: { text: 'Flood Maps (NI), the official flood map', url: () => 'https://www.infrastructure-ni.gov.uk/topics/rivers-and-flooding/flood-maps-ni' },
  hed: { text: 'Historic environment map viewer', url: () => 'https://dfcgis.maps.arcgis.com/apps/webappviewer/index.html?id=6887ca0873b446e39d2f82c80c8a9337' },
  niea: { text: 'DAERA map viewers', url: () => 'https://www.daera-ni.gov.uk/articles/daera-map-viewers' },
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
export const SEARCH_WORDS = { monuments: ['heritage', 'rath', 'scheduled'], archaeology: ['heritage'], historicparks: ['demesne', 'gardens'], nature: ['assi', 'conservation'], birds: ['spa', 'belfast lough'], landscape: ['aonb', 'lagan valley'] };
