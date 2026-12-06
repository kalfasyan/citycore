import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWgs84, fromWgs84, normalizePoint, crsCode } from '../lib/coords.js';
import { CITY } from '../js/config.js';

// Reference values from proj4 2.12 with the EPSG:31370 / EPSG:3812 definitions (towgs84 for BD72).
const REF = [
  { lat: 50.8798, lon: 4.7005, l72: [173347.05, 174434.02], l08: [673346.02, 674437.18] },
  { lat: 50.83, lon: 4.62, l72: [167700.6, 168871.96], l08: [667700.28, 668874.49] },
  { lat: 51.2, lon: 3.2, l72: [68311.31, 210645.25], l08: [568306.81, 710635.6] },
];

test('WGS84 to Lambert 72 and 2008 matches proj4 to a centimetre', () => {
  for (const r of REF) {
    const a = fromWgs84(r.lat, r.lon, 31370); const b = fromWgs84(r.lat, r.lon, 3812);
    assert.ok(Math.abs(a.x - r.l72[0]) < 0.02 && Math.abs(a.y - r.l72[1]) < 0.02, JSON.stringify(a));
    assert.ok(Math.abs(b.x - r.l08[0]) < 0.02 && Math.abs(b.y - r.l08[1]) < 0.02, JSON.stringify(b));
  }
});

test('Lambert back to WGS84 round-trips', () => {
  for (const r of REF) {
    for (const [crs, [x, y]] of [[31370, r.l72], [3812, r.l08]]) {
      const p = toWgs84(x, y, crs);
      assert.ok(Math.abs(p.lat - r.lat) < 1e-6 && Math.abs(p.lon - r.lon) < 1e-6, `${crs} ${JSON.stringify(p)}`);
    }
  }
});

test('normalizePoint accepts lat/lon or x/y with an EPSG code or (Leuven) a grid name', () => {
  const a = normalizePoint({ lat: 50.8798, lon: 4.7005 });
  const b = normalizePoint({ x: 173347.05, y: 174434.02, crs: CITY.id === 'leuven' ? 'lambert72' : 'EPSG:31370' });
  assert.ok(Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6);
  assert.equal(crsCode('EPSG:3812'), 3812);
  if (CITY.id === 'leuven') assert.deepEqual(Object.keys(a), ['lat', 'lon', 'lambert72', 'lambert2008']);
  assert.throws(() => normalizePoint({ x: 1, y: 2, crs: 4326 }), /Unknown coordinate system/);
  assert.throws(() => normalizePoint({ lat: 'x', lon: 1 }), /not a valid/);
});

test('Lambert 2008: the projection origin, a round trip, and a Statbel sector corner', () => {
  // EPSG:3812's false origin is 50°47'52.134" N, 4°21'33.177" E at (649328, 665262).
  const o = toWgs84(649328, 665262, 3812);
  assert.ok(Math.abs(o.lat - 50.797815) < 1e-6 && Math.abs(o.lon - 4.3592158) < 1e-6, JSON.stringify(o));
  for (const [la, lo] of [[50.87911, 4.70109], [51.3, 3.0], [49.6, 5.8]]) {
    const { x, y } = fromWgs84(la, lo, 3812);
    const p = toWgs84(x, y, 3812);
    assert.ok(Math.abs(la - p.lat) < 1e-6 && Math.abs(lo - p.lon) < 1e-6);
  }
  // A corner of Statbel's sector "Leuven Centrum" (sector outlines 2026) lies by the Grote Markt.
  const c = toWgs84(673526, 674482, 3812);
  assert.ok(Math.abs(c.lat - 50.879) < 0.005 && Math.abs(c.lon - 4.703) < 0.005, JSON.stringify(c));
});

test('any UTM zone or proj4 definition works; unknown codes say what is known', () => {
  const p = toWgs84(600000, 5600000, 32631); // UTM 31N, central Belgium
  assert.ok(Math.abs(p.lat - 50.5434) < 1e-3 && Math.abs(p.lon - 4.4113) < 1e-3, JSON.stringify(p));
  const q = fromWgs84(p.lat, p.lon, '+proj=utm +zone=31 +datum=WGS84 +units=m +no_defs');
  assert.ok(Math.abs(q.x - 600000) < 0.1 && Math.abs(q.y - 5600000) < 0.1, JSON.stringify(q));
  assert.throws(() => crsCode(99999), /Unknown coordinate system "99999".*proj4 definition/);
});

test('toWgs84 can keep every digit, for callers that round once themselves', () => {
  const r = toWgs84(673526.3, 674482.7, 3812);
  const e = toWgs84(673526.3, 674482.7, 3812, { round: false });
  assert.ok(Math.abs(r.lat - e.lat) <= 5e-7 && Math.abs(r.lon - e.lon) <= 5e-7);
  assert.notEqual(String(e.lat).split('.')[1].length, 6);
});
