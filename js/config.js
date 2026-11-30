// What the map knows about its data. Two layers:
//
// - The global core, in this file: sources and layers that work for any city on Earth
//   (OpenStreetMap, Open-Meteo, Valhalla, Sentinel-2, ESA WorldCover).
// - The city, in cities/<id>/city.js, picked by js/city.js: where it is, its regional publishers
//   and layers, local notes and links. The exports below merge the two, so the rest of the code
//   imports everything from here and never names a city.
//
// Each WMS overlay names its layer exactly in `layer`. An overlay may instead give a `match`
// pattern: the app then reads the service's GetCapabilities and picks the first layer whose name or
// title matches, with `fallback` used when that lookup fails. Exact names are preferred because
// some capabilities documents are huge.
import * as city from './city.js';

export const CITY = city.CITY;
/** @deprecated Use CITY. Kept so code written against the Leuven-only version still runs. */
export const LEUVEN = CITY;

const GLOBAL_SOURCES = {
  osm: {
    title: 'OpenStreetMap', publisher: 'OpenStreetMap contributors', licence: 'ODbL 1.0',
    url: 'https://www.openstreetmap.org/copyright', via: 'Overpass API (live)',
    note: 'Everyday places (dog parks, playgrounds, fountains, toilets, litter bins, benches, stops), shops, restaurants and services with their opening hours, signposted walking and cycle routes and the junction networks, the city boundary and the base map.',
  },
  overture: {
    title: 'Overture Maps Places', publisher: 'Overture Maps Foundation (data from Meta, Microsoft, Foursquare and others)',
    licence: 'CDLA Permissive 2.0 (a few sources Apache 2.0 or CC0)', url: 'https://docs.overturemaps.org/guides/places/',
    via: 'A monthly copy of the city box, cut from Overture\'s files on AWS Open Data (scripts/fetch-overture.py)',
    note: 'Only in the "Add a missing place" form: nearby places that OpenStreetMap lacks, offered as suggestions. Never drawn on the map.',
  },
  worldcover: {
    title: 'ESA WorldCover 2021 (10 m)', publisher: 'ESA, produced by VITO (Mol, Belgium)', licence: 'CC BY 4.0',
    url: 'https://esa-worldcover.org/', via: 'A copy of the city area cut from ESA\'s files on AWS Open Data (the map is fixed, 2021)', note: 'Land cover class.',
  },
  sentinel2: {
    title: 'Copernicus Sentinel-2 (latest image, 10 m)', publisher: 'ESA Copernicus, via Element 84 Earth Search on AWS Open Data',
    licence: 'Free and open (Copernicus data licence)', url: 'https://registry.opendata.aws/sentinel-2-l2a-cogs/',
    via: 'STAC search and Cloud-Optimised GeoTIFF (live, only when you ask)',
    note: 'The newest true-colour Sentinel-2 picture of the spot, whatever the clouds unless you set a limit. The satellites pass every 2 to 3 days. Searched and drawn the way Vresto Lite does it (github.com/kalfasyan/vresto), with no account or key.',
  },
  openmeteo: {
    title: 'Open-Meteo forecast, air quality and elevation APIs', publisher: 'Open-Meteo.com',
    licence: 'CC BY 4.0', url: 'https://open-meteo.com/',
    via: 'JSON API (live)',
    note: 'Rain probability and amounts from national weather models (the best ones for each place, blended by Open-Meteo), air quality from Copernicus CAMS Europe, elevation from the Copernicus DEM GLO-90.',
  },
  valhalla: {
    title: 'Valhalla travel-time areas', publisher: 'FOSSGIS e.V. (Valhalla on OpenStreetMap data)', licence: 'OpenStreetMap data, ODbL 1.0',
    url: 'https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/', via: 'Isochrone API (live, max 1 request a second)',
    note: 'The area you can reach in a few minutes on foot, by wheelchair, bike or car, following real streets and paths. Run by volunteers; asked once per spot and profile, then remembered.',
  },
  transitous: {
    title: 'Transitous public transport', publisher: 'Transitous (community-run, on public GTFS feeds)', licence: 'Each feed\'s own open licence; non-commercial use only',
    url: 'https://transitous.org/sources/', via: 'MOTIS stop times API (live, keyless)',
    note: 'The next buses, trams and trains from the stops near a spot, with live delays where the operator shares them. Transitous gathers the open timetables and live feeds of operators worldwide; the list of feeds and their licences is behind the link.',
  },
  rainviewer: {
    title: 'RainViewer radar mosaic', publisher: 'RainViewer', licence: 'Free API, attribution required',
    url: 'https://www.rainviewer.com/api.html', via: 'Tiles (live)',
    note: 'Rain radar of the last two hours. A stand-in until KMI/IRM radar is wired in (see docs/DATA.md).',
  },
};
export const SOURCES = { ...GLOBAL_SOURCES, ...(city.SOURCES || {}) };

