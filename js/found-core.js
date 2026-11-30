// "Is it one of these?": places that Overture Maps knows and OpenStreetMap does not, offered in the
// "Add a missing place" form once the visitor has picked what kind of place it is.
//
// Why Overture and not OpenStreetMap: the map's own places already come from OpenStreetMap, so
// asking OpenStreetMap again would only find what the map already shows. Overture Maps Places is
// built mostly from Meta's business pages, plus Microsoft, Foursquare and others, is published
// every month, and may be stored and reused (CDLA Permissive 2.0, a few sources Apache 2.0 or CC0).
//
// Overture has no live API, so a monthly job saves a city's copy: scripts/fetch-overture.py reads
// the city's box from Overture's public files, scripts/overture-gaps.mjs keeps only the places the
// city's OpenStreetMap copies lack and writes data/overture/<city id>/places.json. The form reads
// that file (js/suggest.js), and the map draws the surest of them as unverified pins (js/unverified.js,
// onMap below). The parts here need no browser, so the tests can run them.
import { metres } from './suggest-core.js';

/**
 * Overture category -> our kind of place (an id from PLACES or BUSINESSES in js/config.js).
 * `basic` is Overture's `basic_category`; `top` is the first step of `taxonomy.hierarchy`.
 * The first rule that matches wins, so the specific ones come first.
 */
export const OVERTURE_KINDS = [
  { id: 'pharmacy', basic: ['pharmacy_and_drug_store'] },
  { id: 'library', basic: ['library'] },
  { id: 'park', basic: ['park', 'garden'] },
  { id: 'playground', basic: ['playground'] },
  { id: 'dog_park', basic: ['dog_park'] },
  { id: 'community_centre', basic: ['community_center'] },
  { id: 'second_hand', basic: ['second_hand_store'] },
  { id: 'biz_food', basic: ['restaurant', 'casual_eatery', 'fast_food_restaurant', 'food_court', 'food_truck_stand'] },
  { id: 'biz_drink', basic: ['cafe', 'coffee_shop', 'bar', 'lounge', 'brewery', 'non_alcoholic_beverage_venue', 'smoothie_juice_bar'] },
  { id: 'biz_groceries', basic: ['food_and_beverage_store', 'convenience_store', 'farmers_market'] },
  { id: 'biz_stay', basic: ['hotel', 'bed_and_breakfast', 'lodging', 'private_lodging', 'resort'] },
  {
    id: 'biz_services',
    basic: ['personal_or_beauty_service', 'laundry_service', 'bank_or_credit_union', 'printing_service', 'real_estate_service',
      'attorney_or_law_firm', 'legal_service', 'financial_service', 'automotive_service', 'travel_service'],
  },
  { id: 'biz_health', top: ['health_care'], not: ['hospital', 'specialty_hospital', 'emergency_department'] },
  { id: 'biz_shops', top: ['shopping'], not: ['auto_dealer', 'vehicle_dealer', 'shopping_mall'] },
];

/** Our kind of place for an Overture category, or null when we have no such kind. */
export function kindOf(basic, hierarchy = []) {
  const top = hierarchy?.[0];
  for (const r of OVERTURE_KINDS) {
    if (r.not?.includes(basic)) continue;
    if (r.basic?.includes(basic) || (r.top && r.top.includes(top))) return r.id;
  }
  return null;
}

// Words that say what a place is rather than which one it is: "Café Belge" and "Belge" are one place.
const GENERIC = new Set(['cafe', 'café', 'coffee', 'bar', 'restaurant', 'resto', 'brasserie', 'bistro', 'eetcafe', 'taverne',
  'de', 'het', 'den', 't', 'la', 'le', 'les', 'l', 'the', 'and', 'en', 'et', 'van', 'du', 'des', 'bv', 'bvba', 'nv', 'vzw', 'srl', 'sa',
  'leuven', 'shop', 'store', 'winkel']);

