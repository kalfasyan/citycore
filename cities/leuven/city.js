// Leuven, Belgium: everything that makes this map about Leuven rather than any other city.
//
// The core (js/) knows only things that work anywhere on Earth: OpenStreetMap places and shops,
// Open-Meteo weather, Valhalla travel times, Sentinel-2 and ESA WorldCover. This file adds the city:
// where it is, which local and regional publishers it has, and the words and links that only make
// sense here. To make the map for another city, copy cities/_template/ and point js/city.js at it.
// See docs/NEW-CITY.md.

import chargingFeed from './feeds/charging.js';
import parkingFeed from './feeds/parking-zones.js';
import { buildingAgeAreas, buildingAgeLegend } from '../../lib/building-age.js';
import { loadTreatmentAreas, plantName, readingHtml, PLANT_SVG } from '../../lib/treatment-areas.js';

// ---------- 1. Who and where ----------
export const CITY = {
  id: 'leuven',
  name: 'Leuven',
  aliases: ['louvain'],
  country: 'BE',
  region: 'Flanders',
  // Map start view and the box the map covers (south-west, north-east). Search, "Surprise me",
  // routes and the "you are outside the area" checks all use this box.
  // The box takes in Herent (west and north) and Korbeek-Lo and Linden (east): the saved outline
  // (data/osm/leuven/boundary.json, 2026-12-01) runs 50.824-50.947 N, 4.598-4.798 E.
  center: [50.8798, 4.7005], zoom: 13, bounds: [[50.82, 4.59], [50.95, 4.81]],
  // How far the map may pan (default: the box above plus 0.25°). Here: the area of our land cover copy.
  maxBounds: [[50.6, 4.2], [51.15, 5.2]],
  // The municipality in OpenStreetMap: places, shops and the city outline are fetched inside it.
  // `also`: neighbours the map covers as part of Leuven. Herent is a municipality (admin_level 8);
  // Korbeek-Lo (Bierbeek) and Linden (Lubbeek) are sections of a municipality (deelgemeenten, admin_level 9).
  osmArea: {
    // relation 196311: admin_level 8, ref:INS 24062 (openstreetmap.org/relation/196311, checked 2026-12-05).
    name: 'Leuven', adminLevel: 8, relation: 196311,
    also: [
      { name: 'Herent', adminLevel: 8 },
      { name: 'Korbeek-Lo', adminLevel: 9 },
      { name: 'Linden', adminLevel: 9 },
    ],
  },
  timezone: 'Europe/Brussels',
  // Map grids people give x/y in (lib/coords.js); the first is the default. Belgian Lambert 72
  // (BD72, still used by most Flemish services) and Lambert 2008 (ETRS89), both built into lib/coords.js.
  crs: [
    { id: 'lambert72', epsg: 31370, aliases: ['l72'] },
    { id: 'lambert2008', epsg: 3812, aliases: ['l08', 'l2008'] },
  ],
  // Address search (Nominatim): limit to this country and prefer this box.
  geocoder: { countrycodes: 'be', viewbox: [4.59, 50.95, 4.81, 50.82] },
  // Interface languages offered in the switcher (locales/<code>.json); the first is the default.
  languages: ['en', 'nl', 'fr'],
  // Where to send people when the live weather does not answer.
  weatherFallback: { text: 'KMI forecast for Leuven', href: 'https://www.meteo.be/en/leuven' },
  // Our own copy of ESA WorldCover for this area (scripts/clip-worldcover.py). Leave out to skip it.
  worldcover: { file: 'data/worldcover-leuven.tif', bounds: [[50.6, 4.2], [51.15, 5.2]] },
  // Places to start from on the welcome card. Coordinates checked with OpenStreetMap Nominatim.
  tryHere: [
    { name: '🏛️ Grote Markt (main square)', lat: 50.87911, lon: 4.70109 },
    { name: '🏰 Arenberg Castle', lat: 50.86333, lon: 4.68362 },
    { name: '⛪ Park Abbey', lat: 50.86451, lon: 4.71775 },
    { name: '🌳 Kessel-Lo park', lat: 50.89553, lon: 4.72447 },
    { name: '🌲 Heverlee woods', lat: 50.83617, lon: 4.68515 },
  ],
  // The layers the welcome card offers to switch on: ones that show something at the city's zoom.
  welcomeLayers: ['noise', 'heritage', 'soil', 'buildingage', 'airindex'],
  // "Surprise me" drills a random spot in this box (the busy middle of town), with a local touch.
  surpriseBounds: [[50.855, 4.665], [50.905, 4.745]],
  surprise: '🍺 Wandering home from the Oude Markt…',
};

