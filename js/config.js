// Everything the map knows about its data lives here: sources (for the Almanac),
// base maps, overlay layers and the strata of the core sample.
//
// Each WMS overlay names its layer exactly in `layer`. These names were checked against the
// live servers on 2026-11-28 (see docs/DATA.md). An overlay may instead give a `match` pattern:
// the app then reads the service's GetCapabilities and picks the first layer whose name or
// title matches, with `fallback` used when that lookup fails. Exact names are preferred because
// some capabilities documents are huge (DOV's is over 20 MB).

export const LEUVEN = { center: [50.8798, 4.7005], zoom: 13, bounds: [[50.83, 4.62], [50.93, 4.79]] };

export const SOURCES = {
  osm: {
    title: 'OpenStreetMap', publisher: 'OpenStreetMap contributors', licence: 'ODbL 1.0',
    url: 'https://www.openstreetmap.org/copyright', via: 'Overpass API (live)',
    note: 'Everyday places (dog parks, playgrounds, fountains, toilets, litter bins, benches, stops), shops, restaurants and services with their opening hours, walking and cycle routes and their junctions, the city boundary and the base map.',
  },
  dv: {
    title: 'Digital Flanders map services (Digitaal Vlaanderen)', publisher: 'Digital Flanders agency (Flemish government)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)',
    url: 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/geografische-webdiensten',
    via: 'WMS / WMTS (live)',
    note: 'The official large-scale base map and its buildings (GRB), aerial photos, the 1 m terrain height model, land cover.',
  },
  vmm: {
    title: 'Waterinfo.be flood maps', publisher: 'Flanders Environment Agency (VMM)',
    licence: 'Free reuse with attribution', url: 'https://www.waterinfo.be/',
    via: 'WMS (live)', note: 'Flood-prone areas from rivers and from heavy rain (the maps used for the "water test" in building permits).',
  },
  omgeving: {
    title: 'Mercator public map services', publisher: 'Flemish Department of Environment and Spatial Development',
    licence: 'Free reuse with attribution', url: 'https://www.mercator.vlaanderen.be/',
    via: 'WMS (live)', note: 'Zoning (the regional land-use plan), noise maps, protected monuments and other spatial planning layers.',
  },
  anb: {
    title: 'Public forests and play zones', publisher: 'Agency for Nature and Forests (ANB)',
    licence: 'Free reuse with attribution', url: 'https://www.natuurenbos.be/',
    via: 'WMS via Mercator (live)', note: 'Woods and nature areas the Flemish government owns or manages, and the zones in them where you may roam freely or play.',
  },
  dov: {
    title: 'Flemish subsurface database (DOV)', publisher: 'Flemish government (DOV partners)',
    licence: 'Free reuse with attribution', url: 'https://www.dov.vlaanderen.be/',
    via: 'WMS (live)', note: 'Soil map, groundwater level indicator, groundwater vulnerability.',
  },
  erfgoed: {
    title: 'Flemish heritage map services', publisher: 'Flemish Heritage Agency (Onroerend Erfgoed)',
    licence: 'Free reuse with attribution', url: 'https://www.onroerenderfgoed.be/',
    via: 'WMS via Mercator (live)', note: 'Protected monuments.',
  },
  worldcover: {
    title: 'ESA WorldCover 2021 (10 m)', publisher: 'ESA, produced by VITO (Mol, Belgium)', licence: 'CC BY 4.0',
    url: 'https://esa-worldcover.org/', via: 'A copy of the Leuven area cut from ESA\'s files on AWS Open Data (the map is fixed, 2021)', note: 'Land cover class.',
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
    note: 'Rain probability and amounts from national weather models (DWD ICON, Météo-France, KNMI and others blended for Leuven), air quality from Copernicus CAMS Europe, elevation from the Copernicus DEM GLO-90.',
  },
  statbel: {
    title: 'Real estate sales per municipality (be.STAT)', publisher: 'Statbel (Statistics Belgium)',
    licence: 'Open data, credit Statbel', url: 'https://bestat.statbel.fgov.be/bestat/',
    via: 'be.STAT tables, saved in data/housing.json',
    note: 'Quarterly median sale prices of houses and apartments per municipality, from registered deeds of sale. Refreshed with scripts/fetch-housing.mjs.',
  },
  flanders: {
    title: 'Renting a home (vlaanderen.be)', publisher: 'Flemish government', licence: 'Information page',
    url: 'https://www.vlaanderen.be/de-huurprijs', via: 'Link only',
    note: 'Rules on rents in Flanders and the Huurschatter rent estimator it links to. No rent figures are shown on the map.',
  },
  police: {
    title: 'Police crime statistics', publisher: 'Federal Police (Belgium)', licence: 'Public statistics',
    url: 'https://www.politie.be/statistieken/nl/criminaliteit', via: 'Link only',
    note: 'Registered crime per municipality, by type of offence and year. Not published below the municipality, so the map shows no crime figures.',
  },
  valhalla: {
    title: 'Valhalla travel-time areas', publisher: 'FOSSGIS e.V. (Valhalla on OpenStreetMap data)', licence: 'OpenStreetMap data, ODbL 1.0',
    url: 'https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/', via: 'Isochrone API (live, max 1 request a second)',
    note: 'The area you can reach in a few minutes on foot, by wheelchair, bike or car, following real streets and paths. Run by volunteers; asked once per spot and profile, then remembered.',
  },
  awv: {
    title: 'Traffic zones from traffic signs', publisher: 'Agency for Roads and Traffic (Agentschap Wegen en Verkeer)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)', url: 'https://www.wegenenverkeer.be/open-data',
    via: 'WMS (live)', note: 'Zone 30, home zones (woonerf) and bike streets, derived from the traffic signs registered for every road in Flanders. Leuven has no low-emission zone; its car-free centre and circulation-plan sectors are published only as street lists on leuven.be.',
  },
  ecowerf: {
    title: 'Recycling parks (container parks) in Leuven', publisher: 'EcoWerf (waste authority for the Leuven region)', licence: 'Public information, linked to its source',
    url: 'https://www.ecowerf.be/recyclagepark-leuven', via: 'Addresses, opening hours, what is free and the fees, copied by hand into js/config.js (checked 2026-11-28)',
    note: 'The three recycling parks Leuven residents can use, with what they take and what it costs. Fees and hours change now and then: the popup links to the EcoWerf page.',
  },
  rainviewer: {
    title: 'RainViewer radar mosaic', publisher: 'RainViewer', licence: 'Free API, attribution required',
    url: 'https://www.rainviewer.com/api.html', via: 'Tiles (live)',
    note: 'Rain radar of the last two hours. A stand-in until KMI/IRM radar is wired in (see docs/DATA.md).',
  },
};

