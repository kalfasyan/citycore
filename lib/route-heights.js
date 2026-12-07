// Heights along a route from a city's own terrain model, one WMS GetFeatureInfo per point.
// No network and no browser globals: js/heights.js asks, this file builds the requests and reads
// the answers. A city declares its model as ROUTE_HEIGHTS in its city.js:
//   { kind: 'wms-point', url, layer, source, name, bounds: [[s, w], [n, e]], accuracy }
//
//   wmsPointUrl(cfg, lat, lon)   -> the GetFeatureInfo URL for the pixel under that point
//   parseWmsHeight(text)         -> the height in metres, or null (no data there, or an answer we do not know)
//   inBounds(cfg, lines)         -> true when every point of the route is inside the model's area
//   alongDistances(points)       -> [[metresAlong, lat, lon], ...] for a sampled line
import { distanceLatLon } from '../js/geo.js';

const r6 = (v) => Math.round(v * 1e6) / 1e6;

/** WMS 1.3.0 in EPSG:4326 (axis order lat, lon): a 3 by 3 pixel box about 2 m wide, asking its middle. */
export function wmsPointUrl(cfg, lat, lon) {
  const d = 0.00001;
  const q = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetFeatureInfo', LAYERS: cfg.layer, QUERY_LAYERS: cfg.layer,
    CRS: 'EPSG:4326', BBOX: [r6(lat - d), r6(lon - d), r6(lat + d), r6(lon + d)].join(','),
    WIDTH: '3', HEIGHT: '3', I: '1', J: '1', INFO_FORMAT: 'text/plain',
  });
  return `${cfg.url}?${q}`;
}

/**
 * The value from a GetFeatureInfo answer. Understands the ArcGIS raster form
 * ("@LAYER Stretched value;Pixel Value; 27.309999;27.309999;") and plain "key = value" lines.
 * Heights outside -500..9000 m are no-data markers (ArcGIS uses -3.4e38, others NoData or 0 bytes).
 */
export function parseWmsHeight(text) {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  let raw = null;
  const arc = t.match(/^@\S+\s+(.*)$/s);
  if (arc) {
    const toks = arc[1].trim().replace(/;$/, '').split(';').map((s) => s.trim());
    if (toks.length >= 2 && toks.length % 2 === 0) {
      const heads = toks.slice(0, toks.length / 2); const vals = toks.slice(toks.length / 2);
      const i = heads.findIndex((h) => /pixel value/i.test(h));
      raw = vals[i >= 0 ? i : vals.length - 1];
    }
  } else {
    const m = t.match(/(?:pixel value|value_0|gray_index|band_?1|value)\s*=\s*'?(-?[\d.eE+-]+)/i);
    if (m) raw = m[1];
  }
  const v = raw == null ? NaN : Number(raw);
  return Number.isFinite(v) && v > -500 && v < 9000 ? v : null;
}

export function inBounds(cfg, lines) {
  if (!cfg?.bounds) return true;
  const [[s, w], [n, e]] = cfg.bounds;
  return lines.every((l) => l.every(([lat, lon]) => lat >= s && lat <= n && lon >= w && lon <= e));
}

export function alongDistances(points) {
  let d = 0;
  return points.map((p, i) => { if (i) d += distanceLatLon(points[i - 1], p); return [Math.round(d * 10) / 10, p[0], p[1]]; });
}
