// WMS helpers: find a layer by pattern in GetCapabilities, and query a point with GetFeatureInfo.

import { politeFetch } from './net.js';

const capsCache = new Map();
const TIMEOUT = 12000;

// All requests go through politeFetch (js/net.js): per-host pacing, retries on 429/5xx, caching.
// Feature info fields that say nothing to a citizen (ids, geometry, styling, bookkeeping), left out of
// cards unless a layer lists its `fields`. Used by the map (js/overlays.js, js/core-panel.js) and the library (lib/datasets.js).
export const BORING_FIELDS = /^(fid|gid|id|objectid|oidn|uidn|shape.*|geom.*|the_geom|bbox|ogc_fid|lengte|oppervl|area|perimeter|versie.*|datum.*|lbl.*|grbref|grb.*ref|uri|url|link|kleur|color|style.*)$/i;

export function fetchWithTimeout(url, opts = {}, ms = TIMEOUT) {
  return politeFetch(url, opts, ms);
}

// Returns [{name, title, queryable}] for a WMS endpoint, or null when unreachable.
export function capabilities(url) {
  if (!capsCache.has(url)) {
    const p = (async () => {
      try {
        const sep = url.includes('?') ? '&' : '?';
        const r = await fetchWithTimeout(`${url}${sep}SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0`, {}, 20000);
        if (!r.ok) return null;
        const xml = new DOMParser().parseFromString(await r.text(), 'text/xml');
        const out = [];
        for (const el of xml.getElementsByTagName('Layer')) {
          const name = [...el.children].find((c) => c.localName === 'Name')?.textContent?.trim();
          const title = [...el.children].find((c) => c.localName === 'Title')?.textContent?.trim() || '';
          if (name) out.push({ name, title, queryable: el.getAttribute('queryable') === '1' });
        }
        return out;
      } catch {
        return null;
      }
    })();
    capsCache.set(url, p);
  }
  return capsCache.get(url);
}

// Resolve the layer name for an overlay config. Result: {name, title, how} where how is
// 'found' (matched in capabilities), 'fallback' (capabilities unreachable) or 'missing'.
export async function resolveLayer(cfg) {
  if (cfg._resolved) return cfg._resolved;
  if (cfg.layer) return (cfg._resolved = { name: cfg.layer, title: '', how: 'found' });
  const caps = await capabilities(cfg.url);
  let res;
  if (caps) {
    const hit = caps.find((l) => cfg.match.test(l.name)) || caps.find((l) => cfg.match.test(l.title));
    res = hit ? { name: hit.name, title: hit.title, how: 'found' } : { name: '', title: '', how: 'missing' };
  } else {
    res = cfg.fallback ? { name: cfg.fallback, title: '', how: 'fallback' } : { name: '', title: '', how: 'missing' };
  }
  cfg._resolved = res;
  return res;
}

// GetFeatureInfo at a lat/lon. Returns {features: [{props}], raw} or {error}.
// `formats` lists the INFO_FORMATs to try in order; pass one when a server is known to refuse JSON.
// The GetFeatureInfo URL for a point. Opened in a browser tab (as text/html) it shows the
// publisher's own answer, which is how visitors can double-check a card.
export function featureInfoUrl(url, layer, lat, lon, half = 15, fmt = 'text/html') {
  const R = 6378137;
  const x = (lon * Math.PI / 180) * R;
  const y = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2)) * R;
  const qs = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetFeatureInfo', LAYERS: layer, QUERY_LAYERS: layer, STYLES: '',
    CRS: 'EPSG:3857', BBOX: [x - half, y - half, x + half, y + half].join(','), WIDTH: '101', HEIGHT: '101', I: '50', J: '50',
    FEATURE_COUNT: '5', INFO_FORMAT: fmt,
  });
  return `${url}${url.includes('?') ? '&' : '?'}${qs}`;
}

