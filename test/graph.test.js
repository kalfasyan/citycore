// The street graph (lib/graph.js): building it from OpenStreetMap ways, snapping, distances, paths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, Graph, wayFlags, bikeOneway, allows, FOOT, BIKE, QUIET, BUSY, NO_WHEEL } from '../lib/graph.js';
import { walkshed } from '../lib/walkshed.js';

// A 4 x 4 grid of streets about 111 m apart (0.001 degrees of latitude), plus a few special ways.
const LAT0 = 50.87; const LON0 = 4.70; const DLON = 0.0015; // 0.0015 deg of longitude here is about 105 m
const nid = (i, j) => 1000 + i * 10 + j;
function grid(size = 4) {
  const els = [];
  const ks = [...Array(size).keys()];
  for (const i of ks) for (const j of ks) els.push({ type: 'node', id: nid(i, j), lat: LAT0 + i * 0.001, lon: LON0 + j * DLON });
  let w = 1;
  for (const i of ks) els.push({ type: 'way', id: w++, nodes: ks.map((j) => nid(i, j)), tags: { highway: 'residential' } });
  for (const j of ks) els.push({ type: 'way', id: w++, nodes: ks.map((i) => nid(i, j)), tags: { highway: 'residential' } });
  return els;
}
const near = (a, b, tol = 3) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('who may use a way', () => {
  assert.equal(wayFlags({ highway: 'footway' }), FOOT | QUIET);
  assert.equal(wayFlags({ highway: 'footway', bicycle: 'yes' }), FOOT | BIKE | QUIET);
  assert.equal(wayFlags({ highway: 'cycleway' }), FOOT | BIKE | QUIET);
  assert.equal(wayFlags({ highway: 'primary' }), FOOT | BIKE | BUSY);
  assert.equal(wayFlags({ highway: 'trunk' }), 0, 'trunk roads: no walking or cycling unless tagged');
  assert.equal(wayFlags({ highway: 'service', access: 'private' }), 0);
  assert.equal(wayFlags({ highway: 'service', access: 'private', foot: 'yes' }), FOOT);
  assert.equal(wayFlags({ highway: 'motorway' }), 0);
  assert.equal(wayFlags({ highway: 'pedestrian', area: 'yes' }), 0);
  assert.equal(bikeOneway({ oneway: 'yes' }), 1);
  assert.equal(bikeOneway({ oneway: 'yes', 'oneway:bicycle': 'no' }), 0);
  assert.equal(bikeOneway({ oneway: 'yes', cycleway: 'opposite_lane' }), 0);
  assert.equal(bikeOneway({ oneway: '-1' }), -1);
  assert.equal(bikeOneway({ junction: 'roundabout' }), 1);
});

test('only crossings and ends become junctions; the shape in between is kept', () => {
  const els = [
    { type: 'node', id: 1, lat: 50.87, lon: 4.70 }, { type: 'node', id: 2, lat: 50.871, lon: 4.70 }, { type: 'node', id: 3, lat: 50.872, lon: 4.70 },
    { type: 'way', id: 9, nodes: [1, 2, 3], tags: { highway: 'path' } },
  ];
  const j = buildGraph(els, { minEdges: 1 });
  assert.equal(j.nodes.length / 2, 2);
  assert.equal(j.edges.length / 4, 1);
  const g = new Graph(j);
  near(g.len[0], 222);
  assert.deepEqual(g.geom(0)[1], [50.871, 4.7]);
});

test('small islands are left out', () => {
  const els = [...grid(), { type: 'node', id: 1, lat: 50.80, lon: 4.60 }, { type: 'node', id: 2, lat: 50.801, lon: 4.60 }, { type: 'way', id: 99, nodes: [1, 2], tags: { highway: 'footway' } }];
  const g = new Graph(buildGraph(els, { minEdges: 5 }));
  assert.equal(g.n, 16);
  assert.equal(g.snap(50.8005, 4.60, 'walk'), null);
});

