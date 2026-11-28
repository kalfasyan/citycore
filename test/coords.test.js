import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWgs84, fromWgs84, normalizePoint, crsCode } from '../lib/coords.js';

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

test('normalizePoint accepts lat/lon or x/y with aliases', () => {
  const a = normalizePoint({ lat: 50.8798, lon: 4.7005 });
  const b = normalizePoint({ x: 173347.05, y: 174434.02, crs: 'lambert72' });
  assert.ok(Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6);
  assert.equal(crsCode('EPSG:3812'), 3812);
  assert.throws(() => normalizePoint({ x: 1, y: 2, crs: 4326 }), /Unknown coordinate system/);
  assert.throws(() => normalizePoint({ lat: 'x', lon: 1 }), /not a valid/);
});
