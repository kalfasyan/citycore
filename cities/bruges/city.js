// Bruges (Brugge), BE: everything that makes the map about Bruges. Made by scripts/new-city.mjs from
// cities/_template/city.js.
// Check with `npm run check-city -- bruges`.
//
// The Flanders-wide and Belgium-wide layers come from regions/be-flanders.js. Each was checked against the
// live service, at a point in Bruges, on 2026-12-16: see DATA.md.

import * as flanders from '../../regions/be-flanders.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'bruges',
  name: 'Bruges',
  aliases: ['brugge'], // the Dutch name (French is Bruges too): <site>/brugge/ opens this city
  country: 'BE',
  region: 'Flanders', // where the regional layers apply, for messages (e.g. the region or country)
  // Map start: the Markt, by the Belfry (Belfort, from OpenStreetMap, 2026-12-16).
  center: [51.209, 3.227], zoom: 13,
  // Box around the municipality, from its OpenStreetMap boundary (relation 562654, looked up by new-city on
  // 2026-12-16). The municipality reaches north to the coast at Zeebrugge, so the box is tall.
  bounds: [[51.15, 3.13], [51.37, 3.31]],
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Brugge', adminLevel: 8, relation: 562654 },
  timezone: 'Europe/Brussels',
  // Map grids people give x/y in (lib/coords.js); the first is the default. Belgian Lambert 72
  // (BD72, still used by most Flemish services) and Lambert 2008 (ETRS89), both built into lib/coords.js.
  crs: [
    { id: 'lambert72', epsg: 31370, aliases: ['l72'] },
    { id: 'lambert2008', epsg: 3812, aliases: ['l08', 'l2008'] },
  ],
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'be', viewbox: [3.13, 51.37, 3.31, 51.15] }, // west, north, east, south
  languages: ['en', 'nl', 'fr'],
  // Where to send people when the live weather does not answer.
  weatherFallback: { text: 'KMI forecast for Bruges', href: 'https://www.meteo.be/en/bruges' },
  // Places to start from, from OpenStreetMap (picked by new-city, 2026-12-16).
  tryHere: [
    { name: '🏰 Belfry and Markt', lat: 51.20823, lon: 3.22479 },
    { name: '⛪ Basilica of the Holy Blood (Burg)', lat: 51.20812, lon: 3.22667 },
    { name: '📍 Beguinage (Begijnhof)', lat: 51.20107, lon: 3.22304 },
    { name: '🚆 Bruges station', lat: 51.19698, lon: 3.21724 },
    { name: '🏛️ Assebroek', lat: 51.19363, lon: 3.24772 },
  ],
  // "Surprise me" drills a random spot in this box: the historic centre inside the ring canal, so it lands
  // in town rather than in the port or the polders. Box from the starting spots above, widened by about 1 km.
  surpriseBounds: [[51.192, 3.208], [51.222, 3.245]],
  surprise: '🎲 Somewhere along the canals…',
  // The layers the welcome card offers to switch on (as in Leuven, Antwerp and Ghent).
  welcomeLayers: ['noise', 'heritage', 'soil', 'airindex'],
};

// The layers, publishers and words this city shares with its region (regions/be-flanders.js). The sections
// below hold only what it has of its own, or has differently (lib/city-parts.js says how the two meet).
export const REGIONS = [flanders];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' },
  },
};

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. Statbel (the Belgian provider in js/housing.js) can be added later:
// copy the HOUSING block of cities/leuven/city.js, adapt its rows and outlines, then run
// `CITYCORE_CITY=bruges node scripts/fetch-housing.mjs` to save the prices.
export const HOUSING = null;

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  hospital: ['az sint-jan', 'az sint-lucas'],
  university: ['college of europe', 'europacollege', 'howest', 'vives', 'ku leuven brugge'],
  museum: ['groeningemuseum', 'gruuthuse', 'sint-janshospitaal', 'memling', 'historium'],
  tourist_info: ['visit bruges', 'visit brugge'],
  forests: ['tillegembos', 'beisbroek'],
};
