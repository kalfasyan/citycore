// Hasselt, BE: everything that makes the map about Hasselt. Made by scripts/new-city.mjs from
// cities/_template/city.js.
// Check with `npm run check-city -- hasselt`.
//
// The Flanders-wide and Belgium-wide layers come from regions/be-flanders.js. Each was checked against the
// live service, at points in Hasselt, on 2026-12-25: see DATA.md.

import * as flanders from '../../regions/be-flanders.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'hasselt',
  name: 'Hasselt', // the same in Dutch, French and English, so no aliases
  country: 'BE',
  region: 'Flanders', // where the regional layers apply, for messages (e.g. the region or country)
  // Map start: the Grote Markt (OpenStreetMap way/557391819, 2026-12-25).
  center: [50.9293, 5.3378], zoom: 13,
  // Box around the municipality, from its OpenStreetMap boundary (50.8078-50.9816 N, 5.2121-5.4501 E, 2026-12-25),
  // rounded out. Since 1 January 2025 Hasselt includes Kortessem, so the box reaches far to the south-east.
  bounds: [[50.8, 5.21], [50.99, 5.46]],
  // The boundary in OpenStreetMap: relation 1230716 carries ref:INS 71072, the code of the merged municipality.
  osmArea: { name: 'Hasselt', adminLevel: 8, relation: 1230716 },
  timezone: 'Europe/Brussels',
  // Map grids people give x/y in (lib/coords.js); the first is the default. Belgian Lambert 72
  // (BD72, still used by most Flemish services) and Lambert 2008 (ETRS89), both built into lib/coords.js.
  crs: [
    { id: 'lambert72', epsg: 31370, aliases: ['l72'] },
    { id: 'lambert2008', epsg: 3812, aliases: ['l08', 'l2008'] },
  ],
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'be', viewbox: [5.21, 50.99, 5.46, 50.8] }, // west, north, east, south
  languages: ['en', 'nl', 'fr'],
  // Places to start from. Coordinates from OpenStreetMap, through Nominatim (2026-12-25).
  tryHere: [
    { name: '🏛️ Grote Markt (city centre)', lat: 50.92928, lon: 5.33775 }, // way/557391819
    { name: '🥃 Jenever Museum', lat: 50.93268, lon: 5.3407 }, // picked by new-city
    { name: '🌸 Japanese Garden', lat: 50.93424, lon: 5.35813 }, // way/175506717
    { name: '⛪ Herkenrode Abbey', lat: 50.95623, lon: 5.27776 }, // node/6112641196
    { name: '🚆 Hasselt station', lat: 50.93093, lon: 5.32755 }, // picked by new-city
  ],
  // "Surprise me" drills a random spot in this box: the centre, from the station to the Kolonel Dusartplein and
  // from the Guffenslaan to Quartier Bleu (all from OpenStreetMap), so it lands in town rather than in the fields.
  surpriseBounds: [[50.922, 5.326], [50.938, 5.350]],
  surprise: '🥃 One jenever later…',
  // The layers the welcome card offers to switch on (as in Bruges).
  welcomeLayers: ['noise', 'heritage', 'soil', 'airindex'],
};

// The layers, publishers and words this city shares with its region (regions/be-flanders.js). The sections
// below hold only what it has of its own, or has differently (lib/city-parts.js says how the two meet).
export const REGIONS = [flanders];
// Layers of the region that draw a file saved per city, not made for this one yet. check-city says when to take one off.
export const WITHOUT = ['buildingheights', 'buildingage'];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
export const SOURCES = {
  hasselt_recycling: {
    title: 'Recycling parks in Hasselt', publisher: 'City of Hasselt (Stad Hasselt)', licence: 'Public information, linked to its source',
    url: 'https://www.hasselt.be/nl/recyclagepark-kuringen',
    via: 'Addresses and opening hours copied by hand from hasselt.be (checked 2026-12-25); positions are the parks\' OpenStreetMap features',
    note: 'The two recycling parks the city runs. Hours change around public holidays and may be different in summer: the city\'s page has the current ones.',
  },
};

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
// OpenStreetMap tags street containers and recycling parks alike, so the two parks are listed here. Positions:
// their OpenStreetMap features, through Nominatim (2026-12-25).
export const RECYCLING_PARKS = [
  { name: 'Recycling park Kuringen', lat: 50.9409682, lon: 5.3174732, osm: 'way/828152431', page: 'recyclagepark-kuringen',
    tags: { address: 'Crutzenstraat / Oude Spoorbaan, 3500 Hasselt', open: 'Tue to Sat 9:00 to 16:30 (closed Sun, Mon and public holidays)', phone: '011 23 99 60' } },
  { name: 'Recycling park Sint-Lambrechts-Herk', lat: 50.9012979, lon: 5.3180304, osm: 'way/116814417', page: 'recyclagepark-sint-lambrechts-herk',
    tags: { address: 'Schoonwinkelstraat, 3500 Hasselt', open: 'Mon and Wed to Sat 9:00 to 12:00 and 12:30 to 16:30 (closed Sun, Tue and public holidays)', phone: '011 23 99 60' } },
].map(({ page, ...p }) => ({ ...p, link: { text: 'This park on hasselt.be', href: `https://www.hasselt.be/nl/${page}` } }));

export const PLACE_EXTRAS = {
  add: [
    { after: 'waste_basket', id: 'recycling_park', name: 'Container parks (recycling parks)', icon: '🏗️', color: '#166534', source: 'hasselt_recycling', points: RECYCLING_PARKS,
      note: 'Hours can be shorter around public holidays and different in summer: check the park\'s page before you go.' },
  ],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' },
  },
};

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. Statbel (the Belgian provider in js/housing.js) can be added later:
// copy the HOUSING block of cities/leuven/city.js, adapt its rows and outlines, then run
// `CITYCORE_CITY=hasselt node scripts/fetch-housing.mjs` to save the prices.
export const HOUSING = null;

// ---------- 8. Translating the names on the map (optional) ----------
// Only the city's own names: the shared ones come from lib/global-names.js, the region's from its pack.
export const TRANSLATIONS = {
  nl: { 'Container parks (recycling parks)': 'Containerparken (recyclageparken)' },
  fr: { 'Container parks (recycling parks)': 'Parcs à conteneurs (parcs de recyclage)' },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  hospital: ['jessa', 'virga jesse', 'salvator'],
  university: ['uhasselt', 'universiteit hasselt', 'pxl'],
  museum: ['jenevermuseum', 'stadsmus', 'modemuseum', 'z33'],
  forests: ['herkenrode'],
};