export const BASEMAPS = [
  // 'Light' is the OSM map with a CSS filter (see .base-light in style.css), so it needs no API key.
  { id: 'light', name: 'Light', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19, className: 'base-light' },
  { id: 'osm', name: 'OpenStreetMap', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19 },
  ...(city.BASEMAPS || []),
];

// Overlay layers. `group` matches a stratum id so the panel and the layer list line up.
const GLOBAL_OVERLAYS = [
  { id: 'radar', group: 'sky', name: 'Rain radar (last frame)', kind: 'rainviewer', source: 'rainviewer', opacity: 0.6 },

  { id: 'worldcover', group: 'surface', name: 'Land cover (satellite, 10 m)', kind: 'worldcover', source: 'worldcover',
    url: 'https://titiler.terrascope.be/wms', layer: 'esa-worldcover-map-10m-2021-v2_map', opacity: 0.6, query: true, infoFormat: 'text/html',
    // The map draws and reads our own copy (js/worldcover.js); url and layer are for the library.
    explain: 'Each 10 m pixel classed as trees, grass, crops, built-up, water and so on.' },
  { id: 'satellite', group: 'surface', name: 'Latest satellite image', kind: 'sentinel', source: 'sentinel2',
    explain: 'The newest picture Sentinel-2 took of this area, in true colour at 10 m per pixel. Loaded only when you turn it on; set a cloud limit if the newest one is cloudy.' },
];
export const OVERLAYS = [
  ...GLOBAL_OVERLAYS.filter((o) => o.id !== 'worldcover' || CITY.worldcover),
  ...(city.OVERLAYS || []),
];

