// The polyline decoder (lib/polyline.js). Pairs below: the first at precision 5 is the example from
// Google's polyline documentation; the others were made by an independent encoder at each precision.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodePolyline } from '../lib/polyline.js';

const GOOGLE = [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]];
const LEUVEN = [[50.8812, 4.7157], [50.8825, 4.7189], [50.879, -0.0001]];

test('decodes at precision 5 (Google\'s own example)', () => {
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5), GOOGLE);
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), GOOGLE, 'the default is 5');
  assert.deepEqual(decodePolyline('ovpuHc`x[cG_SzTvtx[', 5), LEUVEN.map(([a, b]) => [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5]));
});

test('decodes at precision 6 and 7', () => {
  assert.deepEqual(decodePolyline('_izlhA~rlgdF_{geC~ywl@_kwzCn`{nI', 6), GOOGLE);
  assert.deepEqual(decodePolyline('_jp``Bgjy~GgpA_gEvyEnx__H', 6), LEUVEN);
  assert.deepEqual(decodePolyline('_cpi}U~fgssfA_ww}h@~lwhM_wrto@~mw}gB', 7), GOOGLE);
  assert.deepEqual(decodePolyline('_mlni]oof}xAokX_o}@njcA~}f_yA', 7), LEUVEN);
});

test('precision 7 copes with longitudes past 107 degrees', () => {
  assert.deepEqual(decodePolyline('~~z~dSosyacyA~lVotL', 7), [[-33.8688, 151.2093], [-33.87, 151.21]]);
});

test('empty, missing or cut-off input gives what is whole, never an error', () => {
  assert.deepEqual(decodePolyline('', 6), []);
  assert.deepEqual(decodePolyline(undefined, 6), []);
  assert.deepEqual(decodePolyline('_izlhA~rlgdF_{ge', 6), [GOOGLE[0]]);
});
