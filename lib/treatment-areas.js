// Sewage treatment areas (VMM, Rioolinventaris Vlaanderen) turned into the map's "areas": each area is
// the land whose sewage goes to the same treatment plant, and each plant is a point inside its area.
//
// The data comes from VMM's OGC API Features: the collection Zuivergeb (areas, MultiPolygons with
// NAAMZVG, CODEZVG...) and the collection Rioolinsta (installations, small Polygons) filtered with the
// CQL2 filter TYPEINSTAL='wzIn' (treatment plants). An area and its plants share CODEZVG.
//
// Pure functions only (no network, no DOM): used by the map (cities/<id>/city.js builds the overlay
// with them) and by the tests. Areas use the app's area format: { label, color, polygons } with
// polygons as [outer, ...holes] rings of [lat, lon]; the extras are `stroke`, `key` and `points`.

import { distanceLatLon } from '../js/geo.js';
import { bearing } from './route-geo.js';

/** A small categorical set: fill colour, plus a darker shade of it for the 2 px outline. */
export const PALETTE = ['#2b83ba', '#e08214', '#1b9e77', '#c2418f', '#7b5ea7', '#b8a000', '#d7301f', '#3f8f3f'];

/** A darker shade of #rrggbb (factor 0..1 of the original brightness). */
export function darker(hex, f = 0.6) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f).toString(16).padStart(2, '0'));
  return `#${ch.join('')}`;
}

/** The bbox query value "minLon,minLat,maxLon,maxLat" for city bounds [[south, west], [north, east]], padded by `pad` degrees. */
export function bboxOf(bounds, pad = 0) {
  const [[s, w], [n, e]] = bounds;
  return [w - pad, s - pad, e + pad, n + pad].map((v) => +v.toFixed(5)).join(',');
}

const ITEMS = 'https://geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections';
/** The two requests: the areas over the box, and the treatment plants (CQL2 filter TYPEINSTAL='wzIn'). */
export function requestUrls(bounds, { base = ITEMS, plantPad = 0.1 } = {}) {
  return {
    areas: `${base}/Zuivergeb/items?f=json&limit=50&bbox=${bboxOf(bounds)}`,
    // A plant can lie outside the city while its area reaches into it, so its box is a little wider.
    plants: `${base}/Rioolinsta/items?f=json&limit=100&bbox=${bboxOf(bounds, plantPad)}&filter-lang=cql2-text&filter=${encodeURIComponent("TYPEINSTAL='wzIn'")}`,
  };
}

const clean = (s) => (typeof s === 'string' && s.trim() ? s.trim() : null);

// GeoJSON [lon, lat] rings to [lat, lon] rings.
const ringLL = (r) => r.map(([lon, lat]) => [lat, lon]);
function polygonsOf(g) {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates.map(ringLL)];
  if (g.type === 'MultiPolygon') return g.coordinates.map((p) => p.map(ringLL));
  return [];
}

function boundsOfPolys(polys) {
  let s = 90, w = 180, n = -90, e = -180;
  for (const p of polys) for (const [lat, lon] of p[0]) { s = Math.min(s, lat); n = Math.max(n, lat); w = Math.min(w, lon); e = Math.max(e, lon); }
  return [s, w, n, e];
}
const overlap = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/**
 * Greedy colouring: areas whose bounding boxes overlap get different colours where the palette allows
 * (largest first, each taking the first colour its neighbours do not use, else the least used among them).
 * `boxes` is [[s, w, n, e], ...]; returns a palette index per box.
 */
export function colourIndexes(boxes, size = PALETTE.length) {
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  const order = boxes.map((_, i) => i).sort((a, b) => area(boxes[b]) - area(boxes[a]) || a - b);
  const out = new Array(boxes.length).fill(-1);
  for (const i of order) {
    const used = new Array(size).fill(0);
    boxes.forEach((b, j) => { if (j !== i && out[j] >= 0 && overlap(boxes[i], b)) used[out[j]]++; });
    out[i] = used.indexOf(Math.min(...used));
  }
  return out;
}

/** The middle of a polygon's outer ring (mean of its corners): where a plant's site is drawn. */
export function centroid(ring) {
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}

/**
 * A point inside the area, for its label: of its largest polygon, the middle of the widest stretch
 * of land along a few east-west lines (holes respected). polygons: [[outer, ...holes], ...].
 */