// Everyday places. Most come from OpenStreetMap: `tag` is `key=value`, `key!=value` or just `key`
// for "has this key", several joined by `;` must all hold, and a list means any of them.
// `type` limits the OSM element type (default: nodes, ways and relations, shown at their centre).
// A kind with `points` is kept in the city file instead (`source` names where it came from).
// `note` is a line added to every popup of that kind. The city adds kinds and local notes
// through PLACE_EXTRAS.
const RECYCLE = 'amenity=recycling';
const GLOBAL_PLACES = [
  { id: 'dog_park', name: 'Dog parks', icon: '🐕', color: '#b45309', tag: 'leisure=dog_park' },
  { id: 'playground', name: 'Playgrounds', icon: '🛝', color: '#db2777', tag: 'leisure=playground' },
  { id: 'park', name: 'Parks', icon: '🌳', color: '#15803d', tag: 'leisure=park' },
  { id: 'drinking_water', name: 'Drinking fountains', icon: '🚰', color: '#0284c7', tag: 'amenity=drinking_water' },
  { id: 'toilets', name: 'Public toilets', icon: '🚻', color: '#7c3aed', tag: 'amenity=toilets' },
  { id: 'waste_basket', name: 'Litter bins', icon: '🗑️', color: '#475569', tag: 'amenity=waste_basket', type: 'node' },
  { id: 'glass', name: 'Glass bottle banks', icon: '🍾', color: '#0d9488', tag: [`${RECYCLE};recycling:glass_bottles=yes`, `${RECYCLE};recycling:glass=yes`] },
  { id: 'clothes', name: 'Clothes and shoe containers', icon: '👕', color: '#9333ea', tag: [`${RECYCLE};recycling:clothes=yes`, `${RECYCLE};recycling:shoes=yes`, `${RECYCLE};recycling:textiles=yes`],
    note: 'Clean, dry clothes, shoes tied in pairs and household textiles, in a closed bag.' },
  { id: 'recycling', name: 'All recycling points', icon: '♻️', color: '#16a34a', tag: RECYCLE },
  { id: 'bench', name: 'Benches', icon: '🪑', color: '#a16207', tag: 'amenity=bench', type: 'node' },
  { id: 'picnic_table', name: 'Picnic tables', icon: '🧺', color: '#65a30d', tag: 'leisure=picnic_table' },
  { id: 'fitness_station', name: 'Outdoor fitness', icon: '🤸', color: '#e11d48', tag: 'leisure=fitness_station' },
  { id: 'viewpoint', name: 'Viewpoints', icon: '🔭', color: '#4f46e5', tag: 'tourism=viewpoint' },
  { id: 'bicycle_repair', name: 'Bike repair stations', icon: '🔧', color: '#0f766e', tag: 'amenity=bicycle_repair_station' },
  { id: 'bicycle_parking', name: 'Bike parking', icon: '🅿️', color: '#0369a1', tag: 'amenity=bicycle_parking' },
  { id: 'bike_rental', name: 'Shared bikes', icon: '🚲', color: '#0d9488', tag: 'amenity=bicycle_rental' },
  { id: 'charging', name: 'EV charging points', icon: '🔌', color: '#16a34a', tag: 'amenity=charging_station' },
  { id: 'bus_stop', name: 'Bus stops', icon: '🚌', color: '#ca8a04', tag: 'highway=bus_stop', type: 'node' },
  { id: 'station', name: 'Train stations', icon: '🚆', color: '#1d4ed8', tag: 'railway=station' },
  { id: 'library', name: 'Libraries', icon: '📚', color: '#9333ea', tag: 'amenity=library' },
  { id: 'book_exchange', name: 'Free book and give-away boxes', icon: '📦', color: '#a16207', tag: ['amenity=public_bookcase', 'amenity=give_box'] },
  { id: 'second_hand', name: 'Second-hand shops and repair cafés', icon: '🔁', color: '#7c3aed', tag: ['shop=second_hand', 'shop=charity', 'repair_cafe=yes'] },
  { id: 'community_centre', name: 'Neighbourhood and community centres', icon: '🏘️', color: '#ea580c', tag: 'amenity=community_centre' },
  { id: 'pharmacy', name: 'Pharmacies', icon: '💊', color: '#059669', tag: 'amenity=pharmacy' },
  { id: 'supermarket', name: 'Supermarkets', icon: '🛒', color: '#ea580c', tag: 'shop=supermarket' },
  { id: 'hospital', name: 'Hospitals', icon: '🏥', color: '#be123c', tag: 'amenity=hospital' },
  { id: 'school', name: 'Schools', icon: '🏫', color: '#4338ca', tag: 'amenity=school' },
  { id: 'childcare', name: 'Nurseries and childcare', icon: '🧸', color: '#c026d3', tag: ['amenity=kindergarten', 'amenity=childcare'] },
  { id: 'sports', name: 'Sports centres, pools and pitches', icon: '⚽', color: '#0e7490',
    tag: ['leisure=sports_centre;access!=private', 'leisure=swimming_pool;access!=private', 'leisure=fitness_centre', 'leisure=pitch;access!=private', 'leisure=stadium'] },
  { id: 'post_office', name: 'Post offices and parcel points', icon: '📮', color: '#b91c1c', tag: ['amenity=post_office', 'amenity=parcel_locker'] },
  { id: 'townhall', name: 'Town hall and service centres', icon: '🏛️', color: '#57534e', tag: 'amenity=townhall' },
  { id: 'defibrillator', name: 'Defibrillators (AED)', icon: '❤️', color: '#dc2626', tag: 'emergency=defibrillator', type: 'node' },
];
function withCityPlaces(list, extras = {}) {
  const out = list.map((p) => ({ ...p, ...(extras.patch?.[p.id] || {}) }));
  for (const { after, ...p } of extras.add || []) {
    const i = out.findIndex((q) => q.id === after);
    out.splice(i < 0 ? out.length : i + 1, 0, p);
  }
  return out;
}
export const PLACES = withCityPlaces(GLOBAL_PLACES, city.PLACE_EXTRAS);
/** Ids of the global overlays, which a city must not reuse. */
export const GLOBAL_OVERLAY_IDS = GLOBAL_OVERLAYS.map((o) => o.id);
/** Ids of the global place kinds, for `PLACE_EXTRAS.patch` keys and `add[].after` (see lib/validate-city.js). */
export const GLOBAL_PLACE_IDS = GLOBAL_PLACES.map((p) => p.id);
export const RECYCLING_PARKS = city.RECYCLING_PARKS || [];
// The city's own point maps (a KML a city publishes, say), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file }. The city file imports the saved file
// and turns it into `points` for a kind above.
export const FEEDS = city.FEEDS || [];

