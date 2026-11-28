// Everything the map knows about its data lives here: sources (for the Almanac),
// base maps, overlay layers and the strata of the core sample.
//
// Flemish WMS layer names change from time to time, so most overlays are found at
// runtime: the app reads the service's GetCapabilities and picks the first layer whose
// name or title matches `match`. `fallback` is used when that lookup fails (for
// example when a server does not allow cross-origin requests).

export const LEUVEN = { center: [50.8798, 4.7005], zoom: 13, bounds: [[50.83, 4.62], [50.93, 4.79]] };

export const SOURCES = {
  osm: {
    title: 'OpenStreetMap', publisher: 'OpenStreetMap contributors', licence: 'ODbL 1.0',
    url: 'https://www.openstreetmap.org/copyright', via: 'Overpass API (live)',
    note: 'Everyday places (dog parks, playgrounds, fountains, toilets, stops), the city boundary and the base map.',
  },
  dv: {
    title: 'Digitaal Vlaanderen geo services', publisher: 'Digitaal Vlaanderen (Flemish government)',
    licence: 'Modellicentie Gratis Hergebruik (free reuse with attribution)',
    url: 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/geografische-webdiensten',
    via: 'WMS / WMTS (live)',
    note: 'GRB base map and buildings, aerial photos, the 1 m elevation model, Watertoets flood maps, land cover.',
  },
  omgeving: {
    title: 'Mercator public services', publisher: 'Departement Omgeving (Flemish government)',
    licence: 'Modellicentie Gratis Hergebruik', url: 'https://www.mercator.vlaanderen.be/',
    via: 'WMS (live)', note: 'Zoning (Gewestplan), noise maps and other spatial planning layers.',
  },
  dov: {
    title: 'Databank Ondergrond Vlaanderen (DOV)', publisher: 'Flemish government (VMM, VPO, DOV partners)',
    licence: 'Modellicentie Gratis Hergebruik', url: 'https://www.dov.vlaanderen.be/',
    via: 'WMS (live)', note: 'Soil map, groundwater level indicator, groundwater vulnerability.',
  },
  erfgoed: {
    title: 'Onroerend Erfgoed geo services', publisher: 'Agentschap Onroerend Erfgoed',
    licence: 'Modellicentie Gratis Hergebruik', url: 'https://www.onroerenderfgoed.be/',
    via: 'WMS (live)', note: 'Protected monuments and the built heritage inventory.',
  },
  worldcover: {
    title: 'ESA WorldCover 2021 (10 m)', publisher: 'ESA, produced by VITO (Mol, Belgium)', licence: 'CC BY 4.0',
    url: 'https://esa-worldcover.org/', via: 'Terrascope WMS (live)', note: 'Land cover class.',
  },
  openmeteo: {
    title: 'Open-Meteo forecast, air quality and elevation APIs', publisher: 'Open-Meteo.com',
    licence: 'CC BY 4.0', url: 'https://open-meteo.com/',
    via: 'JSON API (live)',
    note: 'Rain probability and amounts from national weather models (DWD ICON, Météo-France, KNMI and others blended for Leuven), air quality from Copernicus CAMS Europe, elevation from the Copernicus DEM GLO-90.',
  },
  rainviewer: {
    title: 'RainViewer radar mosaic', publisher: 'RainViewer', licence: 'Free API, attribution required',
    url: 'https://www.rainviewer.com/api.html', via: 'Tiles (live)',
    note: 'Rain radar of the last two hours. A stand-in until KMI/IRM radar is wired in (see docs/DATA.md).',
  },
  carto: {
    title: 'CARTO Positron base map', publisher: 'CARTO, data © OpenStreetMap contributors', licence: 'CC BY 3.0 (tiles), ODbL (data)',
    url: 'https://carto.com/attributions', via: 'Tiles', note: 'The default light base map.',
  },
};

