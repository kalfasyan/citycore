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

// ---------- 1. Who and where ----------
export const CITY = {
  id: 'leuven',
  name: 'Leuven',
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
    name: 'Leuven', adminLevel: 8,
    also: [
      { name: 'Herent', adminLevel: 8 },
      { name: 'Korbeek-Lo', adminLevel: 9 },
      { name: 'Linden', adminLevel: 9 },
    ],
  },
  timezone: 'Europe/Brussels',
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
export const HOSTS = {};

// When the homes in each neighbourhood were built (lib/building-age.js), saved once a year by
// scripts/fetch-building-age.mjs from the land register's open figures per statistical sector.
export const BUILDING_AGE = { file: 'data/building-age/leuven.json' };

// ---------- 3. Map layers from regional map services (WMS) ----------
// `group` is the stratum of the core sample (sky, surface, outdoors, rules, water, underground).
export const OVERLAYS = [
  { id: 'bbk', group: 'surface', name: 'Land cover 1 m (Flanders)', kind: 'wms', source: 'dv',
    url: `${VL}/BodemgebruikBodembedekking/wms`, layer: 'BBK1_21', opacity: 0.6, query: true, infoFormat: ['text/plain', 'text/html'], fields: ['LBLBODBED'],
    explain: 'The Flemish 1 m land cover map (2021): buildings, roads, trees, low green, water, fields.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'dv',
    url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', opacity: 0.55, query: true, infoFormat: ['text/plain', 'text/html'],
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane (2013–2015).' },
  { id: 'buildings', group: 'surface', name: 'Buildings', kind: 'wms', source: 'dv',
    url: `${VL}/GRB/wms`, layer: 'GRB_GBG', opacity: 0.8, query: true, minZoom: 15, fields: ['LBLTYPE', 'OPPERVL', 'OPNDATUM'],
    explain: 'Building outlines from the official Flemish base map.' },
  { id: 'buildingage', group: 'surface', name: 'Building age (by neighbourhood)', kind: 'areas', source: 'fin_cadastre',
    areasUrl: BUILDING_AGE.file, toAreas: buildingAgeAreas, opacity: 0.45, query: true,
    none: 'Outside the neighbourhoods we have building ages for.',
    legend: {
      lead: 'When the typical (middle) home in each neighbourhood was built: houses and apartments, from the land register.',
      items: buildingAgeLegend(),
      note: 'Per neighbourhood, not per building: the construction year of a single building is not public in Belgium.',
    },
    explain: 'From the land register (FPS Finance), per neighbourhood. The year of a single building is not public.' },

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

// ---------- 4b. Public transport (see js/transit.js and docs/DATA.md) ----------
// Transitous carries De Lijn's buses and trams and the NMBS/SNCB trains, with live data, keyless.
// iRail (NMBS trains only) is the fallback. De Lijn's own API needs a subscription key, which a
// static site cannot keep secret, so it is not used directly.
export const TRANSIT = { providers: ['transitous', 'irail'], radius: 400 };

// ---------- 5. Home prices (optional: leave HOUSING null and the Home stratum is hidden) ----------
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

// ---------- 6. Translating what the local services answer ----------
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
    'Land cover 1 m (Flanders)': 'Bodembedekking 1 m (Vlaanderen)',
    'Terrain height (1 m LiDAR)': 'Hoogte van het terrein (1 m LiDAR)',
    'Buildings': 'Gebouwen',
    'Building age (by neighbourhood)': 'Bouwjaar (per buurt)',
    'Flood-prone areas (rivers)': 'Overstromingsgevoelige gebieden (rivieren)',
    'Flood-prone areas (heavy rain)': 'Overstromingsgevoelige gebieden (hevige regen)',
    'Groundwater vs normal for the season': 'Grondwater vergeleken met normaal voor het seizoen',
    'Groundwater vulnerability': 'Kwetsbaarheid van het grondwater',
    'Soil map': 'Bodemkaart',
    'Public forests and nature reserves': 'Publieke bossen en natuurgebieden',
    'Free-roam and play zones in woods': 'Vrij toegankelijke zones en speelzones in het bos',
    'Zoning (regional land-use plan)': 'Ruimtelijke bestemming (gewestplan)',
    'Road traffic noise': 'Geluid van het wegverkeer',
    'Zone 30 (speed limit 30 km/h)': 'Zone 30 (maximaal 30 km/u)',
    'Home zones (woonerf, walking pace)': 'Woonerven (op staptempo)',
    'Bike streets (fietsstraat)': 'Fietsstraten',
    'Protected monuments': 'Beschermde monumenten',
    'Parking zones (paid, blue zone, permits)': 'Parkeerzones (betalend, blauwe zone, vergunning)',
    'Flemish base map': 'Vlaamse basisKaart (GRB)',
    'Aerial photo (latest)': 'Luchtfoto (meest recente)',
    // The global layers every city gets
    'Rain radar (last frame)': 'Regenradar (laatste beeld)',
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
    'Land cover 1 m (Flanders)': 'Occupation du sol 1 m (Flandre)',
    'Terrain height (1 m LiDAR)': 'Altitude du terrain (LiDAR 1 m)',
    'Buildings': 'Bâtiments',
    'Building age (by neighbourhood)': 'Ancienneté des bâtiments (par quartier)',
    'Flood-prone areas (rivers)': 'Zones inondables (rivières)',
    'Flood-prone areas (heavy rain)': 'Zones inondables (fortes pluies)',
    'Groundwater vs normal for the season': 'Eaux souterraines comparées à la normale de la saison',
    'Groundwater vulnerability': 'Vulnérabilité des eaux souterraines',
    'Soil map': 'Carte des sols',
    'Public forests and nature reserves': 'Forêts publiques et réserves naturelles',
    'Free-roam and play zones in woods': 'Zones de libre parcours et aires de jeu en forêt',
    'Zoning (regional land-use plan)': 'Affectation du sol (plan de secteur)',
    'Road traffic noise': 'Bruit du trafic routier',
    'Zone 30 (speed limit 30 km/h)': 'Zone 30 (limitée à 30 km/h)',
    'Home zones (woonerf, walking pace)': 'Zones résidentielles (woonerf, au pas)',
    'Bike streets (fietsstraat)': 'Rues cyclistes (fietsstraat)',
    'Protected monuments': 'Monuments classés',
    'Parking zones (paid, blue zone, permits)': 'Zones de stationnement (payant, zone bleue, permis)',
    'Flemish base map': 'Carte de base flamande (GRB)',
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    // The global layers every city gets
    'Rain radar (last frame)': 'Radar de pluie (dernière image)',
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
