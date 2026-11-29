import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKml, kmlText } from '../lib/kml.js';
import { evPoint, evWords, FEEDS } from '../cities/leuven/city.js';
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
  assert.deepEqual(FEEDS.map((f) => [f.id, f.kind]), [['charging', 'kml']]);
});