export async function featureInfo(url, layer, lat, lon, half = 15, formats = ['application/json', 'application/geo+json', 'text/plain', 'text/html']) {
  // A small box in Web Mercator around the point; the point is the centre pixel.
  const R = 6378137;
  const x = (lon * Math.PI / 180) * R;
  const y = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2)) * R;
  const bbox = [x - half, y - half, x + half, y + half].join(',');
  const base = {
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetFeatureInfo', LAYERS: layer, QUERY_LAYERS: layer, STYLES: '',
    CRS: 'EPSG:3857', BBOX: bbox, WIDTH: '101', HEIGHT: '101', I: '50', J: '50', FEATURE_COUNT: '5',
  };
  const sep = url.includes('?') ? '&' : '?';
  let lastErr = 'no answer';
  for (const fmt of formats) {
    try {
      const qs = new URLSearchParams({ ...base, INFO_FORMAT: fmt });
      const r = await fetchWithTimeout(`${url}${sep}${qs}`);
      if (!r.ok) { lastErr = `HTTP ${r.status}`; continue; }
      const text = await r.text();
      if (/ServiceException|ExceptionReport/i.test(text.slice(0, 600))) { lastErr = 'format refused'; continue; }
      const parsed = parseInfo(text, fmt);
      if (parsed) return parsed;
    } catch (e) {
      lastErr = e.name === 'AbortError' ? 'timed out' : 'blocked or unreachable';
      if (lastErr === 'blocked or unreachable') break; // CORS or network: other formats won't help
    }
  }
  return { error: lastErr };
}

export function parseInfo(text, fmt) {
  if (fmt.includes('json')) {
    try {
      const j = JSON.parse(text);
      return { features: (j.features || []).map((f) => f.properties || {}) };
    } catch { return null; }
  }
  if (fmt === 'text/plain' && /^@\S+ /.test(text)) {
    // ArcGIS raster style (geo.api.vlaanderen.be): "@LAYER Head A;Head B; value a;value b;"
    const toks = text.replace(/^@\S+ /, '').trim().replace(/;$/, '').split(';').map((t) => t.trim());
    if (toks.length < 2 || toks.length % 2) return null;
    const k = toks.length / 2;
    return { features: [Object.fromEntries(toks.slice(0, k).map((h, i) => [h, toks[k + i]]))] };
  }
  if (fmt === 'text/plain') {
    // GeoServer style: "Results for FeatureType 'x':\n----\nkey = value\n..."
    // ArcGIS / MapServer style: "key = 'value'" lines.
    const feats = [];
    let cur = null;
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([^=]{1,60}?)\s*=\s*'?(.*?)'?\s*$/);
      if (m) { cur = cur || {}; cur[m[1]] = m[2]; } else if (/^-{4,}|^Results for|^Layer /i.test(line) && cur) { feats.push(cur); cur = null; }
    }
    if (cur) feats.push(cur);
    if (/no features (were )?found|search returned no results/i.test(text)) return { features: [] };
    return feats.length ? { features: feats } : (text.trim() ? null : { features: [] });
  }
  // HTML: read the first table into key/value pairs.
  if (typeof DOMParser === 'undefined') return parseHtmlTable(text); // Node (lib/, cli/)
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const table = doc.querySelector('table');
  if (!table) return doc.body?.textContent?.trim() ? null : { features: [] };
  const rows = [...table.querySelectorAll('tr')];
  const head = [...(rows[0]?.querySelectorAll('th,td') || [])].map((c) => c.textContent.trim());
  const feats = rows.slice(1).map((tr) => {
    const cells = [...tr.querySelectorAll('td')].map((c) => c.textContent.trim());
    return Object.fromEntries(head.map((h, i) => [h, cells[i]]));
  });
  return { features: feats };
}

// The same first-table reading without a DOM, for Node. Good enough for the simple tables that
// ArcGIS and GeoServer return from GetFeatureInfo.
function parseHtmlTable(text) {
  const clean = (h) => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).trim();
  const table = text.match(/<table[\s\S]*?<\/table>/i)?.[0];
  if (!table) {
    const body = text.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? text;
    return clean(body.replace(/<style[\s\S]*?<\/style>/gi, '')) ? null : { features: [] };
  }
  const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((m) => [...m[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => clean(c[1])));
  const head = rows[0] || [];
  return { features: rows.slice(1).map((cells) => Object.fromEntries(head.map((h, i) => [h, cells[i]]))) };
}
