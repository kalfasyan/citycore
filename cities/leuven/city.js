// Leuven, Belgium: everything that makes this map about Leuven rather than any other city.
//
// The core (js/) knows only things that work anywhere on Earth: OpenStreetMap places and shops,
// Open-Meteo weather, Valhalla travel times, Sentinel-2 and ESA WorldCover. This file adds the city:
// where it is, which local and regional publishers it has, and the words and links that only make
// sense here. To make the map for another city, copy cities/_template/ and point js/city.js at it.
// See docs/NEW-CITY.md.

import chargingFeed from './feeds/charging.js';
import parkingFeed from './feeds/parking-zones.js';

import * as flanders from '../../regions/be-flanders.js';

// Old maps and photos of Flanders as Web Mercator tiles (Digitaal Vlaanderen), for CITY.past.
const oldTiles = (service, layer) => `https://geo.api.vlaanderen.be/${service}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=&FORMAT=image/png`
  + '&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';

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
  // "Through time" (js/past.js): old maps, oldest first. Layer names from the services' GetCapabilities, 2026-12-24;
  // what is and is not checked: DATA.md, "Through time".
  past: [
    { id: 'ferraris', year: '1770s', name: 'Hand-drawn Ferraris map, 1771-1778', source: 'dv_histcart', url: oldTiles('HISTCART', 'ferraris'), maxNativeZoom: 17 },
    { id: 'popp', year: '1842-79', name: 'Land parcels by Popp, 1842-1879', source: 'dv_histcart', url: oldTiles('HISTCART', 'popp'), maxNativeZoom: 19 },
    { id: 'photo1971', year: '1971', name: 'Aerial photo, summer 1971', source: 'dv_photo1971', url: oldTiles('OKZ', 'okzpan71vl'), maxNativeZoom: 18 },
  ],
};

// The layers, publishers and words this city shares with its region (regions/be-flanders.js). The sections
// below hold only what it has of its own, or has differently (lib/city-parts.js says how the two meet).
export const REGIONS = [flanders];

// ---------- 2. Local and regional publishers (added to the global ones in js/config.js) ----------
export const SOURCES = {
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
  dv_histcart: {
    title: 'Historical maps: Ferraris (1771-1778) and Popp (1842-1879)', publisher: 'KBR (Royal Library of Belgium) and Digital Flanders agency',
    licence: 'Protected by copyright; free public viewing service. Reuse on this site still to be confirmed with the publisher',
    url: 'https://metadata.vlaanderen.be/srv/api/records/10a61124-ef79-d4f7-07fd-252e-10b7-5aa3-a38d5f8e',
    via: 'WMTS (live, only while "Through time" is on)',
    note: 'Scanned old maps laid over today\'s streets. The publisher warns that the fit is not always exact: a street or stream can be some way off.',
  },
  dv_photo1971: {
    title: 'Aerial photos of Flanders, summer 1971', publisher: 'Digital Flanders agency (Flemish government)',
    licence: 'Usage rights for geographic web services (Digitaal Vlaanderen); text still to be read',
    url: 'https://metadata.vlaanderen.be/srv/api/records/14e6bb38-e161-4289-92b6-0d0a8f366b58',
    via: 'WMTS (live, only while "Through time" is on)', note: 'Black and white, 1 metre per pixel.',
  },
  ecowerf: {
    title: 'Recycling parks (container parks) in Leuven', publisher: 'EcoWerf (waste authority for the Leuven region)', licence: 'Public information, linked to its source',
    url: 'https://www.ecowerf.be/recyclagepark-leuven', via: 'Addresses, opening hours, what is free and the fees, copied by hand into js/config.js (checked 2026-11-28)',
    note: 'The three recycling parks Leuven residents can use, with what they take and what it costs. Fees and hours change now and then: the popup links to the EcoWerf page.',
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

// ---------- 3a. Map keys for the layers below (js/legend.js) ----------
// The classes and colours were read from each publisher's own legend on 2026-11-28 (WMS
// GetLegendGraphic, the ArcGIS legend of Waterinfo, and DOV/Mercator WFS for which classes actually
// occur in Leuven). Dutch class names are translated; the Dutch original is kept in `nl` so people
// can match what they see in the official viewers. See DATA.md next to this file.
// kind: 'fill' (default), 'hatch' (diagonal lines over the fill), 'grid' (thin squares), 'dots', 'cross',
// 'line', 'dash' (dotted line), 'up' / 'down' / 'diamond' / 'dot' (point symbols), 'outline'.
const KEYS = {
  dtm: {
    lead: 'How high the bare ground is above sea level, measured from a plane with a laser (1 m detail). Buildings and trees are left out.',
    // Colours sampled from the service's own rendering at known heights (GetMap + GetFeatureInfo).
    ramp: { colors: ['#c4f976', '#e0fd6b', '#edf159', '#f2d93d', '#f3bc21', '#dea515'], ticks: ['15 m', '25 m', '40 m', '60 m', '80 m', '100 m'] },
    note: 'Green: low ground, like the Dijle valley through the centre (about 20–30 m). Yellow and orange: the higher ground and hills around town (60–100 m). Click a spot for its exact height.',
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
};

// ---------- 3. Map layers from regional map services (WMS) ----------
export const OVERLAYS = [
  { id: 'dtm', legend: KEYS.dtm },

  { id: 'flood', explain: 'Where the Dijle and other rivers can flood the land (the map used for the "water test" in building permits).' },
  { id: 'soil', legend: KEYS.soil },

  { id: 'forests', explain: 'Woods and nature areas owned or run by the Flemish nature agency (ANB), such as the Heverleebos and Meerdaalwoud.' },

  { id: 'zoning', legend: KEYS.zoning },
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

// ---------- 7. Where to look things up by hand ----------
// `default` is used for any layer without its own entry.
export const LOOKUP = {
  leuven_parking: { text: "The city's parking zone map", url: () => PARKING_MAP },
};

// ---------- 8. Translating the names on the map ----------
// The names above (layers, base maps, place kinds) and the global ones the map shows are English
// strings. This table gives their Dutch and French, keyed by the exact English name; js/i18n.js
// picks the language and falls back to English for anything left out. check-city warns when a
// name has no translation for a language in CITY.languages.
export const TRANSLATIONS = {
  nl: {
    'Parking zones (paid, blue zone, permits)': 'Parkeerzones (betalend, blauwe zone, vergunning)',
    // The old maps (CITY.past)
    'Hand-drawn Ferraris map, 1771-1778': 'Handgetekende Ferrariskaart, 1771-1778',
    'Land parcels by Popp, 1842-1879': 'Percelen volgens Popp, 1842-1879',
    'Aerial photo, summer 1971': 'Luchtfoto, zomer 1971',
    // The city's own place kinds (section 4)
    'Container parks (recycling parks)': 'Containerparken (recyclageparken)',
    'Shared bikes (Velo, Blue-bike)': 'Deelfietsen (Velo, Blue-bike)',
  },
  fr: {
    'Hand-drawn Ferraris map, 1771-1778': 'Carte de Ferraris, dessinée à la main, 1771-1778',
    'Land parcels by Popp, 1842-1879': 'Parcelles cadastrales de Popp, 1842-1879',
    'Aerial photo, summer 1971': "Photo aérienne, été 1971",
    'Parking zones (paid, blue zone, permits)': 'Zones de stationnement (payant, zone bleue, permis)',
    // The city's own place kinds (section 4)
    'Container parks (recycling parks)': 'Parcs à conteneurs (parcs de recyclage)',
    'Shared bikes (Velo, Blue-bike)': 'Vélos partagés (Velo, Blue-bike)',
  },
};
