// Signposted routes and junction networks from OpenStreetMap route relations (js/config.js, js/data.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, routeKind, isNetworkLeg, PLACES } from '../js/config.js';
import { parseRoutes, lineLength, routesQuery } from '../js/data.js';

const way = (ref, pts) => ({ type: 'way', ref, geometry: pts.map((p) => (p == null ? null : { lat: p[0], lon: p[1] })) });

test('junction-network legs are told apart from named routes', () => {
  assert.ok(isNetworkLeg({ route: 'bicycle', network: 'rcn', 'network:type': 'node_network', ref: '23-41' }));
  assert.ok(isNetworkLeg({ route: 'hiking', network: 'rwn', ref: '12 - 7' }), 'older legs: network + ref only');
  assert.ok(!isNetworkLeg({ route: 'bicycle', network: 'rcn', ref: 'LF6', name: 'Vlaanderen Fietsroute' }));
  assert.ok(!isNetworkLeg({ route: 'bicycle', network: 'ncn', ref: '1-2', name: 'Something' }));
  assert.equal(routeKind({ route: 'bicycle', 'network:type': 'node_network' }).id, 'cycle_network');
  assert.equal(routeKind({ route: 'bicycle', name: 'Dijleroute' }).id, 'cycle_routes');
  assert.equal(routeKind({ route: 'foot', 'network:type': 'node_network' }).id, 'walk_network');
  assert.equal(routeKind({ route: 'mtb' }).id, 'mtb_routes');
  assert.equal(routeKind({ route: 'bus' }), undefined);
});

test('every ROUTES kind has a unique id, and the junction dots are gone from everyday places', () => {
  assert.equal(new Set(ROUTES.map((r) => r.id)).size, ROUTES.length);
  assert.ok(!PLACES.some((p) => p.id === 'cycle_node' || p.id === 'walk_node'));
  for (const id of ['supermarket', 'school', 'childcare', 'hospital', 'sports', 'post_office', 'townhall']) assert.ok(PLACES.some((p) => p.id === id), id);
});

test('parseRoutes: one entry per relation, ways listed twice counted once, length and junctions', () => {
  const out = parseRoutes([
    { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', name: 'Dijlewandeling', roundtrip: 'yes' },
      members: [way(10, [[50.88, 4.70], [50.89, 4.70]]), way(10, [[50.88, 4.70], [50.89, 4.70]]), way(11, [[50.89, 4.70], null, [50.90, 4.70], [50.90, 4.71]])] },
    { type: 'relation', id: 2, tags: { type: 'route', route: 'bicycle', network: 'rcn', 'network:type': 'node_network', ref: '23-41' },
      members: [way(20, [[50.88, 4.70], [50.88, 4.72]])] },
    { type: 'relation', id: 3, tags: { type: 'route', route: 'bus' }, members: [way(30, [[50.88, 4.7], [50.89, 4.7]])] },
    { type: 'node', id: 4, lat: 50.88, lon: 4.70, tags: { rcn_ref: '23' } },
    { type: 'node', id: 5, lat: 50.88, lon: 4.72, tags: { rcn_ref: '41', rwn_ref: '7' } },
  ]);
  assert.equal(out.walk_routes.length, 1);
  const walk = out.walk_routes[0];
  assert.equal(walk.lines.length, 2, 'the duplicate way is dropped; of the way cut at the box edge only the part with two or more points stays');
  assert.equal(walk.round, true);
  assert.equal(walk.km, Math.round(lineLength(walk.lines) / 100) / 10);
  assert.ok(walk.km > 1 && walk.km < 2);
  const leg = out.cycle_network[0];
  assert.deepEqual([leg.from, leg.to, leg.name], ['23', '41', '']);
  assert.equal(out.cycle_routes.length, 0);
  assert.deepEqual(out.junctions.cycle_network.map((j) => j.ref), ['23', '41']);
  assert.deepEqual(out.junctions.walk_network.map((j) => j.ref), ['7']);
});

test('the routes query asks for members with their points, and junctions with their position', () => {
  const q = routesQuery([[50.8, 4.6], [50.9, 4.8]]);
  assert.match(q, /rel\["type"="route"\]\["route"~"\^\([a-z|]+\)\$"\]\(50\.8,4\.6,50\.9,4\.8\);out body geom\(50\.8,4\.6,50\.9,4\.8\);/);
  assert.match(q, /node\["rcn_ref"\]/);
  assert.ok(!/out tags/.test(q), 'out tags leaves out members and positions');
});