// ---------- 2. Local and regional publishers (added to the global ones in js/config.js) ----------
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
  fin_cadastre: {
    title: 'Characteristics of the cadastral parcels: condition of the building', publisher: 'FPS Finance (land register) and Statbel',
    licence: 'CC BY 4.0 (FPS Finance); Statbel open data licence (sector outlines)',
    url: 'https://publish.geo.be/geonetwork/srv/api/records/857b351e-51ca-11eb-a86d-3448ed25ad7c',
    via: 'Saved once a year in data/building-age/ by scripts/fetch-building-age.mjs',
    note: 'How many homes in each neighbourhood (statistical sector) were built in each period, from the land register; sector outlines from Statbel. The year of a single building is not public.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/leuven/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
  statbel: {
    title: 'Real estate sales per municipality (be.STAT)', publisher: 'Statbel (Statistics Belgium)',
    licence: 'Open data, credit Statbel', url: 'https://bestat.statbel.fgov.be/bestat/',
    via: 'be.STAT tables, saved in data/housing/leuven.json',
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
  awv: {
    title: 'Traffic zones from traffic signs', publisher: 'Agency for Roads and Traffic (Agentschap Wegen en Verkeer)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)', url: 'https://www.wegenenverkeer.be/open-data',
    via: 'WMS (live)', note: 'Zone 30, home zones (woonerf) and bike streets, derived from the traffic signs registered for every road in Flanders. Leuven has no low-emission zone; its car-free centre and circulation-plan sectors are published only as street lists on leuven.be.',
  },
  leuven_ev: {
    title: 'Charging points for electric cars in Leuven', publisher: 'City of Leuven (Stad Leuven)', licence: 'Public information, linked to its source',
    url: 'https://leuven.be/waar-vind-je-een-laadpunt-voor-je-elektrische-auto',
    via: `The city's own map of charging points (Google My Maps, exported as KML), saved weekly by scripts/fetch-feeds.mjs (last read ${chargingFeed.fetched.slice(0, 10)})`,
    note: 'Public charging points on the street and semi-public ones in car parks, shops, companies and campuses, as the city lists them. Points that are announced but not built yet are left out.',
  },
  leuven_parking: {
    title: 'Parking zones in Leuven', publisher: 'City of Leuven (Stad Leuven)', licence: 'Public information, linked to its source',
    url: 'https://leuven.be/straatparkeren',
    via: `The city's own map of parking zones (Google My Maps, exported as KML), saved weekly by scripts/fetch-feeds.mjs (last read ${(parkingFeed.fetched || 'never').slice(0, 10)}); prices copied by hand from leuven.be/straatparkeren (checked 2026-12-01)`,
    note: 'Paid parking (LEU1, LEU3), blue zones with a parking disc, permit-only streets and no-parking areas, as the city draws them. The city says its map is for information only: the signs on the street always win.',
  },
  ecowerf: {
    title: 'Recycling parks (container parks) in Leuven', publisher: 'EcoWerf (waste authority for the Leuven region)', licence: 'Public information, linked to its source',
    url: 'https://www.ecowerf.be/recyclagepark-leuven', via: 'Addresses, opening hours, what is free and the fees, copied by hand into js/config.js (checked 2026-11-28)',
    note: 'The three recycling parks Leuven residents can use, with what they take and what it costs. Fees and hours change now and then: the popup links to the EcoWerf page.',
  },
  irail: {
    title: 'iRail train times', publisher: 'iRail (open-source API on NMBS/SNCB open data)', licence: 'NMBS/SNCB open data, via iRail',
    url: 'https://docs.irail.be/', via: 'Liveboard API (live, keyless, max 3 requests a second)',
    note: 'Departures of Belgian trains with live delays and platforms. Used when Transitous does not answer.',
  },
};

// Parking zones from the city's own map (FEEDS below), linked from leuven.be/straatparkeren. The map
// has four folders: "Betalende zone" (paid parking, zones LEU1 and LEU3), "Blauwe zone" (parking disc,
// 2, 4 or 10 hours), "Parkeerkaart voor bewoners, autodelen en zorgverstrekkers" (the low-traffic
// centre: permit holders only) and "Parkeervrije zone" (no parking at all). Each area's name says what
// it is ("Blauwe zone - max. 2 uur (tussen 9 en 18 uur)") and its fields give the days and hours
// ("Tijdsvenst: ma-za: 9-18u"). Streets outside every area have no paid or disc parking.
// Our own colours: red and orange for paying, blues for the disc (darker = shorter), purple for permits.
const PARKING_MAP = 'https://www.google.com/maps/d/viewer?mid=1T9apMes3-Apy6Zqh2o1oc3aNWZs5PYs';
// Prices from leuven.be/straatparkeren (checked 2026-12-01). The same in LEU1 and LEU3.
const PARKING_PRICE = 'Paid per started quarter hour: €2.50 for the 1st hour, +€3.40 the 2nd, +€4.50 the 3rd, then +€5 an hour. Twice a day 15 minutes free (start a free session). Pay by app, text message (4411) or at the machine. Free on Sundays and public holidays.';
const DAYS = { 'ma-za': 'Monday to Saturday', 'ma-vr': 'Monday to Friday', 'ma-zo': 'every day' };
// "ma-za: 9-18u" or the name's "(tussen 9 en 18 uur)" -> "Monday to Saturday, 9:00 to 18:00".
export function parkingHours(a) {
  const m = /(ma-\w\w)\s*:\s*(\d{1,2})\s*-\s*(\d{1,2})\s*u/i.exec(a.data?.Tijdsvenst || '');
  if (m) return `${DAYS[m[1].toLowerCase()] || m[1]}, ${m[2]}:00 to ${m[3]}:00`;
  const n = /tussen (\d{1,2}) en (\d{1,2}) uur/i.exec(a.name);
  return n ? `${n[1]}:00 to ${n[2]}:00` : '';
}
export function parkingZone(a) {
  const hours = parkingHours(a);
  const when = hours ? ` ${hours}.` : '';
  const code = (/\bLEU\d\b/.exec(`${a.data?.Tariefcode || ''} ${a.name}`) || [])[0];
  const disc = /blauwe zone/i.test(a.name) && /max\.?\s*(\d+)\s*uur/i.exec(a.name);
  if (disc) {
    const h = Number(disc[1]);
    const color = h <= 2 ? '#1e40af' : h <= 4 ? '#2563eb' : '#60a5fa';
    return { key: `disc${h}`, label: `Blue zone: parking disc, ${h} hours at most`, color, polygons: a.polygons,
      info: `Put a blue parking disc behind the windscreen showing when you arrived.${when ? ` Applies${when}` : ''} Free, but no longer than ${h} hours.` };
  }
  if (/betalend/i.test(a.name) || /betalend/i.test(a.data?.Zone || '')) {
    const late = code === 'LEU1' || /21 uur/.test(a.name);
    return { key: code || (late ? 'LEU1' : 'LEU3'), label: `Paid parking${code ? ` (zone ${code})` : ''}`, color: late ? '#dc2626' : '#f97316', polygons: a.polygons,
      info: `${when ? `Pay${when} ` : ''}${PARKING_PRICE}` };
  }
  if (/parkeervrij/i.test(a.name)) {
    return { key: 'none', label: 'No parking (parking-free zone)', color: '#4b5563', dash: true, polygons: a.polygons,
      info: 'No parking on the street here, except where signs or markings allow it.' };
  }
  if (/parkeerkaart/i.test(a.name)) {
    return { key: 'permit', label: 'Permit holders only (low-traffic centre)', color: '#7c3aed', polygons: a.polygons,
      info: 'Only cars with a parking card for residents, car sharing or care providers may park on the street here. Visitors: use a car park.' };
  }
  return { key: 'other', label: a.name, color: '#6b7280', polygons: a.polygons, info: a.description }; // a new kind of zone: shown as the city names it
}
const PARKING_ZONES = parkingFeed.areas.map(parkingZone);
// The key lists each kind once, in this order, with only the kinds the saved map has.
const PARKING_KEY = ['LEU1', 'LEU3', 'disc2', 'disc4', 'disc10', 'permit', 'none', 'other'];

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

// Heights along My routes (lib/route-heights.js, js/heights.js): the Flemish LiDAR terrain model,
// bare ground at 1 m, one GetFeatureInfo per point. Checked 2026-12-07: Grote Markt answers
// "@DHMVII_DTM_1m Stretched value;Pixel Value; 27.309999;27.309999;" where FOSSGIS Valhalla's
// coarser model says 35.2 m. Covers Flanders and Brussels; outside it, or if it does not answer,
// the climb falls back to FOSSGIS Valhalla. Bounds from the DHMV WCS capabilities.
export const ROUTE_HEIGHTS = {
  kind: 'wms-point', url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', source: 'dhmv', service: 'Digitaal Vlaanderen',
  bounds: [[50.64, 2.52], [51.51, 5.94]],
};

// When the homes in each neighbourhood were built (lib/building-age.js), saved once a year by
// scripts/fetch-building-age.mjs from the land register's open figures per statistical sector.
export const BUILDING_AGE = { file: 'data/building-age/leuven.json' };

// ---------- 3a. Map keys for the layers below (js/legend.js) ----------
// The classes and colours were read from each publisher's own legend on 2026-11-28 (WMS
// GetLegendGraphic, the ArcGIS legend of Waterinfo, and DOV/Mercator WFS for which classes actually
// occur in Leuven). Dutch class names are translated; the Dutch original is kept in `nl` so people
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
    // Colours sampled from the service's own rendering at known heights (GetMap + GetFeatureInfo).
    ramp: { colors: ['#c4f976', '#e0fd6b', '#edf159', '#f2d93d', '#f3bc21', '#dea515'], ticks: ['15 m', '25 m', '40 m', '60 m', '80 m', '100 m'] },
    note: 'Green: low ground, like the Dijle valley through the centre (about 20–30 m). Yellow and orange: the higher ground and hills around town (60–100 m). Click a spot for its exact height.',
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
    lead: 'What the soil is made of and how wet it usually is. Leuven sits mostly on loam, a fine, fertile soil.',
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
    explain: 'Where the Dijle and other rivers can flood the land (the map used for the "water test" in building permits).' },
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
    explain: 'Woods and nature areas owned or run by the Flemish nature agency (ANB), such as the Heverleebos and Meerdaalwoud.' },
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
  // Parking zones from the city's own map (see PARKING_ZONES above), drawn by the app itself.
  // Left out until the first weekly run of scripts/fetch-feeds.mjs has saved the map.
  ...(PARKING_ZONES.length ? [{ id: 'parkingzones', group: 'rules', name: 'Parking zones (paid, blue zone, permits)', kind: 'areas', source: 'leuven_parking',
    areas: PARKING_ZONES, opacity: 0.3, query: true,
    none: 'Not in a paid, blue-zone or permit-only area on the city\'s map: street parking here is free, unless signs say otherwise.',
    legend: {
      lead: 'Where you pay, use a parking disc or need a permit to park on the street. Elsewhere street parking is free.',
      items: PARKING_KEY.map((k) => PARKING_ZONES.find((z) => z.key === k)).filter(Boolean).map((z) => ({ c: z.color, label: z.label, ...(z.dash ? { kind: 'hatch' } : {}) })),
      note: 'Paid zones: LEU1 inside and on the ring, LEU3 outside it. The city\'s map is for information only: the signs on the street always win.',
    },
    explain: 'From the city\'s parking zone map. Signs on the street always win.' }] : []),
];

