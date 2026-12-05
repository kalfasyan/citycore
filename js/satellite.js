// The latest Sentinel-2 picture of a spot, from the public Earth Search STAC catalogue (Element 84,
// on AWS Open Data). No account, key or token: the catalogue and the image files are open to anyone.
//
// The search is the one Vresto Lite uses (github.com/kalfasyan/vresto, web/stac.js), cut down to
// "the newest scene that covers this point": Sentinel-2 Level-2A, newest first, any cloud cover
// unless the caller sets maxCloud. It only runs when a visitor asks for the image.
//
// Works in the browser and in Node (lib/), through politeFetch, so it is paced and cached like
// every other source. In the browser the answer is also kept in localStorage for 3 hours.

import { politeFetch } from './net.js';
import { SITE } from './site.js';

export const STAC_URL = 'https://earth-search.aws.element84.com/v1';
export const COLLECTION = 'sentinel-2-c1-l2a';
export const VRESTO_LITE = SITE.vresto;
const KEEP = 3 * 3600e3; // Sentinel-2 passes every 2 to 3 days, so 3 hours never hides a new image for long
const DAY = 864e5;

const isoDay = (t) => new Date(t).toISOString().slice(0, 10);

function https(href) {
  if (typeof href !== 'string') return null;
  if (href.startsWith('s3://')) {
    const [bucket, ...key] = href.slice(5).split('/');
    return `https://${bucket}.s3.amazonaws.com/${key.join('/')}`;
  }
  return href.startsWith('https://') ? href : null;
}

// A STAC item as the map needs it (same shape as Vresto Lite's scenes).
export function toScene(item) {
  const p = item.properties || {};
  const a = item.assets || {};
  const visual = https(a.visual?.href);
  const epsg = p['proj:epsg'] ?? Number(String(p['proj:code'] || '').split(':')[1]);
  if (!visual || !epsg) return null;
  return {
    id: item.id,
    product: (p['s2:product_uri'] || item.id).replace(/\.SAFE$/, ''),
    datetime: p.datetime || '',
    date: (p.datetime || '').slice(0, 10),
    cloud: typeof p['eo:cloud_cover'] === 'number' ? Math.round(p['eo:cloud_cover'] * 10) / 10 : null,
    tile: String(p['grid:code'] || '').replace('MGRS-', ''),
    platform: String(p.platform || '').replace('sentinel-', 'S').toUpperCase(),
    epsg,
    bbox: item.bbox,
    visual,
    thumbnail: https(a.thumbnail?.href),
    item: `${STAC_URL}/collections/${COLLECTION}/items/${encodeURIComponent(item.id)}`,
  };
}

function cacheGet(key) {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
    if (v && Date.now() - v.t < KEEP) return v.d;
  } catch { /* storage unavailable */ }
  return undefined;
}
function cacheSet(key, d) {
  try { globalThis.localStorage?.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch { /* full or blocked */ }
}

async function search(body) {
  const post = (b) => politeFetch(`${STAC_URL}/search`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b),
  }, 20000);
  let r = await post(body);
  if (r.status >= 400 && r.status < 500 && body.sortby) {
    const { sortby, ...rest } = body; // a server that refuses sortby still answers; sort here instead
    r = await post({ ...rest, limit: 100 });
  }
  if (!r.ok) throw new Error(`Earth Search answered ${r.status}`);
  const j = await r.json();
  return (j.features || []).map(toScene).filter(Boolean).sort((a, b) => b.datetime.localeCompare(a.datetime));
}

/**
 * The newest Sentinel-2 scene whose footprint covers (lat, lon). maxCloud (0 to 100) skips scenes
 * cloudier than that; leave it out for the newest scene whatever the weather. Looks back 60 days,
 * then a year if nothing qualifies. Resolves to null when there is none.
 */
export async function latestScene(lat, lon, { maxCloud = null, now = Date.now() } = {}) {
  // Rounded to about 1 km: every point in that square gets the same scene, so the answer is shared.
  const pt = [Math.round(lon * 100) / 100, Math.round(lat * 100) / 100];
  const cloud = Number.isFinite(maxCloud) && maxCloud < 100 ? Math.max(0, maxCloud) : null;
  const key = `sat.v1.${pt.join(',')}.${cloud ?? 'any'}`;
  const hit = cacheGet(key);
  if (hit !== undefined) return hit;
  let scene = null;
  for (const days of [60, 365]) {
    const scenes = await search({
      collections: [COLLECTION],
      intersects: { type: 'Point', coordinates: pt },
      datetime: `${isoDay(now - days * DAY)}T00:00:00Z/${isoDay(now + DAY)}T00:00:00Z`,
      ...(cloud != null ? { query: { 'eo:cloud_cover': { lte: cloud } } } : {}),
      sortby: [{ field: 'properties.datetime', direction: 'desc' }],
      limit: 1,
    });
    scene = scenes[0] || null;
    if (scene) break;
  }
  cacheSet(key, scene);
  return scene;
}

// Vresto Lite opened on the same place and scene, to compare dates or download the band files.
export function vrestoLiteUrl(lat, lon, zoom, scene, maxCloud = null) {
  const q = new URLSearchParams({ ll: `${lat.toFixed(4)},${lon.toFixed(4)}`, z: String(Math.round(Math.min(zoom, 19))) });
  if (scene) {
    const d = new Date(`${scene.date}T00:00:00Z`).getTime();
    q.set('from', isoDay(d - 30 * DAY));
    q.set('to', scene.date);
    q.set('scene', scene.id);
  }
  q.set('cloud', String(Number.isFinite(maxCloud) ? maxCloud : 100));
  return `${VRESTO_LITE}?${String(q).replace(/%2C/g, ',')}`;
}
