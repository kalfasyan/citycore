import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKml, parseKmlAreas, inPolygon, kmlText } from '../lib/kml.js';
import { evPoint, evWords, FEEDS, parkingZone, parkingHours } from '../cities/leuven/city.js';
import { PLACES, CITY } from '../js/config.js';

// Leuven-only checks run when the selected city is leuven (the default); other cities skip them.
const LEUVEN_ONLY = { skip: CITY.id !== 'leuven' && 'Leuven-only: run with the default city' };

// Shaped like a Google My Maps export: free text first, then the fields repeated; one placemark
// with only fields, one in a folder of planned points, one line that must be skipped.
const KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Laadpunten</name>
<Folder><name>Publieke laadpunten</name>
<Placemark><name>Bankstraat 132, Leuven</name>
<description><![CDATA[2 publieke laadpunten <br><br>naam: Bankstraat 132<br>beschrijving: 2 publieke laadpunten ]]></description>
<ExtendedData><Data name="naam"><value>Bankstraat 132</value></Data><Data name="beschrijving"><value>2 publieke laadpunten </value></Data></ExtendedData>
<Point><coordinates>
  4.685601,50.876422,0
</coordinates></Point></Placemark>
<Placemark><name>Route</name><LineString><coordinates>4.1,50.1,0 4.2,50.2,0</coordinates></LineString></Placemark>
</Folder>
<Folder><name>Semipublieke laadpunten</name>
<Placemark><name>Parking De Bond &amp; co</name>
<description><![CDATA[description: 22 semipublieke laadpunten]]></description>
<ExtendedData><Data name="description"><value>22 semipublieke laadpunten</value></Data></ExtendedData>
<Point><coordinates>4.714742,50.881546,0</coordinates></Point></Placemark>
</Folder>
<Folder><name>Binnenkort</name>
<Placemark><name>Sint-Jacobsplein 18, Leuven</name><description>4 publieke laadpunten</description>
<Point><coordinates>4.690235,50.879654,0</coordinates></Point></Placemark>
</Folder></Document></kml>`;

test('parseKml reads points, folders, fields and free text', () => {
  const pms = parseKml(KML);
  assert.equal(pms.length, 3, 'the line is skipped');
  assert.deepEqual(pms.map((p) => p.folder), ['Publieke laadpunten', 'Semipublieke laadpunten', 'Binnenkort']);
  assert.deepEqual(pms[0], { folder: 'Publieke laadpunten', name: 'Bankstraat 132, Leuven', description: '2 publieke laadpunten', data: { naam: 'Bankstraat 132', beschrijving: '2 publieke laadpunten' }, lat: 50.876422, lon: 4.685601 });
  assert.equal(pms[1].name, 'Parking De Bond & co');
  assert.equal(pms[1].description, '', 'only fields, no free text');
  assert.equal(pms[1].data.description, '22 semipublieke laadpunten');
  assert.equal(kmlText('a &lt;b&gt; &#233;<br/>c'), 'a <b> é\nc');
});

test('Leuven charging points become plain-English map points', () => {
  assert.equal(evWords('5 publieke laadpunten en 1 Cambio laadpunt'), '5 public charging points and 1 Cambio charging point');
  assert.equal(evWords('2 publieke,laadpalen'), '2 public charging points');
  assert.equal(evWords('4 publieke laadpunten , 2 cambio laadpunten'), '4 public charging points, 2 Cambio charging points');
  assert.equal(evWords('1 publiek laadpunt en 1 laadpunt autodelen'), '1 public charging point and 1 car-sharing charging point');
  assert.equal(evWords('16 semipublieke laadpunten (14 normaal - 2 ultrasnel)'), '16 semi-public charging points (14 normal - 2 ultra-fast)');
  assert.equal(evWords('2 semiplublieke laadpunten'), '2 semi-public charging points');
  const [pub, semi, planned] = parseKml(KML).map((p) => ({ ...p, description: p.description || p.data.description || '' })).map(evPoint);
  assert.equal(pub.tags.chargers, '2 public charging points');
  assert.match(pub.tags.access, /^public/);
  assert.match(semi.tags.access, /^semi-public/);
  assert.equal(planned, null, 'planned points are left out');
});

test('the charging kind uses the saved city map, not OpenStreetMap', LEUVEN_ONLY, () => {
  const kind = PLACES.find((p) => p.id === 'charging');
  assert.equal(kind.source, 'leuven_ev');
  const EV_CHARGERS = kind.points;
  assert.ok(EV_CHARGERS.length > 200, `${EV_CHARGERS.length} points`);
  for (const p of EV_CHARGERS) {
    assert.ok(p.name && p.lat > 50.8 && p.lat < 50.95 && p.lon > 4.6 && p.lon < 4.8, `${p.name} at ${p.lat},${p.lon}`);
    assert.doesNotMatch(p.tags.chargers || '', /laad|publiek/i, `untranslated: ${p.tags.chargers}`);
  }
  assert.deepEqual(FEEDS.map((f) => [f.id, f.kind]), [['charging', 'kml'], ['parking-zones', 'kml-areas']]);
});

// Shaped like the city's parking zone map (Google My Maps export, 2026-12-01): areas as a
// MultiGeometry of polygons, one with a hole, fields for the zone and its hours; a point to skip.
const AREAS_KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Parkeerzones</name>
<Folder><name>Betalende zone</name>
<Placemark><name>Betalend parkeren (tussen 9 en 21 uur)</name>
<description><![CDATA[Zone: Betalende Zone<br>Tariefcode: LEU1<br>Tijdsvenst: ma-za: 9-21u]]></description>
<ExtendedData><Data name="Zone"><value>Betalende Zone</value></Data><Data name="Tariefcode"><value>LEU1</value></Data><Data name="Tijdsvenst"><value>ma-za: 9-21u</value></Data></ExtendedData>
<MultiGeometry>
<Polygon><outerBoundaryIs><LinearRing><tessellate>1</tessellate><coordinates>
  4.70,50.87,0 4.72,50.87,0 4.72,50.89,0 4.70,50.89,0 4.70,50.87,0
</coordinates></LinearRing></outerBoundaryIs>
<innerBoundaryIs><LinearRing><coordinates>4.705,50.875,0 4.715,50.875,0 4.715,50.885,0 4.705,50.885,0 4.705,50.875,0</coordinates></LinearRing></innerBoundaryIs></Polygon>
<Polygon><outerBoundaryIs><LinearRing><coordinates>4.60,50.80,0 4.61,50.80,0 4.61,50.81,0 4.60,50.80,0</coordinates></LinearRing></outerBoundaryIs></Polygon>
</MultiGeometry></Placemark>
<Placemark><name>Blauwe zone - max. 10 uur (tussen 7 en 19 uur)</name>
<ExtendedData><Data name="Zone"><value>Blauwe zone</value></Data><Data name="Tariefcode"><value>10 uur</value></Data><Data name="Tijdsvenst"><value>ma-za: 7-19u</value></Data></ExtendedData>
<Polygon><outerBoundaryIs><LinearRing><coordinates>4.75,50.86,0 4.76,50.86,0 4.76,50.87,0 4.75,50.86,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
<Placemark><name>Automaat</name><Point><coordinates>4.70,50.88,0</coordinates></Point></Placemark>
</Folder>
<Folder><name>Parkeervrije zone</name>
<Placemark><name>Parkeervrije zone</name>
<Polygon><outerBoundaryIs><LinearRing><coordinates>4.706,50.876,0 4.714,50.876,0 4.714,50.884,0 4.706,50.876,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
</Folder></Document></kml>`;