// ---------- 4. Local additions to the everyday places ----------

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
const RECYCLE = 'amenity=recycling';

// EV charging points from the city's own map (FEEDS below), instead of OpenStreetMap: the city's list
// is the one it keeps up to date, and OpenStreetMap missed many of the street chargers. The saved
// file has the placemarks as the city wrote them, in Dutch; here they become map points in plain
// English. Folders: "Publieke laadpunten", "Semipublieke laadpunten", "Binnenkort" (planned: left out).
const EV_MAP = 'https://www.google.com/maps/d/viewer?mid=1fhKUnBuydbwIPL3sMEiwBbRvzHQpXJ0';
const EV_WORDS = [
  [/(\S),(\S)/g, '$1 $2'], [/\s+,/g, ','],
  [/\bsemip?l?ubliek(e)?\b/gi, 'semi-public'], [/\bpubliek(e)?\b/gi, 'public'],
  [/\bultrasnel(le)?\b/gi, 'ultra-fast'], [/\bsnel(le)?\b/gi, 'fast'], [/\bnormaa?l(e)?\b/gi, 'normal'],
  [/\b(laadpunt autodelen|autodelen laadpunt)\b/gi, 'car-sharing charging point'],
  [/\b(laadpunten|laadpunte|laadpalen)\b/gi, 'charging points'], [/\b(laadpunt|laadpaal)\b/gi, 'charging point'],
  [/\bcambio\b/gi, 'Cambio'], [/\bvoor\b/gi, 'for'], [/\ben\b/gi, 'and'],
];
export const evWords = (nl) => EV_WORDS.reduce((s, [re, en]) => s.replace(re, en), nl).replace(/\s+/g, ' ').trim();
const SEMI = 'semi-public: on private ground (a car park, shop, company or campus). Open to others, but opening hours or customer-only rules may apply';
export function evPoint(pm) {
  if (/binnenkort/i.test(pm.folder)) return null; // announced, not built yet
  const semi = /semi/i.test(pm.description) || (/semi/i.test(pm.folder) && !/publiek/i.test(pm.description));
  const tags = { access: semi ? SEMI : 'public: open to everyone' };
  if (pm.description) tags.chargers = evWords(pm.description);
  return { name: pm.name, lat: pm.lat, lon: pm.lon, tags };
}
const EV_CHARGERS = chargingFeed.placemarks.map(evPoint).filter(Boolean);

