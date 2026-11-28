import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInfo } from '../js/wms.js';

test('HTML GetFeatureInfo tables parse without a DOM (ArcGIS style)', () => {
  const html = `<html><head><style>table{}</style></head><body><h5>0</h5><table><tr><th>OBJECTID</th><th>gridcode</th></tr>
    <tr><td>12</td><td>2</td></tr><tr><td>13</td><td>3</td></tr></table></body></html>`;
  assert.deepEqual(parseInfo(html, 'text/html'), { features: [{ OBJECTID: '12', gridcode: '2' }, { OBJECTID: '13', gridcode: '3' }] });
});

test('an empty HTML answer means no features', () => {
  const html = '<html><head><style type="text/css">th { color: red }</style></head><body></body></html>';
  assert.deepEqual(parseInfo(html, 'text/html'), { features: [] });
});

test('GeoJSON and plain text answers', () => {
  assert.deepEqual(parseInfo('{"features":[{"properties":{"a":1}}]}', 'application/json'), { features: [{ a: 1 }] });
  assert.deepEqual(parseInfo('no features were found\n', 'text/plain'), { features: [] });
});
