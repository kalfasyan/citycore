// Routes as files: read GPX, KML and GeoJSON tracks, and write GPX. No dependencies, so it runs in
// a browser (the "My routes" panel and the GPX buttons on route popups) and in Node (the tests).
//
//   parseTracks(text, fileName) -> [{ name, lines: [[[lat, lon], ...], ...] }]   (throws TrackError)
//   toGpx({ name, lines, desc })   -> GPX 1.1 text
//   simplify(line, metres)         -> the line with points closer than `metres` to it removed
//
// A route is one or more lines of [lat, lon] pairs (several when a file has gaps, or a signposted
// route is cut by the edge of the map). Points are rounded to 5 decimals (about 1 m).
import { kmlText } from './kml.js';

export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_POINTS = 20000;
export const SIMPLIFY_M = 3;

export class TrackError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const r5 = (v) => Math.round(v * 1e5) / 1e5;
const ok = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
const baseName = (f) => String(f || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
const children = (xml, tag) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${tag}>`, 'g'))].map((m) => m[1]);
const first = (xml, tag) => children(xml, tag)[0] ?? null;
const attr = (tagText, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`).exec(tagText);
  return m ? Number(m[1]) : NaN;
};

// ---------- reading ----------

function gpxPoints(xml, tag) {
  const out = [];
  for (const m of xml.matchAll(new RegExp(`<${tag}\\b([^>]*?)(?:/>|>)`, 'g'))) {
    const lat = attr(m[1], 'lat');
    const lon = attr(m[1], 'lon');
    if (ok(lat, lon)) out.push([lat, lon]);
  }
  return out;
}

function parseGpx(text, fallback) {
  const out = [];
  const fileName = kmlText(first(first(text, 'metadata') || '', 'name')) || fallback;
  for (const trk of children(text, 'trk')) {
    const lines = children(trk, 'trkseg').map((seg) => gpxPoints(seg, 'trkpt')).filter((l) => l.length > 1);
    if (lines.length) out.push({ name: kmlText(first(trk.replace(/<trkseg[\s\S]*$/, ''), 'name')) || fileName, lines });
  }
  for (const rte of children(text, 'rte')) {
    const line = gpxPoints(rte, 'rtept');
    if (line.length > 1) out.push({ name: kmlText(first(rte.replace(/<rtept[\s\S]*$/, ''), 'name')) || fileName, lines: [line] });
  }
  return out;
}

const kmlCoords = (s) => s.trim().split(/\s+/).map((c) => c.split(',').map(Number)).filter(([lon, lat]) => ok(lat, lon)).map(([lon, lat]) => [lat, lon]);

function parseKmlTracks(text, fallback) {
  const out = [];
  for (const pm of children(text, 'Placemark')) {
    const lines = children(pm, 'LineString').map((ls) => kmlCoords(first(ls, 'coordinates') || '')).filter((l) => l.length > 1);
    // Google Earth and many apps record tracks as <gx:Track> with one <gx:coord>lon lat alt</gx:coord> per point.
    for (const tr of children(pm, 'Track')) {
      const line = children(tr, 'coord').map((c) => c.trim().split(/\s+/).map(Number)).filter(([lon, lat]) => ok(lat, lon)).map(([lon, lat]) => [lat, lon]);
      if (line.length > 1) lines.push(line);
    }
    if (lines.length) out.push({ name: kmlText(first(pm, 'name')) || fallback, lines });
  }
  return out;
}

function parseGeoJson(text, fallback) {
  let j;
  try { j = JSON.parse(text); } catch { throw new TrackError('format', 'This file is not valid GeoJSON.'); }
  const feats = j.type === 'FeatureCollection' ? j.features || [] : j.type === 'Feature' ? [j] : [{ type: 'Feature', properties: {}, geometry: j }];
  const out = [];
  const toLine = (coords) => (coords || []).filter((c) => Array.isArray(c) && ok(c[1], c[0])).map(([lon, lat]) => [lat, lon]);
  for (const f of feats) {
    const g = f?.geometry;
    if (!g) continue;
    const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates
      : g.type === 'GeometryCollection' ? (g.geometries || []).filter((x) => x.type === 'LineString').map((x) => x.coordinates) : [];
    const lines = parts.map(toLine).filter((l) => l.length > 1);
    if (lines.length) out.push({ name: String(f.properties?.name || f.properties?.title || '').trim() || fallback, lines });
  }
  return out;
}

