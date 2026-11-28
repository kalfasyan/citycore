// ESA WorldCover helpers: which AWS file holds a point, and reading the class out of an answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cogUrl, cogUrls, codeFromText } from '../js/worldcover.js';

test('Leuven is in the N48E003 file; the north of the map is in N51E003', () => {
  assert.match(cogUrl(50.8798, 4.7005), /\/v200\/2021\/map\/ESA_WorldCover_10m_2021_v200_N48E003_Map\.tif$/);
  assert.deepEqual(cogUrls([[50.6, 4.2], [51.15, 5.2]]).map((u) => u.match(/_(N\d+E\d+)_/)[1]), ['N48E003', 'N51E003']);
});

test('class codes are read from any answer, but not from layer names or years', () => {
  assert.equal(codeFromText('<h3>esa-worldcover-map-10m-2021-v2_map</h3><table><tr><td>value</td><td>50</td></tr></table>'), 50);
  assert.equal(codeFromText('{"values": [40.0]}'), 40);
  assert.equal(codeFromText('<p>esa-worldcover-map-10m-2021-v2_map: no data</p>'), null);
});
