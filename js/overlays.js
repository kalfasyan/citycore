// Map layers that come from a map service or a file: the WMS overlays, areas drawn from a saved city
// map, land cover, the rain radar and the latest satellite image (js/satellite-panel.js). Turning
// one on or off is toggleOverlay(); the core sample reads the same layers through loadAreas() and
// landCoverAt().

import { buildingsLayer } from './buildings-layer.js';
import { baseLayers, isBooting, L, map, state, toast, writeHash } from './app.js';
import { CITY, SOURCES } from './config.js';
import { radarFrames } from './data.js';
import { $, esc } from './dom.js';
import { t, tn } from './i18n.js';
import { politeFetch } from './net.js';
import { cogLayer, loadLibs, pixelAt } from './satellite-layer.js';
import { initSatellitePanel } from './satellite-panel.js';
import { vehiclesLayer } from './vehicles-layer.js';
import { resolveLayer } from './wms.js';
import { radarTimeline } from './radar-timeline.js';
import { BOUNDS as WC_BOUNDS, FILE as WC_FILE_PATH, PALETTE as WC_PALETTE, WORLDCOVER } from './worldcover.js';

let renderLegends, showLegend;

function initOverlays(ctx) {
  ({ renderLegends, showLegend } = ctx);
}

const WC_FILE = WC_FILE_PATH && new URL(`../${WC_FILE_PATH}`, import.meta.url).href;