const VL = 'https://geo.api.vlaanderen.be';
const wmts = (svc, layer, fmt = 'image/png') =>
  `${VL}/${svc}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=&FORMAT=${fmt}` +
  `&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;

export const BASEMAPS = [
  // 'Light' is the OSM map with a CSS filter (see .base-light in style.css), so it needs no API key.
  { id: 'light', name: 'Light', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19, className: 'base-light' },
  { id: 'osm', name: 'OpenStreetMap', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19 },
  { id: 'grb', name: 'Flemish base map', source: 'dv', url: wmts('GRB', 'grb_bsk'), maxNativeZoom: 21 },
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'dv', url: wmts('OMWRGBMRVL', 'omwrgbmrvl'), maxNativeZoom: 21 },
];

const MERCATOR = 'https://www.mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms';
const DOV = 'https://www.dov.vlaanderen.be/geoserver/wms';
const AWV = 'https://opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms';
const WATERINFO = 'https://inspirepub.waterinfo.be/arcgis/services/informatieplicht';

// The Waterinfo flood maps return only a `gridcode`; these are its legend classes.
// The server draws them only at 1:25 000 or closer, which is zoom 15 and up.
const FLOOD_CLASSES = {
  field: 'gridcode',
  values: {
    0: 'No flooding modelled',
    1: 'Small chance of flooding under climate change',
    2: 'Small chance of flooding',
    3: 'Medium chance of flooding',
  },
};

// Overlay layers. `group` matches a stratum id so the panel and the layer list line up.
export const OVERLAYS = [
  { id: 'radar', group: 'sky', name: 'Rain radar (last frame)', kind: 'rainviewer', source: 'rainviewer', opacity: 0.6 },

  { id: 'worldcover', group: 'surface', name: 'Land cover (satellite, 10 m)', kind: 'worldcover', source: 'worldcover',
    url: 'https://titiler.terrascope.be/wms', layer: 'esa-worldcover-map-10m-2021-v2_map', opacity: 0.6, query: true, infoFormat: 'text/html',
    // The map draws and reads our own copy (js/worldcover.js); url and layer are for the library.
    explain: 'Each 10 m pixel classed as trees, grass, crops, built-up, water and so on.' },
  { id: 'satellite', group: 'surface', name: 'Latest satellite image', kind: 'sentinel', source: 'sentinel2',
    explain: 'The newest picture Sentinel-2 took of this area, in true colour at 10 m per pixel. Loaded only when you turn it on; set a cloud limit if the newest one is cloudy.' },
  { id: 'bbk', group: 'surface', name: 'Land cover 1 m (Flanders)', kind: 'wms', source: 'dv',
    url: `${VL}/BodemgebruikBodembedekking/wms`, layer: 'BBK1_21', opacity: 0.6, query: true, infoFormat: ['text/plain', 'text/html'], fields: ['LBLBODBED'],
    explain: 'The Flemish 1 m land cover map (2021): buildings, roads, trees, low green, water, fields.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'dv',
    url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', opacity: 0.55, query: true, infoFormat: ['text/plain', 'text/html'],
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane (2013–2015).' },
  { id: 'buildings', group: 'surface', name: 'Buildings', kind: 'wms', source: 'dv',
    url: `${VL}/GRB/wms`, layer: 'GRB_GBG', opacity: 0.8, query: true, minZoom: 15, fields: ['LBLTYPE', 'OPPERVL', 'OPNDATUM'],
    explain: 'Building outlines from the official Flemish base map.' },

  { id: 'flood', group: 'water', name: 'Flood-prone areas (rivers)', kind: 'wms', source: 'vmm',
    url: `${WATERINFO}/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer`, layer: '0', opacity: 0.6, query: true,
    minZoom: 15, infoFormat: 'text/html', classes: FLOOD_CLASSES,
    explain: 'Where the Dijle and other rivers can flood the land (the map used for the "water test" in building permits).' },
  { id: 'floodrain', group: 'water', name: 'Flood-prone areas (heavy rain)', kind: 'wms', source: 'vmm',
    url: `${WATERINFO}/overstromingsgevoelige_gebieden_pluviaal/MapServer/WMSServer`, layer: '0', opacity: 0.6, query: true,
    minZoom: 15, infoFormat: 'text/html', classes: FLOOD_CLASSES,
    explain: 'Where heavy rain itself can flood streets and fields, away from rivers.' },
  { id: 'gwlevel', group: 'water', name: 'Groundwater vs normal for the season', kind: 'wms', source: 'dov',
    url: DOV, layer: 'gw_varia:stand_freatisch', opacity: 0.9, query: true, radius: 400, fields: ['Relatief_percentiel', 'Trend', 'Datum'],
    explain: 'Shallow groundwater wells, coloured by how high the water stands compared with other years at this time of year.' },
  { id: 'gwvuln', group: 'water', name: 'Groundwater vulnerability', kind: 'wms', source: 'dov',
    url: DOV, layer: 'gw_bescherming:gwkwb_kwbschaal', opacity: 0.55, query: true, fields: ['kwetsbaarheidsschaal', 'watervoerende_laag', 'deklaag', 'dikte_onverzadigde_zone'],
    explain: 'How easily pollution at the surface can reach the first aquifer.' },
  { id: 'soil', group: 'underground', name: 'Soil map', kind: 'wms', source: 'dov',
    url: DOV, layer: 'bodemkaart:bodemtypes', opacity: 0.55, query: true, fields: ['Gegeneraliseerde_legende', 'Textuurklasse', 'Drainageklasse', 'Bodemtype'],
    explain: 'The Belgian soil map: what the soil is made of (sand, loam, clay) and how wet it usually is.' },

  { id: 'forests', group: 'outdoors', name: 'Public forests and nature reserves', kind: 'wms', source: 'anb',
    url: MERCATOR, layer: 'am:am_patdat', opacity: 0.5, query: true, fields: ['domeinnaam', 'regio', 'rechtenanb'],
    explain: 'Woods and nature areas owned or run by the Flemish nature agency (ANB), such as the Heverleebos and Meerdaalwoud.' },
  { id: 'playzones', group: 'outdoors', name: 'Free-roam and play zones in woods', kind: 'wms', source: 'anb',
    url: MERCATOR, layer: 'lu:lu_natbos_toegang_anb', opacity: 0.6, query: true, fields: ['naam', 'gebied', 'typegebied', 'toegang'],
    explain: 'Parts of public woods where you may leave the paths, and play zones where children may build huts and play freely.' },

  { id: 'zoning', group: 'rules', name: 'Zoning (regional land-use plan)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, layer: 'lu:lu_gwp_gv', opacity: 0.55, query: true, fields: ['svnaam', 'fasedatum'],
    explain: 'The regional land-use plan from the 1970s (the "gewestplan"). It still applies wherever no newer local plan has replaced it.' },
  { id: 'noise', group: 'rules', name: 'Road traffic noise', kind: 'wms', source: 'omgeving',
    url: MERCATOR, layer: 'hh:hh_weg_aan_lden_2021_c', opacity: 0.55, query: true, fields: ['categorie'],
    explain: 'Average road noise over day, evening and night, in decibels (2021 strategic noise map).' },
  // Traffic zones from the Flemish roads agency, derived from the traffic signs it registers for
  // every road (municipal roads too). Layer names from the dataset metadata on metadata.vlaanderen.be.
  { id: 'zone30', group: 'rules', name: 'Zone 30 (speed limit 30 km/h)', kind: 'wms', source: 'awv',
    url: AWV, layer: 'Afgeleide_zones_zone30', opacity: 0.45,
    explain: 'Streets inside a signposted 30 km/h zone, worked out from the traffic signs at its edges. Single 30 km/h streets outside a zone are not included.' },
  { id: 'woonerf', group: 'rules', name: 'Home zones (woonerf, walking pace)', kind: 'wms', source: 'awv',
    url: AWV, layer: 'Afgeleide_zones_woonerf', opacity: 0.6,
    explain: 'Home and play streets ("woonerf"): pedestrians may use the whole road, children may play, and cars drive at walking pace (20 km/h).' },
  { id: 'bikestreet', group: 'rules', name: 'Bike streets (fietsstraat)', kind: 'wms', source: 'awv',
    url: AWV, layer: 'Afgeleide_zones_fietsstraten', opacity: 0.7,
    explain: 'Streets where bikes may use the full width and cars may not overtake them; 30 km/h at most.' },
  { id: 'heritage', group: 'rules', name: 'Protected monuments', kind: 'wms', source: 'erfgoed',
    url: MERCATOR, layer: 'ps:ps_bes_monument', opacity: 0.8, query: true, radius: 25, fields: ['naam', 'type_naam', 'locatie', 'geld_start'],
    explain: 'Buildings and sites protected as heritage.' },
];

// Leuven's three recycling parks ("containerparken"), run by EcoWerf. OpenStreetMap does not tell
// them apart from ordinary glass banks reliably (many street containers are tagged as a "centre"),
// so they are kept here by hand from ecowerf.be (checked 2026-11-28). Positions are the parks'
// OpenStreetMap features. Only Leuven residents (eID) and students (temporary card) get in.
const PARK = {
  'open': 'Tue to Fri 12:30 to 19:30, Sat 09:00 to 16:00 (closed Sun, Mon and public holidays)',
  'free': 'electrical appliances, paint, chemicals and batteries, mattresses, tyres, cork, candles',
  'fee': 'per visit: €1.00 by bike, €3.04 by car, €9.13 with a trailer, €24.33 by van, for sorted glass, paper, PMD, plastics, metal, wood, garden waste, rubble, textiles; bulky waste €10.65 per half m³ extra',
  'not taken': 'rubbish bags and food and garden waste (GFT)',
  'who': 'Leuven residents with their eID, students with a temporary city card; pay by card, no cash',
};
export const RECYCLING_PARKS = [
  { name: 'Recycling park Wilsele', address: 'Aarschotsesteenweg 212, 3012 Wilsele', lat: 50.90383, lon: 4.71084, osm: 'node/1672536494' },
  { name: 'Recycling park Heverlee (Grauwmeer)', address: 'Grauwmeer 19, 3001 Heverlee', lat: 50.84487, lon: 4.72582, osm: 'way/90613914' },
  { name: 'Recycling park Kessel-Lo', address: 'Diestsesteenweg 504, 3010 Kessel-Lo', lat: 50.88558, lon: 4.74429, osm: 'way/138601716' },
].map(({ address, ...p }) => ({ ...p, tags: { address, ...PARK }, link: { text: 'Fees and rules at EcoWerf', href: 'https://www.ecowerf.be/recyclagepark-leuven' } }));

// Everyday places. Most come from OpenStreetMap: `tag` is `key=value`, `key!=value` or just `key`
// for "has this key", several joined by `;` must all hold, and a list means any of them.
// `type` limits the OSM element type (default: nodes, ways and relations, shown at their centre).
// A kind with `points` is kept in this file instead (`source` names where it came from).
// `note` is a line added to every popup of that kind.
const RECYCLE = 'amenity=recycling';
export const PLACES = [
  { id: 'dog_park', name: 'Dog parks', icon: '🐕', color: '#b45309', tag: 'leisure=dog_park' },
  { id: 'playground', name: 'Playgrounds', icon: '🛝', color: '#db2777', tag: 'leisure=playground' },
  { id: 'park', name: 'Parks', icon: '🌳', color: '#15803d', tag: 'leisure=park' },
  { id: 'drinking_water', name: 'Drinking fountains', icon: '🚰', color: '#0284c7', tag: 'amenity=drinking_water' },
  { id: 'toilets', name: 'Public toilets', icon: '🚻', color: '#7c3aed', tag: 'amenity=toilets' },
  { id: 'waste_basket', name: 'Litter bins', icon: '🗑️', color: '#475569', tag: 'amenity=waste_basket', type: 'node' },
  { id: 'recycling_park', name: 'Container parks (recycling parks)', icon: '🏗️', color: '#166534', source: 'ecowerf', points: RECYCLING_PARKS,
    note: 'Bulky waste can also be picked up at home: book it with the city cleaning service, 016 27 40 10.', link: { text: 'Leuven waste collection calendars', href: 'https://www.ecowerf.be/leuven' } },
  { id: 'glass', name: 'Glass bottle banks', icon: '🍾', color: '#0d9488', tag: [`${RECYCLE};recycling:glass_bottles=yes`, `${RECYCLE};recycling:glass=yes`],
    note: 'Bottles and jars only, between 07:00 and 22:00. Plate glass and drinking glasses go to a container park.' },
  { id: 'clothes', name: 'Clothes and shoe containers', icon: '👕', color: '#9333ea', tag: [`${RECYCLE};recycling:clothes=yes`, `${RECYCLE};recycling:shoes=yes`, `${RECYCLE};recycling:textiles=yes`],
    note: 'Clean, dry clothes, shoes tied in pairs and household textiles, in a closed bag.' },
  { id: 'recycling', name: 'All recycling points', icon: '♻️', color: '#16a34a', tag: RECYCLE },
  { id: 'bench', name: 'Benches', icon: '🪑', color: '#a16207', tag: 'amenity=bench', type: 'node' },
  { id: 'picnic_table', name: 'Picnic tables', icon: '🧺', color: '#65a30d', tag: 'leisure=picnic_table' },
  { id: 'fitness_station', name: 'Outdoor fitness', icon: '🤸', color: '#e11d48', tag: 'leisure=fitness_station' },
  { id: 'viewpoint', name: 'Viewpoints', icon: '🔭', color: '#4f46e5', tag: 'tourism=viewpoint' },
  { id: 'bicycle_repair', name: 'Bike repair stations', icon: '🔧', color: '#0f766e', tag: 'amenity=bicycle_repair_station' },
  { id: 'bicycle_parking', name: 'Bike parking', icon: '🅿️', color: '#0369a1', tag: 'amenity=bicycle_parking' },
  { id: 'bike_rental', name: 'Shared bikes (Velo, Blue-bike)', icon: '🚲', color: '#0d9488', tag: 'amenity=bicycle_rental' },
  { id: 'charging', name: 'EV charging points', icon: '🔌', color: '#16a34a', tag: 'amenity=charging_station' },
  { id: 'cycle_node', name: 'Cycle network junctions', icon: '🚲', color: '#c2410c', tag: 'rcn_ref', type: 'node' },
  { id: 'walk_node', name: 'Walking network junctions', icon: '🥾', color: '#166534', tag: 'rwn_ref', type: 'node' },
  { id: 'bus_stop', name: 'Bus stops', icon: '🚌', color: '#ca8a04', tag: 'highway=bus_stop', type: 'node' },
  { id: 'station', name: 'Train stations', icon: '🚆', color: '#1d4ed8', tag: 'railway=station' },
  { id: 'library', name: 'Libraries', icon: '📚', color: '#9333ea', tag: 'amenity=library' },
  { id: 'book_exchange', name: 'Free book and give-away boxes', icon: '📦', color: '#a16207', tag: ['amenity=public_bookcase', 'amenity=give_box'] },
  { id: 'second_hand', name: 'Second-hand shops and repair cafés', icon: '🔁', color: '#7c3aed', tag: ['shop=second_hand', 'shop=charity', 'repair_cafe=yes'],
    note: 'Includes De Kringwinkel shops. Broken appliance? Leuven Fixt runs repair cafés and a weekly repair hub by appointment.', link: { text: 'Leuven Fixt', href: 'https://www.leuvenfixt.be/' } },
  { id: 'community_centre', name: 'Neighbourhood and community centres', icon: '🏘️', color: '#ea580c', tag: 'amenity=community_centre' },
  { id: 'pharmacy', name: 'Pharmacies', icon: '💊', color: '#059669', tag: 'amenity=pharmacy',
    note: 'Closed? The pharmacy on duty tonight or this Sunday is listed on apotheek.be.', link: { text: 'Pharmacy on duty', href: 'https://www.apotheek.be/' } },
  { id: 'defibrillator', name: 'Defibrillators (AED)', icon: '❤️', color: '#dc2626', tag: 'emergency=defibrillator', type: 'node',
    note: 'In an emergency call 112 first. The operator can tell you where the nearest AED is.' },
];

// Shops, food and services from OpenStreetMap. Unlike the everyday places these are many, so each
// group is asked from Overpass only when someone switches it on, for the city of Leuven, and kept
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
// relation's route=* value.
export const ROUTES = [
  { id: 'walk_routes', name: 'Walking and hiking routes', icon: '🚶', color: '#15803d', route: ['hiking', 'foot', 'walking'] },
  { id: 'cycle_routes', name: 'Cycle routes', icon: '🚴', color: '#c2410c', route: ['bicycle'] },
  { id: 'mtb_routes', name: 'Mountain bike trails', icon: '🚵', color: '#7c2d12', route: ['mtb'] },
];

// The core sample: what the panel shows for a clicked point, top to bottom. What is nearby
// comes first, because that is what most people want to know about a place.
export const STRATA = [
  { id: 'nearby', name: 'Within reach', tagline: 'Everyday places and routes from OpenStreetMap' },
  { id: 'sky', name: 'Sky', tagline: 'Rain, weather and air above this spot' },
  { id: 'surface', name: 'Surface', tagline: 'What covers the ground, and how high it is' },
  { id: 'outdoors', name: 'Outdoors', tagline: 'Woods, nature and play zones' },
  { id: 'rules', name: 'Rules', tagline: 'What the plans say may happen here' },
  { id: 'water', name: 'Water', tagline: 'Floods and groundwater' },
  { id: 'underground', name: 'Underground', tagline: 'Soil beneath your feet' },
  { id: 'home', name: 'Home', tagline: 'Buying, renting and safety, from official statistics' },
];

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

// Buying and renting (see js/home.js). Prices come from data/housing.json; the urls are the
// be.STAT tables they were read from, so anyone can check them.
const BESTAT = 'https://bestat.statbel.fgov.be/bestat/crosstable.xhtml?view=';
export const HOUSING = {
  types: {
    houses: { short: 'Terraced or semi-detached house', icon: '🏘️', url: `${BESTAT}ebb1c75a-bad0-4794-b5da-698c5c950103` },
    detached: { short: 'Detached house', icon: '🏡', url: `${BESTAT}fa9b51ee-1887-43a7-8954-96a5c73425b5` },
    apartments: { short: 'Apartment', icon: '🏢', url: `${BESTAT}cdca21fd-2a16-44d8-ba60-7cd8f160defc` },
  },
  colors: ['#fef3c7', '#be123c'],
  links: {
    huurschatter: 'https://www.huurschatter.be',
    rentRules: 'https://www.vlaanderen.be/de-huurprijs',
    police: 'https://www.politie.be/statistieken/nl/criminaliteit',
    stadsmonitor: 'https://leuven.incijfers.be/mosaic/dashboard/stadsmonitor',
  },
};

// A small Dutch to English glossary for attribute names and values the Flemish services return.
export const GLOSSARY = {
  bestemming: 'designated use', omschrijving: 'description', naam: 'name', type: 'type', klasse: 'class',
  woongebied: 'residential area', woongebieden: 'residential areas', industriegebied: 'industrial area',
  agrarisch: 'agricultural', 'agrarisch gebied': 'agricultural area', natuurgebied: 'nature area', bosgebied: 'forest area',
  parkgebied: 'park area', recreatiegebied: 'recreation area', 'gebied voor gemeenschapsvoorzieningen en openbare nutsvoorzieningen': 'area for public facilities and utilities',
  gebied: 'area', regio: 'region', beheer: 'management', typegebied: 'kind of zone', toegang: 'open', 'permanente speelzone': 'play zone, all year', 'het hele jaar door': 'all year round', 'effectief overstromingsgevoelig gebied': 'effectively flood-prone', 'mogelijk overstromingsgevoelig gebied': 'possibly flood-prone',
  textuur: 'texture', drainage: 'drainage', zand: 'sand', leem: 'loam', klei: 'clay', zandleem: 'sandy loam',
  hoogte: 'height', gebouw: 'building', hoofdgebouw: 'main building', bijgebouw: 'outbuilding', beschermd: 'protected', monument: 'monument',
  'zeer hoog': 'very high', hoog: 'high', provincie: 'province', 'vlaams-brabant': 'Flemish Brabant', normaal: 'normal', laag: 'low', 'zeer laag': 'very low',
  domeinnaam: 'name of the wood', rechtenanb: 'how the agency holds it', eigendom: 'owned by the Flemish government',
  'technisch beheer conform bosdecreet': 'owned by someone else, managed by the agency', 'protocol landsverdediging': 'army land, managed by the agency',
  'vrij toegankelijke zone': 'free-roam zone (you may leave the paths)', zomerspeelzone: 'summer play zone', '1 juli - 31 aug': '1 July to 31 August',
  // Soil map (DOV)
  'gegeneraliseerde legende': 'soil', textuurklasse: 'made of', drainageklasse: 'how wet', bodemtype: 'soil code',
  'droge leem': 'dry loam', 'vochtige leem': 'moist loam', 'natte leem': 'wet loam', 'droge zandleem': 'dry sandy loam',
  'vochtig zandleem': 'moist sandy loam', 'nat zandleem': 'wet sandy loam', 'droog zand': 'dry sand', 'vochtig zand': 'moist sand',
  'vochtige klei': 'moist clay', 'natte klei': 'wet clay', 'vochtige zwklei': 'moist heavy clay', veen: 'peat',
  antropogeen: 'built over, dug up or raised by people', 'klei-complexen': 'mixed clay soils', 'zwklei-complex': 'mixed heavy clay soils',
  'droog zand antr': 'dry sand, reworked by people', 'vochtig zand ant': 'moist sand, reworked by people',
  'lemig zand': 'loamy sand', 'licht zandleem': 'light sandy loam', 'zware klei': 'heavy clay', 'stenige leem': 'stony loam',
  'klei + leem': 'clay and loam', 'zware klei + zandleem + lemig zand': 'heavy clay, sandy loam and loamy sand', 'klei + zandleem + zand': 'clay, sandy loam and sand',
  'droog, niet gleyig': 'dry, drains well', 'matig droog, zwak gleyig': 'fairly dry, a little wet deep down',
  'matig nat, matig gleyig': 'fairly wet, often waterlogged in winter', 'nat, sterk gleyig met reductiehorizont': 'wet, groundwater close below',
  'nat met relatief hoge ligging, sterk gleyig': 'wet, on slightly higher ground', 'zeer nat, zeer sterk gleyig met reductiehorizont': 'very wet',
  'zeer nat met relatief hoge ligging, zeer sterk gleyig': 'very wet, on slightly higher ground', 'uiterst nat, gereduceerd': 'extremely wet, waterlogged all year',
  'complex van zeer droog, niet gleyig tot matig nat, matig gleyig': 'mixed: from very dry to fairly wet',
  'complex van droog, zwak gleyig tot matig droog, matig gleyig': 'mixed: from dry to fairly dry',
  'complex van nat met relatief hoge ligging, sterk gleyig tot zeer nat met relatief hoge ligging, zeer sterk gleyig': 'mixed: wet to very wet',
  // Groundwater vulnerability (DOV)
  kwetsbaarheidsschaal: 'vulnerability', 'watervoerende laag': 'groundwater layer made of', deklaag: 'covering layer', 'dikte onverzadigde zone': 'depth to groundwater',
  'uiterst kwetsbaar': 'extremely vulnerable', 'zeer kwetsbaar': 'very vulnerable', kwetsbaar: 'vulnerable', 'matig kwetsbaar': 'moderately vulnerable',
  'weinig kwetsbaar': 'slightly vulnerable', 'kwetsbaar / matig kwetsbaar': 'vulnerable to moderately vulnerable',
  'zeer kwetsbaar / matig kwetsbaar': 'very to moderately vulnerable', 'zeer kwetsbaar / weinig kwetsbaar': 'very to slightly vulnerable', 'geen data': 'no data',
  'leemhoudend of kleihoudend zand': 'sand with some loam or clay', '=< 5 m en/of zandig': '5 m or less, and/or sandy', lemig: 'loamy', kleiig: 'clayey',
  '=< 5 m en/of zandig / lemig': '5 m or less and/or sandy, or loamy', 'niet bepalend': 'does not matter here', '> 10 m': 'more than 10 m', '=< 10 m': '10 m or less',
  // Groundwater level (DOV)
  'relatief percentiel': 'level compared with past years', trend: 'since last month', datum: 'measured on',
  'p0-p10': 'very low', '<p10': 'very low', 'p10-p30': 'lower than normal', 'p30-p70': 'normal for the season', 'p70-p90': 'higher than normal', 'p90-p100': 'very high', '>p90': 'very high',
  gestegen: 'rising', gelijk: 'steady', gedaald: 'falling',
  // Zoning (regional land-use plan)
  svnaam: 'zoned as', fasedatum: 'decided on',
  'agrarische gebieden': 'farmland', 'landschappelijk waardevolle agrarische gebieden': 'farmland with valuable landscape', natuurgebieden: 'nature area',
  'woongebieden met landelijk karakter': 'housing, village character', woonuitbreidingsgebieden: 'reserved for future housing', woonpark: 'housing in a green, park-like setting',
  parkgebieden: 'park', bufferzones: 'buffer zone', groengebieden: 'green area', bosgebieden: 'forest',
  'gebieden voor gemeenschapsvoorzieningen en openbaar nut': 'public services and utilities (schools, hospitals, utilities)',
  'woongebieden met cultureel, historische en/of esthetische waarde': 'housing with cultural, historic or visual value',
  'milieubelastende industrieën': 'heavy industry', industriegebieden: 'industry', "ambachtelijke bedrijven en kmo's": 'small businesses and workshops',
  'gebied voor stedelijke ontwikkeling': 'area for urban development', 'gebieden voor dagrecreatie': 'day recreation (sports, leisure)', recreatiegebieden: 'recreation',
  'bestaande autosnelwegen': 'motorway', 'militaire gebieden': 'army land', woonreservegebieden: 'housing reserve', dienstverleningsgebieden: 'offices, shops and services',
  'bestaande waterwegen': 'waterway', universiteitspark: 'university park', 'regionaal bedrijventerrein met openbaar karakter': 'regional business park, open to the public',
  'gebied met hoofdkwartierfunctie': 'headquarters area', transportzone: 'transport zone', 'pleisterplaats voor nomaden of woonwagenbewoners': 'site for travellers and caravan dwellers',
  'natuurgebieden met wetenschappelijke waarde of natuurreservaten': 'nature of scientific value, or nature reserve',
  // Land cover 1 m (BBK)
  lblbodbed: 'ground cover', gebouwen: 'buildings', autowegen: 'roads', 'overig afgedekt': 'other paved surface', 'spoorwegen (afgedekt)': 'railway (paved)',
  'overig onafgedekt': 'bare soil, gravel or sand', 'akker (lbgebrperc)': 'farm field', 'gras, struiken': 'grass and shrubs', bomen: 'trees',
  'gras, struiken (lbgebrperc)': 'grass and shrubs (on farm land)', 'gras, struiken (wbn)': 'grass and shrubs (by a road)', 'bomen (wbn)': 'trees (by a road)',
  'onafgedekt (wbn)': 'unpaved (by a road)', 'spoorwegen (onafgedekt)': 'railway (gravel)', 'gras, struiken (wtz)': 'grass and shrubs (by water)', 'bomen (wtz)': 'trees (by water)',
  // Buildings (GRB) and monuments
  lbltype: 'kind', oppervl: 'ground area', opndatum: 'surveyed on', 'gebouw afgezoomd met virtuele gevels': 'building with partly estimated walls',
  type_naam: 'protection', 'type naam': 'protection', locatie: 'address', 'geld start': 'protected since', 'beschermd monument': 'protected monument',
  categorie: 'noise level',
};

// Where to look things up by hand when a live query is not possible.
export const LINKS = {
  geopunt: (lat, lon) => `https://www.geopunt.be/kaart?lat=${lat}&lon=${lon}&zoom=17`,
  dov: (lat, lon) => `https://www.dov.vlaanderen.be/portaal/?module=verkenner&pos=${lat},${lon}`,
  erfgoed: (lat, lon) => `https://inventaris.onroerenderfgoed.be/erfgoedobjecten?bbox=${lon - 0.002},${lat - 0.0015},${lon + 0.002},${lat + 0.0015}`,
  osm: (lat, lon) => `https://www.openstreetmap.org/#map=18/${lat}/${lon}`,
};
