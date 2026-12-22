// Antwerp, BE: everything that makes the map about Antwerp. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- antwerp`.

import * as flanders from '../../regions/be-flanders.js';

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

// The layers, publishers and words this city shares with its region (regions/be-flanders.js). The sections
// below hold only what it has of its own, or has differently (lib/city-parts.js says how the two meet).
export const REGIONS = [flanders];

// ---------- 2. Local and regional publishers (optional) ----------
export const SOURCES = {
  // City of Antwerp's own open geodata (cities/antwerp/DATA.md, "City of Antwerp layers").
  antwerpen: {
    title: 'Open geodata of the City of Antwerp', publisher: 'Stad Antwerpen',
    licence: 'Gratis Open Data Licentie stad Antwerpen (free reuse, commercial included; credit "bron stad Antwerpen")',
    url: 'https://www.antwerpen.be/info/gratis-open-data-licentie', via: 'WMS (live)',
    note: 'The low-emission zone, paid-parking and resident-permit zones, and the districts, from the city\'s geodata portal.',
  },
};

const ANTWERPEN = 'https://geodata.antwerpen.be/arcgissql/services/P_Portal';

// ---------- 3. Map layers from regional map services (WMS) ----------

export const OVERLAYS = [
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

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. Statbel (provider in js/housing.js) works for any Belgian city, but needs
// scripts/fetch-housing.mjs with network access: see DATA.md.
export const HOUSING = null;

// ---------- 6. Translating what the local services answer ----------
// Dutch to English, for what only the city's own services answer.
export const GLOSSARY = {
  // City of Antwerp layers: field names (lowercase, underscores as spaces) and values
  'tariefkleur en': 'parking zone', 'starttarief en': 'first hour', 'extra sna en': 'next hours', 'uurregeling en': 'paid hours',
  'maximum parkeerduur en': 'longest stay', 'dagticket en': 'day ticket', zonenaam: 'resident zone', zonenummer: 'zone number',
  namk: 'district', 'lage-emissiezone (lez)': 'low-emission zone (LEZ)',
  // The parking service answers the text "Null" where a zone has no such fare (permit-only zones).
  null: 'not applicable', antwerpen: 'Antwerp',
};

// ---------- 8. Translating the names on the map ----------
// The names above (layers, base maps, place kinds) and the global ones the map shows are English
// strings. This table gives their Dutch and French, keyed by the exact English name; js/i18n.js
// picks the language and falls back to English for anything left out. check-city warns when a
// name has no translation for a language in CITY.languages.
export const TRANSLATIONS = {
  nl: {
    'Low-emission zone (LEZ)': 'Lage-emissiezone (LEZ)',
    'Street parking: fares and time limits': 'Parkeren op straat: tarieven en parkeerduur',
    'Resident parking permit zones': 'Bewonerszones (bewonerskaart)',
    'Districts of Antwerp': 'Districten van Antwerpen',
    'Premetro stations': 'Premetrostations',
  },
  fr: {
    'Low-emission zone (LEZ)': 'Zone de basses émissions (LEZ)',
    'Street parking: fares and time limits': 'Stationnement en voirie : tarifs et durée',
    'Resident parking permit zones': 'Zones de carte de riverain',
    'Districts of Antwerp': 'Districts d\'Anvers',
    'Premetro stations': 'Stations de prémétro',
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