// ---------- overlay layers ----------
const overlayLayers = {};
async function overlayLayer(cfg) {
  if (overlayLayers[cfg.id] && cfg.kind !== 'sentinel') return overlayLayers[cfg.id];
  let layer = null;
  if (cfg.kind === 'rainviewer') {
    try {
      const { host, frames } = await radarFrames();
      const f = frames[frames.length - 1];
      if (f) {
        const tileUrl = (fr) => `${host}${fr.path}/256/{z}/{x}/{y}/2/1_1.png`;
        const opts = {
          opacity: cfg.opacity, maxNativeZoom: 7, maxZoom: 21, attribution: 'Radar: RainViewer',
          crossOrigin: 'anonymous', // so the tiles can be read to tell "no rain" from "not working"
        };
        const latest = L.tileLayer(tileUrl(f), opts);
        latest._label = new Date(f.time * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: CITY.timezone });
        watchRain(cfg, latest);
        // The last two hours, with a slider to drag through them or play them (js/radar-timeline.js).
        layer = radarTimeline({ L, map, cfg, frames, tileUrl, opts, latest, load: async () => (await radarFrames()).frames, timeZone: CITY.timezone });
      }
    } catch { /* handled below */ }
  } else if (cfg.kind === 'sentinel') {
    return satelliteLayer(cfg); // not kept in overlayLayers: a new cloud limit or a failure asks again
  } else if (cfg.kind === 'worldcover') {
    try { layer = await landCoverLayer(cfg); } catch { cfg._why = 'could not be read'; }
  } else if (cfg.kind === 'vehicles') {
    layer = vehiclesLayer(cfg, { L, map }); // asks and moves only while on the map (js/vehicles-layer.js)
  } else if (cfg.kind === 'buildings') {
    layer = buildingsLayer(cfg); // loads the saved cells in view once it is on the map (js/buildings-layer.js)
  } else if (cfg.kind === 'areas') {
    // Zones drawn from a saved city map (FEEDS of kind 'kml-areas', or a file next to the site in
    // `areasUrl`). Not clickable themselves: a click on the map opens the core sample, whose card
    // says which zone the spot is in.
    let failed = false;
    try { await loadAreas(cfg); } catch { failed = true; /* said below */ }
    if (cfg.areas?.length) {
      layer = L.featureGroup(cfg.areas.map((a) => L.polygon(a.polygons, {
        interactive: false, color: a.stroke || a.color, weight: a.stroke ? 2 : 1.5, opacity: 0.9, fillColor: a.color, fillOpacity: cfg.opacity ?? 0.35,
        dashArray: a.dash ? '4 4' : null,
      })), { attribution: esc(SOURCES[cfg.source].publisher) });
      if (cfg.areas.some((a) => a.at || a.points?.length)) areaMarks(cfg, layer);
    } else cfg._why = failed && cfg.loadAreas ? t('areas.down.short') : t('areas.unsaved.short'); // asked live: the service is down
  } else {
    const res = await resolveLayer(cfg);
    if (res.name) {
      layer = L.tileLayer.wms(cfg.url, {
        layers: res.name, format: 'image/png', transparent: true, version: '1.3.0', opacity: cfg.opacity,
        maxZoom: 21, minZoom: cfg.minZoom || 0, attribution: esc(SOURCES[cfg.source].publisher),
        // A publisher that stops drawing below a scale: past this zoom, its last drawn tiles are enlarged.
        ...(cfg.maxNativeZoom ? { maxNativeZoom: cfg.maxNativeZoom } : {}),
      });
    }
  }
  overlayLayers[cfg.id] = layer;
  return layer;
}
// Areas kept in a file next to the site (`cfg.areasUrl`, turned into areas by `cfg.toAreas`), read
// the first time the layer is shown or a spot is drilled, so the page itself stays light.
// An overlay can instead ask for its areas live: `cfg.loadAreas({ bounds, getJson })` returns them
// (cities/<id>/city.js); the city's bounds and a polite JSON fetch are handed in, and the answer is kept
// for the session. Areas may carry `points` ({ lat, lon, name... }, e.g. a treatment plant), drawn with
// `cfg.pointIcon` (SVG) and named by `cfg.pointName(point, t)`; `cfg.reading(area, [lat, lon], { t, esc })`
// words what the card says about the spot, and the dashed line to each point is drawn while it is open.
function loadAreas(cfg) {
  if (cfg.areas || !(cfg.areasUrl || cfg.loadAreas)) return Promise.resolve(cfg.areas || []);
  const get = cfg.loadAreas
    ? cfg.loadAreas({ bounds: CITY.bounds, getJson })
    : fetch(cfg.areasUrl).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then((f) => (cfg.toAreas ? cfg.toAreas(f) : f.areas || []));
  cfg._areas ||= get
    .then((a) => (cfg.areas = a))
    .catch((e) => { cfg._areas = null; throw e; });
  return cfg._areas;
}
async function getJson(url) {
  const r = await politeFetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
// Names on an areas layer: the area's name from zoom 11, its points (e.g. treatment plants) with their
// names from zoom 12. The zoom is a class on the map, so the labels cost nothing when you zoom.
function areaMarks(cfg, group) {
  const box = map.getContainer();
  const sync = () => { const z = map.getZoom(); box.classList.toggle('ta-z11', z >= 11); box.classList.toggle('ta-z12', z >= 12); };
  group.on('add', () => { sync(); map.on('zoomend', sync); });
  group.on('remove', () => map.off('zoomend', sync));
  for (const a of cfg.areas) {
    if (a.at && a.label) {
      L.marker(a.at, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'ta-area-label', html: `<span style="--c:${esc(a.stroke || a.color)}">${esc(a.label)}</span>`, iconSize: [0, 0] }) }).addTo(group);
    }
    for (const p of a.points || []) {
      const name = cfg.pointName ? cfg.pointName(p, t) : p.name || '';
      L.marker([p.lat, p.lon], {
        interactive: false, keyboard: false, zIndexOffset: 500,
        icon: L.divIcon({ className: 'ta-plant', html: `${cfg.pointIcon || ''}<span>${esc(name)}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
      }).addTo(group);
    }
  }
}
// Land cover (ESA WorldCover 2021), drawn and read from our own copy of the map around the city
// (CITY.worldcover.file, cut from ESA's files on AWS: see js/worldcover.js). No outside
// service is involved, so it cannot go down; if the file cannot be read, say so plainly.
function setStatus(cfg, text) {
  const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
  if (status) status.textContent = text;
}
async function landCoverLayer(cfg) {
  await loadLibs();
  const layer = cogLayer(L, { href: WC_FILE, epsg: 4326, palette: WC_PALETTE }, {
    opacity: cfg.opacity, maxNativeZoom: 15, bounds: WC_BOUNDS, attribution: '© ESA WorldCover project 2021 (CC BY 4.0)',
  });
  let ok = 0, bad = 0;
  layer.on('tileload', () => { ok++; });
  layer.on('tileerror', () => {
    if (++bad !== 3 || ok || !map.hasLayer(layer)) return;
    setStatus(cfg, 'could not be read');
    toast(`😕 ${tn(cfg.name)} could not be loaded. Try reloading the page.`, 6000);
  });
  return layer;
}
// The land cover class at a point, or null if the point is outside our copy or it cannot be read.
async function landCoverAt(lat, lon) {
  await loadLibs();
  const v = await pixelAt(WC_FILE, 4326, lat, lon);
  return WORLDCOVER[v] ? v : null;
}
// The rain radar's frame is often empty over the city: no colour means no rain, but a map that does
// not change looks broken. Once its tiles are in, look at the pixels in view and say which it is.
function rainInView(layer) {
  for (const { el, coords } of Object.values(layer._tiles || {})) {
    if (!el.complete || !el.naturalWidth) continue;
    const view = map.getPixelBounds(map.getCenter(), coords.z);
    const x0 = Math.max(0, Math.floor(view.min.x - coords.x * 256)), y0 = Math.max(0, Math.floor(view.min.y - coords.y * 256));
    const x1 = Math.min(256, Math.ceil(view.max.x - coords.x * 256)), y1 = Math.min(256, Math.ceil(view.max.y - coords.y * 256));
    if (x1 <= x0 || y1 <= y0) continue;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(el, 0, 0);
    const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data; // throws if the tile was not served with CORS
    for (let k = 3; k < d.length; k += 4) if (d[k]) return true;
  }
  return false;
}
function watchRain(cfg, layer) {
  let told = false;
  const check = () => {
    if (!map.hasLayer(layer)) return;
    let wet;
    try { wet = rainInView(layer); } catch { return; } // cannot read the tiles: leave the frame time
    setStatus(cfg, wet ? `frame ${layer._label}` : `no rain · ${layer._label}`);
    if (!wet && !told && !isBooting()) toast(`☀️ No rain on the radar over this part of ${CITY.name} right now (as of ${layer._label}).`, 5000);
    told = true;
  };
  layer.on('add', () => { told = false; });
  layer.on('load', check);
  map.on('moveend', () => { if (map.hasLayer(layer) && !layer.isLoading()) check(); });
}
// A pill over the map while something slow is on its way (the satellite image), so the map does
// not look stuck. One message at a time; busy(null) hides it.
function busy(msg) {
  let el = $('#map-busy');
  if (!el) {
    el = document.createElement('div');
    el.id = 'map-busy';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  if (msg) el.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(msg)}</span>`;
  el.classList.toggle('show', !!msg);
}
function setBusyStatus(cfg, text) {
  const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
  if (!status) return;
  status.textContent = text;
  status.classList.add('busy');
}
async function toggleOverlay(cfg, on) {
  const row = document.querySelector(`[data-layer="${cfg.id}"]`);
  const status = row?.querySelector('.status');
  status?.classList.remove('busy');
  if (on) {
    if (cfg.kind === 'sentinel') {
      setBusyStatus(cfg, 'searching…');
      busy('🛰️ Looking for the newest satellite image…');
    } else if (status) status.textContent = 'loading…';
    const layer = await overlayLayer(cfg);
    if (cfg.kind === 'sentinel' && !layer && cfg._why !== 'superseded') busy(null);
    if (!layer && cfg._why === 'superseded') return; // turned off, or asked again, while loading
    if (row && !row.querySelector('input').checked) { if (status) status.textContent = ''; return; } // turned off while loading
    status?.classList.remove('busy');
    if (!layer) {
      if (status) status.textContent = cfg._why || 'not available right now';
      if (cfg.kind === 'sentinel' && !isBooting()) toast(`😕 No satellite image: ${cfg._why || 'not available right now'}.`, 5000);
      row?.querySelector('input')?.removeAttribute('checked');
      if (row) row.querySelector('input').checked = false;
      state.layers.delete(cfg.id);
      writeHash();
      renderLegends();
      return;
    }
    layer.addTo(map);
    const tooFar = cfg.minZoom && map.getZoom() < cfg.minZoom;
    if (status && !(cfg.kind === 'sentinel' && layer.isLoading?.())) status.textContent = layer._status || (layer._label ? `frame ${layer._label}` : (tooFar ? 'zoom in to see' : ''));
    state.layers.add(cfg.id);
    showLegend(cfg.id);
    if (tooFar && !isBooting()) toast(`🔍 ${tn(cfg.name)} only appear when you zoom in to street level.`, 4500);
  } else {
    if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
    if (cfg.kind === 'sentinel') { satPanel.cancel(); busy(null); } // a search still running is no longer wanted
    if (status) status.textContent = '';
    state.layers.delete(cfg.id);
    renderLegends();
  }
  writeHash();
}
// ---------- latest satellite image (js/satellite-panel.js) ----------
const satPanel = initSatellitePanel({
  map, state, overlayLayers, baseLayers, isBooting,
  toast, busy, setStatus, setBusyStatus, writeHash, toggleOverlay,
});
const { satelliteLayer, satLegend, satOptsHtml, setSatCloud, VRESTO_BTN } = satPanel;

export { toggleOverlay, loadAreas, landCoverAt, satLegend, satOptsHtml, setSatCloud, VRESTO_BTN, satPanel, initOverlays };
