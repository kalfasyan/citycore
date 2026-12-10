// How hilly a route is (lib/climb.js): sampling, the /height request, climb figures, the chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { samplePoints, encode6, heightQuery, climbStats, gradeLevel, profileSvg, routeKey, MIN_STEP_M } from '../lib/climb.js';
import { distanceLatLon } from '../lib/geo.js';

// About 1.1 km due north.
const LINE = [[50.87, 4.70], [50.875, 4.70], [50.88, 4.70]];

test('samplePoints: even spacing, ends kept, never closer than the minimum step', () => {
  const [pts] = samplePoints([LINE], 200);
  assert.deepEqual(pts[0], LINE[0]);
  assert.deepEqual(pts[pts.length - 1], LINE[2]);
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distanceLatLon(pts[i - 1], pts[i]);
    assert.ok(Math.abs(d - MIN_STEP_M) < 0.5, `step ${i} is ${d} m`);
  }
});

test('samplePoints: a cap on the number of points, shared by all the lines', () => {
  const far = [[50.80, 4.70], [50.90, 4.70]]; // about 11 km
  const out = samplePoints([far, LINE], 100);
  assert.equal(out.length, 2);
  assert.ok(out[0].length + out[1].length <= 102, `${out[0].length + out[1].length} points`);
  assert.deepEqual(samplePoints([[[50, 4]]]), [], 'a line of one point has nothing to sample');
});