/** What kind of file this is, from its name, then from its first characters. */
export function trackFormat(text, fileName = '') {
  const ext = /\.([a-z]+)$/i.exec(fileName)?.[1]?.toLowerCase();
  if (ext === 'gpx' || ext === 'kml') return ext;
  if (ext === 'geojson' || ext === 'json') return 'geojson';
  const head = text.slice(0, 2000);
  if (/<gpx[\s>]/.test(head)) return 'gpx';
  if (/<kml[\s>]/.test(head)) return 'kml';
  if (/^\s*[{[]/.test(head)) return 'geojson';
  return null;
}

/**
 * Every line route in a GPX, KML or GeoJSON file, simplified to about SIMPLIFY_M metres.
 * Throws a TrackError with code 'format' (unknown or broken file), 'empty' (no lines) or 'size'.
 */
export function parseTracks(text, fileName = '') {
  if (typeof text !== 'string') throw new TrackError('format', 'Could not read the file.');
  if (text.length > MAX_BYTES) throw new TrackError('size', 'The file is larger than 5 MB.');
  const fmt = trackFormat(text, fileName);
  const fallback = baseName(fileName) || 'My route';
  const raw = fmt === 'gpx' ? parseGpx(text, fallback) : fmt === 'kml' ? parseKmlTracks(text, fallback) : fmt === 'geojson' ? parseGeoJson(text, fallback) : null;
  if (!raw) throw new TrackError('format', 'Only GPX, KML and GeoJSON files can be read.');
  const out = raw.map((r) => ({ name: r.name.slice(0, 120), lines: r.lines.map((l) => simplify(l, SIMPLIFY_M).map(([a, b]) => [r5(a), r5(b)])) }));
  if (!out.length) throw new TrackError('empty', 'This file has no lines in it: only points or areas.');
  if (countPoints(out) > MAX_POINTS) throw new TrackError('size', `This file has more than ${MAX_POINTS} points, even after simplifying.`);
  return out;
}

export const countPoints = (routes) => routes.reduce((n, r) => n + r.lines.reduce((m, l) => m + l.length, 0), 0);

// ---------- simplifying (Douglas-Peucker, in metres) ----------

function offLine(p, a, b) {
  const k = Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180) * 111320;
  const ax = 0; const ay = 0;
  const bx = (b[1] - a[1]) * k; const by = (b[0] - a[0]) * 110540;
  const px = (p[1] - a[1]) * k; const py = (p[0] - a[0]) * 110540;
  const L = bx * bx + by * by;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * bx + (py - ay) * by) / L)) : 0;
  return Math.hypot(px - t * bx, py - t * by);
}

/** The line without the points that lie within `metres` of it. Keeps both ends. */
export function simplify(line, metres = SIMPLIFY_M) {
  if (line.length < 3) return line.slice();
  const keep = new Uint8Array(line.length);
  keep[0] = 1; keep[line.length - 1] = 1;
  const stack = [[0, line.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    let worst = -1; let at = -1;
    for (let k = i + 1; k < j; k++) {
      const d = offLine(line[k], line[i], line[j]);
      if (d > worst) { worst = d; at = k; }
    }
    if (worst > metres) { keep[at] = 1; stack.push([i, at], [at, j]); }
  }
  return line.filter((_, i) => keep[i]);
}

// ---------- writing ----------

const xmlEsc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

/** A GPX 1.1 file with one track, one segment per line. */
export function toGpx({ name = 'Route', desc = '', lines = [] }) {
  const segs = lines.filter((l) => l.length > 1).map((l) => `    <trkseg>\n${l.map(([lat, lon]) => `      <trkpt lat="${lat}" lon="${lon}"/>`).join('\n')}\n    </trkseg>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="CityCore" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${xmlEsc(name)}</name>${desc ? `<desc>${xmlEsc(desc)}</desc>` : ''}</metadata>
  <trk>
    <name>${xmlEsc(name)}</name>
${segs}
  </trk>
</gpx>
`;
}

/** The same route as a GeoJSON Feature (MultiLineString, [lon, lat] order). */
export function toGeoJson({ name = 'Route', lines = [], ...props }) {
  return { type: 'Feature', properties: { name, ...props }, geometry: { type: 'MultiLineString', coordinates: lines.map((l) => l.map(([lat, lon]) => [lon, lat])) } };
}

/** A safe file name for a route: letters, digits and dashes. */
export const fileNameFor = (name, ext) => `${String(name || 'route').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'route'}.${ext}`;
