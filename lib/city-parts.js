// Puts a city together from what it shares and what is its own. Three layers, the later one wins:
//
//   1. lib/global-names.js   the names every map shows (Parks, Pharmacies, ...) in the languages we have
//   2. regions/<id>.js      the publishers and layers of a country or region (the city file's REGIONS)
//   3. cities/<id>/city.js  what only this city has, or has differently
//
// So a layer that covers a whole region is written, checked and repaired in one place, and a new city
// there starts with it. A region pack exports the same parts as a city file, in the same shapes.
//
// How a city's own entry meets the region's:
//   SOURCES, HOSTS, GLOSSARY, LOOKUP, SEARCH_WORDS   per key, the city's entry replaces the region's
//   TRANSLATIONS                                     the same, per language
//   OVERLAYS, BASEMAPS                               per id: the city's fields go over the region's layer, which
//                                                    keeps its place; a new layer goes last, or behind `after: '<id>'`
//   PLACE_EXTRAS                                     `add` lists are joined, `patch` merges per kind
//   WITHOUT = ['<id>', ...]                          region layers and base maps the city leaves out, and with them
//                                                    the publishers nothing else in the region uses
//   anything else (TRANSIT, HOUSING, ROUTE_HEIGHTS)  the city's if it exports the part (null counts), else the region's
//
// `{id}` in a region's text becomes the city's id, for files saved per city ('data/buildings/{id}/').
// No network and no DOM: the map, the scripts, the checks and the tests all use it.
import { GLOBAL_NAMES } from './global-names.js';

/** Every part a city file or a region pack may export. js/config.js merges them with the global core. */
export const CITY_PARTS = ['CITY', 'SOURCES', 'BASEMAPS', 'HOSTS', 'OVERLAYS', 'PLACE_EXTRAS', 'RECYCLING_PARKS', 'FEEDS', 'TRANSIT', 'HOUSING', 'BUILDING_AGE', 'ROUTE_HEIGHTS', 'GLOSSARY', 'LOOKUP', 'TRANSLATIONS', 'SEARCH_WORDS'];
/** What a city file says about its region packs. Not parts: they are used up here. */
export const REGION_KEYS = ['REGIONS', 'WITHOUT'];

const BY_KEY = ['SOURCES', 'HOSTS', 'GLOSSARY', 'LOOKUP', 'SEARCH_WORDS'];
const BY_ID = ['OVERLAYS', 'BASEMAPS'];
// What a part is when neither the city nor its regions say anything.
const EMPTY = {
  SOURCES: {}, HOSTS: {}, GLOSSARY: {}, LOOKUP: {}, SEARCH_WORDS: {}, TRANSLATIONS: {}, OVERLAYS: [], BASEMAPS: [], FEEDS: [],
  PLACE_EXTRAS: { add: [], patch: {} }, TRANSIT: { providers: ['transitous'], radius: 400 }, HOUSING: null, BUILDING_AGE: null, ROUTE_HEIGHTS: null,
};

/** `{id}` filled in, in every text of a value; functions, patterns and everything else stay as they are. */
export function fillId(v, id) {
  if (typeof v === 'string') return v.includes('{id}') ? v.replaceAll('{id}', id) : v;
  if (Array.isArray(v)) return v.map((x) => fillId(x, id));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fillId(x, id)]));
  return v;
}

/** Two lists of { id, ... }: see the top of this file. */
export function mergeById(base, own) {
  const out = [...base];
  for (const { after, ...item } of own) {
    // Only a region's layer is changed: the same id twice in a city stays twice, for check-city to report.
    const i = base.some((x) => x.id === item.id) ? out.findIndex((x) => x.id === item.id) : -1;
    if (i >= 0) { out[i] = { ...out[i], ...item }; continue; }
    const at = after ? out.findIndex((x) => x.id === after) : -1;
    if (at >= 0) out.splice(at + 1, 0, item); else out.push(item);
  }
  return out;
}

const mergeTables = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [lc, table] of Object.entries(b)) out[lc] = { ...a[lc], ...table };
  return out;
};

function mergePart(k, base, own) {
  if (own === undefined) return base;
  if (base === undefined || own === null || base === null) return own;
  // A part of the wrong type is passed on as it is, for check-city to report.
  if (Array.isArray(own) !== Array.isArray(base) || typeof own !== 'object') return own;
  if (BY_KEY.includes(k)) return { ...base, ...own };
  if (BY_ID.includes(k)) return mergeById(base, own);
  if (k === 'TRANSLATIONS') return Object.values(own).every((t) => t && typeof t === 'object') ? mergeTables(base, own) : own;
  if (k === 'PLACE_EXTRAS') return { add: [...(base.add || []), ...(own.add || [])], patch: mergeTables(base.patch, own.patch) };
  return own;
}

/**
 * All the parts of a city, from its module (or any object with the same exports).
 * A city without REGIONS comes back as it was written, plus the shared names in its languages.
 */
export function resolveCity(mod) {
  const id = mod.CITY?.id ?? '';
  const langs = Array.isArray(mod.CITY?.languages) ? mod.CITY.languages : [];
  const without = new Set(Array.isArray(mod.WITHOUT) ? mod.WITHOUT : []);
  const out = { TRANSLATIONS: Object.fromEntries(langs.filter((lc) => Object.hasOwn(GLOBAL_NAMES, lc)).map((lc) => [lc, GLOBAL_NAMES[lc]])) };
  for (const region of Array.isArray(mod.REGIONS) ? mod.REGIONS : []) {
    const items = BY_ID.flatMap((k) => region?.[k] || []);
    const kept = new Set(items.filter((x) => !without.has(x.id)).map((x) => x.source));
    const unused = new Set(items.filter((x) => without.has(x.id) && !kept.has(x.source)).map((x) => x.source));
    for (const k of CITY_PARTS) {
      if (k === 'CITY' || region?.[k] === undefined) continue;
      let part = fillId(region[k], id);
      if (BY_ID.includes(k)) part = part.filter((x) => !without.has(x.id));
      if (k === 'SOURCES') part = Object.fromEntries(Object.entries(part).filter(([sid]) => !unused.has(sid)));
      // A region may speak languages the city does not offer.
      if (k === 'TRANSLATIONS') part = Object.fromEntries(Object.entries(part).filter(([lc]) => langs.includes(lc)));
      out[k] = mergePart(k, out[k], part);
    }
  }
  for (const k of CITY_PARTS) {
    out[k] = mergePart(k, out[k], mod[k]);
    if (out[k] === undefined && k in EMPTY) out[k] = EMPTY[k];
  }
  return out;
}
