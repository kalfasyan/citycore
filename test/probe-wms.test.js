// npm run probe-wms: reading GetCapabilities without an XML parser, and the whole script against a small
// map service run here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { covers, drawsHere, findLayers, formatsToTry, readCapabilities, zoomForScale } from '../lib/probe-wms.js';

const box = (s, w, n, e) => `<EX_GeographicBoundingBox><westBoundLongitude>${w}</westBoundLongitude><eastBoundLongitude>${e}</eastBoundLongitude><southBoundLatitude>${s}</southBoundLatitude><northBoundLatitude>${n}</northBoundLatitude></EX_GeographicBoundingBox>`;
const XML = `<?xml version="1.0"?><WMS_Capabilities version="1.3.0">
<Service><Name>WMS</Name><Title>Water &amp; floods</Title><ContactInformation><ContactPersonPrimary><ContactOrganization>Water Agency</ContactOrganization></ContactPersonPrimary></ContactInformation><Fees>none</Fees><AccessConstraints><![CDATA[CC BY 4.0]]></AccessConstraints></Service>
<Capability><Request><GetMap><Format>image/png</Format></GetMap><GetFeatureInfo><Format>text/html</Format><Format>application/json</Format></GetFeatureInfo></Request>
<Layer queryable="1"><Title>Everything</Title><CRS>EPSG:4326</CRS><CRS>EPSG:3857</CRS>${box(51.5, 3, 54, 8)}
  <!-- <Layer><Name>old</Name></Layer> -->
  <Layer><Name>w:risk</Name><Title>Flood risk</Title><Style><Name>default</Name><Title>Style</Title></Style><MaxScaleDenominator>25000</MaxScaleDenominator></Layer>
  <Layer queryable="0"><Name>w:hill</Name><Title>Flood hills</Title></Layer>
  <Layer><Title>Far away</Title>${box(0, 0, 1, 1)}<Layer><Name>w:far</Name><Title>Flood far</Title></Layer></Layer>
</Layer></Capability></WMS_Capabilities>`;

test('GetCapabilities: names, and what a layer inherits from its group', () => {
  const c = readCapabilities(XML);
  assert.deepEqual([c.title, c.publisher, c.licence], ['Water & floods', 'Water Agency', 'CC BY 4.0']);
  assert.deepEqual(c.layers.map((l) => [l.name, l.title, l.queryable]), [['w:risk', 'Flood risk', true], ['w:hill', 'Flood hills', false], ['w:far', 'Flood far', true]]);
  assert.ok(c.layers.every(drawsHere));
  assert.deepEqual(c.layers.map((l) => covers(l, [52.09, 5.12])), [true, true, false]);
  assert.deepEqual(findLayers(c, 'FLOOD', [52.09, 5.12]).map((l) => l.name), ['w:risk', 'w:hill', 'w:far'], 'over the city and clickable first');
  assert.deepEqual(formatsToTry(c), ['application/json', 'text/html']);
});

test('GetCapabilities of WMS 1.1.1, with prefixes and self-closing layers', () => {
  const c = readCapabilities('<WMT_MS_Capabilities><Capability><wms:Layer><wms:Title>T</wms:Title><SRS>EPSG:4326 EPSG:900913</SRS><LatLonBoundingBox minx="3" miny="50" maxx="8" maxy="54"/><Layer/><wms:Layer queryable="1"><wms:Name>a</wms:Name></wms:Layer></wms:Layer></Capability></WMT_MS_Capabilities>');
  assert.deepEqual(c.layers, [{ name: 'a', title: '', queryable: true, crs: ['EPSG:4326', 'EPSG:900913'], box: [[50, 3], [54, 8]], minScale: undefined, maxScale: undefined }]);
});

test('the zoom from which a layer draws (1:25 000 is zoom 15, as on Waterinfo)', () => {
  assert.equal(zoomForScale(25000), 15);
  assert.equal(zoomForScale(18899), 15);
});

// The box holds Utrecht (the template), not Leuven (the default city): the script must look at the city it was given.
test('the script tests a layer and writes the entry; a layer elsewhere is refused', async () => {
  const server = createServer((req, res) => {
    const p = new URL(req.url, 'http://x').searchParams;
    if (p.get('REQUEST') === 'GetCapabilities') { res.end(XML); return; }
    res.setHeader('access-control-allow-origin', '*');
    res.end(JSON.stringify({ features: [{ properties: { fid: 3, risk_class: 'high', empty: null } }] }));
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const url = `http://127.0.0.1:${server.address().port}/wms?SERVICE=WMS&REQUEST=GetCapabilities`;
  const script = fileURLToPath(new URL('../scripts/probe-wms.mjs', import.meta.url));
  const run = (...args) => new Promise((resolve) => { execFile(process.execPath, [script, url, '--city', '_template', ...args], (e, stdout, stderr) => resolve({ code: e?.code ?? 0, out: stdout + stderr })); });
  try {
    const list = await run('--find', 'flood');
    assert.match(list.out, /w:risk {2}"Flood risk"\n/);
    assert.match(list.out, /w:far .*not over this city/);
    const good = await run('--layer', 'w:risk', '--source', 'agency');
    assert.equal(good.code, 0, good.out);
    assert.match(good.out, /browsers may read the answers/);
    assert.match(good.out, /layer: 'w:risk', opacity: 0\.6, query: true, infoFormat: 'application\/json', fields: \['risk_class'\], minZoom: 15,/);
    assert.match(good.out, /url: 'http:\/\/127\.0\.0\.1:\d+\/wms', layer/, 'the bare address, without the pasted request');
    assert.match(good.out, /TODO\(new-city\): read it on the publisher\\'s page; the service says "CC BY 4\.0"/, 'the licence is never filled in');
    const far = await run('--layer', 'w:far');
    assert.equal(far.code, 1);
    assert.match(far.out, /Not usable here/);
    assert.equal((await run('--layer', 'nope')).code, 1);
  } finally { server.close(); }
});
