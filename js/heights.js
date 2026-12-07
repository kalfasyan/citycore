// The heights along one of My routes, from the best source there is for it, and its climb.
//
// 1. The city's own terrain model (ROUTE_HEIGHTS in its city.js), when the whole route is inside
//    it: a LiDAR model of the bare ground, one WMS GetFeatureInfo per point (lib/route-heights.js).
//    Up to 120 points for a saved route, 60 while planning; answers are kept per 5 m cell, so moving
//    one point of a route asks only the new stretch.
// 2. Otherwise, or when the city's model leaves more than a fifth of the points without an answer:
//    FOSSGIS Valhalla's /height, a worldwide model with cells of about 30 m.
//
// lib/climb.js reads the first as 'fine' and the second as 'coarse' heights (more smoothing, a rise
// counts only from 5 m), and the climb remembers its source, so the route panel can name it.
import { ROUTE_HEIGHTS, ROUTING } from './config.js';
import { politeFetch } from './net.js';
import { samplePoints, heightQuery, climbStats, routeKey } from '../lib/climb.js';
import { wmsPointUrl, parseWmsHeight, inBounds, alongDistances } from '../lib/route-heights.js';

const VALHALLA_HEIGHT = ROUTING.isochrone.replace(/isochrone$/, 'height');
let compactOk = true; // false once FOSSGIS turns down the encoded form: then plain points only
const cells = new Map(); // "lat,lon" on a 5 m grid -> height from the city's model (null: no data there)

/** Where the heights of these lines would come from: a SOURCES id ('heights' is FOSSGIS Valhalla). */
export const heightSourceFor = (lines) => (ROUTE_HEIGHTS && inBounds(ROUTE_HEIGHTS, lines) ? ROUTE_HEIGHTS.source : 'heights');
/** Who gets the route's line when heights are asked, for the note beside the button. */
export const heightServiceFor = (lines) => (heightSourceFor(lines) === 'heights' ? 'FOSSGIS' : ROUTE_HEIGHTS.service || ROUTE_HEIGHTS.source);

async function cityHeight(cfg, lat, lon) {
  const key = `${Math.round(lat * 2e4)},${Math.round(lon * 3e4)}`;
  if (cells.has(key)) return { h: cells.get(key), ok: true };
  try {
    const r = await politeFetch(wmsPointUrl(cfg, lat, lon), {}, 12000);
    if (!r.ok) return { h: null, ok: false }; // not kept: may answer next time
    const h = parseWmsHeight(await r.text());
    cells.set(key, h);
    if (cells.size > 20000) cells.delete(cells.keys().next().value);
    return { h, ok: true };
  } catch { return { h: null, ok: false }; }
}
async function fromCity(lines, max) {
  const cfg = ROUTE_HEIGHTS;
  const lists = samplePoints(lines.slice(0, 10), max).map(alongDistances);
  const total = lists.reduce((s, l) => s + l.length, 0);
  const limit = Math.max(3, total * 0.2); // more points than this without a height: use FOSSGIS instead
  let missing = 0; let asked = 0;
  const parts = [];
  for (const along of lists) {
    const hs = [];
    // In batches of 8, so a model that is down or has no data here is given up on quickly.
    for (let i = 0; i < along.length; i += 8) {
      const got = await Promise.all(along.slice(i, i + 8).map(([, lat, lon]) => cityHeight(cfg, lat, lon)));
      for (const g of got) { hs.push(g.h); asked++; if (g.h == null) missing++; }
      if (missing > limit || missing > asked / 2) throw new Error('the terrain model has no heights for much of this route');
    }
    parts.push(along.map(([d], i) => [d, hs[i]]));
  }
  if (!total) throw new Error('nothing to ask');
  return parts;
}

async function valhallaHeights(line, compact) {
  const url = `${VALHALLA_HEIGHT}?json=${encodeURIComponent(JSON.stringify(heightQuery(line, { compact })))}`;
  const r = await politeFetch(url, {}, 15000);
  if (r.ok) {
    const rh = (await r.json()).range_height;
    if (Array.isArray(rh)) return rh;
    throw new Error('no heights in the answer');
  }
  const e = new Error(`HTTP ${r.status}`);
  e.status = r.status;
  throw e;
}
async function fromValhalla(lines) {
  const parts = [];
  // Up to 200 points (about 4 kB as a polyline); the plain form is longer, so it gets 50.
  const many = samplePoints(lines.slice(0, 10), 200);
  for (let i = 0; i < many.length; i++) {
    if (compactOk) {
      try { parts.push(await valhallaHeights(many[i], true)); continue; } catch (e) {
        if (!(e.status >= 400 && e.status < 500 && e.status !== 429)) throw e;
        compactOk = false;
      }
    }
    parts.push(await valhallaHeights(samplePoints([lines[i]], 50)[0], false));
  }
  return parts;
}

/** The climb of these lines, with `source` (a SOURCES id) and `key` (lib/climb.js routeKey); null if none. */
export async function climbFor(lines, { draft = false } = {}) {
  const key = routeKey(lines);
  if (heightSourceFor(lines) !== 'heights') {
    try {
      const c = climbStats(await fromCity(lines, draft ? 60 : 120), 'fine');
      if (c) return { key, source: ROUTE_HEIGHTS.source, ...c };
    } catch { /* fall back to FOSSGIS below */ }
  }
  const c = climbStats(await fromValhalla(lines), 'coarse');
  return c ? { key, source: 'heights', ...c } : null;
}
