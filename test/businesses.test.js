import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUSINESSES, BUSINESS_SECTIONS, businessOf, OLD_BUSINESS_IDS } from '../js/businesses.js';
import { PLACES } from '../js/config.js';
import { searchText, matches } from '../js/biz-names.js';

const byId = Object.fromEntries(BUSINESSES.map((b) => [b.id, b]));
const locale = (l) => JSON.parse(readFileSync(new URL(`../locales/${l}.json`, import.meta.url), 'utf8'));

test('business kinds have unique ids, a known section and Overpass filters', () => {
  const ids = BUSINESSES.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  const secs = new Set(BUSINESS_SECTIONS.map((s) => s.id));
  for (const b of BUSINESSES) {
    assert.match(b.id, /^biz_[a-z_]+$/, b.id);
    assert.ok(secs.has(b.section), `${b.id}: section ${b.section}`);
    assert.ok(b.osm.length && b.osm.every((f) => /^\["\w+"[~\]]/.test(f)), b.id);
    assert.ok(b.icon && /^#[0-9a-f]{6}$/i.test(b.color), b.id);
    assert.ok(!PLACES.some((p) => p.id === b.id), `${b.id} clashes with an everyday place kind`);
    assert.ok(!(b.id in OLD_BUSINESS_IDS), `${b.id} is listed as an old id`);
  }
  for (const s of BUSINESS_SECTIONS) assert.ok(BUSINESSES.some((b) => b.section === s.id), `section ${s.id} is empty`);
});

test('a shop value belongs to one kind at most, and "Other shops" leaves them out', () => {
  const seen = {};
  for (const b of BUSINESSES) for (const v of b.tags.shop || []) {
    assert.ok(!seen[v], `shop=${v} is in ${seen[v]} and ${b.id}`);
    seen[v] = b.id;
  }
  const other = byId.biz_shops.osm[0];
  for (const v of ['butcher', 'florist', 'hairdresser', 'photo', 'copyshop', 'optician', 'clothes', 'vacant']) assert.match(other, new RegExp(`\\|${v}\\||\\(${v}\\||\\|${v}\\)`), v);
});

test('the kind of a place follows its OpenStreetMap tags', () => {
  assert.equal(businessOf({ shop: 'butcher' }), 'biz_butcher');
  assert.equal(businessOf({ shop: 'hairdresser' }), 'biz_hair');
  assert.equal(businessOf({ office: 'notary' }), 'biz_notary');
  assert.equal(businessOf({ office: 'lawyer' }), 'biz_lawyer');
  assert.equal(businessOf({ office: 'accountant' }), 'biz_accountant');
  assert.equal(businessOf({ craft: 'photographer' }), 'biz_photo');
  assert.equal(businessOf({ shop: 'copyshop' }), 'biz_print');
  assert.equal(businessOf({ shop: 'florist' }), 'biz_florist');
  assert.equal(businessOf({ shop: 'optician', healthcare: 'optometrist' }), 'biz_optician');
  assert.equal(businessOf({ amenity: 'dentist' }), 'biz_dentist');
  assert.equal(businessOf({ shop: 'something_rare' }), 'biz_shops');
  assert.equal(businessOf({ shop: 'vacant' }), null);
  assert.equal(businessOf({ amenity: 'bench' }), null);
});

test('every kind and section has a name in English and Dutch', () => {
  for (const l of ['en', 'nl']) {
    const j = locale(l);
    for (const b of BUSINESSES) assert.ok(j[`biz.${b.id}`], `${l}: biz.${b.id}`);
    for (const s of BUSINESS_SECTIONS) assert.ok(j[`biz.section.${s.id}`], `${l}: biz.section.${s.id}`);
  }
});

test('the category search finds kinds by English and Dutch words and word starts', () => {
  const nl = locale('nl');
  const find = (q) => BUSINESSES.filter((b) => matches(searchText(b, nl[`biz.${b.id}`]), q)).map((b) => b.id);
  assert.ok(find('butcher').includes('biz_butcher'));
  assert.ok(find('beenhouwer').includes('biz_butcher'));
  assert.ok(find('notaris').includes('biz_notary'));
  assert.ok(find('kap').includes('biz_hair'));
  assert.ok(find('fotograaf').includes('biz_photo'));
  assert.ok(find('print').includes('biz_print'));
  assert.ok(find('lawy').includes('biz_lawyer'));
  assert.ok(find('Bloemist').includes('biz_florist'));
  assert.ok(find('café').includes('biz_drink'));
  assert.deepEqual(find('zzzz'), []);
  assert.equal(find('').length, BUSINESSES.length);
});
