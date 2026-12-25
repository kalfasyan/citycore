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
/** The city's id and its former ids (CITY.formerIds); cityFilter() filters the shared database on them. */
export const { CITY_IDS, cityFilter } = city;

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
    note: 'The area you can reach in a few minutes on foot, by wheelchair, bike or car, following real streets and paths; also the paths of a route you plan in My routes where the site has no street network saved, and always for hikes and bike routes that avoid hills. Run by volunteers; asked once per spot and profile, then remembered.',
  },
  heights: {
    title: 'Valhalla elevation service (worldwide, about 30 m)', publisher: 'FOSSGIS e.V. (Valhalla); heights from open terrain models', licence: 'Open terrain data, each model with its own attribution',
    url: 'https://valhalla.github.io/valhalla/elevation/', via: 'Height API (live, only when you ask, max 1 request a second)',
    note: 'The heights along one of My routes, for its climb, height chart and a better time estimate. Only asked when you press "Show the climb" or switch on "Heights" while planning, and then the route\'s line is sent. Valhalla\'s own elevation tools build their tiles from the Terrain Tiles on AWS Open Data (SRTM, EU-DEM, GMTED2010 and other public models, credited at github.com/tilezen/joerd/blob/master/docs/attribution.md); FOSSGIS does not say which set its server uses. Cells are about 30 m and can mix in roofs and treetops: checked against the Flemish 1 m LiDAR terrain model on 2026-12-07, it read 1 to 8 m high at four points in a Flemish city centre (35.2 m on a square where the ground is at 27.3 m). So the climb is smoothed for it, and a city can name a better model of its own (ROUTE_HEIGHTS in its city.js), which is then used first.',
  },
  transitous: {
    title: 'Transitous public transport', publisher: 'Transitous (community-run, on public GTFS feeds)', licence: 'Each feed\'s own open licence; non-commercial use only',
    url: 'https://transitous.org/sources/', via: 'MOTIS stop times API (live, keyless)',
    note: 'The next buses, trams and trains from the stops near a spot, with live delays where the operator shares them. Transitous gathers the open timetables and live feeds of operators worldwide; the list of feeds and their licences is behind the link.',
  },
  rainviewer: {
    title: 'RainViewer radar mosaic', publisher: 'RainViewer', licence: 'Free API, attribution required',
    url: 'https://www.rainviewer.com/api.html', via: 'Tiles (live)',
    note: 'Rain radar of the last two hours, one picture every 10 minutes (13 frames; its nowcast list was empty when checked 2026-12-11). A stand-in until a national weather service radar is wired in.',
  },
};
export const SOURCES = { ...GLOBAL_SOURCES, ...(city.SOURCES || {}) };

export const GLOBAL_BASEMAPS = [
  // 'Light' is the OSM map with a CSS filter (see .base-light in style.css), so it needs no API key.
  { id: 'light', name: 'Light', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19, className: 'base-light' },
  { id: 'osm', name: 'OpenStreetMap', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19 },
];
export const BASEMAPS = [...GLOBAL_BASEMAPS, ...(city.BASEMAPS || [])];

// Overlay layers. `group` matches a stratum id so the panel and the layer list line up.
const GLOBAL_OVERLAYS = [
  { id: 'radar', group: 'sky', name: 'Rain radar (last 2 hours)', kind: 'rainviewer', source: 'rainviewer', opacity: 0.6,
    explain: 'Where it rains, from weather radar: the latest picture, and a slider to play the last two hours and see the rain move.' },

  { id: 'worldcover', group: 'surface', name: 'Land cover (satellite, 10 m)', kind: 'worldcover', source: 'worldcover',
    url: 'https://titiler.terrascope.be/wms', layer: 'esa-worldcover-map-10m-2021-v2_map', opacity: 0.6, query: true, infoFormat: 'text/html',
    // The map draws and reads our own copy (js/worldcover.js); url and layer are for the library.
    explain: 'Each 10 m pixel classed as trees, grass, crops, built-up, water and so on.' },
  { id: 'satellite', group: 'surface', name: 'Latest satellite image', kind: 'sentinel', source: 'sentinel2',
    explain: 'The newest picture Sentinel-2 took of this area, in true colour at 10 m per pixel. Loaded only when you turn it on; set a cloud limit if the newest one is cloudy.' },
];
// Buses, trams and trains moving on the map (js/vehicles-layer.js), where the city uses Transitous.
// It belongs to the Nearby stratum (like the departures card); the drawer gives it a heading of its own.
const VEHICLES = { id: 'vehicles', group: 'nearby', icon: '🚆', name: 'Buses and trains, moving', kind: 'vehicles', source: 'transitous',
  explain: 'Every bus, tram and train in view, moving along its route. Where each one is comes from its live times (or the timetable), not GPS. Tap one to see where it goes; tap a station for its departures and arrivals.' };
