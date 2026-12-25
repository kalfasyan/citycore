import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geojsonPolygons, parseGeojsonAreas, simplifyRing } from '../lib/geojson.js';
import { athensBuildingRatio, athensLandUse, athensMaxHeight, athensParkingZone } from '../cities/athens/city.js';

const square = (lon, lat, d = 0.01) => [[lon, lat], [lon + d, lat], [lon + d, lat + d], [lon, lat + d], [lon, lat]];
const file = (...features) => JSON.stringify({ type: 'FeatureCollection', features });
const area = (properties, ring = square(23.7, 37.9)) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [ring] } });

test('polygons come out as latitude, longitude; points and lines give none', () => {
  assert.deepEqual(geojsonPolygons({ type: 'Polygon', coordinates: [square(23.7, 37.9)] })[0][0][0], [37.9, 23.7]);
  assert.equal(geojsonPolygons({ type: 'MultiPolygon', coordinates: [[square(1, 2)], [square(3, 4)]] }).length, 2);
  assert.deepEqual(geojsonPolygons({ type: 'LineString', coordinates: [[1, 2], [3, 4]] }), []);
  assert.deepEqual(geojsonPolygons(null), []);
});

test('fields keeps those properties, and joins the areas that then say the same', () => {
  const text = file(area({ id: 1, use: 'homes', x: null }), area({ id: 2, use: 'homes' }), area({ id: 3, use: 'park' }));
  assert.deepEqual(parseGeojsonAreas(text).map((a) => a.data.id), [1, 2, 3]);
  const joined = parseGeojsonAreas(text, { fields: ['use'] });
  assert.deepEqual(joined.map((a) => [a.data.use, a.polygons.length]), [['homes', 2], ['park', 1]]);
});

test('an error page, a file in another grid or with latitude first is refused', () => {
  const bounds = [[37.94, 23.68], [38.04, 23.8]];
  assert.throws(() => parseGeojsonAreas('<ServiceException>no such layer</ServiceException>'), /not GeoJSON: <ServiceException>/);
  assert.throws(() => parseGeojsonAreas('{"error":"busy"}'), /not a GeoJSON list/);
  assert.throws(() => parseGeojsonAreas(file(area({}, square(476000, 4202000, 100))), { bounds }), /far outside the city/);
  assert.throws(() => parseGeojsonAreas(file(area({}, square(37.97, 23.73))), { bounds }), /far outside the city/);
  assert.equal(parseGeojsonAreas(file(area({})), { bounds }).length, 1);
});

test('simplifying drops points on a straight line, keeps corners and never flattens a ring', () => {
  const ring = [[0, 0], [0, 0.005], [0.000001, 0.0075], [0, 0.01], [0.01, 0.01], [0.01, 0], [0, 0]];
  assert.deepEqual(simplifyRing(ring, 1), [[0, 0], [0, 0.01], [0.01, 0.01], [0.01, 0], [0, 0]]);
  assert.equal(simplifyRing(ring, 0), ring);
  const tiny = [[0, 0], [0, 0.000001], [0.000001, 0.000001], [0.000001, 0], [0, 0]];
  assert.equal(simplifyRing(tiny, 5), tiny);
});

test('Athens: the plan\'s own words become plain labels', () => {
  const use = (ypomnima, xriseis = ypomnima) => athensLandUse({ data: { ypomnima, xriseis } });
  assert.equal(use('ΓΕΝΙΚΗ ΚΑΤΟΙΚΙΑ').key, 'homes');
  assert.equal(use('ΑΜΙΓΗΣ ΚΑΤΟΙΚΙΑ-ΖΩΝΗ Α').key, 'purehomes');
  assert.equal(use('ΤΟΠΙΚΟ ΚΕΝΤΡΟ ΓΕΙΤΟΝΙΑΣ').key, 'local');
  assert.equal(use('ΥΠΕΡΤΟΠΙΚΟ ΚΕΝΤΡΟ ΔΗΜΟΥ').key, 'centre');
  assert.equal(use('ΚΕΝΤΡΟ ΝΕΟΤΗΤΑΣ').key, 'public');
  assert.equal(use('ΕΚΠΑΙΔΕΥΣΗ', 'ΧΩΡΟΣ ΣΧΟΛΕΙΟΥ').info, 'ΧΩΡΟΣ ΣΧΟΛΕΙΟΥ');
  assert.equal(use('ΖΩΝΗ ΙΙ').label, 'Zone with its own rules (ΖΩΝΗ ΙΙ)');
  assert.equal(use('').key, 'special');
  assert.equal(athensParkingZone({ data: { zone_descr: '11η' } }).label, 'Controlled parking, zone 11');
});

test('Athens: a height is only read from a rule that gives one', () => {
  const h = (label_1) => athensMaxHeight({ data: { label_1 } }).label;
  assert.equal(h('Υ=11.00m ΦΕΚ656Δ/97'), 'At most 11 m high');
  assert.equal(h('Υ=17.00m ΦΕΚ411Δ/89ΣΗΜ:Πρόσωπο=14.00m'), 'At most 17 m high');
  assert.equal(h('Υ=ΤΟΜΕΑΣ Δ2 - 15.50m ΟΡ=3+1'), 'At most 15.5 m high');
  assert.equal(h('Y=17,5m ΦΕΚ111Δ/22'), 'At most 17.5 m high');
  assert.equal(h('Υ=5 x 3.30 + c (c = 1m για κατοικία ή c = 2m για pilotis)'), 'At most 5 floors, about 17.5 to 18.5 m');
  // Metres above the sea, and a bare gazette number, are not a building's height.
  assert.match(h('ΣΗΜ:ΓΟΚ 85 και ΦΕΚ 242Δ\'/1971 απόλυτο ύψος κτιρίου <=96.781m από Μ.Σ.Θ.'), /^A special height rule/);
  assert.match(h('Υ=ΦΕΚ80Δ/69'), /^A special height rule/);
  assert.equal(h('ΛΕΥΚΟ'), 'No height given');
});

test('Athens: a building ratio is a number, or said to be none', () => {
  const r = (sd, label) => athensBuildingRatio({ data: { sd, label } });
  assert.equal(r('3.60', 'ΣΔ 3.60 -ΦΕΚ-312Δ/78').label, 'Building ratio 3.6');
  assert.match(r('3.60', '').info, /roughly 360 m²/);
  assert.equal(r('0', 'ΣΔ 0 -ΦΕΚ-312Δ/78').label, 'Building ratio 0');
  assert.match(r('0.0214', 'ΣΔ ΩΣ ΕΧΕΙ-ΦΕΚ-409Δ/24').label, /^No single ratio/);
  assert.match(r('5%', 'Σ.Δ.= 5% ΚΑΛΥΨΗ').label, /^No single ratio/);
  assert.equal(r('ΕΚΤΟΣ ΣΧΕΔΙΟΥ').label, 'Outside the town plan');
});
