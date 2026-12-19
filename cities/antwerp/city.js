// Antwerp, BE: everything that makes the map about Antwerp. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- antwerp`.

import { loadTreatmentAreas, plantName, readingHtml, PLANT_SVG } from '../../lib/treatment-areas.js';
import { buildingAgeAreas, buildingAgeLegend } from '../../lib/building-age.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'antwerp',
  name: 'Antwerp',
  aliases: ['antwerpen', 'anvers'],
  country: 'BE',
  region: 'Flanders', // where the regional layers apply, for messages (e.g. the region or country)
  // Centre: the admin_centre node of the boundary relation (node 1765433658). The box holds the whole
  // municipality, from Hoboken and Wilrijk in the south to the port at Berendrecht-Zandvliet-Lillo in the
  // north: the relation's ways run 51.1433-51.3776 N, 4.2176-4.5091 E (OSM API, relation version 129, 2026-12-14).
  center: [51.2211, 4.3997], zoom: 13,
  bounds: [[51.14, 4.21], [51.38, 4.51]],
  // The boundary in OpenStreetMap. relation 59518: admin_level 8, ref:INS 11002, designation stad. Since the
  // 2025 merger it holds ten districts, Borsbeek included (subarea 59501). Checked through the OSM API, 2026-12-14.
  osmArea: { name: 'Antwerpen', adminLevel: 8, relation: 59518 },
  timezone: 'Europe/Brussels',
  // Map grids people give x/y in (lib/coords.js); the first is the default. Belgian Lambert 72
  // (BD72, still used by most Flemish services) and Lambert 2008 (ETRS89), both built into lib/coords.js.
  crs: [
    { id: 'lambert72', epsg: 31370, aliases: ['l72'] },
    { id: 'lambert2008', epsg: 3812, aliases: ['l08', 'l2008'] },
  ],
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'be', viewbox: [4.21, 51.38, 4.51, 51.14] },
  languages: ['en', 'nl', 'fr'],
  // Spots from OpenStreetMap (OSM API, 2026-12-14): a node's position, or the mean of a way's points.
  tryHere: [
    { name: '🏛️ Grote Markt (town hall square)', lat: 51.2212, lon: 4.4000 }, // way 26495372
    { name: '🚆 Antwerpen-Centraal station', lat: 51.2160, lon: 4.4211 }, // node 348421822
    { name: '🌳 Stadspark', lat: 51.2120, lon: 4.4147 }, // way 4344313
    { name: '🏛️ MAS museum', lat: 51.2290, lon: 4.4048 }, // way 25364883
  ],
  surprise: '🎲 Somewhere in Antwerp…', // optional local joke for "Surprise me"
  // The layers the welcome card offers to switch on: ones that show something at the city's zoom.
  welcomeLayers: ['noise', 'heritage', 'soil', 'buildingage', 'airindex'],
};

