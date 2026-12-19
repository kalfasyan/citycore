// The saved copies of the city's OpenStreetMap layers (data/osm/<city id>/, refreshed every week) for
// questions about one spot: instant, where OpenStreetMap's public servers can take up to a minute.
// js/data.js reads the same files for the map. In Node they are read from disk, next to this package.
//
// The copies stop at the city's boundary, so a circle that reaches past it is not complete: savedPlaces()
// says so, and the caller decides what to do (lib/datasets.js asks OpenStreetMap live first).

import { readSnapshot, snapshotUrl, SNAPSHOT_MAX_DAYS } from '../js/data.js';
import { normStreet } from '../js/streets.js';
import { editDistance } from '../js/text.js';
import { insideLines } from './access.js';
import { distance, toSegment } from './geo.js';

const IN_NODE = typeof process !== 'undefined' && !!process.versions?.node && typeof window === 'undefined';
const DAY = 24 * 3600e3;
const kept = new Map();

async function readFromDisk(name) {
  try {
    const { readFile } = await import('node:fs/promises');
    const j = JSON.parse(await readFile(new URL(`../${snapshotUrl(name)}`, import.meta.url), 'utf8'));
    return Date.now() - Date.parse(j.fetched) < SNAPSHOT_MAX_DAYS * DAY && j.data != null ? j : null;
  } catch { return null; }
}

/** One saved layer, { fetched, data }, or null when there is none or it is too old. Read once. */
export async function savedLayer(name) {
  if (!kept.has(name)) {
    const j = await (IN_NODE ? readFromDisk(name) : readSnapshot(name));
    if (!j) return null; // not kept: a failed read may work next time
    kept.set(name, j);
  }
  return kept.get(name);
}

/** Is the whole circle inside the boundary, and is its centre? `lines` are the outer lines, [[lat, lon], ...]. */
export function circleInside(point, radius, lines) {
  const centre = insideLines(point.lat, point.lon, lines);
  const whole = centre && !lines.some((l) => l.some((b, i) => i > 0 && toSegment(point, l[i - 1], b) < radius));
  return { centre, whole };
}

/**
 * Places of some kinds around a point, from the saved copy: { fetched, complete, kinds: { id: [place] } },
 * each place with its distance_m. null when the copy cannot answer (missing, too old, a kind it does not
 * have, or a point outside the city). `complete` is false when the circle reaches past the boundary.
 */
export async function savedPlaces(point, radius, kinds, read = savedLayer) {
  const [places, boundary] = await Promise.all([read('places'), read('boundary')]);
  if (!places || !boundary || !kinds.every((id) => Array.isArray(places.data[id]))) return null;
  const { centre, whole } = circleInside(point, radius, boundary.data);
  if (!centre) return null;
  return {
    fetched: places.fetched,
    complete: whole,
    kinds: Object.fromEntries(kinds.map((id) => [id, places.data[id]
      .map((p) => ({ name: p.name || '', lat: p.lat, lon: p.lon, distance_m: Math.round(distance(point, p)), osm: p.osm, tags: p.tags || {} }))
      .filter((p) => p.distance_m <= radius)])),
  };
}

/** The name of the nearest street within `max` metres, from the saved street list, or null. */
export async function nearestStreet(point, max = 100, read = savedLayer) {
  const streets = await read('streets');
  let best = null; let d = max;
  for (const s of streets?.data || []) {
    // Signs inside car parks and hospitals are mapped as street names too ("-2<->-1").
    if (!/\p{L}{2}/u.test(s.name) || /[<>]/.test(s.name)) continue;
    for (const l of s.lines || []) {
      for (let i = 1; i < l.length; i++) {
        const x = toSegment(point, l[i - 1], l[i]);
        if (x < d) { d = x; best = s.name; }
      }
    }
  }
  return best;
}

/**
 * Streets whose name is nearly what was written ("Wauterstraat" for "Wautersstraat"), closest first:
 * [{ name, area, lat, lon, number, off }], `off` the letters that differ. At most one letter in five may.
 */
export async function similarStreets(text, n = 3, read = savedLayer) {
  const number = /(?:^|\s)(\d+[a-z]?)(?=\s|,|$)/i.exec(String(text))?.[1] || '';
  const tight = (v) => normStreet(v).replace(/ /g, '');
  const q = tight(String(text).split(',')[0].replace(/(^|\s)\d+[a-z]?(?=\s|$)/gi, ' '));
  if (q.length < 5) return [];
  const most = Math.floor(q.length / 5);
  const out = [];
  for (const s of (await read('streets'))?.data || []) {
    const off = Math.min(...[s.name, ...(s.alt || [])].map(tight).filter((k) => Math.abs(k.length - q.length) <= most).map((k) => editDistance(q, k)));
    if (off <= most) out.push({ name: s.name, area: s.area || '', lat: s.lat, lon: s.lon, number, off });
  }
  return out.sort((a, b) => a.off - b.off || a.name.localeCompare(b.name)).slice(0, n);
}