test('parseKmlAreas reads polygons, holes, fields and folders; points are skipped', () => {
  const areas = parseKmlAreas(AREAS_KML);
  assert.deepEqual(areas.map((a) => [a.folder, a.polygons.length]), [['Betalende zone', 2], ['Betalende zone', 1], ['Parkeervrije zone', 1]]);
  const [paid] = areas;
  assert.deepEqual(paid.data, { Zone: 'Betalende Zone', Tariefcode: 'LEU1', Tijdsvenst: 'ma-za: 9-21u' });
  assert.equal(paid.description, '', 'the description only repeats the fields');
  assert.equal(paid.polygons[0].length, 2, 'outer ring and one hole');
  assert.deepEqual(paid.polygons[0][0][0], [50.87, 4.7], 'latitude first');
  assert.equal(parseKml(AREAS_KML).length, 1, 'parseKml still reads only the point');
});

test('inPolygon respects holes', () => {
  const [poly] = parseKmlAreas(AREAS_KML)[0].polygons;
  assert.equal(inPolygon(50.872, 4.71, poly), true, 'in the ring');
  assert.equal(inPolygon(50.88, 4.71, poly), false, 'in the hole');
  assert.equal(inPolygon(50.88, 4.73, poly), false, 'outside');
});

test('Leuven parking zones become plain-English areas', () => {
  const [paid, disc, none] = parseKmlAreas(AREAS_KML).map(parkingZone);
  assert.equal(paid.key, 'LEU1');
  assert.equal(paid.label, 'Paid parking (zone LEU1)');
  assert.match(paid.info, /^Pay Monday to Saturday, 9:00 to 21:00\. /);
  assert.equal(disc.key, 'disc10', 'a blue zone filed under the paid folder is still a blue zone');
  assert.match(disc.info, /Monday to Saturday, 7:00 to 19:00/);
  assert.equal(none.key, 'none');
  // Every name on the city's map as read on 2026-12-01.
  const keys = ['Betalend parkeren (tussen 9 en 19 uur)', 'Blauwe zone - max. 4 uur (tussen 9 en 18 uur)', 'Blauwe zone - max. 2 uur (tussen 9 en 18 uur)',
    'Parkeerkaart voor bewoners, autodelen en zorgverstrekkers'].map((name) => parkingZone({ name, data: {}, polygons: [] }).key);
  assert.deepEqual(keys, ['LEU3', 'disc4', 'disc2', 'permit']);
  assert.equal(parkingHours({ name: 'Blauwe zone - max. 2 uur (tussen 9 en 18 uur)', data: {} }), '9:00 to 18:00');
  for (const z of [paid, disc, none]) assert.doesNotMatch(`${z.label} ${z.info}`, /uur|betalend|blauwe|tussen/i, 'no Dutch left');
});
