// ESA WorldCover: the copy kept in the repo covers the map, and class codes are read from answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync, readFileSync } from 'node:fs';
import { FILE, BOUNDS, codeFromText } from '../js/worldcover.js';
import { CITY } from '../js/config.js';

test('the land cover copy is there and covers the middle of the map', { skip: !FILE && 'this city has no CITY.worldcover copy' }, () => {
  const head = readFileSync(new URL(`../${FILE}`, import.meta.url)).subarray(0, 4);
  assert.deepEqual([...head], [0x49, 0x49, 0x2a, 0x00], 'a little-endian GeoTIFF');
  assert.ok(statSync(new URL(`../${FILE}`, import.meta.url)).size < 10e6, 'small enough for the repository');
  const [[s, w], [n, e]] = BOUNDS;
  const [lat, lon] = CITY.center;
  assert.ok(lat > s && lat < n && lon > w && lon < e);
});

test('class codes are read from any answer, but not from layer names or years', () => {
  assert.equal(codeFromText('<h3>esa-worldcover-map-10m-2021-v2_map</h3><table><tr><td>value</td><td>50</td></tr></table>'), 50);
  assert.equal(codeFromText('{"values": [40.0]}'), 40);
  assert.equal(codeFromText('<p>esa-worldcover-map-10m-2021-v2_map: no data</p>'), null);
});