// Point maps the city publishes itself, saved next to the site every week (scripts/fetch-feeds.mjs).
export const FEEDS = [
  { id: 'charging', kind: 'kml', url: `${EV_MAP.replace('/viewer?', '/kml?')}&forcekml=1`, file: 'cities/leuven/feeds/charging.js' },
  { id: 'parking-zones', kind: 'kml-areas', url: `${PARKING_MAP.replace('/viewer?', '/kml?')}&forcekml=1`, file: 'cities/leuven/feeds/parking-zones.js' },
];

// `add`: kinds only this city has, placed `after` a global kind. `patch`: local notes, names and
// links for global kinds (merged into the global entry).
export const PLACE_EXTRAS = {
  add: [
    { after: 'waste_basket', id: 'recycling_park', name: 'Container parks (recycling parks)', icon: '🏗️', color: '#166534', source: 'ecowerf', points: RECYCLING_PARKS,
      note: 'Bulky waste can also be picked up at home: book it with the city cleaning service, 016 27 40 10.', link: { text: 'Leuven waste collection calendars', href: 'https://www.ecowerf.be/leuven' } },
  ],
  patch: {
    glass: { note: 'Bottles and jars only, between 07:00 and 22:00. Plate glass and drinking glasses go to a container park.' },
    townhall: {
      source: 'osm',
      extraPoints: [{ name: 'Stadskantoor', lat: 50.8800947, lon: 4.715935, osm: 'way/80194312',
        tags: { opening_hours: 'Jan-Dec: Mo-We,Fr 09:00-16:30; Th 12:00-20:00' } }],
      note: 'The Stadskantoor by the station, not the Stadhuis on the Grote Markt, is where citizens go for city services. OpenStreetMap does not tag it amenity=townhall yet, so it is kept here by hand (checked 2026-12-04).',
    },
    bike_rental: { name: 'Shared bikes (Velo, Blue-bike)' },
    charging: { source: 'leuven_ev', points: EV_CHARGERS,
      note: 'Cambio, Battmobility and car-sharing points are kept for those shared cars.', link: { text: "The city's charging map", href: EV_MAP } },
    second_hand: { note: 'Includes De Kringwinkel shops. Broken appliance? Leuven Fixt runs repair cafés and a weekly repair hub by appointment.', link: { text: 'Leuven Fixt', href: 'https://www.leuvenfixt.be/' } },
    pharmacy: { note: 'Closed? The pharmacy on duty tonight or this Sunday is listed on apotheek.be.', link: { text: 'Pharmacy on duty', href: 'https://www.apotheek.be/' } },
    defibrillator: { note: 'In an emergency call 112 first. The operator can tell you where the nearest AED is.' },
  },
};

