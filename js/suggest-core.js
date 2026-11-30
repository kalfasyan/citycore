// "Add a missing place": the parts that need no browser, so the tests can run them.
// The form, the map layer and sending live in js/suggest.js; the keeper's review page in js/review.js.
//
// A suggestion is one row in Supabase's `place_suggestions` table (docs/supabase-places.sql).
// It is either a new place (kind 'new') or an edit to a place the map already shows (kind 'edit'):
// an edit names the place in `target` (see placeTarget) and keeps what the map showed in `was`,
// so the reviewer sees what changed.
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
    ...businesses.map((b) => ({ id: b.id, icon: b.icon, name: b.name, color: b.color, group: 'business', section: b.section })),
    { id: 'other', icon: '📌', name: 'Something else', color: '#64748b', group: 'other' },
  ];
}

export const LIMITS = { name: [2, 120], other: 120, details: 1000, hours: 200, website: 300, contact: 200, target: 200 };

// The fields an edit can change, in the order the reviewer sees them.
export const EDIT_FIELDS = ['name', 'category', 'opening_hours', 'website'];

/**
 * The key that names a place the map shows, for an edit's `target`:
 * `osm:node/123` for OpenStreetMap, `visitor:45` for a place visitors added,
 * `overture:<id>` for an Overture place, or `<kind>@lat,lon` for a place with no id of its own.
 */
export function placeTarget({ osm, visitor, overture, kind, lat, lon } = {}) {
  if (osm && /^(node|way|relation)\/\d+$/.test(osm)) return `osm:${osm}`;
  if (visitor != null && /^\d+$/.test(String(visitor))) return `visitor:${visitor}`;
  if (overture && /^[\w.:-]{1,180}$/.test(overture)) return `overture:${overture}`;
  if (kind && Number.isFinite(lat) && Number.isFinite(lon)) return `${kind}@${lat.toFixed(5)},${lon.toFixed(5)}`;
  return null;
}
export const TARGET = /^[a-z0-9_]+[:@][^\s]{1,190}$/;

/** Links to the place an edit is about: on OpenStreetMap, and its editor there. Empty for other targets. */
export function targetLinks(target) {
  const m = /^osm:(node|way|relation)\/(\d+)$/.exec(target || '');
  if (!m) return {};
  return { view: `https://www.openstreetmap.org/${m[1]}/${m[2]}`, edit: `https://www.openstreetmap.org/edit?${m[1]}=${m[2]}` };
}

const norm = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
const same = (a, b) => norm(a) === norm(b);

/**
 * What an edit changes: [{field, from, to}] for each field that differs from what the map showed,
 * plus {field: 'closed'} when it says the place closed for good. A field the visitor emptied is a
 * change only if the map showed something there.
 */
export function editChanges(row) {
  if (!row || row.kind !== 'edit') return [];
  const was = row.was || {};
  const out = [];
  for (const f of EDIT_FIELDS) {
    const from = f === 'category' ? was.category : was[f];
    const to = row[f];
    if (f === 'category') {
      if (to && to !== from && !(to === 'other' && same(row.category_label, was.category_label))) out.push({ field: f, from: was.category_label || from || '', to: row.category_label || to });
      continue;
    }
    if (!same(from, to)) out.push({ field: f, from: from ?? '', to: to ?? '' });
  }
  if (row.closed) out.push({ field: 'closed', from: '', to: true });
  return out;
}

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
 * edit: {target, was} to suggest an edit to a place the map shows (was: {name, category,
 * category_label, opening_hours, website}, what the map showed); input.closed then says it closed for good.
 * Returns {row} or {error, field}: `error` is a code (the text is `suggest.err.<code>` in locales/),
 * `field` the form field to put the cursor in.
 */
export function buildSuggestion(input, { cityId, bounds, categories, needContact = false, edit = null }) {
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
  const row = {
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
  };
  if (!edit) return { row };
  const target = String(edit.target || '');
  if (!TARGET.test(target) || target.length > LIMITS.target) return { error: 'target', field: null };
  const w = edit.was || {};
  const str = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));
  Object.assign(row, {
    kind: 'edit', target, closed: !!input.closed,
    was: { name: str(w.name, 120), category: str(w.category, 60), category_label: str(w.category_label, 160), opening_hours: str(w.opening_hours, 200), website: str(w.website, 300) },
  });
  // Nothing changed and nothing to say: there is nothing for the reviewer to do.
  if (!editChanges(row).length && !row.details) return { error: 'no_change', field: 'name' };
  return { row };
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

/**
 * Other suggestions within `radius` metres of `row`, nearest first: likely the same place sent twice.
 * For an edit: other edits to the same place, wherever they are.
 */
export function nearbySuggestions(row, rows, radius = 40) {
  const edit = row.kind === 'edit';
  return rows
    .filter((r) => r.id !== row.id && r.city === row.city && r.status !== 'rejected'
      && (edit ? r.kind === 'edit' && r.target === row.target : r.kind !== 'edit'))
    .map((r) => ({ r, d: metres(row, r) }))
    .filter((x) => edit || x.d <= radius)
    .sort((a, b) => a.d - b.d);
}

/** Links for checking a spot and for adding it to OpenStreetMap by hand. Nothing is sent to OSM. */
export const osmLinks = (lat, lon) => ({
  view: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=19/${lat}/${lon}`,
  edit: `https://www.openstreetmap.org/edit#map=20/${lat}/${lon}`,
  note: `https://www.openstreetmap.org/note/new#map=19/${lat}/${lon}`,
});
