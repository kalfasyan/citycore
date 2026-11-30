// Reading and writing route files (lib/tracks.js): GPX, KML, GeoJSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTracks, toGpx, toGeoJson, simplify, trackFormat, fileNameFor, TrackError, MAX_POINTS } from '../lib/tracks.js';

const GPX = `<?xml version="1.0"?>
<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>Saturday ride</name></metadata>
  <wpt lat="50.1" lon="4.1"><name>Start</name></wpt>
  <trk><name>Along the Dijle &amp; back</name>
    <trkseg><trkpt lat="50.87" lon="4.70"><ele>20</ele></trkpt><trkpt lat="50.88" lon="4.70"/><trkpt lat='50.89' lon='4.71'></trkpt></trkseg>
    <trkseg><trkpt lat="50.90" lon="4.72"/><trkpt lat="50.91" lon="4.72"/></trkseg>
  </trk>
  <rte><rtept lat="50.8" lon="4.6"/><rtept lat="50.81" lon="4.61"/></rte>
</gpx>`;

test('GPX: tracks with their segments, and routes; waypoints are ignored', () => {
  const r = parseTracks(GPX, 'ride.gpx');
  assert.equal(r.length, 2);
  assert.equal(r[0].name, 'Along the Dijle & back');
  assert.equal(r[0].lines.length, 2);
  assert.deepEqual(r[0].lines[1], [[50.9, 4.72], [50.91, 4.72]]);
  assert.equal(r[1].name, 'Saturday ride', 'a route without a name takes the file\'s');
});

test('KML: LineStrings (also in MultiGeometry) and gx:Track', () => {
  const kml = `<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document>
    <Placemark><name>Loop</name><MultiGeometry><LineString><coordinates>4.70,50.87,0 4.71,50.88,0</coordinates></LineString>
      <LineString><coordinates>4.72,50.88 4.73,50.89</coordinates></LineString></MultiGeometry></Placemark>
    <Placemark><name>Point only</name><Point><coordinates>4.7,50.8</coordinates></Point></Placemark>
    <Placemark><gx:Track><gx:coord>4.70 50.87 10</gx:coord><gx:coord>4.70 50.88 12</gx:coord></gx:Track></Placemark>
  </Document></kml>`;
  const r = parseTracks(kml, 'my_walk.kml');
  assert.deepEqual(r.map((x) => x.name), ['Loop', 'my walk']);
  assert.deepEqual(r[0].lines[0], [[50.87, 4.7], [50.88, 4.71]]);
  assert.equal(r[0].lines.length, 2);
});

test('GeoJSON: features, bare geometries, MultiLineString; polygons and points are skipped', () => {
  const fc = { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { name: 'A' }, geometry: { type: 'LineString', coordinates: [[4.7, 50.87], [4.71, 50.88]] } },
    { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: [[[4.7, 50.8], [4.7, 50.81]], [[4.8, 50.8], [4.8, 50.81]]] } },
    { type: 'Feature', properties: { name: 'P' }, geometry: { type: 'Point', coordinates: [4.7, 50.8] } },
  ] };
  const r = parseTracks(JSON.stringify(fc), 'x.geojson');
  assert.deepEqual(r.map((x) => [x.name, x.lines.length]), [['A', 1], ['x', 2]]);
  assert.equal(parseTracks(JSON.stringify({ type: 'LineString', coordinates: [[4.7, 50.87], [4.71, 50.88]] }), 'bare.json').length, 1);
});

test('bad files give a TrackError with a code the interface can explain', () => {
  const code = (f) => { try { f(); } catch (e) { assert.ok(e instanceof TrackError); return e.code; } return 'none'; };
  assert.equal(code(() => parseTracks('hello', 'notes.txt')), 'format');
  assert.equal(code(() => parseTracks('{nope', 'a.geojson')), 'format');
  assert.equal(code(() => parseTracks('<gpx><wpt lat="1" lon="2"/></gpx>', 'a.gpx')), 'empty');
  const many = Array.from({ length: MAX_POINTS + 50 }, (_, i) => `<trkpt lat="${50 + (i % 2) * 0.01}" lon="${4 + i * 0.001}"/>`).join('');
  assert.equal(code(() => parseTracks(`<gpx><trk><trkseg>${many}</trkseg></trk></gpx>`, 'big.gpx')), 'size');
});

test('format sniffing without a file name', () => {
  assert.equal(trackFormat('<?xml version="1.0"?><gpx>'), 'gpx');
  assert.equal(trackFormat('<kml xmlns="x">'), 'kml');
  assert.equal(trackFormat(' {"type":"Feature"}'), 'geojson');
  assert.equal(trackFormat('just text'), null);
});

test('simplify keeps the ends and corners, drops points on a straight line', () => {
  const straight = Array.from({ length: 11 }, (_, i) => [50.87 + i * 0.0001, 4.7]);
  assert.deepEqual(simplify(straight, 3), [straight[0], straight[10]]);
  const corner = [[50.87, 4.7], [50.871, 4.7], [50.871, 4.702]];
  assert.equal(simplify(corner, 3).length, 3);
});

test('GPX and GeoJSON out read back the same lines', () => {
  const route = { name: 'Café <run> & "co"', lines: [[[50.87, 4.7], [50.88, 4.71]], [[50.9, 4.72], [50.91, 4.73]]] };
  const back = parseTracks(toGpx(route), 'x.gpx');
  assert.equal(back[0].name, route.name);
  assert.deepEqual(back[0].lines, route.lines);
  const gj = parseTracks(JSON.stringify(toGeoJson(route)), 'x.geojson');
  assert.deepEqual(gj[0].lines, route.lines);
  assert.equal(fileNameFor('Café <run> & "co"', 'gpx'), 'Cafe-run-co.gpx');
});