// Shops, food and services from OpenStreetMap. Unlike the everyday places these are many, so each
// group is asked from Overpass only when someone switches it on, for the whole city, and kept
// in the browser for a day. Volunteers keep OpenStreetMap current, so nothing here is kept by hand.
// `osm` are Overpass element filters (any of them).
const FOOD_SHOPS = 'supermarket|convenience|bakery|pastry|butcher|greengrocer|deli|cheese|seafood|organic|health_food|confectionery|chocolate|beverages|wine|alcohol|coffee|tea|farm|frozen_food|spices';
export const BUSINESSES = [
  { id: 'biz_food', name: 'Restaurants and takeaway', icon: '🍽️', color: '#be123c', osm: ['["amenity"~"^(restaurant|fast_food|food_court)$"]'] },
  { id: 'biz_drink', name: 'Cafés, bars and ice cream', icon: '☕', color: '#92400e', osm: ['["amenity"~"^(cafe|bar|pub|biergarten|ice_cream)$"]'] },
  { id: 'biz_groceries', name: 'Groceries, bakeries and food shops', icon: '🛒', color: '#ea580c', osm: [`["shop"~"^(${FOOD_SHOPS})$"]`] },
  { id: 'biz_shops', name: 'Other shops', icon: '🛍️', color: '#7c3aed', osm: [`["shop"]["shop"!~"^(${FOOD_SHOPS}|vacant|no|yes|hairdresser|beauty|massage|tattoo|laundry|dry_cleaning|copyshop|travel_agency|funeral_directors|estate_agent|car_repair|bicycle_repair)$"]`] },
  { id: 'biz_services', name: 'Hairdressers, laundries and services', icon: '✂️', color: '#0891b2', osm: ['["shop"~"^(hairdresser|beauty|massage|tattoo|laundry|dry_cleaning|copyshop|travel_agency|estate_agent|car_repair|bicycle_repair)$"]', '["amenity"~"^(bank|post_office|bureau_de_change|car_wash)$"]', '["office"~"^(insurance|estate_agent|lawyer|notary|accountant)$"]'] },
  { id: 'biz_health', name: 'Doctors, dentists and other care', icon: '🩺', color: '#059669', osm: ['["amenity"~"^(doctors|dentist|clinic|veterinary)$"]', '["healthcare"~"^(doctor|dentist|physiotherapist|psychotherapist|optometrist|midwife|podiatrist|speech_therapist)$"]', '["shop"~"^(optician|hearing_aids|medical_supply)$"]'] },
  { id: 'biz_stay', name: 'Hotels and places to stay', icon: '🏨', color: '#0f766e', osm: ['["tourism"~"^(hotel|hostel|guest_house|apartment)$"]'] },
];

// Signposted routes from OpenStreetMap route relations, drawn as lines. `route` matches the
// relation's route=* value. `network: true` kinds are the junction networks (fietsknooppunten,
// wandelknooppunten and the like): each relation is one leg between two numbered junctions, and
// the junction numbers (`junction` is their node tag) are drawn as small labels when zoomed in.
// Every other relation of that route=* value is a named, signposted route.
export const ROUTES = [
  { id: 'walk_routes', name: 'Signposted walks', icon: '🚶', color: '#15803d', route: ['hiking', 'foot', 'walking'] },
  { id: 'cycle_routes', name: 'Signposted cycle routes', icon: '🚴', color: '#c2410c', route: ['bicycle'] },
  { id: 'mtb_routes', name: 'Mountain bike trails', icon: '🚵', color: '#7c2d12', route: ['mtb'] },
  { id: 'cycle_network', name: 'Cycle junction network', icon: '🔢', color: '#ea580c', route: ['bicycle'], network: true, junction: 'rcn_ref' },
  { id: 'walk_network', name: 'Walking junction network', icon: '🔢', color: '#16a34a', route: ['hiking', 'foot', 'walking'], network: true, junction: 'rwn_ref' },
];
// Is this route relation one leg of a junction network? OpenStreetMap marks them with
// network:type=node_network; older ones only have a local or regional network and a ref like "23-41".
export function isNetworkLeg(t = {}) {
  if (t['network:type'] === 'node_network') return true;
  return /^[lr][cwh]n$/.test(t.network || '') && /^\s*\d+\s*[-–]\s*\d+\s*$/.test(t.ref || '') && !t.name;
}
/** The ROUTES kind a route relation's tags belong to, or undefined. */
export const routeKind = (t = {}) => ROUTES.find((r) => r.route.includes(t.route) && !!r.network === isNetworkLeg(t));

