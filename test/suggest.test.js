import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLACES, BUSINESSES, CITY } from '../js/config.js';
import { TEMP_EMAIL_DOMAINS, isTempEmail } from '../js/temp-email.js';
import { suggestCategories, buildSuggestion, categoryLook, nearbySuggestions, metres, osmLinks } from '../js/suggest-core.js';

const categories = suggestCategories(PLACES, BUSINESSES);
const [[s, w], [n, e]] = CITY.bounds;
const mid = { lat: (s + n) / 2, lon: (w + e) / 2 };
const opts = { cityId: CITY.id, bounds: CITY.bounds, categories };
const sql = readFileSync(new URL('../docs/supabase-places.sql', import.meta.url), 'utf8');

test('every everyday place and business kind can be picked, plus "something else"', () => {
  for (const p of [...PLACES, ...BUSINESSES]) assert.ok(categories.some((c) => c.id === p.id), p.id);
  assert.equal(categories.at(-1).id, 'other');
  assert.equal(new Set(categories.map((c) => c.id)).size, categories.length, 'category ids are unique');
});

test('category ids and the city id fit the database checks', () => {
  for (const c of categories) assert.match(c.id, /^[a-z0-9_]{1,60}$/, c.id);
  assert.match(CITY.id, /^[a-z0-9_-]{1,60}$/);
});

test('a good suggestion becomes a row with only the columns visitors may fill', () => {
  const { row, error } = buildSuggestion({ name: '  Water   fountain ', category: 'drinking_water', details: 'Works in summer.', website: 'example.org', ...mid, link: 'https://x/#p=1,2' }, opts);
  assert.equal(error, undefined);
  assert.equal(row.name, 'Water fountain');
  assert.equal(row.city, CITY.id);
  assert.equal(row.website, 'https://example.org');
  assert.match(row.category_label, /Drinking fountains/);
  const granted = sql.match(/grant insert \(([^)]+)\)/)[1].split(',').map((x) => x.trim());
  for (const k of Object.keys(row)) assert.ok(granted.includes(k), `column ${k} is granted to visitors`);
  assert.ok(!('status' in row), 'visitors never set the status');
});

test('the form catches what is missing or wrong', () => {
  const base = { name: 'Bench', category: 'bench', ...mid };
  assert.equal(buildSuggestion({ ...base, name: ' x ' }, opts).error, 'name');
  assert.equal(buildSuggestion({ ...base, category: 'nope' }, opts).error, 'category');
  assert.equal(buildSuggestion({ ...base, category: 'other' }, opts).error, 'other');
  assert.equal(buildSuggestion({ ...base, category: 'other', other: 'Sauna' }, opts).row.category_label, 'Sauna');
  assert.equal(buildSuggestion({ ...base, lat: n + 1 }, opts).error, 'outside');
  assert.equal(buildSuggestion({ ...base, lat: undefined }, opts).error, 'spot');
  assert.equal(buildSuggestion({ ...base, website: 'not a site' }, opts).error, 'website');
  assert.equal(buildSuggestion({ ...base, contact: 'me@' }, opts).error, 'contact');
  assert.equal(buildSuggestion({ ...base, contact: 'me@home' }, opts).error, 'contact');
  assert.equal(buildSuggestion({ ...base, contact: 'me@x.c' }, opts).error, 'contact');
});

test('every error code has a text in English', () => {
  const en = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
  const src = readFileSync(new URL('../js/suggest-core.js', import.meta.url), 'utf8');
  for (const [, code] of src.matchAll(/error: '(\w+)'/g)) assert.ok(en[`suggest.err.${code}`], code);
  for (const code of ['too_many', 'send']) assert.ok(en[`suggest.err.${code}`], code);
});

test('approved places look like their kind; unknown kinds get a plain pin', () => {
  assert.equal(categoryLook({ category: 'toilets' }, categories).icon, PLACES.find((p) => p.id === 'toilets').icon);
  assert.deepEqual(categoryLook({ category: 'gone', category_label: 'Sauna' }, categories).name, 'Sauna');
});

test('suggestions close together are flagged as possible duplicates', () => {
  const a = { id: 1, city: 'x', status: 'pending', ...mid };
  const b = { id: 2, city: 'x', status: 'approved', lat: mid.lat + 0.0001, lon: mid.lon };
  const far = { id: 3, city: 'x', status: 'pending', lat: mid.lat + 0.01, lon: mid.lon };
  const gone = { id: 4, city: 'x', status: 'rejected', ...mid };
  const other = { id: 5, city: 'y', status: 'pending', ...mid };
  assert.ok(Math.abs(metres(a, b) - 11.1) < 0.5);
  assert.deepEqual(nearbySuggestions(a, [a, b, far, gone, other]).map((x) => x.r.id), [2]);
});

test('OpenStreetMap is only linked to, never written to', () => {
  const l = osmLinks(50.1, 4.2);
  assert.match(l.edit, /^https:\/\/www\.openstreetmap\.org\/edit#map=20\/50\.1\/4\.2$/);
  for (const f of ['suggest.js', 'suggest-core.js', 'review.js']) {
    const src = readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    assert.ok(!/api\.openstreetmap\.org|\/api\/0\.6/.test(src), `${f} does not call the OSM editing API`);
  }
});

test('visitors can only add suggestions; the public view hides private columns', () => {
  assert.match(sql, /revoke all on public\.place_suggestions from anon/);
  assert.ok(!/grant (select|update|delete)[^;]*place_suggestions to anon/.test(sql));
  const view = sql.match(/create or replace view public\.visitor_places as([\s\S]*?);/)[1];
  for (const col of ['contact', 'ip_hash', 'review_note', 'link']) assert.ok(!new RegExp(`\\b${col}\\b`).test(view.split('from')[0]), `${col} is not public`);
  assert.match(view, /status = 'approved' and not in_osm/);
});

test('an email is required when suggestions go to the database, and throwaway inboxes are refused', () => {
  const base = { name: 'Bench', category: 'bench', ...mid };
  const need = { ...opts, needContact: true };
  assert.equal(buildSuggestion(base, need).error, 'contact_needed');
  assert.equal(buildSuggestion({ ...base, contact: '   ' }, need).error, 'contact_needed');
  assert.equal(buildSuggestion({ ...base, contact: 'someone@mailinator.com' }, need).error, 'contact_temp');
  assert.equal(buildSuggestion({ ...base, contact: 'someone@YOPMAIL.fr' }, need).error, 'contact_temp');
  assert.equal(buildSuggestion({ ...base, contact: 'a.b+map@kuleuven.be' }, need).row.contact, 'a.b+map@kuleuven.be');
  assert.equal(buildSuggestion(base, opts).error, undefined, 'the GitHub way has no email field');
  assert.equal(isTempEmail('x@inbox.guerrillamail.com'), true);
  assert.equal(isTempEmail('x@notmailinator.com'), false);
  assert.equal(isTempEmail('x@gmail.com'), false);
});

test('the database refuses the same throwaway inboxes as the form', () => {
  assert.match(sql, /new\.contact is null/);
  for (const d of TEMP_EMAIL_DOMAINS) assert.ok(sql.includes(`'${d}'`), `${d} is in docs/supabase-places.sql`);
});