const usesTransitous = (transit) => (transit?.providers || ['transitous']).includes('transitous');
export const OVERLAYS = [
  ...GLOBAL_OVERLAYS.filter((o) => o.id !== 'worldcover' || CITY.worldcover),
  ...(city.OVERLAYS || []),
  ...(usesTransitous(city.TRANSIT) ? [VEHICLES] : []),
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
  { id: 'toilets', name: 'Public toilets', icon: '🚻', color: '#7c3aed', tag: 'amenity=toilets;access!=private;access!=no' },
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
  { id: 'car_sharing', name: 'Shared cars', icon: '🚙', color: '#0369a1', tag: 'amenity=car_sharing',
    note: 'A car-sharing spot: members book a car in the app or on the website of the operator named here.' },
  { id: 'bus_stop', name: 'Bus stops', icon: '🚌', color: '#ca8a04', tag: 'highway=bus_stop', type: 'node' },
  // OpenStreetMap tags metro (and premetro, light rail) stations railway=station too, with station=subway
  // or station=light_rail: those are their own kind, so a metro stop never shows as a train station.
  // A funicular's stops (station=funicular) are railway=station as well, and are no train stations either.
  { id: 'station', name: 'Train stations', icon: '🚆', color: '#1d4ed8', tag: 'railway=station;station!=subway;station!=light_rail;station!=funicular' },
  { id: 'metro', name: 'Metro stations', icon: '🚇', color: '#7c3aed', tag: ['railway=station;station=subway', 'railway=station;station=light_rail'] },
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
  { id: 'police', name: 'Police stations', icon: '👮', color: '#1e3a8a', tag: 'amenity=police' },
  { id: 'fire_station', name: 'Fire stations', icon: '🚒', color: '#dc2626', tag: 'amenity=fire_station' },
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
/** The place kinds a given city shows, from its PLACE_EXTRAS (lib/validate-city.js checks any city, not only this one). */
export const placesFor = (extras) => withCityPlaces(GLOBAL_PLACES, extras);
/** Ids of the global overlays, which a city must not reuse. */
export const GLOBAL_OVERLAY_IDS = [...GLOBAL_OVERLAYS, VEHICLES].map((o) => o.id);
/** The shared overlays a given city shows (the land cover layer only where the city has its own copy). */
export const globalOverlaysFor = (city, transit) => [
  ...GLOBAL_OVERLAYS.filter((o) => o.id !== 'worldcover' || city?.worldcover),
  ...(usesTransitous(transit) ? [VEHICLES] : []),
];
/** Ids of the global place kinds, for `PLACE_EXTRAS.patch` keys and `add[].after` (see lib/validate-city.js). */
export const GLOBAL_PLACE_IDS = GLOBAL_PLACES.map((p) => p.id);
export const RECYCLING_PARKS = city.RECYCLING_PARKS || [];
// The city's own point maps (a KML a city publishes, say), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file }. The city file imports the saved file
// and turns it into `points` for a kind above.
export const FEEDS = city.FEEDS || [];
// The city's own terrain model for the heights along My routes (js/heights.js), or null: FOSSGIS Valhalla.
export const ROUTE_HEIGHTS = city.ROUTE_HEIGHTS || null;

// Translations of the names the city gives its layers, base maps and place kinds, keyed by the
// English name (js/i18n.js tn()). A name without an entry falls back to English.
export const TRANSLATIONS = city.TRANSLATIONS || {};

// Extra search words for local places, keyed by kind id (a place, route, layer or search-only kind
// in js/find.js): names people use that only make sense in this city, such as a hospital's nickname.
export const SEARCH_WORDS = city.SEARCH_WORDS || {};

// Shops, food and services from OpenStreetMap. Unlike the everyday places these are many, so each
// kind is asked from Overpass only when someone switches it on, for the whole city, and kept
// in the browser for a day. Volunteers keep OpenStreetMap current, so nothing here is kept by hand.
// The kinds, their sections, OpenStreetMap tags and Overture categories live in js/businesses.js.
export { BUSINESSES, BUSINESS_SECTIONS, businessOf } from './businesses.js';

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

// Everyday services, for the distances card and the cityScore (lib/access.js, lib/score.js).
// Each category gathers places the map already has: `places` are PLACES ids, `biz` BUSINESSES ids,
// with `only` / `not` filtering a business by its kind (the first word of its `what`).
// `weight` (importance 0 to 6), `half` (minutes at which the category scores half) and `choice`
// are the defaults a visitor can change. `choice: true` rewards having many within reach (cafés,
// shops, doctors): half the share comes from the nearest, a quarter each from the 3rd and the 10th
// nearest. `choice: false` where one is all you need: a train station, a bus stop, a park, the vet.
// `min`: fewer places than this in the city's data means "no data" rather than a real absence.
export const CATEGORIES = [
  { id: 'supermarket', name: 'Supermarkets', icon: '🛒', color: '#ea580c', from: [{ places: 'supermarket' }], weight: 5, half: 8, choice: true },
  { id: 'health', name: 'Doctors, pharmacies and hospitals', icon: '🩺', color: '#059669', from: [{ places: 'pharmacy' }, { places: 'hospital' }, { biz: 'biz_health' }, { biz: 'biz_dentist' }], weight: 5, half: 12, choice: true },
  // A train station opens up the rest of the country (work in other cities, the airport), so it
  // weighs most and people will go further for one than for a bus stop.
  { id: 'train', name: 'Train station', icon: '🚆', color: '#1d4ed8', from: [{ places: 'station' }], weight: 6, half: 15, choice: false, min: 0 },
  { id: 'bus', name: 'Bus stops', icon: '🚌', color: '#ca8a04', from: [{ places: 'bus_stop' }], weight: 3, half: 5, choice: false },
  { id: 'car_sharing', name: 'Shared cars', icon: '🚙', color: '#0369a1', from: [{ places: 'car_sharing' }], weight: 2, half: 8, choice: false, min: 1 },
  { id: 'green', name: 'Parks and playgrounds', icon: '🌳', color: '#15803d', from: [{ places: 'park' }, { places: 'playground' }], weight: 4, half: 6, choice: false },
  { id: 'eat', name: 'Restaurants and cafés', icon: '🍽️', color: '#be123c', from: [{ biz: 'biz_food' }, { biz: 'biz_drink' }], weight: 3, half: 10, choice: true },
  { id: 'sports', name: 'Sports and fitness', icon: '⚽', color: '#0e7490', from: [{ places: 'sports' }, { places: 'fitness_station' }], weight: 3, half: 15, choice: true },
  { id: 'schools', name: 'Schools and childcare', icon: '🏫', color: '#4338ca', from: [{ places: 'school' }, { places: 'childcare' }], weight: 2, half: 12, choice: true },
  { id: 'food_shops', name: 'Bakeries, butchers and other food shops', icon: '🥖', color: '#b45309', from: [{ biz: 'biz_bakery' }, { biz: 'biz_butcher' }, { biz: 'biz_fish' }, { biz: 'biz_greengrocer' }, { biz: 'biz_deli' }], weight: 2, half: 10, choice: true },
  { id: 'services', name: 'Library, post, bank and public services', icon: '🏛️', color: '#57534e', from: [{ places: 'library' }, { places: 'post_office' }, { places: 'townhall' }, { places: 'community_centre' }, { biz: 'biz_bank' }], weight: 2, half: 15, choice: false },
  { id: 'vet', name: 'Vets', icon: '🐶', color: '#65a30d', from: [{ biz: 'biz_vet' }], weight: 1, half: 15, choice: false, min: 1 },
  { id: 'dog_park', name: 'Dog parks', icon: '🐕', color: '#b45309', from: [{ places: 'dog_park' }], weight: 0, half: 10, choice: false, min: 1 },
];
// How steeply a category's score falls around its half-score time, and the presets in "What matters
// to me" (lib/score.js, js/everyday.js, docs/SCORING.md).
export const SCORE = { steep: 3, presets: {
  commuter: { mode: 'bike', weights: { supermarket: 4, health: 2, train: 6, bus: 3, car_sharing: 3, green: 2, eat: 3, sports: 2, schools: 0, food_shops: 2, services: 2, vet: 0, dog_park: 0 } },
  family: { mode: 'walk', weights: { supermarket: 5, health: 4, train: 5, bus: 3, car_sharing: 3, green: 5, eat: 2, sports: 3, schools: 5, food_shops: 2, services: 3, vet: 1, dog_park: 0 } },
  student: { mode: 'bike', weights: { supermarket: 5, health: 2, train: 6, bus: 2, car_sharing: 1, green: 3, eat: 5, sports: 4, schools: 0, food_shops: 2, services: 3, vet: 0, dog_park: 0 } },
  older: { mode: 'slow', weights: { supermarket: 5, health: 5, train: 4, bus: 5, car_sharing: 1, green: 4, eat: 3, sports: 1, schools: 0, food_shops: 3, services: 4, vet: 1, dog_park: 0 } },
} };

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
/** The travel time shown around a spot until the visitor picks another: a 5-minute walk. */
export const DEFAULT_MINUTES = 5;
export const TRAVEL_METRES = [250, 500, 1000, 1500, 2000, 3000];
// Travel-time areas (isochrones). FOSSGIS e.V. runs this for free on donations; their terms allow
// low-traffic non-commercial sites, at most 1 request a second, with OpenStreetMap attribution.
export const ROUTING = { isochrone: 'https://valhalla1.openstreetmap.de/isochrone' };

// Public transport departures near a spot (js/transit.js). The city picks its providers, tried in
// order; the global default is Transitous, which covers many countries. `providers: []` hides it.
export const TRANSIT = { providers: ['transitous'], radius: 400, stops: 3, perStop: 4, ...(city.TRANSIT || {}) };
// For trains (journeys between stations, station boards, a train's details) the city may name other
// providers, in order: Belgian cities put iRail first, for NMBS/SNCB's live delays, platforms and how busy.
TRANSIT.trains ||= TRANSIT.providers;

// Optional city parts: home prices, a glossary for what local services answer, lookup links.
export const HOUSING = city.HOUSING || null;
// When homes were built, per neighbourhood (Belgium only): { file }, saved by scripts/fetch-building-age.mjs.
export const BUILDING_AGE = city.BUILDING_AGE || null;
export const GLOSSARY = city.GLOSSARY || {};
const osm = (lat, lon) => `https://www.openstreetmap.org/#map=18/${lat}/${lon}`;
export const LOOKUP = { default: { text: 'OpenStreetMap', url: osm }, ...(city.LOOKUP || {}), osm: { text: 'OpenStreetMap', url: osm } };
// Where to look things up by hand for a layer from `sourceId`.
export const lookupLink = (sourceId, lat, lon) => { const l = LOOKUP[sourceId] || LOOKUP.default; return { text: l.text, href: l.url(lat, lon) }; };
export const LINKS = { osm, ...Object.fromEntries(Object.entries(LOOKUP).filter(([k]) => k !== 'default').map(([k, l]) => [k, l.url])) };