// Search words for local places (js/find.js), by kind id: the names Leuveners use for them.
export const SEARCH_WORDS = {
  hospital: ['gasthuisberg', 'uz leuven'],
  university: ['ku leuven', 'kuleuven', 'ucll'],
  museum: ['m leuven'],
  tourist_info: ['visit leuven'],
  second_hand: ['leuven fixt'],
  community_centre: ['casablanca'],
  recycling_park: ['ecowerf'],
  forests: ['heverleebos', 'meerdaalwoud'],
};

// ---------- 4b. Public transport (see js/transit.js and DATA.md) ----------
// Transitous carries De Lijn's buses and trams and the NMBS/SNCB trains, with live data, keyless.
// iRail (NMBS trains only) is the fallback. De Lijn's own API needs a subscription key, which a
// static site cannot keep secret, so it is not used directly.
// `trains`: journeys between stations, station boards and a train's details ask iRail first (NMBS/SNCB's
// own live data: delays, platforms, how busy, the train's composition), then Transitous.
export const TRANSIT = { providers: ['transitous', 'irail'], trains: ['irail', 'transitous'], radius: 400 };

// ---------- 5. Home prices (optional: leave HOUSING null and the Home stratum is hidden) ----------
// Buying, renting and safety (js/home.js), with Statbel as the price provider (js/housing.js).
// Prices are saved in `prices` and the municipality outlines in `areas` by scripts/fetch-housing.mjs,
// which reads `statbel` below; the type urls are the be.STAT tables, so anyone can check them.
const BESTAT = 'https://bestat.statbel.fgov.be/bestat/crosstable.xhtml?view=';
const HOME_LINKS = {
  huurschatter: 'https://www.huurschatter.be',
  rentRules: 'https://www.vlaanderen.be/de-huurprijs',
  police: 'https://www.politie.be/statistieken/nl/criminaliteit',
  stadsmonitor: 'https://leuven.incijfers.be/mosaic/dashboard/stadsmonitor',
};
const homeLink = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
export const HOUSING = {
  provider: 'statbel', // js/housing.js
  prices: 'data/housing/leuven.json',
  areas: 'data/housing/leuven-areas.geojson',
  types: {
    houses: { short: 'Terraced or semi-detached house', name: 'Houses with 2 or 3 façades (terraced and semi-detached)', icon: '🏘️', url: `${BESTAT}ebb1c75a-bad0-4794-b5da-698c5c950103` },
    detached: { short: 'Detached house', name: 'Houses with 4 or more façades (detached)', icon: '🏡', url: `${BESTAT}fa9b51ee-1887-43a7-8954-96a5c73425b5` },
    apartments: { short: 'Apartment', name: 'Apartments', icon: '🏢', url: `${BESTAT}cdca21fd-2a16-44d8-ba60-7cd8f160defc` },
  },
  colors: ['#fef3c7', '#be123c'],
  // A spot outside every area in `areas`.
  outside: 'This spot is outside the Leuven arrondissement, which is all this map has prices for.',
  // Wider areas shown next to each price, by their name in `prices`.
  compare: [{ label: 'Arrondissement', area: 'Arrondissement Leuven' }, { label: 'Flanders', area: 'Vlaams Gewest' }],
  // Places that share one published figure, by area name: Leuven's deelgemeenten (merged in 1977).
  mergedAreas: { Leuven: 'Heverlee, Kessel-Lo, Wilsele, Wijgmaal and the centre' },
  // The Renting and Safety cards: { source, links, text: [paragraphs, HTML], explain }; null hides one.
  rent: {
    source: 'flanders',
    links: [{ text: 'Huurschatter', href: HOME_LINKS.huurschatter }, { text: 'Rent rules (vlaanderen.be)', href: HOME_LINKS.rentRules }],
    text: [
      'We found no official source that publishes typical rents for Leuven\'s neighbourhoods, or even for the city as a whole, so we show none rather than guess.',
      `For a specific home, try the ${homeLink(HOME_LINKS.huurschatter, 'Huurschatter')} rent estimator, which the Flemish government's ${homeLink(HOME_LINKS.rentRules, 'page on rents')} links to.`,
    ],
    explain: 'Rent ads (Immoweb and others) show asking rents for new leases, which are often higher than what sitting tenants pay.',
  },
  safety: {
    source: 'police',
    links: [{ text: 'Police crime statistics', href: HOME_LINKS.police }, { text: 'Stadsmonitor Leuven', href: HOME_LINKS.stadsmonitor }],
    text: [
      'The Federal Police publish registered crime <b>per municipality</b>, not per street or neighbourhood, so this map cannot say whether one part of Leuven is safer than another.',
      `For Leuven as a whole, see the ${homeLink(HOME_LINKS.police, 'police crime statistics')} (by type of offence and year), and the city's ${homeLink(HOME_LINKS.stadsmonitor, 'Stadsmonitor')} resident survey, with results for 8 city districts, including how safe people feel in their neighbourhood.`,
    ],
    explain: 'Registered crime counts reports, not risk: a city with a busy station, nightlife, many students and visitors records more offences than its residents alone would suggest.',
  },
  // How scripts/fetch-housing.mjs reads be.STAT for this city: the rows to open, in order, down to
  // the city's arrondissement; the rows the opened table also shows that are not about it; and the
  // municipality outlines, from the Flemish reference boundaries generalised to 1:10 000 (VRBG2025,
  // Digitaal Vlaanderen), the Leuven arrondissement's municipalities (NIS codes 24xxx).
  statbel: {
    open: ['Vlaams Gewest', 'Provincie Vlaams-Brabant', 'Arrondissement Leuven'],
    skip: /^(Provincie (?!Vlaams-Brabant)|Arrondissement (?!Leuven)|Brussels|Waals)/,
    outlines: {
      url: 'https://geo.api.vlaanderen.be/VRBG2025/wfs?service=WFS&version=2.0.0&request=GetFeature'
        + '&typeNames=VRBG2025:RefgemG10&outputFormat=application/json&srsName=EPSG:4326&cql_filter=' + encodeURIComponent("NISCODE LIKE '24%'"),
      nis: 'NISCODE', name: 'NAAM',
    },
  },
};

