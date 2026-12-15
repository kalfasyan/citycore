// Picks the city that the map, the scripts, the tests and the CLI use. First match wins:
//
//   1. ?city=<id> in the page URL           preview any city without editing this file
//   2. <meta name="citycore-city">           the city's own page, <id>/index.html (written by npm run brand)
//   3. CITYCORE_CITY=<id> in the environment  Node: scripts, tests, CLI (e.g. CITYCORE_CITY=utrecht npm test)
//   4. DEFAULT_CITY below                    what the site's front page shows
//
// <id> is a folder name under cities/, or another name the city declares in CITY.aliases (listed in
// js/city-aliases.js, written by npm run brand): any of the four above may give one, and it opens that
// city. To add a city: `npm run new-city -- <id> ...` (see AGENTS.md).
// Everything else imports the city through js/config.js, never from here or from cities/ directly.

import { CITY_ALIASES } from './city-aliases.js';

export const DEFAULT_CITY = 'leuven';

// Every part a city file may export. js/config.js merges them with the global core.
export const CITY_PARTS = ['CITY', 'SOURCES', 'BASEMAPS', 'HOSTS', 'OVERLAYS', 'PLACE_EXTRAS', 'RECYCLING_PARKS', 'FEEDS', 'TRANSIT', 'HOUSING', 'BUILDING_AGE', 'ROUTE_HEIGHTS', 'GLOSSARY', 'LOOKUP', 'TRANSLATIONS', 'SEARCH_WORDS'];

const VALID_ID = /^(_template|[a-z0-9][a-z0-9-]*)$/;

export function pickCityId({ url = globalThis.location?.href, env = globalThis.process?.env, page = globalThis.document?.querySelector?.('meta[name="citycore-city"]')?.content } = {}) {
  let fromUrl = null;
  try { fromUrl = url ? new URL(url).searchParams.get('city') : null; } catch { /* not a URL */ }
  const raw = (fromUrl?.toLowerCase() || page || env?.CITYCORE_CITY || DEFAULT_CITY).trim();
  const id = Object.hasOwn(CITY_ALIASES, raw) ? CITY_ALIASES[raw] : raw;
  if (!VALID_ID.test(id)) {
    throw new Error(`CityCore: "${raw}" is not a valid city id. Use the folder name under cities/: lowercase letters, digits and dashes (e.g. "porto" or "san-sebastian").`);
  }
  return id;
}

export const CITY_ID = pickCityId();

let mod;
try {
  mod = await import(`../cities/${CITY_ID}/city.js`);
} catch (e) {
  throw new Error(`CityCore: could not load cities/${CITY_ID}/city.js: ${e.message}\n`
    + `Fix: check the id (ls cities/), create the city with "npm run new-city -- ${CITY_ID} --name <Name> --country <CC>", `
    + 'or change DEFAULT_CITY in js/city.js.');
}

export const CITY = mod.CITY;
export const SOURCES = mod.SOURCES;
export const BASEMAPS = mod.BASEMAPS;
export const HOSTS = mod.HOSTS;
export const OVERLAYS = mod.OVERLAYS;
export const PLACE_EXTRAS = mod.PLACE_EXTRAS;
export const RECYCLING_PARKS = mod.RECYCLING_PARKS;
export const FEEDS = mod.FEEDS;
export const TRANSIT = mod.TRANSIT;
export const HOUSING = mod.HOUSING;
export const BUILDING_AGE = mod.BUILDING_AGE;
export const ROUTE_HEIGHTS = mod.ROUTE_HEIGHTS;
export const GLOSSARY = mod.GLOSSARY;
export const LOOKUP = mod.LOOKUP;
export const TRANSLATIONS = mod.TRANSLATIONS;
export const SEARCH_WORDS = mod.SEARCH_WORDS;
