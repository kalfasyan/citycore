// Sewage treatment areas from VMM's OGC API: converter, area/plant join, blank names, the reading.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toTreatmentAreas, requestUrls, bboxOf, colourIndexes, interiorPoint, centroid, whereIs, distanceText, readingHtml, plantName, loadTreatmentAreas, PALETTE, darker } from '../lib/treatment-areas.js';
import { inPolygon } from '../lib/kml.js';
import { esc } from '../js/dom.js';

const areasJson = JSON.parse(readFileSync(new URL('./fixtures/zuivergeb.json', import.meta.url)));
const plantsJson = JSON.parse(readFileSync(new URL('./fixtures/rioolinsta-wzin.json', import.meta.url)));
const en = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url)));
const t = (k, v = {}) => (en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (n in v ? v[n] : m));

test('the requests: areas by box, plants by box with the CQL2 filter, as the service answered on 2026-12-10', () => {
  const u = requestUrls([[50.82, 4.59], [50.95, 4.81]]);
  assert.equal(u.areas, 'https://geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections/Zuivergeb/items?f=json&limit=50&bbox=4.59,50.82,4.81,50.95');
  assert.match(u.plants, /\/Rioolinsta\/items\?f=json&limit=100&bbox=4\.49,50\.72,4\.91,51\.05&filter-lang=cql2-text&filter=TYPEINSTAL%3D'wzIn'$/);
  assert.equal(bboxOf([[1, 2], [3, 4]]), '2,1,4,3');
});