// ---------- 6. Translating what the local services answer ----------
// A small Dutch to English glossary for attribute names and values the Flemish services return.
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

// ---------- 7. Where to look things up by hand ----------
// `default` is used for any layer without its own entry.
export const LOOKUP = {
  default: { text: 'Geopunt map', url: (lat, lon) => `https://www.geopunt.be/kaart?lat=${lat}&lon=${lon}&zoom=17` },
  dov: { text: 'DOV viewer', url: (lat, lon) => `https://www.dov.vlaanderen.be/portaal/?module=verkenner&pos=${lat},${lon}` },
  leuven_parking: { text: "The city's parking zone map", url: () => PARKING_MAP },
  fin_cadastre: { text: 'FPS Finance building figures', url: () => 'https://eservices.minfin.fgov.be/arcgis/apps/sites/#/dashboard-nl/pages/gebouwde-en-gerenoveerde-percelen' },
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
    'Buses and trains, moving': 'Bussen en treinen, rijdend',
    'Land cover 1 m (Flanders)': 'Bodembedekking 1 m (Vlaanderen)',
    'Terrain height (1 m LiDAR)': 'Hoogte van het terrein (1 m LiDAR)',
    'Buildings': 'Gebouwen',
    'Building age (by neighbourhood)': 'Bouwjaar (per buurt)',
    'Buildings by height': 'Gebouwen naar hoogte',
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
    'Parking zones (paid, blue zone, permits)': 'Parkeerzones (betalend, blauwe zone, vergunning)',
    'Flemish base map': 'Vlaamse basisKaart (GRB)',
    'Aerial photo (latest)': 'Luchtfoto (meest recente)',
    // The global layers every city gets
    'Rain radar (last 2 hours)': 'Regenradar (laatste 2 uur)',
    'Land cover (satellite, 10 m)': 'Bodembedekking (satelliet, 10 m)',
    'Latest satellite image': 'Nieuwste satellietbeeld',
    // The city's own place kinds (section 4)
    'Container parks (recycling parks)': 'Containerparken (recyclageparken)',
    'Shared bikes (Velo, Blue-bike)': 'Deelfietsen (Velo, Blue-bike)',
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
    // Routes and trails (js/config.js)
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
    'Buses and trains, moving': 'Bus et trains, en mouvement',
    'Land cover 1 m (Flanders)': 'Occupation du sol 1 m (Flandre)',
    'Terrain height (1 m LiDAR)': 'Altitude du terrain (LiDAR 1 m)',
    'Buildings': 'Bâtiments',
    'Building age (by neighbourhood)': 'Ancienneté des bâtiments (par quartier)',
    'Buildings by height': 'Bâtiments selon la hauteur',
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
    'Parking zones (paid, blue zone, permits)': 'Zones de stationnement (payant, zone bleue, permis)',
    'Flemish base map': 'Carte de base flamande (GRB)',
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    // The global layers every city gets
    'Rain radar (last 2 hours)': 'Radar de pluie (2 dernières heures)',
    'Land cover (satellite, 10 m)': 'Occupation du sol (satellite, 10 m)',
    'Latest satellite image': 'Dernière image satellite',
    // The city's own place kinds (section 4)
    'Container parks (recycling parks)': 'Parcs à conteneurs (parcs de recyclage)',
    'Shared bikes (Velo, Blue-bike)': 'Vélos partagés (Velo, Blue-bike)',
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
    'Metro stations': 'Stations de métro',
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
  },
};