test('snapping skips a bike island boxed in by footways', () => {
  // A residential street joined to the grid only by footways: part of the graph (people walk there),
  // but by bike it reaches nothing, so a bike snap must not stop on it.
  // On a 6 x 6 grid, so the island is well under a tenth of the network.
  const els = [...grid(6),
    { type: 'node', id: 1, lat: LAT0 + 0.0015, lon: LON0 + 6 * DLON }, { type: 'node', id: 2, lat: LAT0 + 0.0015, lon: LON0 + 7 * DLON },
    { type: 'way', id: 97, nodes: [nid(1, 5), 1], tags: { highway: 'footway' } },
    { type: 'way', id: 98, nodes: [1, 2], tags: { highway: 'residential' } }];
  const g = new Graph(buildGraph(els, { minEdges: 5 }));
  const island = [...g.ea].findIndex((a, e) => g.flags[e] & BIKE && Math.abs(g.lat[a] - (LAT0 + 0.0015)) < 1e-6 && Math.abs(g.lat[g.eb[e]] - (LAT0 + 0.0015)) < 1e-6);
  assert.ok(island >= 0, 'the island street is in the graph');
  assert.equal(g.mainEdges('bike')[island], 0, 'not on the main bike network');
  assert.equal(g.mainEdges('walk')[island], 1, 'but walkers reach it');
  const here = [LAT0 + 0.0015, LON0 + 6.5 * DLON];
  assert.equal(g.snap(...here, 'walk').e, island, 'walking snaps onto it');
  const bike = g.snap(...here, 'bike', 500);
  assert.notEqual(bike.e, island, 'by bike: the nearest street that leads somewhere');
  const to = g.snap(LAT0, LON0, 'bike');
  assert.ok(Number.isFinite(g.reach(g.fromPoint(bike, 'bike'), to)), 'and from there the grid is reachable');
});

test('snapping skips a bike one-way into streets with no way out', () => {
  // A one-way street off the grid that ends in a short loop of footways: by bike you get in but not out.
  const els = [...grid(),
    { type: 'node', id: 1, lat: LAT0 + 0.0015, lon: LON0 + 4 * DLON }, { type: 'node', id: 2, lat: LAT0 + 0.0015, lon: LON0 + 5 * DLON },
    { type: 'way', id: 96, nodes: [nid(1, 3), 1], tags: { highway: 'residential', oneway: 'yes' } },
    { type: 'way', id: 97, nodes: [1, 2], tags: { highway: 'residential', oneway: 'yes' } },
    { type: 'way', id: 98, nodes: [2, nid(2, 3)], tags: { highway: 'footway' } }];
  const g = new Graph(buildGraph(els, { minEdges: 5 }));
  const trap = [...g.ea].findIndex((a, e) => Math.abs(g.lat[a] - (LAT0 + 0.0015)) < 1e-6 && Math.abs(g.lat[g.eb[e]] - (LAT0 + 0.0015)) < 1e-6);
  assert.equal(g.mainEdges('bike')[trap], 0, 'a dead end by bike');
  assert.equal(g.mainEdges('walk')[trap], 1, 'fine on foot');
  assert.notEqual(g.snap(LAT0 + 0.0015, LON0 + 4.5 * DLON, 'bike', 500).e, trap);
});

test('snap, walking distance along the grid, and the path', () => {
  const g = new Graph(buildGraph(grid(), { minEdges: 1 }));
  // Start halfway along the bottom street between columns 0 and 1, 10 m off it.
  const from = g.snap(LAT0 - 0.00009, LON0 + DLON / 2, 'walk');
  near(from.d, 10, 1);
  const to = g.snap(LAT0 + 0.002, LON0 + 2 * DLON, 'walk'); // the crossing at row 2, column 2
  near(to.d, 0, 1);
  const tree = g.fromPoint(from, 'walk');
  const d = g.reach(tree, to);
  // Half a block east (about 52 m) + one block east (105) + two blocks north (222) + 10 m to the street.
  near(d, 52.5 + 105 + 222 + 10, 4);
  const line = g.path(tree, to);
  assert.deepEqual(line[0], [from.lat, from.lon]);
  assert.deepEqual(line.at(-1), [to.lat, to.lon]);
  let len = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1]; const [c, e] = line[i];
    len += Math.hypot((e - b) * 111320 * Math.cos(a * Math.PI / 180), (c - a) * 110540);
  }
  near(len, d - from.d - to.d, 4);
});