test('areas become the app\'s area format, [lat, lon], with a name and colours', () => {
  const areas = toTreatmentAreas(areasJson, plantsJson);
  assert.equal(areas.length, 4);
  const leuven = areas.find((a) => a.label === 'Leuven');
  assert.equal(leuven.code, 89);
  assert.match(leuven.color, /^#[0-9a-f]{6}$/);
  assert.match(leuven.stroke, /^#[0-9a-f]{6}$/);
  assert.notEqual(leuven.stroke, leuven.color);
  assert.ok(leuven.polygons.some((p) => inPolygon(50.88, 4.70, p)), 'Leuven centre is inside');
  assert.ok(!leuven.polygons.some((p) => inPolygon(50.88, 4.70, p) && false));
  const hole = leuven.polygons.some((p) => inPolygon(50.9, 4.66, p));
  assert.equal(hole, false, 'a point in the hole is outside');
  assert.ok(leuven.polygons.some((p) => inPolygon(50.88, 4.70, p)));
});

test('plants join their area by CODEZVG; one area can have two', () => {
  const areas = toTreatmentAreas(areasJson, plantsJson);
  assert.deepEqual(areas.find((a) => a.code === 89).points.map((p) => p.name), ['RWZI Leuven']);
  assert.deepEqual(areas.find((a) => a.code === 233).points.map((p) => p.name), ['RWZI Bierbeek', 'RWZI Bierbeek - Kleinbeek']);
  assert.equal(areas.find((a) => a.code === 89).points[0].operator, 'AQUAFIN nv');
  const [lat, lon] = [areas.find((a) => a.code === 89).points[0].lat, areas.find((a) => a.code === 89).points[0].lon];
  assert.ok(lat > 50.9 && lat < 50.93 && lon > 4.7 && lon < 4.75, 'the plant sits at the middle of its site');
});

test('a plant with no area here is left out; a blank name (a single space) is no name', () => {
  const areas = toTreatmentAreas(areasJson, plantsJson);
  assert.equal(areas.flatMap((a) => a.points).length, 4, 'the plant of area 999 is not drawn');
  const blank = areas.find((a) => a.code === 120).points[0];
  assert.equal(blank.name, null);
  assert.equal(blank.operator, 'FLUVIUS');
  assert.equal(plantName(blank, t), 'Treatment plant (FLUVIUS)');
  assert.equal(plantName({ name: null, operator: null }, t), 'Treatment plant');
  assert.equal(plantName({ name: 'RWZI Leuven', operator: 'X' }, t), 'RWZI Leuven');
});

test('overlapping neighbours get different colours (greedy, largest first)', () => {
  const boxes = [[0, 0, 10, 10], [5, 5, 15, 15], [12, 12, 20, 20], [30, 30, 31, 31]];
  const c = colourIndexes(boxes);
  assert.notEqual(c[0], c[1]);
  assert.notEqual(c[1], c[2]);
  const areas = toTreatmentAreas(areasJson, plantsJson);
  const leuven = areas.find((a) => a.code === 89);
  for (const a of areas.filter((x) => x !== leuven)) assert.notEqual(a.color, leuven.color, `${a.label} differs from Leuven`);
  assert.ok(PALETTE.includes(leuven.color));
  assert.equal(darker('#ffffff', 0.5), '#808080');
});

test('the label point lies inside the area, also for a ring with a hole or a bent shape', () => {
  const areas = toTreatmentAreas(areasJson, plantsJson);
  for (const a of areas) assert.ok(a.polygons.some((p) => inPolygon(a.at[0], a.at[1], p)), `${a.label} label inside`);
  const U = [[[0, 0], [10, 0], [10, 10], [8, 10], [8, 2], [2, 2], [2, 10], [0, 10], [0, 0]]];
  const at = interiorPoint([U]);
  assert.ok(inPolygon(at[0], at[1], U));
  assert.deepEqual(centroid([[0, 0], [0, 2], [2, 2], [2, 0], [0, 0]]), [1, 1]);
});

test('the distance and the compass word', () => {
  const spot = [50.88, 4.70];
  const ne = whereIs(spot, [50.9, 4.73]);
  assert.equal(ne.dir, 'NE');
  assert.ok(ne.metres > 2500 && ne.metres < 3500);
  assert.equal(whereIs(spot, [50.8, 4.7]).dir, 'S');
  assert.equal(whereIs(spot, [50.88, 4.6]).dir, 'W');
  assert.equal(distanceText(4123), '4.1 km');
  assert.equal(distanceText(846), '850 m');
  assert.equal(distanceText(4123, (n, d) => n.toFixed(d).replace('.', ',')), '4,1 km');
});

test('the reading names the plant, its operator, the distance and the direction', () => {
  const areas = toTreatmentAreas(areasJson, plantsJson);
  const leuven = areas.find((a) => a.code === 89);
  const p = leuven.points[0];
  // A spot about 4 km south-west of the plant.
  const spot = [p.lat - 0.026, p.lon - 0.04];
  const html = readingHtml(leuven, spot, { t, esc });
  assert.match(html, /Sewage from here is cleaned at <b>RWZI Leuven<\/b> \(AQUAFIN nv\), \d\.\d km north-east\./);
  const two = readingHtml(areas.find((a) => a.code === 233), spot, { t, esc });
  assert.match(two, /RWZI Bierbeek<\/b>/);
  assert.match(two, /RWZI Bierbeek - Kleinbeek<\/b>/);
  const blank = readingHtml(areas.find((a) => a.code === 120), spot, { t, esc });
  assert.match(blank, /<b>Treatment plant \(FLUVIUS\)<\/b>, /);
  assert.ok(!/\(FLUVIUS\)<\/b> \(/.test(blank), 'the operator is not said twice');
  const none = readingHtml({ label: 'Tienen', points: [] }, spot, { t, esc });
  assert.match(none, /Tienen/);
  assert.match(readingHtml({ label: 'A<b>', points: [{ lat: 1, lon: 1, name: '<i>x</i>', operator: null }] }, [1, 1.01], { t, esc }), /&lt;i&gt;x&lt;\/i&gt;/);
});

test('loading: two requests, joined; a failed plants request still leaves the areas', async () => {
  const seen = [];
  const get = async (url) => { seen.push(url); return url.includes('Zuivergeb') ? areasJson : plantsJson; };
  const areas = await loadTreatmentAreas([[50.82, 4.59], [50.95, 4.81]], get);
  assert.equal(seen.length, 2);
  assert.equal(areas.find((a) => a.code === 89).points.length, 1);
  const half = await loadTreatmentAreas([[50.82, 4.59], [50.95, 4.81]], async (u) => { if (u.includes('Rioolinsta')) throw new Error('x'); return areasJson; });
  assert.equal(half.length, 4);
  assert.equal(half[0].points.length, 0);
  await assert.rejects(loadTreatmentAreas([[50.82, 4.59], [50.95, 4.81]], async () => { throw new Error('down'); }));
});

test('the overlay is an areas layer with the same id, drawn live', async () => {
  const { OVERLAYS } = await import('../js/config.js');
  const o = OVERLAYS.find((x) => x.id === 'sewerareas');
  if (!o) return; // another city
  assert.equal(o.kind, 'areas');
  assert.equal(typeof o.loadAreas, 'function');
  assert.match(o.legend.lead, /^Each colour is the area whose sewage goes to the same treatment plant; the droplet marks the plant\.$/);
});

test('an area with a named plant leaves out the unnamed ones; with none named, the reading tells only the nearest', () => {
  const sq = (x, y) => ({ type: 'Polygon', coordinates: [[[x, y], [x + 0.01, y], [x + 0.01, y + 0.01], [x, y + 0.01], [x, y]]] });
  const areasJson = { features: [
    { properties: { CODEZVG: 1, NAAMZVG: 'A' }, geometry: sq(4.6, 50.8) },
    { properties: { CODEZVG: 2, NAAMZVG: 'B' }, geometry: sq(4.7, 50.8) },
  ] };
  const plantsJson = { features: [
    { properties: { CODEZVG: 1, NAAMINSTAL: 'RWZI A', NAAMBEHEER: 'AQUAFIN nv' }, geometry: sq(4.6, 50.8) },
    { properties: { CODEZVG: 1, NAAMINSTAL: ' ', NAAMBEHEER: 'FLUVIUS' }, geometry: sq(4.61, 50.8) },
    { properties: { CODEZVG: 2, NAAMINSTAL: ' ', NAAMBEHEER: 'FLUVIUS' }, geometry: sq(4.70, 50.8) },
    { properties: { CODEZVG: 2, NAAMINSTAL: ' ', NAAMBEHEER: 'PRIVE' }, geometry: sq(4.75, 50.8) },
  ] };
  const areas = toTreatmentAreas(areasJson, plantsJson);
  assert.deepEqual(areas.find((a) => a.code === 1).points.map((p) => p.name), ['RWZI A']);
  assert.equal(areas.find((a) => a.code === 2).points.length, 2);
  const t = (k, v) => `${k}:${JSON.stringify(v)}`;
  const esc = (s) => String(s);
  const html = readingHtml(areas.find((a) => a.code === 2), [50.805, 4.701], { t, esc });
  assert.equal((html.match(/<p>/g) || []).length, 1);
  assert.match(html, /FLUVIUS/);
});
