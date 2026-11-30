import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PLACES, BUSINESSES, CITY, SOURCES } from '../js/config.js';
import { OVERTURE_KINDS, kindOf, nameWords, sameName, gaps, nearbyFound, foundNote, withoutFoundNote, FOUND_KINDS } from '../js/found-core.js';
import { suggestCategories } from '../js/suggest-core.js';

const ROOT = new URL('..', import.meta.url);
const [[s, w], [n, e]] = CITY.bounds;
const mid = { lat: (s + n) / 2, lon: (w + e) / 2 };
const at = (dLat, dLon = 0) => ({ lat: mid.lat + dLat, lon: mid.lon + dLon });
const raw = (name, basic, extra = {}) => ({ id: `id-${name}`, name, basic, hierarchy: [], confidence: 0.9, status: 'open', ...at(0), ...extra });

test('every Overture kind is a kind of place visitors can pick', () => {
  const ids = new Set(suggestCategories(PLACES, BUSINESSES).map((c) => c.id));
  for (const k of OVERTURE_KINDS) assert.ok(ids.has(k.id), k.id);
  assert.ok(SOURCES.overture?.licence, 'Overture has a SOURCES entry');
});

test('Overture categories map to our kinds, specific rules first', () => {
  assert.equal(kindOf('coffee_shop', ['food_and_drink', 'coffee_shop']), 'biz_drink');
  assert.equal(kindOf('restaurant', ['food_and_drink', 'restaurant']), 'biz_food');
  assert.equal(kindOf('pharmacy_and_drug_store', ['shopping', 'pharmacy_and_drug_store']), 'pharmacy');
  assert.equal(kindOf('second_hand_store', ['shopping', 'second_hand_store']), 'second_hand');
  assert.equal(kindOf('fashion_and_apparel_store', ['shopping', 'fashion_and_apparel_store']), 'biz_shops');
  assert.equal(kindOf('dental_clinic', ['health_care', 'dental_clinic']), 'biz_health');
  assert.equal(kindOf('hospital', ['health_care', 'hospital']), null);
  assert.equal(kindOf('auto_dealer', ['shopping', 'auto_dealer']), null);
  assert.equal(kindOf('corporate_or_business_office', ['services_and_business']), null);
  assert.equal(kindOf(null, []), null);
});

test('names match despite accents, "café" and the like', () => {
  assert.deepEqual(nameWords('Café Belgé'), ['belge']);
  assert.deepEqual(nameWords('Café'), ['cafe'], 'a name made only of generic words keeps them');
  assert.ok(sameName('Steki Coffee Bar', 'Steki'));
  assert.ok(sameName("'t Kaffaat Leuven", "'t Kaffaat"));
  assert.ok(sameName('De Bierkelder', 'Bierkelder'));
  assert.ok(!sameName('De Prof', 'Cocktailbar Professor'));
  assert.ok(!sameName('Café Belge', 'Café Central'));
  assert.ok(!sameName('', 'Steki'));
});

test('gaps keeps only open, confident places of our kinds that OpenStreetMap lacks', () => {
  const osm = [
    { ...at(0.0003), name: 'Steki' },                 // ~33 m away, same place
    { ...at(0.009), name: 'Gnorgl' },                // ~1 km away, exactly the same name
    { ...at(0.0002), name: 'Something unrelated' },
  ];
  const out = gaps([
    raw('Steki Coffee Bar', 'coffee_shop'),
    raw('Gnorgl', 'bar'),
    raw('Nieuwe Koffiebar', 'coffee_shop', { website: 'https://example.org', address: 'Straat 1', datasets: ['meta'] }),
    raw('Closed Café', 'cafe', { status: 'permanently_closed' }),
    raw('Unsure Café', 'cafe', { confidence: 0.4 }),
    raw('Some Office', 'corporate_or_business_office'),
    raw('Far Away', 'cafe', { lat: n + 1 }),
    raw('', 'cafe'),
  ], osm, { bounds: CITY.bounds });
  assert.deepEqual(out.map((p) => p.name), ['Nieuwe Koffiebar']);
  const [p] = out;
  assert.equal(p.cat, 'biz_drink');
  assert.equal(p.web, 'https://example.org');
  assert.equal(p.addr, 'Straat 1');
  assert.deepEqual(p.from, ['meta']);
});

test('gaps keeps one of two Overture records for the same place, the surest', () => {
  const out = gaps([
    raw('Koffie Nu', 'cafe', { id: 'a', confidence: 0.7 }),
    raw('Koffie Nu', 'coffee_shop', { id: 'b', confidence: 0.95, ...at(0.0002) }),
  ], [], { bounds: CITY.bounds });
  assert.deepEqual(out.map((p) => p.id), ['b']);
});

test('nearbyFound gives places of one kind near the spot, nearest first', () => {
  const places = [
    { id: 'far', name: 'Far', cat: 'biz_drink', ...at(0.01) },
    { id: 'b', name: 'B', cat: 'biz_drink', ...at(0.002) },
    { id: 'a', name: 'A', cat: 'biz_drink', ...at(0.0005) },
    { id: 'food', name: 'Food', cat: 'biz_food', ...at(0.0001) },
  ];
  const out = nearbyFound(places, mid, 'biz_drink');
  assert.deepEqual(out.map((p) => p.id), ['a', 'b']);
  assert.ok(out[0].d > 40 && out[0].d < 70, `distance ${out[0].d}`);
  assert.equal(nearbyFound(places, mid, 'biz_drink', { max: 1 }).length, 1);
});

test('the reviewer sees where a place came from; visitors do not', () => {
  const note = foundNote({ id: 'abc', from: ['meta'], addr: 'Straat 1', lat: 1, lon: 2 }, '2026-11-18.0');
  assert.match(note, /Overture Maps Places \(release 2026-11-18\.0\): abc, from meta\. Address there: Straat 1\./);
  assert.equal(withoutFoundNote(`Lovely terrace.\n\n${note}`), 'Lovely terrace.');
  assert.equal(withoutFoundNote(note), '');
  assert.equal(withoutFoundNote(null), '');
  assert.ok(note.length < 400, 'fits in the details field with room to spare');
});

test('saved Overture copies have the shape the form reads', () => {
  const dir = new URL('data/overture/', ROOT);
  if (!existsSync(dir)) return;
  for (const id of readdirSync(dir)) {
    const f = new URL(`data/overture/${id}/places.json`, ROOT);
    if (!existsSync(f)) continue;
    const file = JSON.parse(readFileSync(f, 'utf8'));
    assert.equal(file.city, id);
    assert.match(file.release, /^\d{4}-\d{2}-\d{2}\.\d+$/);
    assert.ok(file.licence && file.source);
    assert.ok(file.data.length > 0);
    for (const p of file.data) {
      assert.ok(p.id && p.name && FOUND_KINDS.has(p.cat), JSON.stringify(p));
      assert.ok(Number.isFinite(p.lat) && Number.isFinite(p.lon));
    }
  }
});