const VL = 'https://geo.api.vlaanderen.be';
const wmts = (svc, layer, fmt = 'image/png') =>
  `${VL}/${svc}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=&FORMAT=${fmt}` +
  `&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;

export const BASEMAPS = [
  { id: 'light', name: 'Light', source: 'carto', url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', maxNativeZoom: 20 },
  { id: 'osm', name: 'OpenStreetMap', source: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19 },
  { id: 'grb', name: 'Flemish base map (GRB)', source: 'dv', url: wmts('GRB', 'grb_bsk'), maxNativeZoom: 21 },
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'dv', url: wmts('OMWRGBMRVL', 'omwrgbmrvl', 'image/jpeg'), maxNativeZoom: 21 },
];

const MERCATOR = 'https://www.mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms';
const DOV = 'https://www.dov.vlaanderen.be/geoserver/wms';
const ERFGOED = 'https://geo.onroerenderfgoed.be/geoserver/wms';

// Overlay layers. `group` matches a stratum id so the panel and the layer list line up.
export const OVERLAYS = [
  { id: 'radar', group: 'sky', name: 'Rain radar (last frame)', kind: 'rainviewer', source: 'rainviewer', opacity: 0.6 },

  { id: 'worldcover', group: 'surface', name: 'Land cover (ESA WorldCover)', kind: 'wms', source: 'worldcover',
    url: 'https://services.terrascope.be/wms/v2', match: /^WORLDCOVER_2021_MAP$/i, fallback: 'WORLDCOVER_2021_MAP', opacity: 0.6, query: true,
    explain: 'Each 10 m pixel classed as trees, grass, crops, built-up, water and so on.' },
  { id: 'bbk', group: 'surface', name: 'Land cover 1 m (Flanders)', kind: 'wms', source: 'dv',
    url: `${VL}/BBK/wms`, match: /bodembedekking|bbk/i, fallback: 'BBK1_19', opacity: 0.6, query: true,
    explain: 'The Flemish 1 m land cover map: buildings, roads, trees, low green, water, fields.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'dv',
    url: `${VL}/DHMV/wms`, match: /DTM.*1m|DHMVII_DTM|hillshade|hoogtemodel/i, fallback: 'DHMVII_DTM_1m', opacity: 0.55, query: true,
    explain: 'Digital terrain model from airborne LiDAR (DHM Vlaanderen II).' },
  { id: 'buildings', group: 'surface', name: 'Buildings (GRB)', kind: 'wms', source: 'dv',
    url: `${VL}/GRB/wms`, match: /^GRB_GBG$/i, fallback: 'GRB_GBG', opacity: 0.8, query: true, minZoom: 15,
    explain: 'Building footprints from the large-scale reference base map.' },

  { id: 'flood', group: 'water', name: 'Flood-prone areas', kind: 'wms', source: 'dv',
    url: `${VL}/Watertoets/wms`, match: /overstromingsgevoelig|overstroming/i, fallback: 'OVERSTROMINGSGEVOELIGE_GEBIEDEN', opacity: 0.6, query: true,
    explain: 'Where rivers or heavy rain can flood the land (Watertoets map used in planning permits).' },
  { id: 'gwlevel', group: 'water', name: 'Groundwater vs normal for the season', kind: 'wms', source: 'dov',
    url: DOV, match: /grondwaterstandsindicator|grondwaterstand.*indicator/i, fallback: 'gw_meetnetten:grondwaterstandsindicator_freatisch', opacity: 0.9, query: true, radius: 400,
    explain: 'Shallow groundwater wells, coloured by how high the water stands compared with other years at this time of year.' },
  { id: 'gwvuln', group: 'water', name: 'Groundwater vulnerability', kind: 'wms', source: 'dov',
    url: DOV, match: /kwetsbaarheid/i, fallback: 'gw_varia:kwetsbaarheidskaart', opacity: 0.55, query: true,
    explain: 'How easily pollution at the surface can reach the first aquifer.' },
  { id: 'soil', group: 'underground', name: 'Soil map', kind: 'wms', source: 'dov',
    url: DOV, match: /bodemtype|bodemkaart/i, fallback: 'bodemkaart:bodemtypes', opacity: 0.55, query: true,
    explain: 'The Belgian soil map: texture (sand, loam, clay) and drainage class.' },

  { id: 'zoning', group: 'rules', name: 'Zoning (Gewestplan)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, match: /gewestplan/i, fallback: 'lu:lu_gwp_rv', opacity: 0.55, query: true,
    explain: 'The 1970s regional land use plan, still the legal base layer wherever no newer plan (RUP) applies.' },
  { id: 'noise', group: 'rules', name: 'Road traffic noise (Lden)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, match: /geluid.*weg.*lden|wegverkeer.*lden|lden.*weg/i, fallback: '', opacity: 0.55, query: true,
    explain: 'Average road noise over day, evening and night, in decibels.' },
  { id: 'heritage', group: 'rules', name: 'Protected monuments', kind: 'wms', source: 'erfgoed',
    url: ERFGOED, match: /beschermd.*monument|aanduidingsobject/i, fallback: 'vioe_geoportaal:bes_monument', opacity: 0.8, query: true, radius: 25,
    explain: 'Buildings and sites protected as heritage.' },
];

// Everyday places from OpenStreetMap. `q` is the Overpass filter.
export const PLACES = [
  { id: 'dog_park', name: 'Dog parks', icon: '🐕', color: '#b45309', q: 'nwr["leisure"="dog_park"]' },
  { id: 'playground', name: 'Playgrounds', icon: '🛝', color: '#db2777', q: 'nwr["leisure"="playground"]' },
  { id: 'drinking_water', name: 'Drinking fountains', icon: '🚰', color: '#0284c7', q: 'nwr["amenity"="drinking_water"]' },
  { id: 'toilets', name: 'Public toilets', icon: '🚻', color: '#7c3aed', q: 'nwr["amenity"="toilets"]' },
  { id: 'bench', name: 'Picnic tables', icon: '🧺', color: '#65a30d', q: 'nwr["leisure"="picnic_table"]' },
  { id: 'bicycle_repair', name: 'Bike repair stations', icon: '🔧', color: '#0f766e', q: 'nwr["amenity"="bicycle_repair_station"]' },
  { id: 'bus_stop', name: 'Bus stops', icon: '🚌', color: '#ca8a04', q: 'node["highway"="bus_stop"]' },
  { id: 'station', name: 'Train stations', icon: '🚆', color: '#1d4ed8', q: 'nwr["railway"="station"]' },
  { id: 'library', name: 'Libraries', icon: '📚', color: '#9333ea', q: 'nwr["amenity"="library"]' },
  { id: 'defibrillator', name: 'Defibrillators (AED)', icon: '❤️', color: '#dc2626', q: 'node["emergency"="defibrillator"]' },
  { id: 'recycling', name: 'Recycling points', icon: '♻️', color: '#16a34a', q: 'nwr["amenity"="recycling"]' },
  { id: 'park', name: 'Parks', icon: '🌳', color: '#15803d', q: 'nwr["leisure"="park"]' },
];

// The core sample: what the panel shows for a clicked point, top to bottom.
export const STRATA = [
  { id: 'sky', name: 'Sky', tagline: 'Rain, weather and air above this spot' },
  { id: 'surface', name: 'Surface', tagline: 'What covers the ground, and how high it is' },
  { id: 'rules', name: 'Rules', tagline: 'What the plans say may happen here' },
  { id: 'water', name: 'Water', tagline: 'Floods and groundwater' },
  { id: 'underground', name: 'Underground', tagline: 'Soil beneath your feet' },
  { id: 'nearby', name: 'Within a 15-minute walk', tagline: 'Everyday places from OpenStreetMap' },
];

// A small Dutch to English glossary for attribute names and values the Flemish services return.
export const GLOSSARY = {
  bestemming: 'designated use', omschrijving: 'description', naam: 'name', type: 'type', klasse: 'class',
  woongebied: 'residential area', woongebieden: 'residential areas', industriegebied: 'industrial area',
  agrarisch: 'agricultural', 'agrarisch gebied': 'agricultural area', natuurgebied: 'nature area', bosgebied: 'forest area',
  parkgebied: 'park area', recreatiegebied: 'recreation area', 'gebied voor gemeenschapsvoorzieningen en openbare nutsvoorzieningen': 'area for public facilities and utilities',
  'effectief overstromingsgevoelig gebied': 'effectively flood-prone', 'mogelijk overstromingsgevoelig gebied': 'possibly flood-prone',
  bodemtype: 'soil type', textuur: 'texture', drainage: 'drainage', zand: 'sand', leem: 'loam', klei: 'clay', zandleem: 'sandy loam',
  hoogte: 'height', gebouw: 'building', hoofdgebouw: 'main building', bijgebouw: 'outbuilding', beschermd: 'protected', monument: 'monument',
  'zeer hoog': 'very high', hoog: 'high', normaal: 'normal', laag: 'low', 'zeer laag': 'very low',
};

// Where to look things up by hand when a live query is not possible.
export const LINKS = {
  geopunt: (lat, lon) => `https://www.geopunt.be/kaart?lat=${lat}&lon=${lon}&zoom=17`,
  dov: (lat, lon) => `https://www.dov.vlaanderen.be/portaal/?module=verkenner&pos=${lat},${lon}`,
  erfgoed: (lat, lon) => `https://inventaris.onroerenderfgoed.be/erfgoedobjecten?bbox=${lon - 0.002},${lat - 0.0015},${lon + 0.002},${lat + 0.0015}`,
  osm: (lat, lon) => `https://www.openstreetmap.org/#map=18/${lat}/${lon}`,
};
