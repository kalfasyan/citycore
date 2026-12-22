// London, GB: everything that makes the map about London. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- london`.

import * as england from '../../regions/gb-england.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'london',
  name: 'London',
  country: 'GB',
  region: 'England', // where the regional layers apply, for messages (e.g. the region or country)
  // Start at Trafalgar Square (Nominatim, relation 3962877, checked 2026-12-20).
  center: [51.5085, -0.1284], zoom: 14,
  // The box around the eight areas below (their Nominatim boxes together: 51.4110-51.5755 N,
  // 0.2288 W-0.0099 E, checked 2026-12-22), rounded outwards.
  bounds: [[51.41, -0.23], [51.58, 0.01]],
  // The boundaries in OpenStreetMap. Central London has no boundary of its own, so the map covers the
  // City of Westminster and, in `also`, the City of London and the six boroughs that hold most of the
  // rest of the centre. Together: 98% of the land and river within 3 km of Charing Cross, 92% within 4 km.
  // Why these and not more: DATA.md, "Scope". Names, ids and admin_level from Nominatim, 2026-12-22.
  osmArea: {
    name: 'City of Westminster', adminLevel: 8, relation: 51781,
    also: [
      { name: 'City of London', adminLevel: 6, relation: 51800 },
      { name: 'London Borough of Camden', adminLevel: 8, relation: 51827 },
      { name: 'London Borough of Islington', adminLevel: 8, relation: 51821 },
      { name: 'London Borough of Lambeth', adminLevel: 8, relation: 184710 },
      { name: 'London Borough of Southwark', adminLevel: 8, relation: 8450265 },
      { name: 'London Borough of Tower Hamlets', adminLevel: 8, relation: 51805 },
      { name: 'Royal Borough of Kensington and Chelsea', adminLevel: 8, relation: 51793 },
    ],
  },
  // "Surprise me" stays in the centre, not in the far south of Lambeth and Southwark.
  surpriseBounds: [[51.48, -0.2], [51.55, -0.06]],
  timezone: 'Europe/London',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'gb', viewbox: [-0.23, 51.58, 0.01, 51.41] },
  languages: ['en'],
  // Coordinates from Nominatim, checked 2026-12-20 (Tower of London and Tate Modern 2026-12-22).
  tryHere: [
    { name: '🦁 Trafalgar Square', lat: 51.5085, lon: -0.1284 },
    { name: '🏰 Tower of London', lat: 51.5082, lon: -0.0762 },
    { name: '🎨 Tate Modern', lat: 51.5074, lon: -0.0993 },
    { name: '🌳 Hyde Park', lat: 51.5075, lon: -0.1622 },
    { name: '🕰️ Palace of Westminster', lat: 51.4994, lon: -0.1245 },
  ],
  surprise: '🎲 Somewhere in central London…', // optional local joke for "Surprise me"
};

// The layers, publishers and words this city shares with its region (regions/gb-england.js). The sections
// below hold only what it has of its own, or has differently (lib/city-parts.js says how the two meet).
export const REGIONS = [england];

// The region's layers, explained for London.
export const OVERLAYS = [
  { id: 'flood', explain: 'Where the Thames or the sea could flood the land if there were no flood defences, from the official map used for planning. Zone 3 is the highest chance, zone 2 lower; places not shaded are zone 1, the lowest. Much of central London is protected by the Thames Barrier and river walls.' },
  { id: 'bedrock', explain: 'The solid rock deep under the city, and how old it is. Most of central London sits on London Clay, part of the Thames Group.' },
  { id: 'superficial', explain: 'The sand, gravel and clay that rivers and ice left on top of the rock in the last two million years, such as the Thames river terraces.' },
];
export const GLOSSARY = { sea: 'the sea (tidal Thames)' };

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 999 or 112 first.' },
  },
};

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. To show prices, the country needs a provider in js/housing.js
// (today: statbel for BE). Then, as in cities/leuven/city.js:
// { provider, prices: 'data/housing/<id>.json', areas: 'data/housing/<id>-areas.geojson',
//   types: { <id>: { short, name, icon, url } }, colors: [cheap, dear], outside: 'text',
//   compare: [{ label, area }], mergedAreas: { <area>: 'places that share its figure' },
//   rent: { source, links, text: [paragraphs], explain } or null, safety: (same) or null,
//   <provider>: { the provider's settings for this city, read by its script } }
export const HOUSING = null;