// ---------- 2. Local and regional publishers (optional) ----------
// Flanders-wide and Belgium-wide publishers, ported from cities/leuven/city.js (same endpoints and layers).
export const SOURCES = {
  fin_cadastre: {
    title: 'Characteristics of the cadastral parcels: condition of the building', publisher: 'FPS Finance (land register) and Statbel',
    licence: 'CC BY 4.0 (FPS Finance); Statbel open data licence (sector outlines)',
    url: 'https://publish.geo.be/geonetwork/srv/api/records/857b351e-51ca-11eb-a86d-3448ed25ad7c',
    via: 'Saved once a year in data/building-age/ by scripts/fetch-building-age.mjs',
    note: 'How many homes in each neighbourhood (statistical sector) were built in each period, from the land register; sector outlines from Statbel. The year of a single building is not public.',
  },
  dv: {
    title: 'Digital Flanders map services (Digitaal Vlaanderen)', publisher: 'Digital Flanders agency (Flemish government)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)',
    url: 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/geografische-webdiensten',
    via: 'WMS / WMTS (live)',
    note: 'The official large-scale base map and its buildings (GRB), aerial photos, the 1 m terrain height model, land cover.',
  },
  dhmv: {
    title: 'Digital Elevation Model Flanders II, terrain model 1 m (DHMV II DTM)', publisher: 'Digital Flanders agency (Flemish government)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)',
    url: 'https://www.vlaanderen.be/datavindplaats/catalogus/digitaal-hoogtemodel-vlaanderen-ii-dtm-raster-1-m',
    via: 'WMS GetFeatureInfo (live, only when you ask for the climb of one of My routes)',
    note: 'The height of the bare ground, with buildings and trees taken out, from airborne LiDAR flown in 2013-2015 (on average 16 points per m², heights to a few centimetres). Used for the climb of My routes in Flanders and Brussels.',
  },
  irceline: {
    title: 'Air quality maps (RIO-IFDM)', publisher: 'IRCEL-CELINE (Belgian Interregional Environment Agency)',
    licence: 'CC BY 4.0', url: 'https://github.com/irceline/open_data',
    via: 'WMS (live, hourly)', note: 'Hourly air quality across Belgium at street-block detail: measurements from the three regions\' stations spread over the map by the RIO-IFDM model, which adds the effect of nearby roads and chimneys. More detailed than the Copernicus model behind the Air quality card.',
  },
  vmm: {
    title: 'Waterinfo.be flood maps', publisher: 'Flanders Environment Agency (VMM)',
    licence: 'Free reuse with attribution', url: 'https://www.waterinfo.be/',
    via: 'WMS (live)', note: 'Flood-prone areas from rivers and from heavy rain (the maps used for the "water test" in building permits).',
  },
  omgeving: {
    title: 'Mercator public map services', publisher: 'Flemish Department of Environment and Spatial Development',
    licence: 'Free reuse with attribution', url: 'https://www.mercator.vlaanderen.be/',
    via: 'WMS (live)', note: 'Zoning: the 1970s regional plan (gewestplan) and the newer plans that replace it in many places, from the DSI platform (special plans, BPA, and regional, provincial and municipal spatial implementation plans, RUP); noise maps, protected monuments and other spatial planning layers.',
  },
  anb: {
    title: 'Public forests and play zones', publisher: 'Agency for Nature and Forests (ANB)',
    licence: 'Free reuse with attribution', url: 'https://www.natuurenbos.be/',
    via: 'WMS via Mercator (live)', note: 'Woods and nature areas the Flemish government owns or manages, and the zones in them where you may roam freely or play.',
  },
  dov: {
    title: 'Flemish subsurface database (DOV)', publisher: 'Flemish government (DOV partners)',
    licence: 'Free reuse with attribution', url: 'https://www.dov.vlaanderen.be/',
    via: 'WMS (live)', note: 'Soil map, groundwater level indicator, groundwater vulnerability, shrink-swell sensitivity, rain infiltration (Doorgrondkaart), average highest and lowest groundwater levels (GxG, by VMM) and ground heat conductivity.',
  },
  vmm_sewer: {
    title: 'Sewer inventory Flanders (Rioolinventaris Vlaanderen)', publisher: 'Flanders Environment Agency (VMM)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)',
    url: 'https://www.vlaanderen.be/datavindplaats/catalogus/rioolinventaris-vlaanderen-03-07-2025',
    via: 'WMS (live)',
    note: 'The sewer network of Flanders as VMM holds it (edition 3 July 2025, scale 1:10 000): pipes, key points, installations and the area each treatment plant serves. VMM asks for the credit "Bron: VMM".',
  },
  erfgoed: {
    title: 'Flemish heritage map services', publisher: 'Flemish Heritage Agency (Onroerend Erfgoed)',
    licence: 'Free reuse with attribution', url: 'https://www.onroerenderfgoed.be/',
    via: 'WMS via Mercator (live)', note: 'Protected monuments.',
  },
  awv: {
    title: 'Traffic zones from traffic signs', publisher: 'Agency for Roads and Traffic (Agentschap Wegen en Verkeer)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)', url: 'https://www.wegenenverkeer.be/open-data',
    via: 'WMS (live)', note: 'Zone 30, home zones (woonerf) and bike streets, derived from the traffic signs registered for every road in Flanders.',
  },
  irail: {
    title: 'iRail train times', publisher: 'iRail (open-source API on NMBS/SNCB open data)', licence: 'NMBS/SNCB open data, via iRail',
    url: 'https://docs.irail.be/', via: 'Liveboard API (live, keyless, max 3 requests a second)',
    note: 'Departures of Belgian trains with live delays and platforms. Used when Transitous does not answer.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/antwerp/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
  // City of Antwerp's own open geodata (cities/antwerp/DATA.md, "City of Antwerp layers").
  antwerpen: {
    title: 'Open geodata of the City of Antwerp', publisher: 'Stad Antwerpen',
    licence: 'Gratis Open Data Licentie stad Antwerpen (free reuse, commercial included; credit "bron stad Antwerpen")',
    url: 'https://www.antwerpen.be/info/gratis-open-data-licentie', via: 'WMS (live)',
    note: 'The low-emission zone, paid-parking and resident-permit zones, and the districts, from the city\'s geodata portal.',
  },
};

const VL = 'https://geo.api.vlaanderen.be';
const wmts = (svc, layer, fmt = 'image/png') =>
  `${VL}/${svc}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=&FORMAT=${fmt}` +
  `&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;


// Extra base maps, after the global Light and OpenStreetMap ones.
export const BASEMAPS = [
  { id: 'grb', name: 'Flemish base map', source: 'dv', url: wmts('GRB', 'grb_bsk'), maxNativeZoom: 21 },
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'dv', url: wmts('OMWRGBMRVL', 'omwrgbmrvl'), maxNativeZoom: 21 },
];

const MERCATOR = 'https://www.mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms';
const DOV = 'https://www.dov.vlaanderen.be/geoserver/wms';
const AWV = 'https://opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms';
const WATERINFO = 'https://inspirepub.waterinfo.be/arcgis/services/informatieplicht';
const ANTWERPEN = 'https://geodata.antwerpen.be/arcgissql/services/P_Portal';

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

// Request rules for regional hosts, merged into js/net.js. The Flemish services publish no limits
// for GetFeatureInfo, so they get the mild default (2 at a time, 0.15 s apart); add a host here
// when its publisher states a limit: 'host.example': { concurrency, gap (ms), ttl (ms) }.
export const HOSTS = {
  // The heights along one of My routes are up to 120 tiny GetFeatureInfo answers from the terrain
  // model, asked only when the visitor presses "Show the climb". 4 at a time keeps a route to a few
  // seconds. Heights do not change, so answers are kept a day.
  'geo.api.vlaanderen.be': { concurrency: 4, gap: 40, ttl: 24 * 3600e3 },
};

// Heights along My routes (lib/route-heights.js, js/heights.js): the Flemish LiDAR terrain model,
// bare ground at 1 m, one GetFeatureInfo per point. Checked in Leuven on 2026-12-07 (not re-checked
// from the Antwerp session). Covers Flanders and Brussels; outside it, or if it does not answer,
// the climb falls back to FOSSGIS Valhalla. Bounds from the DHMV WCS capabilities (all of Flanders,
// so they include Antwerp).
export const ROUTE_HEIGHTS = {
  kind: 'wms-point', url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', source: 'dhmv', service: 'Digitaal Vlaanderen',
  bounds: [[50.64, 2.52], [51.51, 5.94]],
};

// ---------- 3a. Map keys for the layers below (js/legend.js) ----------
// Copied from cities/leuven/city.js: classes and colours were read from each publisher's own legend
// (checked there on 2026-11-28). Keys that list only the classes occurring in Leuven (soil, zoning)
// or colours sampled at Leuven's heights (terrain) are left out or shortened: see DATA.md.
const KEYS = {
  // DOV layers added 2026-12-17 (see DATA.md). Colours from the service's own GetLegendGraphic.
  shrinkswell: {
    lead: 'How much the ground in the top 5 m can shrink when it dries out and swell when it gets wet again. This movement can crack walls and foundations.',
    items: [
      { c: '#D7191C', label: 'Very high', nl: 'Zeer hoog' },
      { c: '#FDAE42', label: 'High', nl: 'Hoog' },
      { c: '#FFFF63', label: 'Moderate', nl: 'Matig' },
      { c: '#7CC127', label: 'Low', nl: 'Laag' },
      { c: '#12682C', label: 'Very low', nl: 'Zeer laag' },
    ],
    note: 'A first indication from a geological model, not a survey of one plot: before building, a soil test on the plot is still needed. Tree roots and a dry summer make shrinking worse. The publisher draws this map only when zoomed out, so up close it looks blurry.',
  },
  raininfil: {
    lead: 'Where rain can soak into the ground and be stored, and where it stays at the surface, based on the height of the land, the soil and the layers below.',
    items: [
      { c: '#FFBD00', label: 'Orange: higher ground, rain soaks in easily into a thick water-bearing layer', nl: 'Oranje gronden' },
      { c: '#F0F0F0', label: 'White: slopes, rain soaks in moderately', nl: 'Witte gronden' },
      { c: '#4D7FB8', label: 'Blue: lower ground, rain soaks in with difficulty and stays on top longer', nl: 'Blauwe gronden' },
    ],
    note: 'Darker blue or orange means more so. Orange ground suits infiltration (a rain garden, a soakaway); on blue ground, plan for water staying on top. A model: check on the spot. The publisher draws it only when zoomed out a little, so up close it looks blurry.',
  },
  ghg: {
    lead: 'How close the groundwater usually comes to the surface in the wettest part of the year (late winter), in metres below the ground.',
    ramp: { colors: ['#DEF5E5', '#B4E2D7', '#60BCBA', '#54A0AF', '#3D6998', '#263B55', '#0B0405'], ticks: ['0 m', '1 m', '2 m', '3 m', '5 m', '10 m', '20 m'] },
    note: 'Light: water close below the surface, so wet cellars and soggy gardens are more likely. Dark: deep. A model from more than 5,000 wells measured from 2010 to 2024, at 10 m detail: a guide, not exact for one plot.',
  },
  glg: {
    lead: 'How deep the groundwater usually sinks in the driest part of the year (late summer), in metres below the ground.',
    ramp: { colors: ['#DEF5E5', '#B4E2D7', '#60BCBA', '#54A0AF', '#3D6998', '#263B55', '#0B0405'], ticks: ['0 m', '1 m', '2 m', '3 m', '5 m', '10 m', '20 m'] },
    note: 'Light: water stays close below the surface even in summer. Dark: deep. A model from more than 5,000 wells measured from 2010 to 2024, at 10 m detail: a guide, not exact for one plot.',
  },
  heatcond: {
    lead: 'How well the ground down to 100 m (or to the bedrock) carries heat: what matters for a heat pump with boreholes in the ground.',
    ramp: { colors: ['#FFFFFF', '#000000'], ticks: ['1.6 W/m·K', '3.0 W/m·K'] },
    note: 'Darker conducts heat better, so the same heat pump needs shorter boreholes. Averages over squares of 100 m by 100 m (Robeyn and Hoes, 2011).',
  },
  bbk: {
    lead: 'What covers the ground, square metre by square metre (2021).',
    items: [
      { c: '#af0000', label: 'Buildings', nl: 'Gebouwen' },
      { c: '#646464', label: 'Roads', nl: 'Autowegen' },
      { c: '#7d7d7d', label: 'Other paved surfaces (car parks, squares, yards)', nl: 'Overig afgedekt' },
      { c: '#969696', label: 'Railways', nl: 'Spoorwegen' },
      { c: '#00afff', label: 'Water', nl: 'Water' },
      { c: '#af9664', label: 'Bare soil, gravel or sand', nl: 'Overig onafgedekt' },
      { c: '#ffff7d', label: 'Farm fields', nl: 'Akker' },
      { c: '#96ff00', c2: '#c8ff00', label: 'Grass and shrubs', nl: 'Gras, struiken' },
      { c: '#00c800', c2: '#009600', label: 'Trees', nl: 'Bomen' },
    ],
    note: 'Lighter or darker shades of the same colour are the same kind of cover, mapped from a different register (for example farm parcels or road verges).',
  },
  dtm: {
    lead: 'How high the bare ground is above sea level, measured from a plane with a laser (1 m detail). Buildings and trees are left out.',
    items: [],
    note: 'The colours stretch to fit the heights in view, so click a spot for its exact height.',
  },
  buildings: {
    lead: 'The outline of every building, from the official Flemish base map.',
    items: [
      { c: '#FA7D69', s: '#bd3232', label: 'Main building (a house, shop or office)', nl: 'Hoofdgebouw' },
      { c: '#FA9B87', s: '#bd3232', label: 'Outbuilding (a shed, garage or annex)', nl: 'Bijgebouw' },
      { c: '#FAB9A5', s: '#bd3232', label: 'Building whose walls were partly estimated', nl: 'Gebouw afgezoomd met virtuele gevels' },
    ],
  },
  flood: {
    lead: 'How likely the land is to flood when rivers and streams overflow.',
    items: [
      { c: '#00458a', label: 'Medium chance: a flood about once every 100 years', nl: 'Middelgrote kans' },
      { c: '#2b76e3', label: 'Small chance: about once every 1,000 years', nl: 'Kleine kans' },
      { c: '#8abcf9', label: 'Small chance, but only in the climate expected by 2100', nl: 'Kleine kans onder klimaatverandering' },
    ],
    note: 'No colour means no flooding was modelled here. This is the map used when you apply for a building permit (the "water test").',
  },
  floodrain: {
    lead: 'How likely streets and fields are to flood from heavy rain itself, away from rivers.',
    items: [
      { c: '#00458a', label: 'Medium chance: a flood about once every 100 years', nl: 'Middelgrote kans' },
      { c: '#2b76e3', label: 'Small chance: about once every 1,000 years', nl: 'Kleine kans' },
      { c: '#8abcf9', label: 'Small chance, but only in the climate expected by 2100', nl: 'Kleine kans onder klimaatverandering' },
    ],
    note: 'No colour means no flooding was modelled here.',
  },
  gwlevel: {
    lead: 'Groundwater wells. The colour says how high the water stands compared with the same time of year in the past.',
    items: [
      { c: '#1374FF', label: 'Very high (among the highest 10%)', nl: 'Zeer hoog' },
      { c: '#CDD1FF', label: 'Higher than normal', nl: 'Hoger dan normaal' },
      { c: '#F2F2F2', label: 'Normal for the season', nl: 'Normaal' },
      { c: '#D09D6C', label: 'Lower than normal', nl: 'Lager dan normaal' },
      { c: '#6C3500', label: 'Very low (among the lowest 10%)', nl: 'Zeer laag' },
    ],
    shapes: [
      { kind: 'up', label: 'Rising since last month', nl: 'Gestegen' },
      { kind: 'diamond', label: 'Steady', nl: 'Stabiel' },
      { kind: 'down', label: 'Falling since last month', nl: 'Gedaald' },
    ],
    note: 'There are only a few wells, so zoom out to find the nearest one. Updated monthly.',
  },
  gwvuln: {
    lead: 'How easily pollution spilled on the ground could reach the groundwater below.',
    items: [
      { c: '#D43114', label: 'Extremely vulnerable', nl: 'Uiterst kwetsbaar' },
      { c: '#D46310', label: 'Very vulnerable', nl: 'Zeer kwetsbaar' },
      { c: '#F7F031', label: 'Vulnerable', nl: 'Kwetsbaar' },
      { c: '#789A4A', label: 'Moderately vulnerable', nl: 'Matig kwetsbaar' },
      { c: '#3E6E5A', label: 'Slightly vulnerable', nl: 'Weinig kwetsbaar' },
      { c: '#E1E1E1', label: 'No data', nl: 'Geen data' },
    ],
    note: 'Sandy soil and shallow groundwater make a place more vulnerable; a thick layer of clay or loam protects it.',
  },
  forests: {
    lead: 'Woods and nature areas run by the Flemish Agency for Nature and Forests (ANB). Most are open to walkers.',
    items: [
      { c: '#005500', label: 'Owned by the Flemish government', nl: 'Eigendom' },
      { c: '#EFA903', label: 'Owned by someone else, managed by the agency', nl: 'Technisch beheer' },
      { c: '#AAAA00', label: 'Army land, managed by the agency', nl: 'Protocol landsverdediging' },
    ],
  },
  playzones: {
    lead: 'Places in public woods where you may leave the paths.',
    items: [
      { c: '#FF0000', label: 'Play zone: children may play, climb and build huts, all year', nl: 'Permanente speelzone' },
      { c: '#FFD37F', label: 'Summer play zone (1 July to 31 August only)', nl: 'Zomerspeelzone' },
      { c: '#FFFF00', label: 'Free-roam zone: walk anywhere, off the paths', nl: 'Vrij toegankelijke zone' },
    ],
  },
  plans: {
    lead: 'Newer zoning plans that replace the 1970s gewestplan where they lie. Colours follow the DSI legend of each plan. Tap a spot for the plan, its phase and the rule there.',
    items: [],
  },
  noise: {
    lead: 'Average road traffic noise over a whole day, with evening and night noise counted extra (2021).',
    items: [
      { c: '#FFF173', label: '55–60 dB: noticeable' },
      { c: '#FFBF00', label: '60–65 dB: loud' },
      { c: '#FF7700', label: '65–70 dB: very loud' },
      { c: '#E60000', label: '70–75 dB: next to a main road' },
      { c: '#A80000', label: '75 dB or more: right beside heavy traffic' },
    ],
    note: 'No colour: under 55 dB, or a road too small to be mapped. The World Health Organization advises keeping road noise under 53 dB on this measure.',
  },
  heritage: {
    lead: 'Buildings and sites protected by law because of their history or beauty.',
    items: [{ c: '#A80000', label: 'Protected monument', nl: 'Beschermd monument' }],
    note: 'Owners need permission before changing a protected monument.',
  },
};

// ---------- 3. Map layers from regional map services (WMS) ----------
// `group` is the stratum of the core sample (sky, surface, outdoors, rules, water, underground).
// Air quality, hourly, from IRCEL-CELINE's high-resolution RIO-IFDM model. Layer names, time dimension
// (hourly, default the latest hour) and EPSG:3857 checked in GetCapabilities on 2026-12-11; GetMap,
// GetFeatureInfo (JSON, one value in GRAY_INDEX) and CORS checked from the published site the same day (DATA.md).
const IRCEL = 'https://geo.irceline.be/rioifdm/wms';
const ircelKey = (layer, lead) => ({
  lead,
  image: `https://geo.irceline.be/rioifdm/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image%2Fpng&width=20&height=20&layer=${layer}`,
  imageAlt: 'The colour classes, from the publisher',
  note: 'The latest hour IRCEL-CELINE has published, usually one to two hours old. A model map, not a sensor on your street.',
});
// When the homes in each neighbourhood were built (layer 'buildingage'), saved by scripts/fetch-building-age.mjs.
export const BUILDING_AGE = { file: 'data/building-age/antwerp.json' };