// The core sample: what the panel shows for a clicked point, top to bottom. What is nearby
// comes first, because that is what most people want to know about a place.
const ALL_STRATA = [
  { id: 'nearby', name: 'Within reach', tagline: 'Everyday places and routes from OpenStreetMap' },
  { id: 'sky', name: 'Sky', tagline: 'Rain, weather and air above this spot' },
  { id: 'surface', name: 'Surface', tagline: 'What covers the ground, and how high it is' },
  { id: 'outdoors', name: 'Outdoors', tagline: 'Woods, nature and play zones' },
  { id: 'rules', name: 'Rules', tagline: 'What the plans say may happen here' },
  { id: 'water', name: 'Water', tagline: 'Floods and groundwater' },
  { id: 'underground', name: 'Underground', tagline: 'Soil beneath your feet' },
  { id: 'home', name: 'Home', tagline: 'Buying, renting and safety, from official statistics' },
];
// A stratum shows only when something fills it: the Home stratum needs the city's HOUSING,
// Nearby, Sky and Surface always have global cards; the others need a city layer in them.
const ALWAYS = new Set(['nearby', 'sky', 'surface']);
/** Every stratum id a layer's `group` may use. */
export const STRATUM_IDS = ALL_STRATA.map((s) => s.id);
export const STRATA = ALL_STRATA.filter((s) => (s.id === 'home' ? city.HOUSING : ALWAYS.has(s.id) || (city.OVERLAYS || []).some((o) => o.group === s.id)));

// How people get around, for the "how far can I get" control on the Nearby cards.
// `kmh` is used for the straight-line fallback circle and for the time next to each place;
// `costing` is what the routing service is asked to follow streets with.
export const TRAVEL = [
  { id: 'walk', icon: '🚶', name: 'Walking', label: 'on foot', kmh: 4.8, costing: 'pedestrian', options: { pedestrian: { walking_speed: 4.8 } } },
  { id: 'slow', icon: '🧓', name: 'Slower walking', label: 'at a slow walk', hint: 'older people, small children, a sore knee', kmh: 3.2, costing: 'pedestrian', options: { pedestrian: { walking_speed: 3.2 } } },
  { id: 'wheel', icon: '♿', name: 'Wheelchair', label: 'by wheelchair', hint: 'avoids steps where the map knows about them', kmh: 3.6, costing: 'pedestrian', options: { pedestrian: { type: 'wheelchair', walking_speed: 3.6 } } },
  { id: 'bike', icon: '🚲', name: 'Bike', label: 'by bike', kmh: 15, costing: 'bicycle', options: { bicycle: { bicycle_type: 'Hybrid', cycling_speed: 15 } } },
  { id: 'car', icon: '🚗', name: 'Car', label: 'by car', hint: 'normal traffic, no parking time', kmh: 25, costing: 'auto' },
  { id: 'dist', icon: '📏', name: 'Just distance', label: '', hint: 'a plain circle, no travel time' },
];
export const TRAVEL_MINUTES = [5, 10, 15, 20, 30];
export const TRAVEL_METRES = [250, 500, 1000, 1500, 2000, 3000];
// Travel-time areas (isochrones). FOSSGIS e.V. runs this for free on donations; their terms allow
// low-traffic non-commercial sites, at most 1 request a second, with OpenStreetMap attribution.
export const ROUTING = { isochrone: 'https://valhalla1.openstreetmap.de/isochrone' };

// Public transport departures near a spot (js/transit.js). The city picks its providers, tried in
// order; the global default is Transitous, which covers many countries. `providers: []` hides it.
export const TRANSIT = { providers: ['transitous'], radius: 400, stops: 3, perStop: 4, ...(city.TRANSIT || {}) };

// Optional city parts: home prices, a glossary for what local services answer, lookup links.
export const HOUSING = city.HOUSING || null;
export const GLOSSARY = city.GLOSSARY || {};
const osm = (lat, lon) => `https://www.openstreetmap.org/#map=18/${lat}/${lon}`;
export const LOOKUP = { default: { text: 'OpenStreetMap', url: osm }, ...(city.LOOKUP || {}), osm: { text: 'OpenStreetMap', url: osm } };
// Where to look things up by hand for a layer from `sourceId`.
export const lookupLink = (sourceId, lat, lon) => { const l = LOOKUP[sourceId] || LOOKUP.default; return { text: l.text, href: l.url(lat, lon) }; };
export const LINKS = { osm, ...Object.fromEntries(Object.entries(LOOKUP).filter(([k]) => k !== 'default').map(([k, l]) => [k, l.url])), geopunt: LOOKUP.default.url };
