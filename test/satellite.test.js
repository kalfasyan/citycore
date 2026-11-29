// The latest-satellite-image search, with Earth Search replaced by canned answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.CITYCORE_CACHE_DIR = 'off';
const bodies = [];
const item = (id, datetime, cloud) => ({
  type: 'Feature', id, bbox: [4.4, 50.4, 5.9, 51.4],
  properties: { datetime, 'eo:cloud_cover': cloud, 'proj:code': 'EPSG:32631', 'grid:code': 'MGRS-31UFS', platform: 'sentinel-2c', 's2:product_uri': `${id}.SAFE` },
  assets: { visual: { href: 's3://sentinel-cogs/x/TCI.tif' }, thumbnail: { href: 'https://example.test/t.jpg' } },
});
const SCENES = [item('S2C_T31UFS_20261126T104401_L2A', '2026-11-26T10:47:12Z', 81.2), item('S2B_T31UFS_20261118T104401_L2A', '2026-11-18T10:47:00Z', 4.1)];
globalThis.fetch = async (url, opts = {}) => {
  const b = JSON.parse(opts.body);
  bodies.push(b);
  const max = b.query?.['eo:cloud_cover']?.lte ?? 100;
  return new Response(JSON.stringify({ features: SCENES.filter((s) => s.properties['eo:cloud_cover'] <= max).slice(0, b.limit) }), { status: 200 });
};
const { latestScene, vrestoLiteUrl } = await import('../js/satellite.js');
const now = Date.parse('2026-11-28T12:00:00Z');

test('newest scene whatever the clouds, unless a limit is set', async () => {
  const s = await latestScene(50.8798, 4.7005, { now });
  assert.equal(s.date, '2026-11-26');
  assert.equal(s.cloud, 81.2);
  assert.equal(s.epsg, 32631);
  assert.equal(s.visual, 'https://sentinel-cogs.s3.amazonaws.com/x/TCI.tif', 's3:// links become public https');
  assert.equal(bodies[0].query, undefined, 'no cloud filter by default');
  assert.deepEqual(bodies[0].intersects.coordinates, [4.7, 50.88], 'the point is rounded so nearby spots share the answer');
  const clear = await latestScene(50.8798, 4.7005, { now, maxCloud: 10 });
  assert.equal(clear.date, '2026-11-18');
  assert.deepEqual(bodies.at(-1).query, { 'eo:cloud_cover': { lte: 10 } });
});

test('Vresto Lite link opens the same scene', () => {
  const u = new URL(vrestoLiteUrl(50.88, 4.7, 14, { id: 'S2C_T31UFS_20261126T104401_L2A', date: '2026-11-26' }, null));
  assert.equal(u.searchParams.get('scene'), 'S2C_T31UFS_20261126T104401_L2A');
  assert.equal(u.searchParams.get('to'), '2026-11-26');
  assert.equal(u.searchParams.get('cloud'), '100');
});