test('bike one-ways count for cyclists, not for walkers', () => {
  const els = grid();
  // Make the bottom street one-way eastwards for everyone, bikes included.
  els.find((e) => e.type === 'way' && e.id === 1).tags = { highway: 'residential', oneway: 'yes' };
  const g = new Graph(buildGraph(els, { minEdges: 1 }));
  const east = g.snap(LAT0, LON0 + 3 * DLON, 'bike');
  const west = g.snap(LAT0, LON0, 'bike');
  const walk = g.reach(g.fromPoint(g.snap(LAT0, LON0 + 3 * DLON, 'walk'), 'walk'), g.snap(LAT0, LON0, 'walk'));
  const bike = g.reach(g.fromPoint(east, 'bike'), west);
  near(walk, 315, 4);
  near(bike, 315 + 2 * 111, 6); // round the block: up, along the next street, down
});

test('steps stop wheelchairs, not walkers', () => {
  assert.equal(wayFlags({ highway: 'steps' }), FOOT | QUIET | NO_WHEEL);
  assert.equal(wayFlags({ highway: 'steps', wheelchair: 'yes' }), FOOT | QUIET, 'steps with a ramp');
  assert.equal(wayFlags({ highway: 'footway', wheelchair: 'no' }), FOOT | QUIET | NO_WHEEL);
  assert.ok(allows(FOOT | QUIET | NO_WHEEL, 'walk'));
  assert.ok(!allows(FOOT | QUIET | NO_WHEEL, 'wheel'));
  assert.ok(!allows(BIKE, 'wheel'));

  // The bottom street becomes steps between columns 0 and 3: a wheelchair goes round the block.
  const els = grid();
  els.find((e) => e.type === 'way' && e.id === 1).tags = { highway: 'steps' };
  const json = buildGraph(els, { minEdges: 1 });
  const g = new Graph(json);
  assert.ok(g.knowsSteps);
  assert.ok(!new Graph({ ...json, v: 1 }).knowsSteps, 'an older saved graph does not mark steps');
  const walk = g.reach(g.fromPoint(g.snap(LAT0, LON0 + 3 * DLON, 'walk'), 'walk'), g.snap(LAT0, LON0, 'walk'));
  const start = g.snap(LAT0 + 0.0001, LON0 + 3 * DLON, 'wheel');
  assert.ok(Math.abs(start.lat - LAT0) > 0.00005, 'a wheelchair start never snaps onto the steps');
  const wheel = g.reach(g.fromPoint(g.snap(LAT0, LON0 + 3 * DLON, 'wheel'), 'wheel'), g.snap(LAT0, LON0, 'wheel'));
  near(walk, 315, 4);
  near(wheel, 315 + 2 * 111, 6);
  // The drawn reach leaves the steps out.
  const shed = walkshed(g, g.snap(LAT0 + 0.001, LON0, 'wheel'), 'wheel', 2000, 20);
  const onSteps = [];
  // A piece lies on the steps when both of its ends are on the bottom row.
  for (let k = 0; k < shed.a.length; k += 4) if (Math.abs(shed.a[k] - LAT0) < 1e-7 && Math.abs(shed.a[k + 2] - LAT0) < 1e-7) onSteps.push(k);
  assert.equal(onSteps.length, 0);
});

test('kNearest from all sources at once matches one search per cell', () => {
  const g = new Graph(buildGraph(grid(), { minEdges: 1 }));
  const sources = [[LAT0 + 0.003, LON0], [LAT0, LON0 + 3 * DLON], [LAT0 + 0.0015, LON0 + 1.5 * DLON], [LAT0 + 0.003, LON0 + 3 * DLON]]
    .map(([a, b]) => g.snap(a, b, 'walk'));
  const labels = g.kNearest(sources, 'walk', 3);
  for (const [a, b] of [[LAT0, LON0], [LAT0 + 0.0012, LON0 + 0.7 * DLON], [LAT0 + 0.003, LON0 + 2.2 * DLON]]) {
    const cell = g.snap(a, b, 'walk');
    const fast = g.cellNearest(labels, cell, 'walk');
    const tree = g.fromPoint(cell, 'walk');
    const slow = sources.map((s) => g.reach(tree, s)).sort((x, y) => x - y).slice(0, 3);
    fast.forEach((v, i) => near(v, slow[i], 1));
  }
});
