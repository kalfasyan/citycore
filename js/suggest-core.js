// "Add a missing place": the parts that need no browser, so the tests can run them.
// The form, the map layer and sending live in js/suggest.js; the keeper's review page in js/review.js.
//
// A suggestion is one row in Supabase's `place_suggestions` table (docs/supabase-places.sql).
// It starts as `pending`; the map keeper approves or rejects it on review.html. Only approved rows
// are shown to visitors, through the `visitor_places` view. Nothing is ever written to OpenStreetMap:
// the review page links to the OSM editor so the keeper can add a place there by hand.
import { isTempEmail } from './temp-email.js';

// A working address: something@domain.tld, a two-letter or longer top-level domain, no spaces.
export const EMAIL = /^[^\s@]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i;

/** What a visitor can pick as the kind of place: the everyday places, then shops and services, then "something else". */
export function suggestCategories(places = [], businesses = []) {
  return [
    ...places.map((p) => ({ id: p.id, icon: p.icon, name: p.name, color: p.color, group: 'places' })),
    ...businesses.map((b) => ({ id: b.id, icon: b.icon, name: b.name, color: b.color, group: 'business' })),
    { id: 'other', icon: '📌', name: 'Something else', color: '#64748b', group: 'other' },
  ];
}

export const LIMITS = { name: [2, 120], other: 120, details: 1000, hours: 200, website: 300, contact: 200 };

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const inBox = (lat, lon, bounds) => {
  if (!bounds) return true;
  const [[s, w], [n, e]] = bounds;
  return lat >= s && lat <= n && lon >= w && lon <= e;
};

/**
 * Check what the visitor typed and turn it into a table row.
 * input: {name, category, other, details, hours, website, contact, lat, lon, link}
 * needContact: the email is required (when suggestions go to Supabase; the GitHub way has no email field).
 * Returns {row} or {error, field}: `error` is a code (the text is `suggest.err.<code>` in locales/),
 * `field` the form field to put the cursor in.
 */
export function buildSuggestion(input, { cityId, bounds, categories, needContact = false }) {
  const name = clean(input.name);
  if (name.length < LIMITS.name[0]) return { error: 'name', field: 'name' };
  if (name.length > LIMITS.name[1]) return { error: 'name_long', field: 'name' };
  const cat = categories.find((c) => c.id === input.category);
  if (!cat) return { error: 'category', field: 'category' };
  const other = clean(input.other).slice(0, LIMITS.other);
  if (cat.id === 'other' && !other) return { error: 'other', field: 'other' };
  const lat = Number(input.lat), lon = Number(input.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { error: 'spot', field: null };
  if (!inBox(lat, lon, bounds)) return { error: 'outside', field: null };
  let website = clean(input.website);
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
  if (website && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(website)) return { error: 'website', field: 'website' };
  const contact = clean(input.contact);
  if (!contact && needContact) return { error: 'contact_needed', field: 'contact' };
  if (contact && !EMAIL.test(contact)) return { error: 'contact', field: 'contact' };
  if (contact && isTempEmail(contact)) return { error: 'contact_temp', field: 'contact' };
  return {
    row: {
      city: cityId,
      name,
      category: cat.id,
      category_label: cat.id === 'other' ? other : `${cat.icon} ${cat.name}`,
      details: String(input.details ?? '').trim().slice(0, LIMITS.details) || null,
      opening_hours: clean(input.hours).slice(0, LIMITS.hours) || null,
      website: website.slice(0, LIMITS.website) || null,
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
      link: input.link ? String(input.link).slice(0, 300) : null,
      contact: contact.slice(0, LIMITS.contact) || null,
    },
  };
}

/** How a saved place looks on the map: the icon and colour of its kind, or a plain pin. */
export function categoryLook(row, categories) {
  const c = categories.find((x) => x.id === row.category);
  if (c && c.id !== 'other') return { icon: c.icon, color: c.color, name: c.name };
  return { icon: '📌', color: '#64748b', name: row.category_label || 'Something else' };
}

/** Distance in metres between two points (good enough for "is this the same place?"). */
export function metres(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Other suggestions within `radius` metres of `row`, nearest first: likely the same place sent twice. */
export function nearbySuggestions(row, rows, radius = 40) {
  return rows
    .filter((r) => r.id !== row.id && r.city === row.city && r.status !== 'rejected')
    .map((r) => ({ r, d: metres(row, r) }))
    .filter((x) => x.d <= radius)
    .sort((a, b) => a.d - b.d);
}

/** Links for checking a spot and for adding it to OpenStreetMap by hand. Nothing is sent to OSM. */
export const osmLinks = (lat, lon) => ({
  view: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=19/${lat}/${lon}`,
  edit: `https://www.openstreetmap.org/edit#map=20/${lat}/${lon}`,
  note: `https://www.openstreetmap.org/note/new#map=19/${lat}/${lon}`,
});
