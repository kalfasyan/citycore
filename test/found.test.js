import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PLACES, BUSINESSES, CITY, SOURCES } from '../js/config.js';
import { OVERTURE_KINDS, kindOf, nameWords, sameName, gaps, nearbyFound, foundNote, withoutFoundNote, FOUND_KINDS, insideLines, onMap, unverifiedByKind, ON_MAP, foundId, settleUnverified } from '../js/found-core.js';
import { suggestCategories } from '../js/suggest-core.js';

const ROOT = new URL('..', import.meta.url);
const [[s, w], [n, e]] = CITY.bounds;
const mid = { lat: (s + n) / 2, lon: (w + e) / 2 };
const at = (dLat, dLon = 0) => ({ lat: mid.lat + dLat, lon: mid.lon + dLon });
const raw = (name, basic, extra = {}) => ({ id: `id-${name}`, name, basic, hierarchy: [], confidence: 0.9, status: 'open', ...at(0), ...extra });

test('every Overture kind is a kind of place visitors can pick', () => {
  const ids = new Set(suggestCategories(PLACES, BUSINESSES).map((c) => c.id));
  for (const k of OVERTURE_KINDS) if (k.id) assert.ok(ids.has(k.id), k.id);
  assert.ok(SOURCES.overture?.licence, 'Overture has a SOURCES entry');
});

