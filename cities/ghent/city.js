// Ghent (Gent), BE: everything that makes the map about Ghent. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- ghent`.
//
// The Flanders-wide and Belgium-wide layers below (map services of Digitaal Vlaanderen, Mercator, DOV,
// VMM, IRCEL-CELINE, AWV) are the same services and layer names for every Flemish city. They were
// verified against the live servers for another Flemish city, not yet at a point in Gent: see DATA.md.

import * as flanders from '../../regions/be-flanders.js';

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

// The layers, publishers and words this city shares with its region (regions/be-flanders.js). The sections
// below hold only what it has of its own, or has differently (lib/city-parts.js says how the two meet).
export const REGIONS = [flanders];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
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

export const OVERLAYS = [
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

// ---------- 5. Home prices (optional) ----------
// From Statbel (the Belgian provider in js/housing.js), like Leuven's. Refresh the prices about once a quarter
// with `CITYCORE_CITY=ghent node scripts/fetch-housing.mjs`. null hides the Home stratum.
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

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is used for any layer without its own entry.
export const LOOKUP = {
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
    'Container parks (recycling parks)': 'Containerparken (recyclageparken)',
    'Parking zones (paid, blue zone)': 'Parkeerzones (betalend, blauwe zone)',
    'Resident parking permit zones': 'Bewonerszones (bewonerskaart)',
    'Low-emission zone (LEZ)': 'Lage-emissiezone (LEZ)',
    'Circulation plan: sectors and car-free area': 'Circulatieplan: sectoren en autovrij gebied',
  },
  fr: {
    'Container parks (recycling parks)': 'Parcs à conteneurs (parcs de recyclage)',
    'Parking zones (paid, blue zone)': 'Zones de stationnement (payant, zone bleue)',
    'Resident parking permit zones': 'Zones de carte de riverain',
    'Low-emission zone (LEZ)': 'Zone de basses émissions (LEZ)',
    'Circulation plan: sectors and car-free area': 'Plan de circulation : secteurs et zone sans voitures',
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
