// Ghent (Gent), BE: everything that makes the map about Ghent. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- ghent`.
//
// The Flanders-wide and Belgium-wide layers below (map services of Digitaal Vlaanderen, Mercator, DOV,
// VMM, IRCEL-CELINE, AWV) are the same services and layer names for every Flemish city. They were
// verified against the live servers for another Flemish city, not yet at a point in Gent: see DATA.md.

import { buildingAgeAreas, buildingAgeLegend } from '../../lib/building-age.js';
import { loadTreatmentAreas, plantName, readingHtml, PLANT_SVG } from '../../lib/treatment-areas.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'ghent',
  name: 'Ghent',
  aliases: ['gent', 'gand'], // Dutch and French names: <site>/gent/ and <site>/gand/ open this city
  formerIds: ['gent'], // the id until December 2026: browser storage and reports kept under it still count
  country: 'BE',
  region: 'Flanders', // where the regional layers apply, for messages (e.g. the region or country)
  // Map start: the Korenmarkt (OSM way/38882643, from the saved street copy data/osm/ghent/streets.json, 2026-12-14).
  center: [51.05464, 3.72223], zoom: 13,
  // The saved outline (data/osm/ghent/boundary.json, 2026-12-14) runs 50.980-51.189 N, 3.580-3.849 E
  // (the municipality reaches north to the port); the box is that, rounded out.
  bounds: [[50.97, 3.57], [51.20, 3.86]],
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  // relation 897671: "Gent", admin_level 8 (resolved by check-city --live in GitHub Actions, 2026-12-14).
  osmArea: { name: 'Gent', adminLevel: 8, relation: 897671 },
  timezone: 'Europe/Brussels',
  // Map grids people give x/y in (lib/coords.js); the first is the default. Belgian Lambert 72
  // (BD72, still used by most Flemish services) and Lambert 2008 (ETRS89), both built into lib/coords.js.
  crs: [
    { id: 'lambert72', epsg: 31370, aliases: ['l72'] },
    { id: 'lambert2008', epsg: 3812, aliases: ['l08', 'l2008'] },
  ],
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'be', viewbox: [3.57, 51.20, 3.86, 50.97] },
  languages: ['en', 'nl', 'fr'],
  // Where to send people when the live weather does not answer.
  weatherFallback: { text: 'KMI forecast for Ghent', href: 'https://www.meteo.be/en/ghent' },
  // Places to start from. Coordinates from the saved OpenStreetMap street copy (data/osm/ghent/streets.json,
  // fetched 2026-12-14 from Overpass); the OSM way of each square is noted.
  tryHere: [
    { name: '🏛️ Korenmarkt (city centre)', lat: 51.05464, lon: 3.72223 }, // way/38882643
    { name: '⛪ Sint-Baafsplein (St Bavo\'s Cathedral)', lat: 51.05326, lon: 3.72552 }, // way/23012500
    { name: '🍻 Vrijdagmarkt', lat: 51.0571, lon: 3.72628 }, // way/141026991
    { name: '🚆 Gent-Sint-Pieters station square', lat: 51.03646, lon: 3.71104 }, // Koningin Maria Hendrikaplein, way/8563680
    { name: '🎓 Sint-Pietersplein', lat: 51.04247, lon: 3.72635 }, // way/173720257
  ],
  // "Surprise me" drills a random spot in this box: the five starting spots above (OpenStreetMap), widened
  // by about 500 m (51.036-51.057 N, 3.711-3.726 E became the box below), so it lands in the busy middle.
  surpriseBounds: [[51.032, 3.704], [51.062, 3.733]],
  surprise: '🍻 Wandering home from the Vrijdagmarkt…',
  // The layers the welcome card offers to switch on (as in Leuven and Antwerp).
  welcomeLayers: ['noise', 'heritage', 'soil', 'buildingage', 'airindex'],
};

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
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
    via: 'Saved monthly in data/buildings/ghent/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
  fin_cadastre: {
    title: 'Characteristics of the cadastral parcels: condition of the building', publisher: 'FPS Finance (land register) and Statbel',
    licence: 'CC BY 4.0 (FPS Finance); Statbel open data licence (sector outlines)',
    url: 'https://publish.geo.be/geonetwork/srv/api/records/857b351e-51ca-11eb-a86d-3448ed25ad7c',
    via: 'Saved once a year in data/building-age/ by scripts/fetch-building-age.mjs',
    note: 'How many homes in each neighbourhood (statistical sector) were built in each period, from the land register; sector outlines from Statbel. The year of a single building is not public.',
  },
  statbel: {
    title: 'Real estate sales per municipality (be.STAT)', publisher: 'Statbel (Statistics Belgium)',
    licence: 'Open data, credit Statbel', url: 'https://bestat.statbel.fgov.be/bestat/',
    via: 'be.STAT tables, saved in data/housing/ghent.json',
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
  ivago: {
    title: 'Recycling parks in Ghent', publisher: 'IVAGO (waste company of Ghent and Destelbergen)', licence: 'Public information, linked to its source',
    url: 'https://www.ivago.be/nl/particulier/recyclageparken', via: 'Addresses, opening hours and who may enter, copied by hand from ivago.be (checked 2026-12-14); positions are the parks\' OpenStreetMap features',
    note: 'The five recycling parks in Ghent. Fees change on 1 January 2027 (new city regulation), so the popup gives them in general words and links to IVAGO.',
  },
  gent_parking: {
    title: 'Parking tariff zones and resident zones in Ghent', publisher: 'City of Ghent (Stad Gent, Mobiliteitsbedrijf)',
    licence: 'Open licence of the Stad Gent open data portal (checked on data.stad.gent by the keeper, 2026-12-14)',
    url: 'https://data.stad.gent/explore/dataset/parkeertariefzones-gent/information/',
    via: 'Open Data Portaal Stad Gent (Opendatasoft), GeoJSON export, asked live; prices copied by hand from the street parking regulation and stad.gent (checked 2026-12-14)',
    note: 'The red, orange, yellow and green paid zones and the blue (parking disc) zones, and the resident zones a resident permit is valid in. Signs on the street always win.',
  },
  gent_lez: {
    title: 'Low-emission zone Ghent (LEZ)', publisher: 'City of Ghent (Stad Gent)',
    licence: 'Open licence of the Stad Gent open data portal (checked on data.stad.gent by the keeper, 2026-12-14)',
    url: 'https://data.stad.gent/explore/dataset/lage-emissie-zone-gent/information/',
    via: 'Open Data Portaal Stad Gent (Opendatasoft), GeoJSON export, asked live; admission rules copied by hand from stad.gent (checked 2026-12-14)',
    note: 'The outline of the low-emission zone in the city centre, and which cars may enter it in 2026.',
  },
  gent_circulation: {
    title: 'Circulation plan: sectors, pedestrian streets and car-free area', publisher: 'City of Ghent (Stad Gent)',
    licence: 'Open licence of the Stad Gent open data portal (checked on data.stad.gent by the keeper, 2026-12-14)',
    url: 'https://data.stad.gent/explore/dataset/sectoren-circulatieplan-gent/information/',
    via: 'Open Data Portaal Stad Gent (Opendatasoft), GeoJSON export, asked live',
    note: 'Since the 2017 circulation plan the centre inside the ring road is split into sectors; cars go from one sector to another only by way of the ring road. Also the car-free area and pedestrian streets.',
  },
};