test('encode6: Valhalla\'s polyline format, 6 decimals', () => {
  // Google's worked example (5 decimals) gives the same characters for the same integers.
  assert.equal(encode6([[3.85, -12.02], [4.07, -12.095], [4.3252, -12.6453]]), '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  // And it decodes back to the points.
  const decode = (str) => {
    const out = []; let i = 0; let lat = 0; let lon = 0;
    while (i < str.length) {
      for (const k of [0, 1]) {
        let shift = 0; let res = 0; let b;
        do { b = str.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
        const d = res & 1 ? ~(res >> 1) : res >> 1;
        if (k === 0) lat += d; else lon += d;
      }
      out.push([lat / 1e6, lon / 1e6]);
    }
    return out;
  };
  assert.deepEqual(decode(encode6(LINE)), LINE);
  assert.equal(encode6([[0.000001, 0.000001]]), 'AA');
  assert.equal(encode6([[-0.000001, 0]]), '@?');
});

test('heightQuery: compact asks one decimal and a polyline; plain sends points', () => {
  const q = heightQuery(LINE);
  assert.equal(q.range, true);
  assert.equal(q.height_precision, 1);
  assert.equal(typeof q.encoded_polyline, 'string');
  const plain = heightQuery(LINE, { compact: false });
  assert.deepEqual(plain, { range: true, shape: LINE.map(([lat, lon]) => ({ lat, lon })) });
});

// A profile every 20 m: flat 200 m, then up 10 m over 200 m (5 %), then flat again.
const RAMP = Array.from({ length: 31 }, (_, i) => {
  const d = i * 20;
  return [d, d < 200 ? 20 : d < 400 ? 20 + (d - 200) * 0.05 : 30];
});

test('climbStats: total climb, range and the steepest stretch', () => {
  const c = climbStats(RAMP);
  assert.equal(c.metres, 600);
  assert.ok(c.ascent >= 8 && c.ascent <= 10, `ascent ${c.ascent}`);
  assert.equal(c.descent, 0);
  assert.equal(c.min, 20);
  assert.equal(c.max, 30);
  assert.ok(c.up.pct > 4 && c.up.pct <= 5.1, `steepest ${c.up.pct}`);
  assert.ok(c.up.at >= 160 && c.up.at <= 300, `starts at ${c.up.at}`);
  assert.equal(c.down.pct, 0);
});

test('climbStats: whole-metre noise on flat ground is not counted as climbing', () => {
  const noisy = Array.from({ length: 50 }, (_, i) => [i * 20, 20 + (i % 2)]);
  const c = climbStats(noisy, 'coarse');
  assert.equal(c.ascent, 0);
  assert.equal(c.descent, 0);
  assert.equal(gradeLevel(c.up.pct), 'flat');
});

test('climbStats: several lines add up; gaps are filled; mostly empty answers give null', () => {
  const back = RAMP.map(([d], i) => [d, RAMP[RAMP.length - 1 - i][1]]);
  const c = climbStats([RAMP, back]);
  assert.equal(c.metres, 1200);
  assert.ok(c.descent >= 8, `descent ${c.descent}`);
  assert.ok(c.down.at >= 600, 'the descent is placed on the second line');
  const gappy = RAMP.map(([d, h], i) => [d, i % 3 === 1 ? null : h]);
  assert.ok(climbStats(gappy), 'a few missing heights are fine');
  assert.equal(climbStats(RAMP.map(([d], i) => [d, i < 25 ? null : 20])), null);
  assert.equal(climbStats([]), null);
});

test('gradeLevel: how a cyclist feels the steepest climb', () => {
  assert.equal(gradeLevel(1), 'flat');
  assert.equal(gradeLevel(4), 'gentle');
  assert.equal(gradeLevel(7), 'some');
  assert.equal(gradeLevel(12), 'steep');
});

test('profileSvg: a chart only from numbers, coloured by gradient', () => {
  const svg = profileSvg(climbStats(RAMP).profile);
  assert.match(svg, /^<svg class="climb-svg"/);
  assert.match(svg, /stroke="#15803d"/, 'flat stretches');
  assert.match(svg, /stroke="#a16207"/, 'the 5 % ramp');
  assert.doesNotMatch(svg, /NaN/);
  assert.equal(profileSvg([[0, 1]]), '');
});

test('routeKey: changes when the line changes', () => {
  const k = routeKey([LINE]);
  assert.equal(k, routeKey([LINE.map((p) => p.slice())]));
  assert.notEqual(k, routeKey([[...LINE, [50.885, 4.70]]]));
  assert.equal(routeKey([]), '');
});

test('profileScale and heightAt: from metres to the chart and back, heights in between', async () => {
  const { profileScale, heightAt } = await import('../lib/climb.js');
  const prof = [[0, 20], [100, 30], [300, 30]];
  const sc = profileScale(prof, { width: 302, height: 100, pad: 1 });
  assert.equal(sc.x(0), 1);
  assert.equal(sc.x(300), 301);
  assert.equal(sc.metresAt(sc.x(150)), 150);
  assert.equal(sc.metresAt(-50), 0);
  assert.ok(sc.y(30) < sc.y(20), 'higher is up');
  assert.deepEqual(heightAt(prof, 50), { h: 25, pct: 10 });
  assert.deepEqual(heightAt(prof, 200), { h: 30, pct: 0 });
  assert.equal(heightAt(prof, 999).h, 30);
  assert.equal(heightAt([], 5), null);
});

test('coarse heights: roofs and treetops mixed into the cells do not add up to hills', () => {
  // Flat ground at 25 m, read 4 to 8 m high over blocks of buildings about 150 m long: the error
  // FOSSGIS showed against the LiDAR model in Leuven's centre (2026-12-07).
  const city = Array.from({ length: 151 }, (_, i) => { const d = i * 20; const blk = Math.floor(d / 150) % 3; return [d, 25 + (blk === 0 ? 0 : blk === 1 ? 4 : 8)]; });
  const naive = climbStats(city, 'fine');
  const fair = climbStats(city, 'coarse');
  assert.ok(naive.ascent >= 40, `read as fine data, the blocks add up to ${naive.ascent} m`);
  // Coarse settings take out a good part of it, but a regular 8 m swing looks like real terrain, so
  // some stays: the real fix is a better model (a city's LiDAR terrain model, js/heights.js).
  assert.ok(fair.ascent < naive.ascent * 0.75, `read as coarse data: ${fair.ascent} m`);
  assert.equal(fair.over, 200);
  assert.equal(fair.quality, 'coarse');
  assert.equal(fair.v, 2);
});

test('fine heights: a real 1.5 m rise counts, and steepness is over 100 m', () => {
  const rise = Array.from({ length: 31 }, (_, i) => [i * 20, i < 15 ? 20 : 21.5]);
  const c = climbStats(rise, 'fine');
  assert.ok(c.ascent >= 1 && c.ascent <= 2, `ascent ${c.ascent}`);
  assert.equal(c.over, 100);
});

test('the chart never stretches a small difference to its full height', async () => {
  const { profileScale } = await import('../lib/climb.js');
  const flat10k = [[0, 20], [5000, 26], [10000, 21]];
  const sc = profileScale(flat10k, { width: 600, height: 150, pad: 4 });
  assert.ok(sc.hi - sc.lo >= 60, `range ${sc.hi - sc.lo} m for a 10 km route`);
  const hilly = [[0, 20], [2000, 120]];
  const sh = profileScale(hilly);
  assert.equal(sh.hi - sh.lo, 100, 'a real hill keeps its own range');
});