export function interiorPoint(polygons) {
  if (!polygons.length) return null;
  const size = (p) => { const [s, w, n, e] = boundsOfPolys([p]); return (n - s) * (e - w); };
  const poly = polygons.reduce((a, b) => (size(b) > size(a) ? b : a));
  const [s, , n] = boundsOfPolys([poly]);
  let best = null;
  const STEPS = 24;
  for (let k = 1; k < STEPS; k++) {
    const lat = s + ((n - s) * k) / STEPS;
    const xs = [];
    for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [yi, xi] = ring[i], [yj, xj] = ring[j];
        if ((yi > lat) !== (yj > lat)) xs.push(xi + ((lat - yi) / (yj - yi)) * (xj - xi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const width = xs[i + 1] - xs[i];
      if (!best || width > best.width) best = { width, lat, lon: (xs[i] + xs[i + 1]) / 2 };
    }
  }
  return best ? [best.lat, best.lon] : centroid(poly[0]);
}

/**
 * The areas, with their plants joined on CODEZVG. `areasJson` and `plantsJson` are the two GeoJSON
 * answers. A plant whose name is blank (VMM sometimes writes a single space) has `name: null`; the
 * operator (NAAMBEHEER) is kept so the map can say "Treatment plant (Fluvius)". A plant whose area is
 * not among the areas is left out: it has nothing to belong to here.
 */
export function toTreatmentAreas(areasJson, plantsJson) {
  const feats = (areasJson?.features || []).filter((f) => polygonsOf(f.geometry).length);
  const polys = feats.map((f) => polygonsOf(f.geometry));
  const boxes = polys.map(boundsOfPolys);
  const idx = colourIndexes(boxes);
  const areas = feats.map((f, i) => {
    const p = f.properties || {};
    const color = PALETTE[idx[i]];
    return {
      key: `${p.CODEZVG ?? p.IDZVG ?? i}`, code: p.CODEZVG ?? null, label: clean(p.NAAMZVG) || `${p.CODEZVG ?? ''}`.trim(),
      color, stroke: darker(color), polygons: polys[i], at: interiorPoint(polys[i]), points: [], modified: p.DATWIJZ || null,
    };
  });
  const byCode = new Map();
  for (const a of areas) if (a.code != null) byCode.set(String(a.code), a);
  for (const f of plantsJson?.features || []) {
    const p = f.properties || {};
    const a = byCode.get(String(p.CODEZVG));
    const poly = polygonsOf(f.geometry)[0];
    if (!a || !poly) continue;
    const [lat, lon] = centroid(poly[0]);
    a.points.push({ lat, lon, name: clean(p.NAAMINSTAL), operator: clean(p.NAAMBEHEER) });
  }
  // VMM also lists small unnamed plants (often Fluvius or private) under an area's code. Where the area
  // has a named plant (the RWZI), that is the one its sewage goes to: the unnamed ones are left out.
  for (const a of areas) {
    const named = a.points.filter((pt) => pt.name);
    if (named.length) a.points = named;
    a.points.sort((x, y) => (x.name || '~').localeCompare(y.name || '~'));
  }
  return areas;
}

/** The name a plant is shown under: its own, else "Treatment plant (Operator)" with the words from `t`. */
export function plantName(pt, t) {
  return pt.name || (pt.operator ? t('areas.plant_operator', { operator: pt.operator }) : t('areas.plant_plain'));
}

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** Straight-line distance in metres and the compass point ('N', 'NE'...) from `from` to `to`, both [lat, lon]. */
export function whereIs(from, to) {
  return { metres: distanceLatLon(from, to), dir: DIRS[Math.round(bearing(from, to) / 45) % 8] };
}

/** "850 m" under a kilometre (to 10 m), else "4.1 km". `fmt(n, digits)` formats the number (default: English). */
export function distanceText(metres, fmt = (n, d) => n.toFixed(d)) {
  return metres < 1000 ? `${fmt(Math.round(metres / 10) * 10, 0)} m` : `${fmt(metres / 1000, 1)} km`;
}

/**
 * The reading at a spot for an area, as HTML: one line per plant, "Sewage from here is cleaned at
 * <b>the plant of the biggest area</b> (Aquafin nv), 4.1 km north-east". `t` translates, `esc` escapes. With no plant
 * known, the area's own line. Text keys: `${key}` (a plant), `${key}_none` (no plant known).
 */
export function readingHtml(area, spot, { t, esc, key = 'sewer.reading', fmt } = {}) {
  if (!area.points?.length) return `<p>${esc(t(`${key}_none`, { area: area.label }))}</p>`;
  // Named plants all count; among unnamed ones only the nearest is told, not a list of look-alikes.
  const near = (pt) => distanceLatLon(spot, [pt.lat, pt.lon]);
  const told = area.points.some((pt) => pt.name) ? area.points : [area.points.reduce((a, b) => (near(b) < near(a) ? b : a))];
  return told.map((pt) => {
    const { metres, dir } = whereIs(spot, [pt.lat, pt.lon]);
    const named = plantName(pt, t);
    const op = pt.name && pt.operator ? ` (${esc(pt.operator)})` : '';
    return `<p>${t(key, { plant: `<b>${esc(named)}</b>${op}`, distance: esc(distanceText(metres, fmt)), dir: esc(t(`loops.dir.${dir}`)) })}</p>`;
  }).join('');
}

/** Loads both answers (fetchJson(url) -> GeoJSON) and joins them: the overlay's `loadAreas`. */
export async function loadTreatmentAreas(bounds, fetchJson, opts) {
  const u = requestUrls(bounds, opts);
  const [areas, plants] = await Promise.all([fetchJson(u.areas), fetchJson(u.plants).catch(() => ({ features: [] }))]);
  return toTreatmentAreas(areas, plants);
}

/** The plant mark: a droplet in a circle (inline SVG, colours from the page). */
export const PLANT_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#fff" stroke="#0b5f8a" stroke-width="2"/><path d="M12 5.5c-2.6 3.3-4.4 5.4-4.4 7.8a4.4 4.4 0 0 0 8.8 0c0-2.4-1.8-4.5-4.4-7.8z" fill="#1d8fd1"/></svg>';