/** The words of a name, without accents, punctuation or words like "café" and "the". */
export function nameWords(name) {
  const words = String(name ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(Boolean);
  const kept = words.filter((w) => !GENERIC.has(w));
  return kept.length ? kept : words;
}

/** Do two names look like the same place? ("Steki Coffee Bar" and "Steki": yes.) */
export function sameName(a, b) {
  const x = nameWords(a), y = nameWords(b);
  if (!x.length || !y.length) return false;
  const jx = x.join(''), jy = y.join('');
  if (jx === jy) return true; // "Koffie Onan" and "KoffieOnan"; but "Prof" is not "Professor"
  const ys = new Set(y);
  const common = x.filter((w) => ys.has(w) && w.length >= 3).length;
  return common > 0 && common / Math.min(x.length, y.length) >= 0.5;
}

/** Rules for which Overture places are worth offering. */
export const FOUND = {
  minConfidence: 0.6,    // Overture's own "is this a real place" score, 0 to 1
  sameRadius: 100,       // an OpenStreetMap place with a matching name this close is the same place (metres)
  exactRadius: 1500,     // ... and with exactly the same name, this close (some Overture pins sit a few streets off)
  nearRadius: 300,       // how far from the clicked spot the form looks (metres)
  max: 8,                // how many the form offers at most
};

/**
 * Is a point inside the city? `lines` is the boundary as saved in data/osm/<city id>/boundary.json:
 * the outer ways as [lat, lon] lines, not stitched into rings. Counting crossings over every segment
 * still works, because together the lines close.
 */
export function insideLines(lines, lat, lon) {
  let inside = false;
  for (const l of lines || []) {
    for (let i = 0; i < l.length - 1; i++) {
      const [y1, x1] = l[i], [y2, x2] = l[i + 1];
      if ((y1 > lat) !== (y2 > lat) && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
    }
  }
  return inside;
}

/**
 * Turn the raw rows from scripts/fetch-overture.py into the places the form may offer:
 * one of our kinds, open, confident enough, inside the box, and with no OpenStreetMap place of a
 * matching name close by. `osm` is every named point in the city's OpenStreetMap copies ({lat, lon, name}).
 */
export function gaps(raw, osm, { bounds, inside, minConfidence = FOUND.minConfidence, sameRadius = FOUND.sameRadius, exactRadius = FOUND.exactRadius } = {}) {
  // A coarse grid so each place only compares with the OpenStreetMap points around it.
  const cell = (lat, lon) => `${Math.floor(lat * 500)}:${Math.floor(lon * 300)}`; // about 220 m x 220 m at 50° N
  const grid = new Map();
  const byName = new Map(); // "steki" -> the OpenStreetMap points called exactly that
  const key = (name) => nameWords(name).join(' ');
  for (const p of osm) {
    if (!p.name) continue;
    const nk = key(p.name);
    if (!byName.has(nk)) byName.set(nk, []);
    byName.get(nk).push(p);
    const k = cell(p.lat, p.lon);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(p);
  }
  const around = (lat, lon) => {
    const cy = Math.floor(lat * 500), cx = Math.floor(lon * 300), out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push(...(grid.get(`${cy + dy}:${cx + dx}`) || []));
    return out;
  };
  const inBox = (lat, lon) => !bounds || (lat >= bounds[0][0] && lat <= bounds[1][0] && lon >= bounds[0][1] && lon <= bounds[1][1]);
  const out = [];
  for (const r of raw) {
    if (!r.name || !Number.isFinite(r.lat) || !Number.isFinite(r.lon) || !inBox(r.lat, r.lon)) continue;
    if (inside && !inside(r.lat, r.lon)) continue; // the OpenStreetMap copies stop at the city limit, so outside it every place looks missing
    if (r.status && r.status !== 'open') continue;
    if (!(r.confidence >= minConfidence)) continue;
    const cat = kindOf(r.basic, r.hierarchy);
    if (!cat) continue;
    if (around(r.lat, r.lon).some((p) => metres(r, p) <= sameRadius && sameName(r.name, p.name))) continue;
    if ((byName.get(key(r.name)) || []).some((p) => metres(r, p) <= exactRadius)) continue;
    out.push({
      id: r.id, name: r.name, cat, lat: Math.round(r.lat * 1e6) / 1e6, lon: Math.round(r.lon * 1e6) / 1e6,
      ...(r.website ? { web: r.website } : {}), ...(r.address ? { addr: r.address } : {}),
      conf: Math.round(r.confidence * 100) / 100, from: r.datasets || [],
    });
  }
  // Two Overture records for one place (say, from Meta and from Foursquare): keep the surest.
  out.sort((a, b) => b.conf - a.conf);
  const kept = [];
  for (const p of out) if (!kept.some((k) => k.cat === p.cat && metres(k, p) <= 60 && sameName(k.name, p.name))) kept.push(p);
  return kept.sort((a, b) => a.lat - b.lat || a.lon - b.lon);
}

/** The places of one kind near a spot, nearest first, each with its distance in metres (`d`). */
export function nearbyFound(places, spot, cat, { radius = FOUND.nearRadius, max = FOUND.max } = {}) {
  return places
    .filter((p) => p.cat === cat)
    .map((p) => ({ ...p, d: Math.round(metres(spot, p)) }))
    .filter((p) => p.d <= radius)
    .sort((a, b) => a.d - b.d)
    .slice(0, max);
}

/** The line added to a suggestion's details, so the reviewer can see where it came from. */
export const foundNote = (p, release) =>
  `Found in Overture Maps Places${release ? ` (release ${release})` : ''}: ${p.id}${p.from?.length ? `, from ${p.from.join(', ')}` : ''}`
  + `${p.addr ? `. Address there: ${p.addr}` : ''}. Its pin is at ${p.lat}, ${p.lon}.`;

/** The kinds of place the form can offer Overture places for. */
export const FOUND_KINDS = new Set(OVERTURE_KINDS.map((k) => k.id));

/** A suggestion's details without that line: what visitors see in the place's popup. */
export const withoutFoundNote = (details) => String(details ?? '').replace(/\s*Found in Overture Maps Places[^\n]*$/, '').trim();

// ---------- unverified places on the map ----------
// The surest of these places are also drawn on the map, next to OpenStreetMap's places of the same
// kind, with a hollow dashed pin and an "unverified" note (js/unverified.js). They come without
// opening hours, some have closed since, and a few pins sit a street off, so the bar is higher than
// for the form, where a visitor standing at the spot does the checking.
export const ON_MAP = {
  minConfidence: 0.9,
  // BrightQuery is a company register: on its own it lists many one-person businesses at a home
  // address (a hairdresser's or a consultant's own name). A place must also come from a source that
  // lists places people visit (Meta, Microsoft, Foursquare, AllThePlaces, ...).
  notAlone: ['BrightQuery'],
};

/** Is this saved Overture place sure enough to draw on the map as unverified? */
export const onMap = (p, { minConfidence = ON_MAP.minConfidence, notAlone = ON_MAP.notAlone } = {}) =>
  p.conf >= minConfidence && (p.from || []).some((d) => !notAlone.includes(d));

/** The places to draw, grouped by our kind of place: {biz_food: [...], pharmacy: [...]}. */
export function unverifiedByKind(places, opts) {
  const out = {};
  for (const p of places || []) if (onMap(p, opts)) (out[p.cat] ||= []).push(p);
  return out;
}

/** Places grouped by kind, without filtering: {biz_food: [...], ...}. */
export function byKind(places) {
  const out = {};
  for (const p of places || []) (out[p.cat] ||= []).push(p);
  return out;
}

// ---------- Overture places meet visitors' places, edits and OpenStreetMap ----------
// The Overture copy changes once a month; visitors' places, approved edits and the OpenStreetMap
// copy change in between. settleUnverified() reconciles them in the browser, every time the map
// loads, so nothing waits for the next monthly refresh and nothing has to be written back:
//  - a place visitors added and a reviewer approved replaces the Overture pin it matches (the same
//    Overture id in its details, from "Is it one of these?", or a matching name within 100 m);
//  - an OpenStreetMap place of a matching name within 100 m does too (OSM is copied every week);
//  - an approved edit applies to its place, found by its Overture id or, if Overture gave the place a
//    new id since, by the name it had and where it was: closed for good hides the pin, a new kind
//    moves it, and the popup shows the new name and website.

/** The Overture id in a suggestion's details ("Found in Overture Maps Places (...): <id>"), or null. */
export const foundId = (details) => /Found in Overture Maps Places[^:\n]*: ([\w.:-]+?)[,.]?(?:\s|$)/.exec(String(details ?? ''))?.[1] || null;

/**
 * The unverified places as they should be drawn now. `places` are onMap() places from the copy;
 * `visitor` the approved visitors' places ({id, name, lat, lon, details}); `edits` the approved edits
 * ({target, name, category, website, closed, was, lat, lon}); `osm` named OpenStreetMap points.
 * Returns the places to draw, each with `target` (the edit target its popup uses) and, when a new
 * kind was approved, the new `cat`. `kinds` limits a new kind to the ones that can draw pins.
 */
export function settleUnverified(places, { visitor = [], edits = [], osm = [], kinds = FOUND_KINDS, radius = FOUND.sameRadius } = {}) {
  const byTarget = new Map(edits.filter((e) => e?.target).map((e) => [e.target, e]));
  const visitorIds = new Set(visitor.map((r) => foundId(r.details)).filter(Boolean));
  const near = (a, b) => Number.isFinite(b?.lat) && Number.isFinite(b?.lon) && metres(a, b) <= radius;
  const out = [];
  for (const p of places || []) {
    if (visitorIds.has(p.id)) continue;
    if (visitor.some((r) => near(p, r) && sameName(r.name, p.name))) continue;
    if (osm.some((o) => o.name && near(p, o) && sameName(o.name, p.name))) continue;
    const target = `overture:${p.id}`;
    // An edit made when the place had another Overture id: same old name, same spot.
    const e = byTarget.get(target)
      || edits.find((x) => /^overture:/.test(x.target) && near(p, x) && x.was?.name && sameName(x.was.name, p.name));
    if (e?.closed) continue;
    const cat = e?.category && e.category !== p.cat && kinds.has(e.category) ? e.category : p.cat;
    out.push({ ...p, cat, target: e?.target || p.target || target });
  }
  return out;
}
