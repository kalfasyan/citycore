// Heights from a city's own terrain model (lib/route-heights.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wmsPointUrl, parseWmsHeight, inBounds, alongDistances } from '../lib/route-heights.js';
import * as leuven from '../cities/leuven/city.js';
import { resolveCity } from '../lib/city-parts.js';

const { ROUTE_HEIGHTS } = resolveCity(leuven);

test('wmsPointUrl asks the pixel under the point, lat before lon (WMS 1.3.0, EPSG:4326)', () => {
  const u = new URL(wmsPointUrl({ url: 'https://example.org/wms', layer: 'DTM' }, 50.87911, 4.70109));
  const q = u.searchParams;
  assert.equal(q.get('REQUEST'), 'GetFeatureInfo');
  assert.equal(q.get('QUERY_LAYERS'), 'DTM');
  assert.equal(q.get('CRS'), 'EPSG:4326');
  assert.equal(q.get('BBOX'), '50.8791,4.70108,50.87912,4.7011');
  assert.deepEqual([q.get('I'), q.get('J'), q.get('WIDTH')], ['1', '1', '3']);
});

test('parseWmsHeight reads the answers of the Flemish terrain model, and nothing else', () => {
  // Real answers of geo.api.vlaanderen.be/DHMV/wms, checked 2026-12-07 (Grote Markt, Kessel-Lo).
  assert.equal(parseWmsHeight('@DHMVII_DTM_1m Stretched value;Pixel Value; 27.309999;27.309999;'), 27.309999);
  assert.equal(parseWmsHeight('@DHMVII_DTM_1m Stretched value;Pixel Value; 16.620001;16.620001;\n'), 16.620001);
  assert.equal(parseWmsHeight('@DHMVII_DTM_1m Stretched value;Pixel Value; NoData;NoData;'), null);
  assert.equal(parseWmsHeight('@DHMVII_DTM_1m Pixel Value; -3.4028234663852886e+38;'), null);
  assert.equal(parseWmsHeight("Results for FeatureType 'dtm':\n--------\nvalue_0 = 3.25\n"), 3.25);
  assert.equal(parseWmsHeight('<html>error</html>'), null);
  assert.equal(parseWmsHeight(''), null);
  assert.equal(parseWmsHeight(null), null);
});

test('inBounds and alongDistances', () => {
  const cfg = { bounds: [[50, 4], [51, 5]] };
  assert.equal(inBounds(cfg, [[[50.5, 4.5], [50.6, 4.6]]]), true);
  assert.equal(inBounds(cfg, [[[50.5, 4.5], [51.2, 4.6]]]), false);
  assert.equal(inBounds({}, [[[0, 0]]]), true);
  const d = alongDistances([[50.87, 4.70], [50.88, 4.70], [50.88, 4.71]]);
  assert.equal(d[0][0], 0);
  assert.ok(Math.abs(d[1][0] - 1112) < 3 && d[2][0] > d[1][0]);
});

test('Leuven declares its terrain model, inside its own area', () => {
  assert.equal(ROUTE_HEIGHTS.kind, 'wms-point');
  assert.equal(ROUTE_HEIGHTS.layer, 'DHMVII_DTM_1m');
  assert.ok(ROUTE_HEIGHTS.url.startsWith('https://geo.api.vlaanderen.be/'));
  assert.equal(inBounds(ROUTE_HEIGHTS, [[[50.87911, 4.70109]]]), true);
});