export const OVERLAYS = [
  { id: 'airindex', group: 'sky', air: true, name: 'Air quality map (index, hourly)', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'belaqi', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', digits: 0, of: 'On the Belgian index from 1 (excellent) to 10 (horrible), for the last hour.' },
    legend: ircelKey('belaqi', 'The Belgian air quality index (BelAQI) for the last hour, from 1 (excellent) to 10 (horrible).'),
    explain: 'How clean the air is, hour by hour, street block by street block: the Belgian air quality index combining fine dust, nitrogen dioxide and ozone.' },
  { id: 'no2', group: 'sky', name: 'Exhaust gas (NO₂) map, hourly', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'no2_hmean', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', unit: 'µg/m³', of: 'Nitrogen dioxide, average of the last hour.' },
    legend: ircelKey('no2_hmean', 'Nitrogen dioxide in the last hour, in µg/m³. It comes mostly from traffic, so busy roads stand out.'),
    explain: 'Nitrogen dioxide from exhaust, hour by hour. Highest along busy roads and at rush hour.' },
  { id: 'pm25', group: 'sky', name: 'Fine dust (PM2.5) map, hourly', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'pm25_hmean', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', unit: 'µg/m³', of: 'Fine dust (PM2.5), average of the last hour.' },
    legend: ircelKey('pm25_hmean', 'Fine dust (PM2.5) in the last hour, in µg/m³. From traffic, wood stoves, industry and farming, and blown in from far away.'),
    explain: 'The smallest dust, which reaches deep into the lungs, hour by hour.' },
  { id: 'soot', group: 'sky', name: 'Soot (black carbon) map, hourly', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'bc_hmean', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', unit: 'µg/m³', digits: 2, of: 'Black carbon (soot), average of the last hour.' },
    legend: ircelKey('bc_hmean', 'Black carbon (soot) in the last hour, in µg/m³: the part of fine dust that comes from burning, mostly diesel engines and wood stoves.'),
    explain: 'Soot from engines and stoves, hour by hour. It shows the street-to-street differences best.' },
  { id: 'bbk', group: 'surface', name: 'Land cover 1 m (Flanders)', kind: 'wms', source: 'dv', legend: KEYS.bbk,
    url: `${VL}/BodemgebruikBodembedekking/wms`, layer: 'BBK1_21', opacity: 0.6, query: true, infoFormat: ['text/plain', 'text/html'], fields: ['LBLBODBED'],
    explain: 'The Flemish 1 m land cover map (2021): buildings, roads, trees, low green, water, fields.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'dv', legend: KEYS.dtm,
    url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', opacity: 0.55, query: true, infoFormat: ['text/plain', 'text/html'],
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane (2013–2015).' },
  { id: 'buildings', group: 'surface', name: 'Buildings', kind: 'wms', source: 'dv', legend: KEYS.buildings,
    url: `${VL}/GRB/wms`, layer: 'GRB_GBG', opacity: 0.8, query: true, minZoom: 15, fields: ['LBLTYPE', 'OPPERVL', 'OPNDATUM'],
    explain: 'Building outlines from the official Flemish base map.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'buildingage', group: 'surface', name: 'Building age (by neighbourhood)', kind: 'areas', source: 'fin_cadastre',
    areasUrl: BUILDING_AGE.file, toAreas: buildingAgeAreas, opacity: 0.45, query: true,
    none: 'Outside the neighbourhoods we have building ages for.',
    legend: {
      lead: 'When the typical (middle) home in each neighbourhood was built: houses and apartments, from the land register.',
      items: buildingAgeLegend(),
      note: 'Per neighbourhood, not per building: the construction year of a single building is not public in Belgium.',
    },
    explain: 'From the land register (FPS Finance), per neighbourhood. The year of a single building is not public.' },
  { id: 'flood', group: 'water', name: 'Flood-prone areas (rivers)', kind: 'wms', source: 'vmm', legend: KEYS.flood,
    url: `${WATERINFO}/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer`, layer: '0', opacity: 0.6, query: true,
    minZoom: 15, infoFormat: 'text/html', classes: FLOOD_CLASSES,
    explain: 'Where rivers and streams can flood the land (the map used for the "water test" in building permits).' },
  { id: 'floodrain', group: 'water', name: 'Flood-prone areas (heavy rain)', kind: 'wms', source: 'vmm', legend: KEYS.floodrain,
    url: `${WATERINFO}/overstromingsgevoelige_gebieden_pluviaal/MapServer/WMSServer`, layer: '0', opacity: 0.6, query: true,
    minZoom: 15, infoFormat: 'text/html', classes: FLOOD_CLASSES,
    explain: 'Where heavy rain itself can flood streets and fields, away from rivers.' },
  { id: 'gwlevel', group: 'water', name: 'Groundwater vs normal for the season', kind: 'wms', source: 'dov', legend: KEYS.gwlevel,
    url: DOV, layer: 'gw_varia:stand_freatisch', opacity: 0.9, query: true, radius: 400, fields: ['Relatief_percentiel', 'Trend', 'Datum'],
    explain: 'Shallow groundwater wells, coloured by how high the water stands compared with other years at this time of year.' },
  { id: 'gwvuln', group: 'water', name: 'Groundwater vulnerability', kind: 'wms', source: 'dov', legend: KEYS.gwvuln,
    url: DOV, layer: 'gw_bescherming:gwkwb_kwbschaal', opacity: 0.55, query: true, fields: ['kwetsbaarheidsschaal', 'watervoerende_laag', 'deklaag', 'dikte_onverzadigde_zone'],
    explain: 'How easily pollution at the surface can reach the first aquifer.' },
  { id: 'soil', group: 'underground', name: 'Soil map', kind: 'wms', source: 'dov', legend: KEYS.soil,
    url: DOV, layer: 'bodemkaart:bodemtypes', opacity: 0.55, query: true, fields: ['Gegeneraliseerde_legende', 'Textuurklasse', 'Drainageklasse', 'Bodemtype'],
    explain: 'The Belgian soil map: what the soil is made of (sand, loam, clay) and how wet it usually is.' },
  // DOV layers added 2026-12-17. The first two are only drawn and answered by the publisher when zoomed
  // out (1:5 000 and 1:10 000 or wider): radius 150 asks at about 1:10 600, maxNativeZoom 15 enlarges
  // the last tiles drawn. All five checked in GetCapabilities and GetFeatureInfo (see DATA.md).
  { id: 'shrinkswell', group: 'underground', name: 'Soil that shrinks and swells', kind: 'wms', source: 'dov', legend: KEYS.shrinkswell,
    url: DOV, layer: 'plastische_gronden:krimp_zwel', opacity: 0.55, query: true, radius: 150, radiusForScale: true, maxNativeZoom: 15,
    classes: { field: 'Categorie_gevoeligheid', values: { '-9999': 'Not mapped here', 0: 'Not classified', 1: 'Very low', 2: 'Low', 3: 'Moderate', 4: 'High', 5: 'Very high' } },
    explain: 'How much the ground can shrink in dry spells and swell when wet again, which can crack walls. A first indication: a soil test on the plot is needed before building.' },
  { id: 'raininfil', group: 'water', name: 'Where rain soaks into the ground', kind: 'wms', source: 'dov', legend: KEYS.raininfil,
    url: DOV, layer: 'klimaat:klimaat_doorgrondkaart', opacity: 0.6, query: true, radius: 150, radiusForScale: true, maxNativeZoom: 16, fields: ['type', 'score'],
    explain: 'Orange ground lets rain soak in and stores it underground; on blue ground rain stays at the surface longer. The score runs from 5 (bluest) to 30 (most orange).' },
  { id: 'ghg', group: 'water', name: 'Groundwater depth, wettest season (GHG)', kind: 'wms', source: 'dov', legend: KEYS.ghg,
    url: DOV, layer: 'gxg:ghg_mmv_main', opacity: 0.6, query: true,
    value: { field: 'GHG-waarde_m-mv', unit: 'm below ground', digits: 1, of: 'Average highest groundwater level, usually reached in late winter. A model estimate: it can be off by a metre or more.' },
    explain: 'How close the groundwater comes to the surface in a wet season. Under about 1 m, wet cellars and waterlogged gardens are more likely.' },
  { id: 'glg', group: 'water', name: 'Groundwater depth, driest season (GLG)', kind: 'wms', source: 'dov', legend: KEYS.glg,
    url: DOV, layer: 'gxg:glg_mmv_main', opacity: 0.6, query: true,
    value: { field: 'GLG-waarde_m-mv', unit: 'm below ground', digits: 1, of: 'Average lowest groundwater level, usually reached in late summer. A model estimate: it can be off by a metre or more.' },
    explain: 'How deep the groundwater sinks in a dry season: what trees, gardens and wells have to reach.' },
  { id: 'heatcond', group: 'underground', name: 'Ground heat conductivity (for heat pumps)', kind: 'wms', source: 'dov', legend: KEYS.heatcond,
    url: DOV, layer: 'geothermie:geothermie_lambda', opacity: 0.5, query: true,
    value: { field: 'Lambda_W_per_mK', unit: 'W/m·K', digits: 2, of: 'Average over the top 100 m. In Flanders it runs from about 1.6 to 3.0; higher is better for a heat pump with boreholes.' },
    explain: 'How well the ground carries heat, which sets how long the boreholes of a ground-source heat pump must be.' },
  // Sewer inventory (VMM, edition 3 July 2025). Layer names and fields from GetCapabilities and
  // GetFeatureInfo, checked 2026-12-09 (see DATA.md). The service's own legend images could not be read
  // from the test environment, so these layers have no hand-made key: the map key shows the explanation.
  // minZoom: the service draws pipes only at 1:18 899 or closer (zoom 15 at this latitude), points at 1:47 247 (zoom 13).
  { id: 'sewer', group: 'underground', name: 'Sewer pipes', kind: 'wms', source: 'vmm_sewer',
    url: `${VL}/VMM/wms`, layer: 'Rioolstrng', opacity: 0.9, query: true, radius: 15, minZoom: 15, infoFormat: 'text/html',
    fields: ['LBLWATER', 'LBLSTATUS', 'NAAMBEHEER', 'NAAMZVG', 'STRAATNM'],
    explain: 'The public sewer pipes under the street, and which water they carry: sewage (or sewage mixed with rain), or clean water such as rain.' },
  { id: 'sewerpoints', group: 'underground', name: 'Sewer key points', kind: 'wms', source: 'vmm_sewer',
    url: `${VL}/VMM/wms`, layer: 'Rioolpunt', opacity: 0.9, query: true, radius: 15, minZoom: 13, infoFormat: 'text/html',
    fields: ['LBLTYPE', 'LBLSTATUS', 'NAAMBEHEER', 'NAAMZVG'],
    explain: 'Points on the sewer network, such as inspection chambers where the pipes can be reached, and places where water leaves the network.' },
  { id: 'sewerplants', group: 'underground', name: 'Sewer installations', kind: 'wms', source: 'vmm_sewer',
    url: `${VL}/VMM/wms`, layer: 'Rioolinsta', opacity: 0.9, query: true, radius: 15, infoFormat: 'text/html',
    fields: ['NAAMINSTAL', 'LBLTYPE', 'NAAMBEHEER', 'NAAMZVG'],
    explain: 'Installations on the sewer network: pumping stations, overflows, storage basins, and the plants that clean sewage before it goes back to a stream.' },
  // Drawn by the app from VMM's OGC API (the WMS draws these areas in a pale mint that is practically
  // invisible): the areas over the city (Zuivergeb), the treatment plants (Rioolinsta, CQL2 filter
  // TYPEINSTAL='wzIn') joined to their area by CODEZVG. See lib/treatment-areas.js and DATA.md.
  { id: 'sewerareas', group: 'underground', name: 'Sewage treatment areas', kind: 'areas', source: 'vmm_sewer',
    loadAreas: ({ bounds, getJson }) => loadTreatmentAreas(bounds, getJson),
    pointIcon: PLANT_SVG, pointName: plantName, reading: readingHtml,
    // When VMM's OGC API is down (seen 2026-12-11: HTTP 400 from its gateway for every request, while
    // its WMS answered), the card still names the spot's area from the WMS layer Zuivergeb
    // (GetFeatureInfo as text/html: NAAMZVG, CODEZVG), without the plant's place and distance.
    fallbackInfo: {
      url: `${VL}/VMM/wms`, layer: 'Zuivergeb',
      render: (f, { t, esc }) => (f.NAAMZVG ? `<p><b>${esc(f.NAAMZVG)}</b></p><p>${esc(t('sewer.area_only', { area: f.NAAMZVG }))}</p>` : ''),
    },
    opacity: 0.18, query: true,
    none: 'Not in a sewage treatment area on the VMM map: the sewage here is not sent to a public treatment plant.', noneKey: 'sewer.none',
    legend: {
      lead: 'Each colour is the area whose sewage goes to the same treatment plant; the droplet marks the plant.',
      items: [
        { c: '#2b83ba', label: 'A treatment area, named on the map (each has its own colour)' },
        { c: '#1d8fd1', kind: 'icon', icon: '💧', label: 'Treatment plant, with its name' },
      ],
      note: 'Areas and plants: VMM sewer inventory. Names are as VMM writes them. The line from a spot to its plant is straight, not along the pipes.',
    },
    explain: 'The area whose sewage goes to the same treatment plant: click to see which plant cleans the water from this spot.' },

  { id: 'forests', group: 'outdoors', name: 'Public forests and nature reserves', kind: 'wms', source: 'anb', legend: KEYS.forests,
    url: MERCATOR, layer: 'am:am_patdat', opacity: 0.5, query: true, fields: ['domeinnaam', 'regio', 'rechtenanb'],
    explain: 'Woods and nature areas owned or run by the Flemish nature agency (ANB).' },
  { id: 'playzones', group: 'outdoors', name: 'Free-roam and play zones in woods', kind: 'wms', source: 'anb', legend: KEYS.playzones,
    url: MERCATOR, layer: 'lu:lu_natbos_toegang_anb', opacity: 0.6, query: true, fields: ['naam', 'gebied', 'typegebied', 'toegang'],
    explain: 'Parts of public woods where you may leave the paths, and play zones where children may build huts and play freely.' },

  { id: 'zoning', group: 'rules', name: 'Zoning: 1970s regional plan (gewestplan)', kind: 'wms', source: 'omgeving', legend: KEYS.zoning,
    url: MERCATOR, layer: 'lu:lu_gwp_gv', opacity: 0.55, query: true, fields: ['svnaam', 'fasedatum'], supersededBy: 'plans',
    explain: 'The regional land-use plan from the 1970s (the "gewestplan"). Since 1999 it is replaced, area by area, by spatial implementation plans (RUPs), and before that by special plans (BPAs); it only still applies where no newer plan covers the spot. Not legally binding: for certainty, ask the city\'s planning department.' },
  // Newer zoning plans from DSI (Digitale Stedenbouwkundige Informatie, Departement Omgeving): the
  // ground plans (grondvlakken) of special plans (BPA, before 2000) and of regional, provincial and
  // municipal spatial implementation plans (RUP), drawn in that order so a newer kind lies on top.
  // Layer names checked in the DSI catalogue on 2026-12-07. The RUP layers also hold plans still
  // being drafted ("zowel de definitief goedgekeurde als diegene in opmaak"), and municipal RUPs
  // only once the municipality has uploaded them: the card shows each plan's own fields, phase
  // included, and says so. No fields listed: the publisher's attribute names are shown as they come.
  // Fields as DSI answers them (seen live in a core sample at Mollekensstraat, Herent, 2026-12-08):
  // dossiertype (gewRUP, gemRUP…), algplanid (the plan's id in the plan register), naam, fase, svid
  // (the rule's id), svnr (the article). Phase codes from the Flemish government's code list for plan
  // status, in the order of the RUP procedure: start, plenary meeting, scoping, provisional adoption,
  // definitive adoption, decision to approve, after-track (publication and appeals).
  { id: 'plans', group: 'rules', name: 'Newer zoning plans (BPA and RUP)', kind: 'wms', source: 'omgeving', legend: KEYS.plans,
    url: MERCATOR, layer: 'lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv', opacity: 0.55, query: true,
    plan: {
      name: 'naam', kind: 'dossiertype', phase: 'fase', article: 'svnr', id: 'algplanid', rule: 'svid',
      kinds: { gewrup: 'regional RUP (Flemish government)', prorup: 'provincial RUP', provrup: 'provincial RUP', gemrup: 'municipal RUP', bpa: 'special plan (BPA)', apa: 'general plan (APA)' },
      phases: {
        ST: ['being drafted: started, not in force', 'draft'], PV: ['being drafted: plenary meeting, not in force', 'draft'],
        SP: ['being drafted: scoping, not in force', 'draft'], VV: ['draft: provisionally adopted, not in force yet', 'draft'],
        DV: ['definitively adopted', 'adopted'], BG: ['approved', 'approved'], NA: ['approved (after-track: publication and appeals)', 'approved'],
      },
    },
    explain: 'Where a newer plan replaces the 1970s gewestplan: special plans (BPA) and regional, provincial and municipal spatial implementation plans (RUP), from the DSI platform. These layers also hold plans still being drafted: drafts are listed last and marked ✏️, and are not in force; municipal plans appear once the municipality has uploaded them. Several plans can apply on top of each other. Not legally binding: for certainty, ask the city\'s planning department or look the plan up on the DSI platform.' },
  { id: 'noise', group: 'rules', name: 'Road traffic noise', kind: 'wms', source: 'omgeving', legend: KEYS.noise,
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
  { id: 'heritage', group: 'rules', name: 'Protected monuments', kind: 'wms', source: 'erfgoed', legend: KEYS.heritage,
    url: MERCATOR, layer: 'ps:ps_bes_monument', opacity: 0.8, query: true, radius: 25, fields: ['naam', 'type_naam', 'locatie', 'geld_start'],
    explain: 'Buildings and sites protected as heritage.' },
  // The City of Antwerp's own layers. In these ArcGIS services the WMS layer name is its index in the
  // service, not the REST id. Checked live 2026-12-14: GetCapabilities, a GeoJSON click, and CORS.
  { id: 'lez', group: 'rules', name: 'Low-emission zone (LEZ)', kind: 'wms', source: 'antwerpen',
    url: `${ANTWERPEN}/portal_publiek4/MapServer/WMSServer`, layer: '9', opacity: 0.35, query: true,
    infoFormat: 'application/geo+json', fields: ['NAAM'],
    explain: 'Inside this zone, older and more polluting cars, vans and lorries may not drive without a pass. Check your own vehicle on the city\'s LEZ page before you drive in.' },
  { id: 'paidparking', group: 'rules', name: 'Street parking: fares and time limits', kind: 'wms', source: 'antwerpen',
    url: `${ANTWERPEN}/portal_publiek3/MapServer/WMSServer`, layer: '14', opacity: 0.45, query: true,
    infoFormat: 'application/geo+json', fields: ['TARIEFKLEUR_en', 'Starttarief_en', 'Extra_SNA_en', 'Uurregeling_en', 'Maximum_parkeerduur_en', 'Dagticket_en'],
    explain: 'What parking on the street costs here, during which hours you pay, and how long you may stay. Some zones are for permit holders only.' },
  { id: 'residentzones', group: 'rules', name: 'Resident parking permit zones', kind: 'wms', source: 'antwerpen',
    url: `${ANTWERPEN}/portal_publiek5/MapServer/WMSServer`, layer: '1', opacity: 0.35, query: true,
    infoFormat: 'application/geo+json', fields: ['ZONENAAM', 'ZONENUMMER'],
    explain: 'With a resident parking card you may park in your own zone. This shows which zone a street belongs to.' },
  { id: 'districts', group: 'rules', name: 'Districts of Antwerp', kind: 'wms', source: 'antwerpen',
    url: `${ANTWERPEN}/portal_publiek2/MapServer/WMSServer`, layer: '11', opacity: 0.25, query: true,
    infoFormat: 'application/geo+json', fields: ['NAMK'],
    explain: 'Antwerp is split into districts, each with its own council for local matters such as parks, streets and events.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' },
    // Antwerp's underground stations are premetro: trams in tunnels, run by De Lijn (OpenStreetMap: station=subway, tram=yes).
    metro: { name: 'Premetro stations', note: 'Underground tram stop (premetro), served by De Lijn trams.' },
  },
};

// Point maps your city publishes itself (optional), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file: 'cities/<id>/feeds/<name>.js' }. Import
// the saved file here and give a kind `points` and a `source` (see cities/leuven/city.js, EV charging).
// Before the first run, create the file as `export default { fetched: '', url: '', placemarks: [] };`.
// An area map (zones drawn as shapes) uses kind: 'kml-areas', starts as `{ fetched: '', url: '', areas: [] }`,
// and feeds an overlay of kind 'areas' (see cities/leuven/city.js, parking zones).
export const FEEDS = [];


// ---------- 4b. Public transport (see js/transit.js and DATA.md) ----------
// Transitous carries De Lijn's buses and trams and the NMBS/SNCB trains, with live data, keyless.
// iRail (NMBS trains only) is the fallback. `trains`: journeys between stations, station boards and a
// train's details ask iRail first (live delays, platforms, how busy), then Transitous.
export const TRANSIT = { providers: ['transitous', 'irail'], trains: ['irail', 'transitous'], radius: 400 };

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. Statbel (provider in js/housing.js) works for any Belgian city, but needs
// scripts/fetch-housing.mjs with network access: see DATA.md.
export const HOUSING = null;

// ---------- 6. Translating what the local services answer ----------
// A small Dutch to English glossary for attribute names and values the Flemish services return (copied from Leuven).
export const GLOSSARY = {
  // DOV layers added 2026-12-17: rain infiltration (Doorgrondkaart) and shrink-swell
  'blauwe gronden': 'blue: rain soaks in with difficulty', 'witte gronden': 'white: rain soaks in moderately', 'oranje gronden': 'orange: rain soaks in easily',
  score: 'score (5 to 30)', 'categorie gevoeligheid': 'sensitivity class',
  // City of Antwerp layers: field names (lowercase, underscores as spaces) and values
  'tariefkleur en': 'parking zone', 'starttarief en': 'first hour', 'extra sna en': 'next hours', 'uurregeling en': 'paid hours',
  'maximum parkeerduur en': 'longest stay', 'dagticket en': 'day ticket', zonenaam: 'resident zone', zonenummer: 'zone number',
  namk: 'district', 'lage-emissiezone (lez)': 'low-emission zone (LEZ)',
  // The parking service answers the text "Null" where a zone has no such fare (permit-only zones).
  null: 'not applicable', antwerpen: 'Antwerp',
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
  // Sewer inventory (VMM): field names and the values seen in answers (2026-12-09)
  lblwater: 'carries', lblstatus: 'status', naambeheer: 'run by', naamzvg: 'treatment area', straatnm: 'street', naaminstal: 'name',
  'vuil water': 'sewage (or sewage mixed with rain)', 'niet vervuild water': 'clean water (rain)', functioneel: 'in use', gepland: 'planned',
  inspectieput: 'inspection chamber', zuiveringsinstallatie: 'sewage treatment plant', uitlaat: 'outlet', connectiepunt: 'connection point', bekken: 'basin',
};

// ---------- 7. Where to look things up by hand ----------
// `default` is used for any layer without its own entry.
export const LOOKUP = {
  default: { text: 'Geopunt map', url: (lat, lon) => `https://www.geopunt.be/kaart?lat=${lat}&lon=${lon}&zoom=17` },
  dov: { text: 'DOV viewer', url: (lat, lon) => `https://www.dov.vlaanderen.be/portaal/?module=verkenner&pos=${lat},${lon}` },
  erfgoed: { text: 'Heritage inventory', url: (lat, lon) => `https://inventaris.onroerenderfgoed.be/erfgoedobjecten?bbox=${lon - 0.002},${lat - 0.0015},${lon + 0.002},${lat + 0.0015}` },
};

// ---------- 8. Translating the names on the map ----------
// The names above (layers, base maps, place kinds) and the global ones the map shows are English
// strings. This table gives their Dutch and French, keyed by the exact English name; js/i18n.js
// picks the language and falls back to English for anything left out. check-city warns when a
// name has no translation for a language in CITY.languages.
export const TRANSLATIONS = {
  nl: {
    // The city's own layers (section 3) and base maps
    'Air quality map (index, hourly)': 'Kaart luchtkwaliteit (index, per uur)',
    'Exhaust gas (NO₂) map, hourly': 'Kaart uitlaatgas (NO₂), per uur',
    'Fine dust (PM2.5) map, hourly': 'Kaart fijn stof (PM2,5), per uur',
    'Soot (black carbon) map, hourly': 'Kaart roet (black carbon), per uur',
    'Land cover 1 m (Flanders)': 'Bodembedekking 1 m (Vlaanderen)',
    'Terrain height (1 m LiDAR)': 'Hoogte van het terrein (1 m LiDAR)',
    'Buildings': 'Gebouwen',
    'Flood-prone areas (rivers)': 'Overstromingsgevoelige gebieden (rivieren)',
    'Flood-prone areas (heavy rain)': 'Overstromingsgevoelige gebieden (hevige regen)',
    'Groundwater vs normal for the season': 'Grondwater vergeleken met normaal voor het seizoen',
    'Groundwater vulnerability': 'Kwetsbaarheid van het grondwater',
    'Soil map': 'Bodemkaart',
    'Soil that shrinks and swells': 'Krimp- en zwelgevoelige bodem',
    'Where rain soaks into the ground': 'Doorgrondkaart: waar regenwater in de bodem dringt',
    'Groundwater depth, wettest season (GHG)': 'Gemiddeld hoogste grondwaterstand (GHG)',
    'Groundwater depth, driest season (GLG)': 'Gemiddeld laagste grondwaterstand (GLG)',
    'Ground heat conductivity (for heat pumps)': 'Thermische geleidbaarheid van de ondergrond (voor warmtepompen)',
    'Sewer pipes': 'Rioolleidingen',
    'Sewer key points': 'Rioolpunten',
    'Sewer installations': 'Rioolinstallaties',
    'Sewage treatment areas': 'Zuiveringsgebieden',
    'Public forests and nature reserves': 'Publieke bossen en natuurgebieden',
    'Free-roam and play zones in woods': 'Vrij toegankelijke zones en speelzones in het bos',
    'Zoning: 1970s regional plan (gewestplan)': 'Bestemming: gewestplan uit de jaren 1970',
    'Newer zoning plans (BPA and RUP)': 'Recentere bestemmingsplannen (BPA en RUP)',
    'Road traffic noise': 'Geluid van het wegverkeer',
    'Zone 30 (speed limit 30 km/h)': 'Zone 30 (maximaal 30 km/u)',
    'Home zones (woonerf, walking pace)': 'Woonerven (op staptempo)',
    'Bike streets (fietsstraat)': 'Fietsstraten',
    'Protected monuments': 'Beschermde monumenten',
    'Buildings by height': 'Gebouwen naar hoogte',
    'Low-emission zone (LEZ)': 'Lage-emissiezone (LEZ)',
    'Street parking: fares and time limits': 'Parkeren op straat: tarieven en parkeerduur',
    'Resident parking permit zones': 'Bewonerszones (bewonerskaart)',
    'Districts of Antwerp': 'Districten van Antwerpen',
    'Flemish base map': 'Vlaamse basisKaart (GRB)',
    'Aerial photo (latest)': 'Luchtfoto (meest recente)',
    // The global layers every city gets
    'Rain radar (last 2 hours)': 'Regenradar (laatste 2 uur)',
    'Latest satellite image': 'Nieuwste satellietbeeld',
    // Place kinds
    // Everyday places (the global kinds in js/config.js)
    'Dog parks': 'Hondenweides',
    'Playgrounds': 'Speeltuinen',
    'Parks': 'Parken',
    'Drinking fountains': 'Drinkwaterfonteintjes',
    'Public toilets': 'Openbare toiletten',
    'Litter bins': 'Vuilbakken',
    'Glass bottle banks': 'Glascontainers',
    'Clothes and shoe containers': 'Kleding- en schoenencontainers',
    'All recycling points': 'Alle recyclagepunten',
    'Benches': 'Banken',
    'Picnic tables': 'Picknicktafels',
    'Outdoor fitness': 'Buitenfitness',
    'Viewpoints': 'Uitzichtpunten',
    'Bike repair stations': 'Fietsherstelstations',
    'Bike parking': 'Fietsenstallingen',
    'EV charging points': 'Laadpunten voor elektrische auto\'s',
    'Shared cars': 'Deelauto\'s',
    'Bus stops': 'Bushaltes',
    'Train stations': 'Treinstations',
    'Premetro stations': 'Premetrostations',
    'Libraries': 'Bibliotheken',
    'Free book and give-away boxes': 'Boeken- en weggeefkastjes',
    'Second-hand shops and repair cafés': 'Kringwinkels en repaircafés',
    'Neighbourhood and community centres': 'Buurt- en gemeenschapscentra',
    'Pharmacies': 'Apotheken',
    'Supermarkets': 'Supermarkten',
    'Hospitals': 'Ziekenhuizen',
    'Schools': 'Scholen',
    'Nurseries and childcare': 'Kinderopvang (kinderdagverblijven)',
    'Sports centres, pools and pitches': 'Sportcentra, zwembaden en sportvelden',
    'Post offices and parcel points': 'Postkantoren en pakketautomaten',
    'Town hall and service centres': 'Stadhuis en dienstencentra',
    'Police stations': 'Politieposten',
    'Fire stations': 'Brandweerposten',
    'Defibrillators (AED)': 'Defibrillatoren (AED)',
    // Routes and trails (js/config.js)
    'Signposted walks': 'Gemarkeerde wandelroutes',
    'Signposted cycle routes': 'Gemarkeerde fietsroutes',
    'Mountain bike trails': 'Mountainbikeroutes',
    'Cycle junction network': 'Fietsknooppuntennetwerk',
    'Walking junction network': 'Wandelknooppuntennetwerk',
    // Shared map features (places, live layers), as in Leuven
    'Buses and trains, moving': 'Bussen en treinen, rijdend',
    'Building age (by neighbourhood)': 'Bouwjaar (per buurt)',
  },
  fr: {
    // The city's own layers (section 3) and base maps
    'Air quality map (index, hourly)': 'Carte de la qualité de l\'air (indice, par heure)',
    'Exhaust gas (NO₂) map, hourly': 'Carte des gaz d\'échappement (NO₂), par heure',
    'Fine dust (PM2.5) map, hourly': 'Carte des particules fines (PM2,5), par heure',
    'Soot (black carbon) map, hourly': 'Carte de la suie (black carbon), par heure',
    'Land cover 1 m (Flanders)': 'Occupation du sol 1 m (Flandre)',
    'Terrain height (1 m LiDAR)': 'Altitude du terrain (LiDAR 1 m)',
    'Buildings': 'Bâtiments',
    'Flood-prone areas (rivers)': 'Zones inondables (rivières)',
    'Flood-prone areas (heavy rain)': 'Zones inondables (fortes pluies)',
    'Groundwater vs normal for the season': 'Eaux souterraines comparées à la normale de la saison',
    'Groundwater vulnerability': 'Vulnérabilité des eaux souterraines',
    'Soil map': 'Carte des sols',
    'Soil that shrinks and swells': 'Sols sujets au retrait-gonflement',
    'Where rain soaks into the ground': "Où la pluie s'infiltre dans le sol",
    'Groundwater depth, wettest season (GHG)': 'Profondeur de la nappe, saison la plus humide (GHG)',
    'Groundwater depth, driest season (GLG)': 'Profondeur de la nappe, saison la plus sèche (GLG)',
    'Ground heat conductivity (for heat pumps)': 'Conductivité thermique du sous-sol (pour pompes à chaleur)',
    'Sewer pipes': 'Conduites d\'égout',
    'Sewer key points': 'Points clés des égouts',
    'Sewer installations': 'Installations d\'égouttage',
    'Sewage treatment areas': 'Zones d\'épuration',
    'Public forests and nature reserves': 'Forêts publiques et réserves naturelles',
    'Free-roam and play zones in woods': 'Zones de libre parcours et aires de jeu en forêt',
    'Zoning: 1970s regional plan (gewestplan)': 'Affectation : plan de secteur des années 1970',
    'Newer zoning plans (BPA and RUP)': 'Plans d’affectation plus récents (BPA et RUP)',
    'Road traffic noise': 'Bruit du trafic routier',
    'Zone 30 (speed limit 30 km/h)': 'Zone 30 (limitée à 30 km/h)',
    'Home zones (woonerf, walking pace)': 'Zones résidentielles (woonerf, au pas)',
    'Bike streets (fietsstraat)': 'Rues cyclistes (fietsstraat)',
    'Protected monuments': 'Monuments classés',
    'Buildings by height': 'Bâtiments selon la hauteur',
    'Low-emission zone (LEZ)': 'Zone de basses émissions (LEZ)',
    'Street parking: fares and time limits': 'Stationnement en voirie : tarifs et durée',
    'Resident parking permit zones': 'Zones de carte de riverain',
    'Districts of Antwerp': 'Districts d\'Anvers',
    'Flemish base map': 'Carte de base flamande (GRB)',
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    // The global layers every city gets
    'Rain radar (last 2 hours)': 'Radar de pluie (2 dernières heures)',
    'Latest satellite image': 'Dernière image satellite',
    // Place kinds
    // Everyday places (the global kinds in js/config.js)
    'Dog parks': 'Parcs à chiens',
    'Playgrounds': 'Aires de jeux',
    'Parks': 'Parcs',
    'Drinking fountains': "Fontaines d'eau potable",
    'Public toilets': 'Toilettes publiques',
    'Litter bins': 'Poubelles',
    'Glass bottle banks': 'Bulles à verre',
    'Clothes and shoe containers': 'Conteneurs à vêtements et chaussures',
    'All recycling points': 'Tous les points de recyclage',
    'Benches': 'Bancs',
    'Picnic tables': 'Tables de pique-nique',
    'Outdoor fitness': 'Fitness en plein air',
    'Viewpoints': 'Points de vue',
    'Bike repair stations': 'Stations de réparation pour vélos',
    'Bike parking': 'Parkings à vélos',
    'EV charging points': 'Bornes de recharge électrique',
    'Shared cars': 'Voitures partagées',
    'Bus stops': 'Arrêts de bus',
    'Train stations': 'Gares',
    'Premetro stations': 'Stations de prémétro',
    'Libraries': 'Bibliothèques',
    'Free book and give-away boxes': 'Boîtes à livres et à dons',
    'Second-hand shops and repair cafés': 'Magasins de seconde main et repair cafés',
    'Neighbourhood and community centres': 'Maisons de quartier et centres communautaires',
    'Pharmacies': 'Pharmacies',
    'Supermarkets': 'Supermarchés',
    'Hospitals': 'Hôpitaux',
    'Schools': 'Écoles',
    'Nurseries and childcare': "Crèches et garderies",
    'Sports centres, pools and pitches': 'Centres sportifs, piscines et terrains de sport',
    'Post offices and parcel points': 'Bureaux de poste et points colis',
    'Town hall and service centres': 'Hôtel de ville et centres de services',
    'Police stations': 'Commissariats de police',
    'Fire stations': 'Casernes de pompiers',
    'Defibrillators (AED)': 'Défibrillateurs (DAE)',
    // Routes and trails (js/config.js)
    'Signposted walks': 'Sentiers de randonnée balisés',
    'Signposted cycle routes': 'Itinéraires cyclables balisés',
    'Mountain bike trails': 'Sentiers VTT',
    'Cycle junction network': 'Réseau de nœuds cyclables',
    'Walking junction network': 'Réseau de nœuds de promenade',
    // Shared map features (places, live layers), as in Leuven
    'Buses and trains, moving': 'Bus et trains, en mouvement',
    'Building age (by neighbourhood)': 'Ancienneté des bâtiments (par quartier)',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Leuven's search words (gasthuisberg, ecowerf...) are Leuven-only and are not ported.
export const SEARCH_WORDS = {
  hospital: ['zna', 'gza', 'stuivenberg', 'sint-augustinus', 'sint-erasmus'],
  university: ['uantwerpen', 'universiteit antwerpen', 'karel de grote', 'kdg', 'ap hogeschool'],
  museum: ['mas', 'm hka', 'kmska', 'rubenshuis', 'plantin-moretus', 'middelheimmuseum'],
  tourist_info: ['visit antwerpen'],
  recycling_park: ['recyclagepark', 'containerpark'],
};