test('Overture categories map to our kinds, specific rules first', () => {
  assert.equal(kindOf('coffee_shop', ['food_and_drink', 'coffee_shop']), 'biz_drink');
  assert.equal(kindOf('restaurant', ['food_and_drink', 'restaurant']), 'biz_food');
  assert.equal(kindOf('pharmacy_and_drug_store', ['shopping', 'pharmacy_and_drug_store']), 'pharmacy');
  assert.equal(kindOf('second_hand_store', ['shopping', 'second_hand_store']), 'second_hand');
  assert.equal(kindOf('fashion_and_apparel_store', ['shopping', 'fashion_and_apparel_store']), 'biz_clothes');
  assert.equal(kindOf('dental_clinic', ['health_care', 'dental_clinic']), 'biz_dentist');
  assert.equal(kindOf('hospital', ['health_care', 'hospital']), null);
  assert.equal(kindOf('auto_dealer', ['shopping', 'auto_dealer']), 'biz_vehicles');
  assert.equal(kindOf('shopping_mall', ['shopping', 'shopping_mall']), null);
  // The most specific step wins, wherever it sits in the hierarchy.
  assert.equal(kindOf('personal_or_beauty_service', ['lifestyle_services', 'personal_or_beauty_service', 'hair_salon']), 'biz_hair');
  assert.equal(kindOf('personal_or_beauty_service', ['lifestyle_services', 'personal_or_beauty_service', 'nail_salon']), 'biz_beauty');
  assert.equal(kindOf('legal_service', ['services_and_business', 'legal_service', 'notary_public']), 'biz_notary');
  assert.equal(kindOf('attorney_or_law_firm', ['services_and_business', 'legal_service', 'attorney_or_law_firm']), 'biz_lawyer');
  assert.equal(kindOf('financial_service', ['services_and_business', 'financial_service', 'accountant']), 'biz_accountant');
  assert.equal(kindOf('casual_eatery', ['food_and_drink', 'casual_eatery', 'bakery']), 'biz_bakery');
  assert.equal(kindOf('food_and_beverage_store', ['shopping', 'food_and_beverage_store', 'butcher_shop']), 'biz_butcher');
  assert.equal(kindOf('media_service', ['services_and_business', 'media_service', 'photography_service', 'event_photography_service']), 'biz_photo');
  assert.equal(kindOf('printing_service', ['services_and_business', 'printing_service']), 'biz_print');
  assert.equal(kindOf('specialty_store', ['shopping', 'specialty_store', 'flowers_and_gifts_store', 'florist']), 'biz_florist');
  assert.equal(kindOf('outpatient_care_facility', ['health_care', 'outpatient_care_facility', 'physical_medicine_and_rehabilitation', 'physical_therapy']), 'biz_physio');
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

// A square around the middle of the box, saved as two unstitched lines like boundary.json.
const half = 0.01;
const square = [
  [[mid.lat - half, mid.lon - half], [mid.lat - half, mid.lon + half], [mid.lat + half, mid.lon + half]],
  [[mid.lat + half, mid.lon + half], [mid.lat + half, mid.lon - half], [mid.lat - half, mid.lon - half]],
];

test('insideLines works on a boundary saved as unstitched lines', () => {
  assert.equal(insideLines(square, mid.lat, mid.lon), true);
  assert.equal(insideLines(square, mid.lat + 2 * half, mid.lon), false);
  assert.equal(insideLines(square, mid.lat, mid.lon - 2 * half), false);
  assert.equal(insideLines([], mid.lat, mid.lon), false);
});

test('gaps leaves out places beyond the city limit, where the OpenStreetMap copies stop', () => {
  const inside = (lat, lon) => insideLines(square, lat, lon);
  const out = gaps([raw('Binnen', 'cafe'), raw('Buiten', 'cafe', at(2 * half))], [], { bounds: CITY.bounds, inside });
  assert.deepEqual(out.map((p) => p.name), ['Binnen']);
  assert.equal(gaps([raw('Buiten', 'cafe', at(2 * half))], [], { bounds: CITY.bounds }).length, 1, 'without a boundary, the box only');
});

test('only sure places with a source besides the company register go on the map', () => {
  const p = (conf, from) => ({ id: 'x', name: 'X', cat: 'biz_drink', lat: mid.lat, lon: mid.lon, conf, from });
  assert.equal(onMap(p(0.95, ['meta'])), true);
  assert.equal(onMap(p(0.95, ['BrightQuery', 'meta'])), true);
  assert.equal(onMap(p(1, ['BrightQuery'])), false, 'a company register alone lists people at home addresses');
  assert.equal(onMap(p(0.85, ['meta'])), false, 'below the bar');
  assert.equal(onMap(p(ON_MAP.minConfidence, ['Foursquare'])), true);
  assert.equal(onMap(p(0.95, [])), false);
  const by = unverifiedByKind([p(0.95, ['meta']), { ...p(0.99, ['Microsoft']), cat: 'pharmacy' }, p(0.6, ['meta'])]);
  assert.deepEqual(Object.keys(by).sort(), ['biz_drink', 'pharmacy']);
  assert.equal(by.biz_drink.length, 1);
});

test('saved Overture copies stay inside the city and draw a sensible number of unverified pins', () => {
  const dir = new URL('data/overture/', ROOT);
  if (!existsSync(dir)) return;
  for (const id of readdirSync(dir)) {
    const f = new URL(`data/overture/${id}/places.json`, ROOT);
    const b = new URL(`data/osm/${id}/boundary.json`, ROOT);
    if (!existsSync(f) || !existsSync(b)) continue;
    const lines = JSON.parse(readFileSync(b, 'utf8')).data;
    const { data } = JSON.parse(readFileSync(f, 'utf8'));
    const outside = data.filter((p) => !insideLines(lines, p.lat, p.lon));
    assert.equal(outside.length, 0, `${id}: ${outside.slice(0, 3).map((p) => p.name).join(', ')} lie outside the city`);
    const shown = data.filter((p) => onMap(p)).length;
    assert.ok(shown > 0 && shown < data.length, `${id}: ${shown} of ${data.length} on the map`);
  }
});

test('foundId reads the Overture id back from a suggestion\'s details', () => {
  const p = { id: '45de27a8-4fef-40d4-94d8-ab06992ae687', lat: 50.8, lon: 4.7, from: ['meta'], addr: 'Hoogstraat 33' };
  assert.equal(foundId(`Nice place.\n\n${foundNote(p, '2026-11-18.0')}`), p.id);
  assert.equal(foundId(foundNote({ ...p, from: [], addr: '' })), p.id);
  assert.equal(foundId('Just a note'), null);
  assert.equal(foundId(null), null);
});

test('settleUnverified: visitors\' places, edits and OpenStreetMap win over Overture pins', () => {
  const ov = (id, name, cat = 'biz_drink', d = 0) => ({ id, name, cat, conf: 0.95, from: ['meta'], ...at(d) });
  const places = [ov('a', 'Steki'), ov('b', 'Café Belge', 'biz_drink', 0.003), ov('c', 'Koffie Onan', 'biz_drink', 0.006), ov('d', 'Bakkerij Jan', 'biz_shops', 0.009), ov('e', 'Old Name', 'biz_drink', 0.012), ov('f', 'Untouched', 'biz_drink', 0.015)];
  const visitor = [
    { id: 1, name: 'Something else entirely', details: foundNote(places[0], 'r'), ...at(0) }, // picked from "Is it one of these?", renamed
    { id: 2, name: 'Belge', details: '', ...at(0.003) }, // typed by hand, same place
  ];
  const edits = [
    { target: 'overture:c', closed: true }, // closed for good
    { target: 'overture:d', category: 'biz_food', name: 'Bakkerij Jan' }, // it is a bakery café, not a shop
    { target: 'overture:old-id', was: { name: 'Old Name' }, name: 'New Name', ...at(0.012) }, // Overture changed the id since
  ];
  const out = settleUnverified(places, { visitor, edits });
  assert.deepEqual(out.map((p) => p.id), ['d', 'e', 'f']);
  assert.equal(out[0].cat, 'biz_food', 'moved to the kind the edit gave it');
  assert.equal(out[1].target, 'overture:old-id', 'the edit follows the place to its new id');
  assert.equal(out[2].target, 'overture:f');
  // A second pass (against OpenStreetMap only) keeps what the first one found.
  const again = settleUnverified(out, { osm: [{ name: 'Untouched', ...at(0.0151) }] });
  assert.deepEqual(again.map((p) => [p.id, p.target]), [['d', 'overture:d'], ['e', 'overture:old-id']], 'OpenStreetMap now has "Untouched"');
  // Far away or a different name: no match.
  assert.equal(settleUnverified([ov('g', 'Steki')], { visitor: [{ name: 'Steki', details: '', ...at(0.01) }] }).length, 1);
  assert.equal(settleUnverified([ov('h', 'Steki')], { edits: [{ target: 'overture:zzz', closed: true, was: { name: 'Other' }, ...at(0) }] }).length, 1);
  assert.equal(settleUnverified([ov('i', 'Steki')], { edits: [{ target: 'overture:i', category: 'not_a_kind' }] })[0].cat, 'biz_drink');
});