// ---------- 3. Regional map layers (optional) ----------
// WMS layers from your region's open map services. `group` is a stratum of the core sample:
// sky, surface, outdoors, rules, water, underground. Shape (see cities/leuven/city.js for 16 examples):
// { id, group, name, kind: 'wms', source, url, layer, opacity, query: true, fields: [...], explain }
// Optional `legend: { lead, items: [{ c: '#rrggbb', label }], note }` gives the layer a map key with
// the publisher's own classes (read them from its legend); without it the key shows `explain`.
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
  // seconds, still far less than the map tiles one screen of a WMS layer loads at once. Heights do
  // not change, so answers are kept a day.
  'geo.api.vlaanderen.be': { concurrency: 4, gap: 40, ttl: 24 * 3600e3 },
};

// ---------- 3a. Map keys for the layers below (js/legend.js) ----------
// The classes and colours were read from each publisher's own legend on 2026-11-28 (WMS
// GetLegendGraphic, the ArcGIS legend of Waterinfo, and DOV/Mercator WFS for which classes actually
// occur in the area it was first made for, another Flemish city). The soil and zoning keys therefore list
// only the classes seen there: Gent can have classes they lack (the soil key in particular), which the
// map still draws, and a click names them. Not yet checked against Gent. Dutch class names are translated; the Dutch original is kept in `nl` so people
// can match what they see in the official viewers. See DATA.md next to this file.
// kind: 'fill' (default), 'hatch' (diagonal lines over the fill), 'grid' (thin squares), 'dots', 'cross',
// 'line', 'dash' (dotted line), 'up' / 'down' / 'diamond' / 'dot' (point symbols), 'outline'.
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
  soil: {
    lead: 'What the soil is made of and how wet it usually is.',
    items: [
      { c: '#F47A45', c2: '#FDD46B', label: 'Loam, dry', nl: 'Droge leem' },
      { c: '#E6733C', c2: '#E1B359', label: 'Loam, moist', nl: 'Vochtige leem' },
      { c: '#D6B344', c2: '#8F935A', label: 'Loam, wet', nl: 'Natte leem' },
      { c: '#F49044', c2: '#FBD99D', label: 'Sandy loam, dry', nl: 'Droge zandleem' },
      { c: '#E4802D', c2: '#C2932D', label: 'Sandy loam, moist', nl: 'Vochtig zandleem' },
      { c: '#AF852D', c2: '#DEA968', label: 'Sandy loam, wet', nl: 'Nat zandleem' },
      { c: '#FAA87D', c2: '#F6CD6A', label: 'Sand, dry', nl: 'Droog zand' },
      { c: '#7EAA40', c2: '#62A84F', label: 'Clay, in the river valleys (moist to wet)', nl: 'Vochtige / natte klei' },
      { c: '#645D37', label: 'Peat', nl: 'Veen' },
      { c: '#FFFFFF', c2: '#555555', kind: 'dots', label: 'Built-up area (the soil was not mapped)', nl: 'Bebouwde zone (OB)' },
      { c: '#F6DEAE', c2: '#000000', kind: 'cross', label: 'Ground dug up, filled in or raised by people', nl: 'Vergraven of opgehoogde grond (OT, OE, ON)' },
    ],
    note: 'Roughly: orange and yellow soils drain well; olive and green ones stay wet. Each soil has its own shade, so click a spot for the exact type.',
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
  zoning: {
    lead: 'What the regional land-use plan from the 1970s (the "gewestplan") says here. In many places a newer plan (a BPA or a RUP) has replaced it: turn on "Newer zoning plans" to see where.',
    items: [
      { c: '#FF0000', label: 'Housing', nl: 'Woongebied' },
      { c: '#FF0000', c2: '#000000', kind: 'hatch', label: 'Housing in an area of cultural, historic or visual value (like the old centre)', nl: 'Woongebied met culturele, historische en/of esthetische waarde' },
      { c: '#FF0000', c2: '#D600FF', kind: 'hatch', label: 'Area for urban development', nl: 'Gebied voor stedelijke ontwikkeling' },
      { c: '#FFFFFF', c2: '#FF0000', kind: 'hatch', label: 'Housing, village character', nl: 'Woongebied met landelijk karakter' },
      { c: '#FFFFFF', c2: '#FF0000', kind: 'grid', label: 'Reserved for future housing', nl: 'Woonuitbreidingsgebied' },
      { c: '#A8FFA8', c2: '#FF0000', kind: 'hatch', label: 'Housing in a green, park-like setting', nl: 'Woonpark' },
      { c: '#A8EBFF', label: 'Public services and utilities (schools, hospitals, university)', nl: 'Gemeenschapsvoorzieningen' },
      { c: '#D600FF', label: 'Industry', nl: 'Industriegebied' },
      { c: '#EBA8FF', label: 'Small businesses and workshops', nl: "Ambachtelijke bedrijven en kmo's" },
      { c: '#FFA8D6', label: 'Offices, shops and services', nl: 'Dienstverleningsgebied' },
      { c: '#FAFAA8', label: 'Farmland', nl: 'Agrarisch gebied' },
      { c: '#FAFAA8', c2: '#000000', kind: 'hatch', label: 'Farmland with valuable landscape', nl: 'Landschappelijk waardevol agrarisch gebied' },
      { c: '#A8FFA8', label: 'Nature, parks and buffer zones', nl: 'Natuur-, park- en bufferzones' },
      { c: '#00FFA8', label: 'Forest', nl: 'Bosgebied' },
      { c: '#FFD600', label: 'Recreation (sports, leisure)', nl: 'Recreatiegebied' },
      { c: '#0073FF', label: 'Waterways', nl: 'Waterwegen' },
      { c: '#FFFFFF', label: 'Motorways and army land', nl: 'Autosnelwegen, militaire gebieden' },
    ],
    note: 'Nature, parks and buffer zones share one green on this plan. Click a spot to see which one applies.',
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
// ---------- Stad Gent open data (Opendatasoft), asked live as GeoJSON ----------
// The portal's KML export keeps its fields in <SimpleData>, which lib/kml.js does not read, so the
// areas are asked live from the GeoJSON export instead (politeFetch, once per visit), like Leuven's
// sewage treatment areas. Needs CORS on data.stad.gent (check in DATA.md).
const ODS = 'https://data.stad.gent/api/explore/v2.1/catalog/datasets';
const odsGeojson = (id) => `${ODS}/${id}/exports/geojson`;
// GeoJSON rings are [lon, lat]; the app wants polygons as [outer, ...holes] with [lat, lon] points.
export function geojsonPolygons(g) {
  if (!g) return [];
  const flip = (ring) => ring.map(([lon, lat]) => [lat, lon]);
  if (g.type === 'Polygon') return [g.coordinates.map(flip)];
  if (g.type === 'MultiPolygon') return g.coordinates.map((p) => p.map(flip));
  if (g.type === 'GeometryCollection') return g.geometries.flatMap(geojsonPolygons);
  return [];
}
// An overlay's loadAreas: every feature of a Stad Gent dataset, turned into an area by toArea(properties, polygons).
const odsAreas = (id, toArea) => async ({ getJson }) => {
  const fc = await getJson(odsGeojson(id));
  return (fc.features || []).map((f) => toArea(f.properties || {}, geojsonPolygons(f.geometry))).filter((a) => a && a.polygons.length);
};
// The map pages of the portal, for LOOKUP. Opendatasoft's usual "?location=zoom,lat,lon" (not verified).
const odsMap = (id) => (lat, lon) => `https://data.stad.gent/explore/dataset/${id}/map/?location=17,${lat},${lon}`;

// Parking tariff zones from Stad Gent's open data (parkeertariefzones-gent). Field `zone` holds the
// zone's Dutch name ("Rode zone", "Oranje zone", "Gele zone", "Groene zone", "Groene zone uitbreiding",
// "Blauwe zone", "Blauwe zone speciaal": seen in third-party code, check against a live record).
// Rules from stad.gent/nl/.../parkeertarieven-op-straat and prices from the street parking
// regulation (Retributiereglement straatparkeren, amendments in force 1 April 2026), both checked
// 2026-12-14. Prices are indexed every year on the first Wednesday of February: re-check then.
const GENT_PARKING_PAGE = 'https://stad.gent/nl/mobiliteit-openbare-werken/parkeren/parkeren-op-straat/parkeertarieven-op-straat';
const FREE_TICKET = (n) => `Twice a day ${n} minutes free: start a free session at the machine or in a parking app.`;
const GENT_ZONES = {
  red: { label: 'Paid parking: red zone (most expensive)', color: '#dc2626',
    info: `Pay every day, Sundays and public holidays too, 9:00 to 23:00: about €4.60 an hour until 19:00 (at most 3 hours), about €2.20 an hour from 19:00 to 23:00. Free from 23:00 to 9:00. ${FREE_TICKET(20)}` },
  orange: { label: 'Paid parking: orange zone', color: '#f97316',
    info: `Pay every day, Sundays and public holidays too, 9:00 to 23:00: about €2.20 an hour until 19:00 (at most 5 hours), about €1.80 an hour from 19:00 to 23:00. Free from 23:00 to 9:00. ${FREE_TICKET(20)}` },
  yellow: { label: 'Paid parking: yellow zone', color: '#eab308',
    info: `Pay Monday to Saturday, 9:00 to 19:00: about €2.20 an hour, at most 5 hours. Free from 19:00 to 9:00 and on Sundays and public holidays. ${FREE_TICKET(20)}` },
  green: { label: 'Paid parking: green zone (cheapest)', color: '#16a34a',
    info: `Pay Monday to Saturday, 9:00 to 19:00: about €1.20 an hour, or a day ticket for €4.20. Free from 19:00 to 9:00 and on Sundays and public holidays. ${FREE_TICKET(30)}` },
  blue: { label: 'Blue zone: parking disc, 2 hours at most', color: '#2563eb',
    info: 'Free, but put a blue parking disc behind the windscreen: at most 2 hours between 9:00 and 18:00, unless a sign says otherwise. No limit from 18:00 to 9:00 and on Sundays and public holidays. Residents too, unless the sign says "uitgezonderd bewoners".' },
  bluespecial: { label: 'Blue zone by day, residents in the evening', color: '#60a5fa',
    info: 'The car park at Aldi/Dreamland in Brugse Poort: a blue zone (parking disc) by day; in the evening residents may park there.' },
};
const GENT_PARKING_KEY = ['red', 'orange', 'yellow', 'green', 'blue', 'bluespecial'];
export function gentParkingZone(p, polygons) {
  const z = `${p.zone || ''} ${p.subzone || ''}`;
  const key = /\bblauwe?\s+zone\s+speciaal\b/i.test(z) ? 'bluespecial' : /\bblauwe?\b/i.test(z) ? 'blue'
    : /\b(rode|rood)\b/i.test(z) ? 'red' : /\boranje\b/i.test(z) ? 'orange' : /\b(gele|geel)\b/i.test(z) ? 'yellow' : /\b(groene|groen)\b/i.test(z) ? 'green' : null;
  if (!key) return { key: 'other', label: p.zone || 'Other parking zone', color: '#6b7280', polygons, info: 'See the city\'s parking page for the rules here.' };
  const commercial = /commerc/i.test(z) ? ' In a shopping street: at most 3 hours.' : '';
  return { key, ...GENT_ZONES[key], info: GENT_ZONES[key].info + commercial, polygons };
}
// Resident zones (bewonerszones-gent): the field names were NOT seen; this takes the first text field
// that is not an id. Check one record and replace `name` with the real field.
export function gentResidentZone(p, polygons) {
  const [, name] = Object.entries(p).find(([k, v]) => typeof v === 'string' && v && !/^(geo_|url$|urid$|gentid$|globalid$|id$|objectid$)/i.test(k)) || [];
  return { label: `Resident zone${name ? ` ${name}` : ''}`, color: '#7c3aed', polygons,
    info: 'With a resident permit you may park anywhere in your own resident zone, not only in your own street, and not in other zones. First permit free, a second €300 a year (2026).' };
}

// Low-emission zone (lage-emissie-zone-gent: two polygons, no descriptive fields) and the circulation
// plan (sectoren-circulatieplan-gent: `naam` and `zone`, where zone is "voetgangersstraat",
// "voetgangersstraat (juni-september)", "autovrij gebied" or the sector's name). Rules from stad.gent,
// checked 2026-12-14.
const LEZ_INFO = 'In 2026: diesel cars Euro 5 or newer and petrol cars Euro 2 or newer drive in freely; diesel Euro 4 only after paying; older cars only with a LEZ day pass (at most 12 a year). Foreign cars must be registered, at the latest one day after entering. Check your car on stad.gent before you go.';
export const gentLezArea = (p, polygons) => ({ key: 'lez', label: 'Low-emission zone (LEZ)', color: '#0d9488', polygons, info: LEZ_INFO });

const SECTOR_COLORS = ['#2563eb', '#16a34a', '#d97706', '#db2777', '#0891b2', '#65a30d', '#9333ea'];
const sectorColor = (name) => SECTOR_COLORS[[...String(name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % SECTOR_COLORS.length];
export function gentCirculationArea(p, polygons) {
  const zone = String(p.zone ?? p.Zone ?? '').trim();
  const name = String(p.naam ?? p.Naam ?? '').trim();
  if (/^autovrij/i.test(zone)) {
    return { key: 'carfree', label: `Car-free area${name ? ` (${name})` : ''}`, color: '#7c3aed', polygons,
      info: 'No cars without a permit; cameras at the entries. A resident parking permit does not let you drive in.' };
  }
  if (/voetgangersstraat/i.test(zone)) {
    const season = /juni|september/i.test(zone);
    return { key: season ? 'pedestrian-summer' : 'pedestrian', label: `Pedestrian street${season ? ', June to September' : ''}${name ? ` (${name})` : ''}`,
      color: season ? '#a78bfa' : '#6d28d9', dash: season, polygons, info: 'For people on foot; cars only where signs allow.' };
  }
  const sector = zone || name;
  return { key: `sector:${sector}`, label: `Circulation sector${sector ? `: ${sector}` : ''}`, color: sectorColor(sector), polygons,
    info: 'By car you cannot drive straight into another sector: go back out to the ring road (R40) and in again. On foot, by bike and by bus you can.' };
}

// When the homes in each neighbourhood were built (layer 'buildingage'), saved by scripts/fetch-building-age.mjs.
export const BUILDING_AGE = { file: 'data/building-age/ghent.json' };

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
  { id: 'soil', group: 'underground', name: 'Soil map', kind: 'wms', source: 'dov',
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

  { id: 'zoning', group: 'rules', name: 'Zoning: 1970s regional plan (gewestplan)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, layer: 'lu:lu_gwp_gv', opacity: 0.55, query: true, fields: ['svnaam', 'fasedatum'], supersededBy: 'plans',
    explain: 'The regional land-use plan from the 1970s (the "gewestplan"). Since 1999 it is replaced, area by area, by spatial implementation plans (RUPs), and before that by special plans (BPAs); it only still applies where no newer plan covers the spot. Not legally binding: for certainty, ask the city\'s planning department.' },
  // Newer zoning plans from DSI (Digitale Stedenbouwkundige Informatie, Departement Omgeving): the
  // ground plans (grondvlakken) of special plans (BPA, before 2000) and of regional, provincial and
  // municipal spatial implementation plans (RUP), drawn in that order so a newer kind lies on top.
  // Layer names checked in the DSI catalogue on 2026-12-07. The RUP layers also hold plans still
  // being drafted ("zowel de definitief goedgekeurde als diegene in opmaak"), and municipal RUPs
  // only once the municipality has uploaded them: the card shows each plan's own fields, phase
  // included, and says so. No fields listed: the publisher's attribute names are shown as they come.
  // Fields as DSI answers them (seen live in a core sample in Flanders, 2026-12-08):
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
  // Stad Gent's own open data (Opendatasoft), asked live in the visitor's browser.
  { id: 'parkingzones', group: 'rules', name: 'Parking zones (paid, blue zone)', kind: 'areas', source: 'gent_parking',
    loadAreas: odsAreas('parkeertariefzones-gent', gentParkingZone), opacity: 0.3, query: true,
    none: 'Not in a paid or blue zone on the city\'s map: street parking here is free, unless signs say otherwise.',
    legend: {
      lead: 'Where you pay or need a parking disc to park on the street. Red is the most expensive, green the cheapest.',
      items: GENT_PARKING_KEY.map((k) => ({ c: GENT_ZONES[k].color, label: GENT_ZONES[k].label })),
      note: 'Prices of 1 April 2026, indexed every February. The city\'s map is for information only: the signs on the street always win.',
    },
    explain: 'From the city\'s open data on parking tariff zones; prices from the city\'s parking regulation. Signs on the street always win.' },
  { id: 'residentzones', group: 'rules', name: 'Resident parking permit zones', kind: 'areas', source: 'gent_parking',
    loadAreas: odsAreas('bewonerszones-gent', gentResidentZone), opacity: 0.15, query: true,
    none: 'Not in a resident zone on the city\'s map.',
    explain: 'The zone a resident parking permit is valid in. A permit lets you park in your own zone only.' },
  { id: 'lez', group: 'rules', name: 'Low-emission zone (LEZ)', kind: 'areas', source: 'gent_lez',
    loadAreas: odsAreas('lage-emissie-zone-gent', gentLezArea), opacity: 0.2, query: true,
    none: 'Outside the low-emission zone: any car may drive here.',
    legend: { lead: 'The city centre is a low-emission zone: older, more polluting cars may not enter without a pass.', items: [{ c: '#0d9488', label: 'Low-emission zone (LEZ)' }] },
    explain: 'The outline of Ghent\'s low-emission zone, from the city\'s open data. Admission rules from stad.gent (2026).' },
  { id: 'circulation', group: 'rules', name: 'Circulation plan: sectors and car-free area', kind: 'areas', source: 'gent_circulation',
    loadAreas: odsAreas('sectoren-circulatieplan-gent', gentCirculationArea), opacity: 0.25, query: true,
    none: 'Outside the circulation plan\'s sectors.',
    legend: {
      lead: 'Since 2017 the centre is split into sectors. By car you go from one sector to another only by way of the ring road (R40).',
      items: [{ c: '#7c3aed', label: 'Car-free area' }, { c: '#6d28d9', label: 'Pedestrian street' }, { c: '#a78bfa', kind: 'hatch', label: 'Pedestrian street, June to September' }, { c: '#2563eb', label: 'A sector (each has its own colour)' }],
    },
    explain: 'The sectors, car-free area and pedestrian streets of the 2017 circulation plan, from the city\'s open data.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
// Gent's five recycling parks ("recyclageparken"), run by IVAGO, kept by hand from ivago.be (checked
// 2026-12-14). OpenStreetMap tags many street containers like a park, so the parks are listed here; the
// positions are their OpenStreetMap features (saved copy data/osm/ghent/places.json, 2026-12-14).
const IVAGO_PARK = {
  'open': 'Tue to Sat 09:30 to 17:30, last entry 17:10 (closed Mon and public holidays; 24 and 31 December and days above 30 °C: closes at 16:10)',
  'takes': 'all sorted household waste in a free zone, and in a weighing zone that is paid per kilo on your IVAGO account',
  'not taken': 'rubbish bags (restafval) and food and garden waste (GFT)',
  'fee': 'the rules and prices change on 1 January 2027 (new city regulation): see IVAGO\'s page',
  'who': 'residents of Ghent and Destelbergen with their eID; others and businesses need a recycling park card',
};
export const RECYCLING_PARKS = [
  { name: 'Recycling park Gaardeniersweg', address: 'Gaardeniersweg 21, 9000 Gent', lat: 51.0725402, lon: 3.7169145, osm: 'way/238668698', page: 'gent-gaardeniersweg', extra: { 'not taken here': 'cellular concrete' } },
  { name: 'Recycling park Proeftuinstraat', address: 'Proeftuinstraat 43, 9000 Gent', lat: 51.0205622, lon: 3.7421117, osm: 'way/126053852', page: 'gent-proeftuinstraat', extra: { 'also': 'cellular concrete and heating oil tanks' } },
  { name: 'Recycling park Drongen', address: 'Koninginnelaan 1Z, 9031 Drongen', lat: 51.0537908, lon: 3.6685319, osm: 'way/369146065', page: 'drongen-koninginnelaan', extra: { 'also': 'cellular concrete' } },
  { name: 'Recycling park Oostakker', address: 'Lourdesstraat, 9041 Oostakker', lat: 51.0769128, lon: 3.7595116, osm: 'way/251260092', page: 'oostakker-lourdesstraat', extra: { 'not taken here': 'cellular concrete' } },
  { name: 'Recycling park Gentbrugge', address: 'Jan Samijnstraat, 9050 Gentbrugge', lat: 51.042657, lon: 3.7508216, osm: 'way/126662196', page: 'gentbrugge-jan-samijnstraat', extra: { 'not taken here': 'cellular concrete, roofing and asbestos' } },
].map(({ address, page, extra, ...p }) => ({ ...p, tags: { address, ...IVAGO_PARK, ...extra },
  link: { text: 'This park at IVAGO', href: `https://www.ivago.be/nl/particulier/afval/wegbrengen/${page}` } }));

export const PLACE_EXTRAS = {
  add: [
    { after: 'waste_basket', id: 'recycling_park', name: 'Container parks (recycling parks)', icon: '🏗️', color: '#166534', source: 'ivago', points: RECYCLING_PARKS,
      note: 'Bulky waste can also be picked up at home: book it with IVAGO.', link: { text: 'IVAGO recycling parks', href: 'https://www.ivago.be/nl/particulier/recyclageparken' } },
  ],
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

// ---------- 4b. Public transport (optional) ----------
// Next departures from the stops near a spot. Providers are tried in order (js/transit.js):
// 'transitous' works in every country Transitous covers (check yours at transitous.org/sources),
// 'irail' is Belgian trains. [] hides the card. radius in metres.
// Follows Leuven's setup: Transitous first (it lists De Lijn and NMBS/SNCB: transitous.org/sources), iRail for
// Belgian trains. `trains`: journeys, station boards and a train's details ask iRail first, then Transitous.
export const TRANSIT = { providers: ['transitous', 'irail'], trains: ['irail', 'transitous'], radius: 400 };

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. Statbel (the Belgian provider in js/housing.js) can be added later:
// copy the HOUSING block of cities/leuven/city.js, adapt its rows and outlines, then run
// `CITYCORE_CITY=ghent node scripts/fetch-housing.mjs` to save the prices.
const BESTAT = 'https://bestat.statbel.fgov.be/bestat/crosstable.xhtml?view=';
const HOME_LINKS = {
  huurschatter: 'https://www.huurschatter.be',
  rentRules: 'https://www.vlaanderen.be/de-huurprijs',
  police: 'https://www.politie.be/statistieken/nl/criminaliteit',
};
const homeLink = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
export const HOUSING = {
  provider: 'statbel', // js/housing.js
  prices: 'data/housing/ghent.json',
  areas: 'data/housing/ghent-areas.geojson',
  types: {
    houses: { short: 'Terraced or semi-detached house', name: 'Houses with 2 or 3 façades (terraced and semi-detached)', icon: '🏘️', url: `${BESTAT}ebb1c75a-bad0-4794-b5da-698c5c950103` },
    detached: { short: 'Detached house', name: 'Houses with 4 or more façades (detached)', icon: '🏡', url: `${BESTAT}fa9b51ee-1887-43a7-8954-96a5c73425b5` },
    apartments: { short: 'Apartment', name: 'Apartments', icon: '🏢', url: `${BESTAT}cdca21fd-2a16-44d8-ba60-7cd8f160defc` },
  },
  colors: ['#fef3c7', '#be123c'],
  // A spot outside every area in `areas`.
  outside: 'This spot is outside the Ghent arrondissement, which is all this map has prices for.',
  // Wider areas shown next to each price, by their name in `prices`.
  compare: [{ label: 'Arrondissement', area: 'Arrondissement Gent' }, { label: 'Flanders', area: 'Vlaams Gewest' }],
  // Places that share one published figure, by area name: Gent's deelgemeenten (merged in 1977).
  mergedAreas: { Gent: 'the centre, Afsnee, Drongen, Gentbrugge, Ledeberg, Mariakerke, Oostakker, Sint-Amandsberg, Sint-Denijs-Westrem, Wondelgem, Zwijnaarde, Desteldonk, Mendonk and Sint-Kruis-Winkel' },
  // The Renting and Safety cards: { source, links, text: [paragraphs, HTML], explain }; null hides one.
  rent: {
    source: 'flanders',
    links: [{ text: 'Huurschatter', href: HOME_LINKS.huurschatter }, { text: 'Rent rules (vlaanderen.be)', href: HOME_LINKS.rentRules }],
    text: [
      'This map shows no rent figures for Ghent: we found no official source of typical rents per neighbourhood to show, so we show none rather than guess.',
      `For a specific home, try the ${homeLink(HOME_LINKS.huurschatter, 'Huurschatter')} rent estimator, which the Flemish government's ${homeLink(HOME_LINKS.rentRules, 'page on rents')} links to.`,
    ],
    explain: 'Rent ads (Immoweb and others) show asking rents for new leases, which are often higher than what sitting tenants pay.',
  },
  safety: {
    source: 'police',
    links: [{ text: 'Police crime statistics', href: HOME_LINKS.police }],
    text: [
      'The Federal Police publish registered crime <b>per municipality</b>, not per street or neighbourhood, so this map cannot say whether one part of Ghent is safer than another.',
      `For Ghent as a whole, see the ${homeLink(HOME_LINKS.police, 'police crime statistics')} (by type of offence and year).`,
    ],
    explain: 'Registered crime counts reports, not risk: a city with a busy station, nightlife, many students and visitors records more offences than its residents alone would suggest.',
  },
  // How scripts/fetch-housing.mjs reads be.STAT for this city: the rows to open, in order, down to
  // the city's arrondissement; the rows the opened table also shows that are not about it; and the
  // municipality outlines, from the Flemish reference boundaries generalised to 1:10 000 (VRBG2025,
  // Digitaal Vlaanderen), the Gent arrondissement's municipalities (NIS codes 44xxx).
  statbel: {
    open: ['Vlaams Gewest', 'Provincie Oost-Vlaanderen', 'Arrondissement Gent'],
    skip: /^(Provincie (?!Oost-Vlaanderen)|Arrondissement (?!Gent)|Brussels|Waals)/,
    outlines: {
      url: 'https://geo.api.vlaanderen.be/VRBG2025/wfs?service=WFS&version=2.0.0&request=GetFeature'
        + '&typeNames=VRBG2025:RefgemG10&outputFormat=application/json&srsName=EPSG:4326&cql_filter=' + encodeURIComponent("NISCODE LIKE '44%'"),
      nis: 'NISCODE', name: 'NAAM',
    },
  },
};
// When homes were built, per neighbourhood: needs data/building-age/ghent.json, which does not exist
// (scripts/fetch-building-age.mjs). null until it is made.

// Heights along My routes (lib/route-heights.js, js/heights.js): the Flemish LiDAR terrain model,
// bare ground at 1 m, one GetFeatureInfo per point. Same service and layer for all of Flanders and
// Brussels; answer shape checked live on 2026-12-07 at a point in Flanders ("@DHMVII_DTM_1m Stretched
// value;Pixel Value; 27.309999;27.309999;"), not yet at a point in Gent. Outside the bounds, or if it does
// not answer, the climb falls back to FOSSGIS Valhalla. Bounds from the DHMV WCS capabilities.
export const ROUTE_HEIGHTS = {
  kind: 'wms-point', url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', source: 'dhmv', service: 'Digitaal Vlaanderen',
  bounds: [[50.64, 2.52], [51.51, 5.94]],
};

// ---------- 6. Glossary (optional) ----------
// Translates words that the Flemish map services answer in Dutch: { 'woongebied': 'residential area' }. Keys are lowercase.
export const GLOSSARY = {
  // DOV layers added 2026-12-17: rain infiltration (Doorgrondkaart) and shrink-swell
  'blauwe gronden': 'blue: rain soaks in with difficulty', 'witte gronden': 'white: rain soaks in moderately', 'oranje gronden': 'orange: rain soaks in easily',
  score: 'score (5 to 30)', 'categorie gevoeligheid': 'sensitivity class',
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

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is used for any layer without its own entry.
export const LOOKUP = {
  default: { text: 'Geopunt map', url: (lat, lon) => `https://www.geopunt.be/kaart?lat=${lat}&lon=${lon}&zoom=17` },
  dov: { text: 'DOV viewer', url: (lat, lon) => `https://www.dov.vlaanderen.be/portaal/?module=verkenner&pos=${lat},${lon}` },
  fin_cadastre: { text: 'FPS Finance building figures', url: () => 'https://eservices.minfin.fgov.be/arcgis/apps/sites/#/dashboard-nl/pages/gebouwde-en-gerenoveerde-percelen' },
  erfgoed: { text: 'Heritage inventory', url: (lat, lon) => `https://inventaris.onroerenderfgoed.be/erfgoedobjecten?bbox=${lon - 0.002},${lat - 0.0015},${lon + 0.002},${lat + 0.0015}` },
  gent_parking: { text: "The city's parking zone map", url: odsMap('parkeertariefzones-gent') },
  gent_lez: { text: 'Where is the LEZ (stad.gent)', url: () => 'https://stad.gent/nl/mobiliteit-openbare-werken/lage-emissiezone/waar-ligt-de-lage-emissiezone-precies' },
  gent_circulation: { text: "The city's circulation plan map", url: odsMap('sectoren-circulatieplan-gent') },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names your layers, base maps and place
// kinds use, so visitors switching language do not see an English map. Keyed by the exact English
// name; anything left out falls back to English. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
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
    'Flemish base map': 'Vlaamse basisKaart (GRB)',
    'Aerial photo (latest)': 'Luchtfoto (meest recente)',
    'Buildings by height': 'Gebouwen naar hoogte',
    'Container parks (recycling parks)': 'Containerparken (recyclageparken)',
    'Building age (by neighbourhood)': 'Bouwjaar (per buurt)',
    'Parking zones (paid, blue zone)': 'Parkeerzones (betalend, blauwe zone)',
    'Resident parking permit zones': 'Bewonerszones (bewonerskaart)',
    'Low-emission zone (LEZ)': 'Lage-emissiezone (LEZ)',
    'Circulation plan: sectors and car-free area': 'Circulatieplan: sectoren en autovrij gebied',
    // Shared map features (places, live layers), as in Leuven
    'Buses and trains, moving': 'Bussen en treinen, rijdend',
    'Rain radar (last 2 hours)': 'Regenradar (laatste 2 uur)',
    'Latest satellite image': 'Nieuwste satellietbeeld',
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
    'Metro stations': 'Metrostations',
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
    'Signposted walks': 'Gemarkeerde wandelroutes',
    'Signposted cycle routes': 'Gemarkeerde fietsroutes',
    'Mountain bike trails': 'Mountainbikeroutes',
    'Cycle junction network': 'Fietsknooppuntennetwerk',
    'Walking junction network': 'Wandelknooppuntennetwerk',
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
    'Flemish base map': 'Carte de base flamande (GRB)',
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    'Buildings by height': 'Bâtiments selon la hauteur',
    'Container parks (recycling parks)': 'Parcs à conteneurs (parcs de recyclage)',
    'Building age (by neighbourhood)': 'Ancienneté des bâtiments (par quartier)',
    'Parking zones (paid, blue zone)': 'Zones de stationnement (payant, zone bleue)',
    'Resident parking permit zones': 'Zones de carte de riverain',
    'Low-emission zone (LEZ)': 'Zone de basses émissions (LEZ)',
    'Circulation plan: sectors and car-free area': 'Plan de circulation : secteurs et zone sans voitures',
    // Shared map features (places, live layers), as in Leuven
    'Buses and trains, moving': 'Bus et trains, en mouvement',
    'Rain radar (last 2 hours)': 'Radar de pluie (2 dernières heures)',
    'Latest satellite image': 'Dernière image satellite',
    'Dog parks': 'Parcs à chiens',
    'Playgrounds': 'Aires de jeux',
    'Parks': 'Parcs',
    'Drinking fountains': 'Fontaines d\'eau potable',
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
    'Metro stations': 'Stations de métro',
    'Libraries': 'Bibliothèques',
    'Free book and give-away boxes': 'Boîtes à livres et à dons',
    'Second-hand shops and repair cafés': 'Magasins de seconde main et repair cafés',
    'Neighbourhood and community centres': 'Maisons de quartier et centres communautaires',
    'Pharmacies': 'Pharmacies',
    'Supermarkets': 'Supermarchés',
    'Hospitals': 'Hôpitaux',
    'Schools': 'Écoles',
    'Nurseries and childcare': 'Crèches et garderies',
    'Sports centres, pools and pitches': 'Centres sportifs, piscines et terrains de sport',
    'Post offices and parcel points': 'Bureaux de poste et points colis',
    'Town hall and service centres': 'Hôtel de ville et centres de services',
    'Police stations': 'Commissariats de police',
    'Fire stations': 'Casernes de pompiers',
    'Defibrillators (AED)': 'Défibrillateurs (DAE)',
    'Signposted walks': 'Sentiers de randonnée balisés',
    'Signposted cycle routes': 'Itinéraires cyclables balisés',
    'Mountain bike trails': 'Sentiers VTT',
    'Cycle junction network': 'Réseau de nœuds cyclables',
    'Walking junction network': 'Réseau de nœuds de promenade',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  hospital: ['uz gent', 'az sint-lucas', 'az jan palfijn', 'maria middelares'],
  university: ['ugent', 'universiteit gent', 'hogent', 'arteveldehogeschool'],
  museum: ['smak', 's.m.a.k.', 'msk', 'stam', 'design museum gent'],
  tourist_info: ['visit gent'],
  recycling_park: ['ivago', 'containerpark', 'recyclagepark'],
  forests: ['bourgoyen', 'ossemeersen', 'gentbos'],
}; // { hospital: ['wilhelmina'], university: ['uu'] }
