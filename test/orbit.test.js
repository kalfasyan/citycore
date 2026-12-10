// The controls the 3D views share (js/orbit.js): the pure maths of moving, clamping and zooming.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panTarget, clampTarget, zoomDist, unitsPerPixel, PAN_LIMIT } from '../js/orbit.js';
import { perspective, lookAt, multiply, orbitEye, project } from '../lib/strata3d.js';

test('dragging moves the ground with the finger', () => {
  const k = 0.01;
  // Looking north (yaw 0): dragging right slides the scene right, so the target goes west (x down).
  const [x, z] = panTarget([0, 0], 0, 1, 100, 0, k);
  assert.ok(Math.abs(x + 1) < 1e-9 && Math.abs(z) < 1e-9);
  // Dragging down brings the scene towards you, so the target goes away from you (north, z down).
  const [x2, z2] = panTarget([0, 0], 0, Math.PI / 2, 0, 100, k);
  assert.ok(Math.abs(x2) < 1e-9 && Math.abs(z2 + 1) < 1e-9);
  // Turned a quarter round, "away from you" is another compass direction.
  const [x3, z3] = panTarget([0, 0], Math.PI / 2, Math.PI / 2, 0, 100, k);
  assert.ok(Math.abs(x3 + 1) < 1e-9 && Math.abs(z3) < 1e-9);
});

test('the point under the finger stays under it on screen', () => {
  const [w, h, fov] = [800, 600, 0.75];
  const view = (target, yaw, pitch, dist) => multiply(perspective(fov, w / h, 0.05, 60), lookAt(orbitEye([target[0], 0, target[1]], yaw, pitch, dist), [target[0], 0, target[1]]));
  for (const [yaw, pitch, dist] of [[0, 0.7, 3], [1.1, 0.4, 2], [-2, 1.2, 4]]) {
    const k = unitsPerPixel(dist, fov, h);
    const before = project(view([0, 0], yaw, pitch, dist), [0, 0, 0], w, h);
    assert.ok(Math.abs(before[0] - w / 2) < 1e-6 && Math.abs(before[1] - h / 2) < 1e-6, 'the target is the middle of the screen');
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const t = panTarget([0, 0], yaw, pitch, dx, dy, k);
      const after = project(view(t, yaw, pitch, dist), [0, 0, 0], w, h);
      // The old middle of the screen moved by about the drag (a pixel is small, so the perspective is flat).
      assert.ok(Math.abs(after[0] - w / 2 - dx) < 0.1 && Math.abs(after[1] - h / 2 - dy) < 0.1, `yaw ${yaw}, pitch ${pitch}: drag ${dx},${dy} gave ${after.map((v, i) => v - [w, h][i] / 2)}`);
    }
  }
});

test('the target stays on the sheet', () => {
  assert.deepEqual(clampTarget([0.2, -0.3]), [0.2, -0.3]);
  assert.deepEqual(clampTarget([5, -7]), [PAN_LIMIT, -PAN_LIMIT]);
  assert.deepEqual(clampTarget([1.5, 0.1], 0.5), [0.5, 0.1]);
  // Dragging a long way never leaves the sheet.
  let t = [0, 0];
  for (let i = 0; i < 200; i++) t = clampTarget(panTarget(t, 0.3, 0.6, -50, -40, 0.01));
  assert.ok(Math.abs(t[0]) <= PAN_LIMIT && Math.abs(t[1]) <= PAN_LIMIT);
  assert.ok(Math.abs(t[0]) === PAN_LIMIT || Math.abs(t[1]) === PAN_LIMIT, 'it reached the edge');
});

test('zoom stays between its limits', () => {
  assert.equal(zoomDist(5, 0.5, 2, 9), 2.5);
  assert.equal(zoomDist(5, 0.1, 2, 9), 2);
  assert.equal(zoomDist(5, 10, 2, 9), 9);
  assert.ok(unitsPerPixel(4, 0.75, 800) > unitsPerPixel(2, 0.75, 800), 'further away: more ground per pixel');
});
