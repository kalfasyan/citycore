import { CITY, SOURCES, BASEMAPS, OVERLAYS, PLACES, ROUTES, BUSINESSES, STRATA, GLOSSARY, LINKS, LOOKUP, lookupLink, TRAVEL, TRAVEL_MINUTES, TRAVEL_METRES, HOUSING, TRANSIT, TRANSLATIONS } from './config.js';
import { nearbyDepartures, MODES, PROVIDERS } from './transit.js';
import { loadHousing, priceLayer, homeCards } from './home.js';
import { resolveLayer, featureInfo, featureInfoUrl } from './wms.js';
import { openReport, initReport, votesHtml, meToo, countsReady, toggleComments } from './report.js';
import { openSuggest, openEdit, initSuggest, suggestLayerHtml, toggleSuggestLayer, SUGGEST_LAYER, withEdit, editNoteHtml, placeTarget } from './suggest.js';
import { politeFetch } from './net.js';
import { legendBody, keyList, mapSymbols } from './legend.js';
import { initFind } from './find.js';
import { initBusiness, businessHtml, initBusinessPanel, toggleBusiness, businessOn } from './business.js';
import { bizName } from './biz-names.js';
import { initUnverified, toggleUnverified, unverifiedShown, chipCount } from './unverified.js';
import { latestScene, vrestoLiteUrl } from './satellite.js';
import { loadLibs, sentinelLayer, cogLayer, pixelAt } from './satellite-layer.js';
import { PALETTE as WC_PALETTE, VIEWER as WC_VIEWER, FILE as WC_FILE_PATH, BOUNDS as WC_BOUNDS } from './worldcover.js';
const WC_FILE = WC_FILE_PATH && new URL(`../${WC_FILE_PATH}`, import.meta.url).href;
import { loadPlaces, loadRoutes, loadBoundary, OSM_DATES, loadShape, weather, airQuality, elevation, radarFrames, distance, isochrone, isochroneUrl, insideArea, API_URLS } from './data.js';
import { initLocate } from './locate.js';
import { toGpx, fileNameFor } from '../lib/tracks.js';
import { inPolygon } from '../lib/kml.js';
import { saveFile } from './files.js';
import { initMyRoutes, myRoutesHtml, bindMyRoutes, show as showMyRoutes, MY_LAYER, onMapTap } from './myroutes.js';
import { initEveryday, everydayCard, refreshEveryday, forgetCard, travelChanged, toggleScoreMap, scoreLegendHtml, scoreChipHtml, prefsHash, readPrefsHash, SCORE_LAYER } from './everyday.js';
import { initLoops, loopsCard, forgetLoops, loopsTravelChanged } from './loops.js';
import { initSheet } from './sheet.js';
import { initQuickZoom, singleTap } from './gestures.js';
import { initI18n, t, tn, lang } from './i18n.js';
import { rate as rateAir, worst as worstAir } from './air.js';

// Interface language first, so everything drawn below can use t() and tn().
await initI18n(CITY.languages || ['en'], { city: CITY.name }, TRANSLATIONS);

const L = window.L;
const $ = (s, el = document) => el.querySelector(s);
// 'Benches' -> 'Bench', 'Libraries' -> 'Library', 'Outdoor fitness' stays.
const one = (s) => s.replace(/(ch|sh)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- state in the URL: #p=lat,lon&b=base&l=a,b&t=profile.value&sc=maxcloud ----------
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const p = h.get('p')?.split(',').map(Number);
  return {
    point: p && p.length === 2 && p.every(Number.isFinite) ? { lat: p[0], lon: p[1] } : null,
    base: h.get('b') || 'light',
    layers: new Set((h.get('l') || '').split(',').filter(Boolean)),
    reach: readReach(h.get('t')),
    satCloud: SAT_CLOUD.includes(Number(h.get('sc'))) ? Number(h.get('sc')) : null,
    weights: h.get('w') || '',
  };
}
// How far the visitor wants to look around a spot: a travel profile (config.js TRAVEL) and either
// minutes of travel or, for 'dist', metres.
function readReach(t) {
  const [id, v] = (t || '').split('.');
  const profile = TRAVEL.find((p) => p.id === id) || TRAVEL[0];
  const steps = profile.id === 'dist' ? TRAVEL_METRES : TRAVEL_MINUTES;
  return { profile, value: steps.includes(Number(v)) ? Number(v) : profile.id === 'dist' ? 1000 : 15 };
}
const SAT_CLOUD = [5, 10, 20, 30, 50]; // cloud limits (%) for the satellite image; none means any
const state = readHash();
readPrefsHash(state.weights); // weights shared in a link (#w=...) count for this visit
function writeHash() {
  const h = new URLSearchParams();
  if (state.point) h.set('p', `${state.point.lat.toFixed(5)},${state.point.lon.toFixed(5)}`);
  if (state.base !== 'light') h.set('b', state.base);
  if (state.layers.size) h.set('l', [...state.layers].join(','));
  if (state.reach.profile.id !== 'walk' || state.reach.value !== 15) h.set('t', `${state.reach.profile.id}.${state.reach.value}`);
  if (state.satCloud != null) h.set('sc', String(state.satCloud));
  const w = prefsHash();
  if (w) h.set('w', w);
  history.replaceState(null, '', `#${String(h).replace(/%2C/g, ',')}`);
}

// ---------- map ----------
// The city box with `m` degrees around it: how far the map lets you pan.
const pad = ([[s, w], [n, e]], m) => [[s - m, w - m], [n + m, e + m]];
const map = L.map('map', { zoomControl: false, minZoom: 11, maxBounds: CITY.maxBounds || pad(CITY.bounds, 0.25) })
  .setView(CITY.center, CITY.zoom);
L.control.zoom({ position: 'bottomleft' }).addTo(map);
L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');

const baseLayers = {};
for (const b of BASEMAPS) {
  baseLayers[b.id] = L.tileLayer(b.url, {
    maxZoom: 21, maxNativeZoom: b.maxNativeZoom, className: b.className || '',
    attribution: `${esc(SOURCES[b.source].publisher)} (${esc(SOURCES[b.source].licence)})`,
  });
}
function setBase(id) {
  if (!baseLayers[id]) id = 'light';
  Object.values(baseLayers).forEach((l) => map.removeLayer(l));
  baseLayers[id].addTo(map).bringToBack();
  state.base = id;
  document.querySelectorAll('input[name=base]').forEach((i) => { i.checked = i.value === id; });
  writeHash();
}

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
        layer = L.tileLayer(`${host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, {
          opacity: cfg.opacity, maxNativeZoom: 7, maxZoom: 21, attribution: 'Radar: RainViewer',
          crossOrigin: 'anonymous', // so the tiles can be read to tell "no rain" from "not working"
        });
        layer._label = new Date(f.time * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: CITY.timezone });
        watchRain(cfg, layer);
      }
    } catch { /* handled below */ }
  } else if (cfg.kind === 'sentinel') {
    return satelliteLayer(cfg); // not kept in overlayLayers: a new cloud limit or a failure asks again
  } else if (cfg.kind === 'worldcover') {
    try { layer = await landCoverLayer(cfg); } catch { cfg._why = 'could not be read'; }
  } else if (cfg.kind === 'areas') {
    // Zones drawn from a saved city map (FEEDS of kind 'kml-areas', or a file next to the site in
    // `areasUrl`). Not clickable themselves: a click on the map opens the core sample, whose card
    // says which zone the spot is in.
    try { await loadAreas(cfg); } catch { /* not saved yet: said below */ }
    if (cfg.areas?.length) {
      layer = L.featureGroup(cfg.areas.map((a) => L.polygon(a.polygons, {
        interactive: false, color: a.color, weight: 1.5, opacity: 0.9, fillColor: a.color, fillOpacity: cfg.opacity ?? 0.35,
        dashArray: a.dash ? '4 4' : null,
      })), { attribution: esc(SOURCES[cfg.source].publisher) });
    } else cfg._why = 'not saved yet';
  } else {
    const res = await resolveLayer(cfg);
    if (res.name) {
      layer = L.tileLayer.wms(cfg.url, {
        layers: res.name, format: 'image/png', transparent: true, version: '1.3.0', opacity: cfg.opacity,
        maxZoom: 21, minZoom: cfg.minZoom || 0, attribution: esc(SOURCES[cfg.source].publisher),
      });
    }
  }
  overlayLayers[cfg.id] = layer;
  return layer;
}

// Areas kept in a file next to the site (`cfg.areasUrl`, turned into areas by `cfg.toAreas`), read
// the first time the layer is shown or a spot is drilled, so the page itself stays light.
function loadAreas(cfg) {
  if (cfg.areas || !cfg.areasUrl) return Promise.resolve(cfg.areas || []);
  cfg._areas ||= fetch(cfg.areasUrl)
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((f) => (cfg.areas = cfg.toAreas ? cfg.toAreas(f) : f.areas || []))
    .catch((e) => { cfg._areas = null; throw e; });
  return cfg._areas;
}

// Land cover (ESA WorldCover 2021), drawn and read from our own copy of the map around Leuven
// (data/worldcover-leuven.tif, cut from ESA's files on AWS: see js/worldcover.js). No outside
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
    if (!wet && !told && !booting) toast(`☀️ No rain on the radar over this part of ${CITY.name} right now (as of ${layer._label}).`, 5000);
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
      if (cfg.kind === 'sentinel' && !booting) toast(`😕 No satellite image: ${cfg._why || 'not available right now'}.`, 5000);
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
    if (tooFar && !booting) toast(`🔍 ${tn(cfg.name)} only appear when you zoom in to street level.`, 4500);
  } else {
    if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
    if (cfg.kind === 'sentinel') { sat.seq++; busy(null); } // a search still running is no longer wanted
    if (status) status.textContent = '';
    state.layers.delete(cfg.id);
    renderLegends();
  }
  writeHash();
}

// ---------- latest satellite image (Sentinel-2, the way Vresto Lite finds and draws it) ----------
// Nothing is fetched until the visitor turns the layer on. The scene is the newest one covering
// the drilled spot (or the middle of the map), whatever the clouds unless a limit is set.
const sat = { scene: null, seq: 0 };
async function satelliteLayer(cfg) {
  const my = ++sat.seq;
  const c = map.getCenter();
  const where = state.point || { lat: c.lat, lon: c.lng };
  cfg._why = '';
  try {
    const [scene] = await Promise.all([latestScene(where.lat, where.lon, { maxCloud: state.satCloud }), loadLibs()]);
    if (my !== sat.seq) { cfg._why = 'superseded'; return null; }
    if (!scene) {
      if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
      cfg._why = state.satCloud != null ? `none under ${state.satCloud}% cloud this year` : 'no image found';
      return null;
    }
    if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
    const [w, s, e, n] = scene.bbox;
    const layer = sentinelLayer(L, scene, {
      bounds: [[s, w], [n, e]], zIndex: 0,
      attribution: `Contains modified Copernicus Sentinel data ${scene.date.slice(0, 4)}, via <a href="${esc(vrestoLiteUrl(where.lat, where.lon, map.getZoom(), scene, state.satCloud))}" target="_blank" rel="noopener">Vresto Lite</a>`,
    });
    layer._status = `${new Date(scene.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${scene.cloud != null ? ` · ${Math.round(scene.cloud)}% cloud` : ''}`;
    layer.on('add', () => baseLayers[state.base]?.bringToBack()); // under the other overlays, over the base map
    watchSatTiles(cfg, layer);
    sat.scene = scene;
    overlayLayers[cfg.id] = layer;
    if (!booting) toast(`🛰️ Found the Sentinel-2 image of ${niceDate(scene.date)}${scene.cloud != null ? `, ${Math.round(scene.cloud)}% cloudy` : ''}.`, 4000);
    return layer;
  } catch {
    cfg._why = my === sat.seq ? 'the satellite catalogue did not answer' : 'superseded';
    if (my === sat.seq && overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
    return null;
  }
}
// The image is read straight from a large file on AWS, tile by tile, which can take a while
// (longest the first time). Say so while it draws, and say plainly if it cannot be drawn.
function watchSatTiles(cfg, layer) {
  let ok = 0, bad = 0;
  const mine = () => map.hasLayer(layer) && overlayLayers[cfg.id] === layer;
  layer.on('loading', () => {
    if (!mine()) return;
    ok = bad = 0;
    setBusyStatus(cfg, 'drawing…');
    busy('🛰️ Drawing the satellite image… this can take up to a minute');
  });
  layer.on('tileload', () => { ok++; });
  layer.on('tileerror', () => { bad++; });
  layer.on('load', () => {
    if (!mine()) return;
    busy(null);
    const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
    status?.classList.remove('busy');
    if (bad && !ok) {
      setStatus(cfg, 'could not be drawn');
      toast('😕 The satellite image could not be drawn. Try again in a moment, or open it in Vresto Lite.', 6000);
    } else setStatus(cfg, layer._status);
  });
  layer.on('remove', () => { if (overlayLayers[cfg.id] === layer) busy(null); });
}
function satLegend() {
  const s = sat.scene;
  if (!s) return '';
  const c = map.getCenter();
  const when = new Date(s.datetime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: CITY.timezone });
  return `<p class="lg-note">🛰️ Taken ${esc(niceDate(s.date))} at ${esc(when)} by ${esc(s.platform || 'Sentinel-2')}, tile ${esc(s.tile)}. ${s.cloud != null ? `${Math.round(s.cloud)}% of the scene is cloud.` : ''}
    ${state.satCloud != null ? `Cloud limit ${state.satCloud}%.` : 'Newest image, whatever the clouds.'}</p>
    <p class="lg-note"><a href="${esc(vrestoLiteUrl(c.lat, c.lng, map.getZoom(), s, state.satCloud))}" target="_blank" rel="noopener">Compare dates in Vresto Lite ↗</a> · <a href="${esc(s.item)}" target="_blank" rel="noopener">scene record ↗</a></p>`;
}
// Vresto Lite (the satellite image browser) opened on the spot or the middle of the map.
const VRESTO_BTN = '<p class="sat-ask"><a class="pill" data-vresto target="_blank" rel="noopener" href="https://vresto-yannis20.vercel.app/" title="See this place in recent satellite pictures, compare dates (opens Vresto Lite)">🛰️ Look from space <small>(using vresto)</small> ↗</a></p>';
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-vresto]');
  if (!a) return;
  const c = map.getCenter();
  const p = state.point || { lat: c.lat, lon: c.lng };
  a.href = vrestoLiteUrl(p.lat, p.lon, Math.max(map.getZoom(), 13), sat.scene, state.satCloud); // set as the click happens, so it follows the map
});
function satOptsHtml() {
  return `<label class="sat-opts" title="Skip images cloudier than this">☁️ Clouds
    <select id="sat-cloud">${[null, ...SAT_CLOUD].map((v) => `<option value="${v ?? ''}"${v === state.satCloud ? ' selected' : ''}>${v == null ? 'any (newest image)' : `at most ${v}%`}</option>`).join('')}</select></label>`;
}
function setSatCloud(v) {
  state.satCloud = v === '' ? null : Number(v);
  writeHash();
  const cfg = OVERLAYS.find((o) => o.kind === 'sentinel');
  if (state.layers.has(cfg.id)) toggleOverlay(cfg, true);
}

// Layers that a server draws only when zoomed in: keep their 'zoom in to see' hint current.
map.on('zoomend', () => {
  for (const cfg of OVERLAYS.filter((o) => o.minZoom && state.layers.has(o.id))) {
    const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
    if (status) status.textContent = map.getZoom() < cfg.minZoom ? 'zoom in to see' : '';
  }
  updateZoomNotes();
});

// ---------- everyday places ----------
let places = null;
const placeLayers = {};
const placesReady = loadPlaces().then((p) => { places = p; return p; }).catch(() => null);

// The lines under a place's name in its popup: its details, the kind's note and any links.
function placeFacts(p, pt) {
  const rows = Object.entries(pt.tags || {}).map(([k, v]) => `<br><small><b>${esc(k.replace(/_/g, ' '))}:</b> ${esc(v)}</small>`);
  if (p.note) rows.push(`<br><small class="muted">${esc(p.note)}</small>`);
  for (const l of [pt.link, p.link].filter(Boolean)) rows.push(`<br><small><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)} ↗</a></small>`);
  return rows.join('');
}

// A place's popup, with an approved visitor edit applied (js/suggest.js) and ✏️ Suggest an edit.
function placePopup(p, pt) {
  const target = placeTarget({ osm: pt.osm, kind: p.id, lat: pt.lat, lon: pt.lon });
  const tags = pt.tags || {};
  const name = pt.name || one(tn(p.name));
  const ed = withEdit(target, { name, opening_hours: tags.opening_hours || '', website: tags.website || '' });
  const shownTags = { ...tags };
  for (const k of ['opening_hours', 'website']) { if (ed[k]) shownTags[k] = ed[k]; else delete shownTags[k]; }
  const source = p.source ? SOURCES[p.source].publisher : 'OpenStreetMap';
  return `<b>${esc(ed.name)}</b>${placeFacts(p, { ...pt, tags: shownTags })}${editNoteHtml(ed)}${reportBtn({
    item: pt.osm ? `${p.id}:${pt.osm}` : `${p.id}@${pt.lat.toFixed(5)},${pt.lon.toFixed(5)}`, layer: p.name, source, shown: `${p.icon} ${name} here`, lat: pt.lat, lon: pt.lon, ...placeCheck(p, pt),
    edit: target && { target, lat: pt.lat, lon: pt.lon, source, was: { name, category: p.id, opening_hours: tags.opening_hours, website: tags.website } },
  })}`;
}

function placeLayer(p) {
  if (placeLayers[p.id]) return placeLayers[p.id];
  const g = L.layerGroup();
  for (const pt of places?.[p.id] || []) {
    L.marker([pt.lat, pt.lon], {
      icon: L.divIcon({ className: 'poi', html: `<span style="--c:${p.color}"><b>${p.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }),
      title: pt.name || tn(p.name),
    }).bindPopup(() => placePopup(p, pt))
      .addTo(g);
  }
  placeLayers[p.id] = g;
  return g;
}

async function togglePlace(p, on) {
  const row = document.querySelector(`[data-layer="${p.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    await placesReady;
    if (row && !row.querySelector('input').checked) { if (status) status.textContent = ''; return; } // turned off while loading
    if (!places || (places.failed && !p.points)) { if (status) status.textContent = 'OpenStreetMap did not answer'; return; }
    placeLayer(p).addTo(map);
    if (status) status.textContent = `${places[p.id].length}`;
    state.layers.add(p.id);
    showLegend('places');
    // Places Overture Maps knows and OpenStreetMap does not, marked unverified (js/unverified.js).
    const extra = await toggleUnverified(map, p, true, places[p.id]);
    if (row && !row.querySelector('input').checked) toggleUnverified(map, p, false); // turned off meanwhile
    else {
      if (status) status.textContent = chipCount(places[p.id].length, extra);
      if (extra.unverified) renderLegends();
    }
  } else {
    if (placeLayers[p.id]) map.removeLayer(placeLayers[p.id]);
    toggleUnverified(map, p, false);
    if (status) status.textContent = '';
    state.layers.delete(p.id);
    renderLegends();
  }
  writeHash();
}

// ---------- signposted routes (lines) ----------
// Named routes become one clickable line each, with their length and a GPX download. Junction
// networks (ROUTES with `network`) are drawn thinner, one leg per line, with the junction numbers
// as small labels from zoom JUNCTION_ZOOM.
let routes = null;
const routeLayers = {};
const junctionLayers = {};
const JUNCTION_ZOOM = 15;
const routesReady = loadRoutes().then((r) => { routes = r; return r; }).catch(() => null);
const WAYMARKED = { hiking: 'hiking', foot: 'hiking', walking: 'hiking', bicycle: 'cycling', mtb: 'mtb' };
const routeRegistry = new Map();
let routeSeq = 0;

function routeTitle(r, rt) {
  if (r.network) return rt.from && rt.to ? t('routes.leg', { from: rt.from, to: rt.to }) : (rt.ref || one(r.name));
  return rt.name || rt.ref || one(r.name);
}
function routePopup(r, rt, l) {
  const at = l.getPopup()?.getLatLng() || l.getCenter();
  const id = String(++routeSeq);
  routeRegistry.set(id, { name: routeTitle(r, rt), lines: rt.lines, desc: `${r.name}, from OpenStreetMap (${rt.osm}). © OpenStreetMap contributors, ODbL.` });
  const relId = rt.osm?.split('/')[1];
  const wmt = relId && `https://${WAYMARKED[r.route[0]] || 'hiking'}.waymarkedtrails.org/#route?id=${relId}`;
  const facts = [
    rt.km ? esc(t('routes.km', { km: String(rt.km).replace('.', t('routes.decimal')) })) : '',
    rt.round ? `🔁 ${esc(t('routes.round'))}` : '',
    !r.network && rt.ref && rt.ref !== rt.name ? `ref ${esc(rt.ref)}` : '',
    rt.network && !r.network ? esc(rt.network) : '',
  ].filter(Boolean).join(' · ');
  return `<b>${esc(routeTitle(r, rt))}</b><br><small class="muted">${esc(r.name)}</small>${facts ? `<br><small>${facts}</small>` : ''}
    <p class="route-acts"><button type="button" class="chipbtn" data-gpx="${id}">⬇️ ${esc(t('routes.gpx'))}</button>${wmt ? ` <a class="chipbtn" href="${esc(wmt)}" target="_blank" rel="noopener">${esc(t('routes.whole'))} ↗</a>` : ''}</p>
    <small class="muted">${esc(t('routes.clipped'))}</small>
    ${reportBtn({ item: rt.osm ? `${r.id}:${rt.osm}` : `${r.id}:${rt.ref || rt.name || 'unnamed'}`, layer: r.name, source: 'OpenStreetMap', shown: routeTitle(r, rt), lat: at.lat, lon: at.lng, osm: true, check: [{ text: 'this route on OpenStreetMap', href: rt.osm ? `https://www.openstreetmap.org/${rt.osm}` : LINKS.osm(at.lat, at.lng) }] })}`;
}

function routeLayer(r) {
  if (routeLayers[r.id]) return routeLayers[r.id];
  const g = L.layerGroup();
  for (const rt of routes?.[r.id] || []) {
    const style = r.network ? { color: r.color, weight: 2.5, opacity: 0.85, dashArray: '6 4' } : { color: r.color, weight: 3.5, opacity: 0.8 };
    const line = L.polyline(rt.lines, style).bindPopup((l) => routePopup(r, rt, l));
    // A wider see-through line underneath makes thin lines easy to tap on a phone.
    L.polyline(rt.lines, { color: r.color, weight: 14, opacity: 0, interactive: true }).bindPopup((l) => routePopup(r, rt, l)).addTo(g);
    line.addTo(g);
  }
  routeLayers[r.id] = g;
  return g;
}

// The junction numbers of a network, as small round labels, only when zoomed in enough to read them.
function junctionLayer(r) {
  if (junctionLayers[r.id]) return junctionLayers[r.id];
  const g = L.layerGroup();
  const seen = new Set();
  for (const j of routes?.junctions?.[r.id] || []) {
    const key = `${j.ref}@${j.lat.toFixed(4)},${j.lon.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    L.marker([j.lat, j.lon], {
      keyboard: false, interactive: false,
      icon: L.divIcon({ className: 'junction', html: `<span style="--c:${r.color}">${esc(j.ref)}</span>`, iconSize: [26, 20], iconAnchor: [13, 10] }),
    }).addTo(g);
  }
  junctionLayers[r.id] = g;
  return g;
}
function syncJunctions() {
  for (const r of ROUTES.filter((x) => x.junction)) {
    const want = state.layers.has(r.id) && routes && map.getZoom() >= JUNCTION_ZOOM;
    const g = want ? junctionLayer(r) : junctionLayers[r.id];
    if (!g) continue;
    if (want && !map.hasLayer(g)) g.addTo(map);
    if (!want && map.hasLayer(g)) map.removeLayer(g);
  }
}
map.on('zoomend', syncJunctions);

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gpx]');
  if (!b) return;
  const rt = routeRegistry.get(b.dataset.gpx);
  if (rt) saveFile(fileNameFor(rt.name, 'gpx'), toGpx(rt), 'application/gpx+xml');
});

async function toggleRoute(r, on) {
  const row = document.querySelector(`[data-layer="${r.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    await routesReady;
    if (row && !row.querySelector('input').checked) { if (status) status.textContent = ''; return; } // turned off while loading
    if (!routes) { if (status) status.textContent = 'OpenStreetMap did not answer'; return; }
    routeLayer(r).addTo(map);
    if (status) status.textContent = `${routes[r.id].length}`;
    state.layers.add(r.id);
    syncJunctions();
    showLegend('routes');
  } else {
    if (routeLayers[r.id]) map.removeLayer(routeLayers[r.id]);
    if (status) status.textContent = '';
    state.layers.delete(r.id);
    syncJunctions();
    renderLegends();
  }
  writeHash();
}

// ---------- map key: one stacked legend for everything that is switched on ----------
// Sections never overlap: they stack in one scrolling panel, newest on top. On a phone only the
// newest section starts open, so the key stays small; tap a title to open another.
const legendOrder = [];
const legendOpen = new Map();
let booting = true;
let find = null; // the search box (js/find.js), set once it is ready

function showLegend(id) {
  const i = legendOrder.indexOf(id);
  if (i !== -1) legendOrder.splice(i, 1);
  legendOrder.unshift(id);
  if (isPhone()) for (const k of legendOpen.keys()) legendOpen.set(k, false);
  legendOpen.set(id, true);
  // On a phone the open key would cover most of the little map left between the header and the
  // sheet, so it stays a small button there and only nudges, to show something was added to it.
  if (!booting && !isPhone()) setLegendsMin(false);
  else if (!booting) bumpLegends();
  renderLegends();
}

function zoomNote(cfg) {
  if (!cfg?.minZoom) return '';
  return `<p class="lg-zoom" data-minzoom="${cfg.minZoom}"${map.getZoom() >= cfg.minZoom ? ' hidden' : ''}>🔍 <span>The publisher only draws this map when you zoom in to street level, so you won't see it yet.</span>
    <button type="button" data-zoomto="${cfg.minZoom}">Zoom in</button></p>`;
}

function updateZoomNotes() {
  document.querySelectorAll('#legends-body .lg-zoom').forEach((p) => { p.hidden = map.getZoom() >= +p.dataset.minzoom; });
  document.querySelectorAll('#legends-body .lg').forEach((sec) => {
    sec.classList.toggle('waiting', !!sec.querySelector('.lg-zoom:not([hidden])'));
  });
}

function renderLegends() {
  const sections = [];
  const sec = (id, title, body, sub = '') => {
    const open = legendOpen.get(id) ?? !isPhone();
    sections.push(`<section class="lg" data-lg="${id}">
      <button type="button" class="lg-title" aria-expanded="${open}"><span>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><i aria-hidden="true"></i></button>
      <div class="lg-content"${open ? '' : ' hidden'}>${body}</div></section>`);
  };
  // "OpenStreetMap, data from 24 Nov": the oldest copy among the layers shown.
  const osmSub = (names) => {
    const d = names.map((n) => OSM_DATES[n]).filter(Boolean).sort()[0];
    return d ? t('legend.osmAsOf', { date: new Date(d).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) }) : 'OpenStreetMap';
  };
  const placeOn = PLACES.filter((p) => state.layers.has(p.id));
  // Hollow dashed pins: places from Overture Maps that nobody has checked yet (js/unverified.js).
  const unverifiedKey = (kinds) => (unverifiedShown(map, kinds.map((k) => k.id))
    ? `<p class="lg-lead lg-unverified"><i aria-hidden="true"></i>${esc(t('unverified.legend'))}</p>` : '');
  const routeOn = ROUTES.filter((r) => state.layers.has(r.id));
  if (state.layers.has(MY_LAYER)) routeOn.push({ id: MY_LAYER, name: t('my.title'), color: '#7c3aed' });
  for (const id of legendOrder) {
    if (id === 'places') {
      if (placeOn.length) {
        // Kinds the city keeps itself name their publisher instead of OpenStreetMap.
        const own = [...new Set(placeOn.filter((p) => p.source).map((p) => SOURCES[p.source]?.publisher).filter(Boolean))];
        const from = placeOn.every((p) => p.source) ? own.join(', ') : ['OpenStreetMap', ...own].join(', ');
        sec('places', 'Everyday places', `<p class="lg-lead">Pins from ${esc(from)}. Click a pin for its name and details.</p>${keyList(placeOn.map((p) => ({ kind: 'icon', icon: p.icon, c: p.color, label: tn(p.name) })))}${unverifiedKey(placeOn)}`, placeOn.some((p) => !p.source) ? osmSub(['places']) : '');
      }
      continue;
    }
    if (id === 'business') {
      const on = businessOn(state.layers);
      if (on.length) sec('business', t('biz.heading'), `<p class="lg-lead">Businesses mapped on OpenStreetMap by volunteers, copied here every week. Faded pins are closed right now by their opening hours. Click a pin for its hours, phone and website.</p>${keyList(on.map((b) => ({ kind: 'icon', icon: b.icon, c: b.color, label: bizName(b) })))}${unverifiedKey(on)}`, osmSub(on.map((b) => b.id)));
      continue;
    }
    if (id === 'routes') {
      const osmOn = routeOn.some((r) => r.id !== MY_LAYER);
      if (routeOn.length) sec('routes', 'Routes and trails', `<p class="lg-lead">${esc(t(osmOn ? 'routes.legend' : 'my.legend'))}</p><ul class="lg-items">${routeOn.map((r) => `<li><i class="sw sw-line${r.network ? ' sw-dash' : ''}" style="--c:${r.color}" aria-hidden="true"></i><span>${esc(tn(r.name))}</span></li>`).join('')}</ul>`, osmOn ? osmSub(['routes']) : '');
      continue;
    }
    if (id === 'score') {
      if (state.layers.has(SCORE_LAYER)) sec('score', t('score.layer'), scoreLegendHtml(), osmSub(['access']));
      continue;
    }
    if (id === 'visitor') {
      if (state.layers.has(SUGGEST_LAYER)) sec('visitor', t('suggest.layer.name'), `<p class="lg-lead">${esc(t('suggest.legend'))}</p>`, t('suggest.popup.source'));
      continue;
    }
    if (id === 'price') {
      const t = Object.keys(HOUSING.types).find((k) => state.layers.has(`price_${k}`));
      if (t) sec('price', `Home prices: ${HOUSING.types[t].short.toLowerCase()}s`, `<p class="lg-lead">Median sale price per municipality. Darker red means more expensive.</p><div class="legend">${$('#price-legend').innerHTML}</div>`, 'Statbel (Statistics Belgium)');
      continue;
    }
    const cfg = OVERLAYS.find((o) => o.id === id);
    if (!cfg || !state.layers.has(id)) continue;
    sec(id, tn(cfg.name), zoomNote(cfg) + legendBody(id, cfg) + (cfg.kind === 'sentinel' ? satLegend() : '') + (cfg.query ? '<p class="lg-tip">Click any spot on the map for the exact value there.</p>' : ''), SOURCES[cfg.source]?.publisher || '');
  }
  const layerCount = sections.length;
  if (layerCount || state.point) sec('symbols', 'Other marks on the map', keyList(mapSymbols(state.point && { title: reachTitle(), area: !!reach.area })));
  const items = activeItems();
  $('#legends-body').innerHTML = onMapHtml(items) + sections.join('');
  $('#legends-count').textContent = items.length ? String(items.length) : '';
  $('#legends').hidden = !items.length;
  document.body.classList.toggle('has-legends', !$('#legends').hidden);
  $('#map-clear').hidden = !items.length;
  $('#layers-clear').hidden = !items.length;
  updateZoomNotes();
}

$('#legends-body').addEventListener('click', (e) => {
  const off = e.target.closest('button[data-off]');
  if (off) return removeItem(off.dataset.off);
  const z = e.target.closest('button[data-zoomto]');
  if (z) {
    const zoom = +z.dataset.zoomto;
    if (state.point) focusPoint(state.point.lat, state.point.lon, zoom);
    else map.flyTo(map.getCenter(), zoom, { duration: 0.8 });
    return;
  }
  const t = e.target.closest('.lg-title');
  if (!t) return;
  const id = t.closest('.lg').dataset.lg;
  const open = t.getAttribute('aria-expanded') !== 'true';
  legendOpen.set(id, open);
  t.setAttribute('aria-expanded', String(open));
  t.nextElementSibling.hidden = !open;
});
function setLegendsMin(min) {
  document.body.classList.toggle('legends-min', min);
  $('#legends-toggle').setAttribute('aria-expanded', String(!min));
}
function bumpLegends() {
  const el = $('#legends-toggle');
  el.classList.remove('bump');
  void el.offsetWidth; // restart the animation
  el.classList.add('bump');
}
$('#legends-toggle').addEventListener('click', () => {
  const open = document.body.classList.contains('legends-min');
  setLegendsMin(!open);
  if (open && isPhone()) setFocus(false);
});

// ---------- home prices by municipality (choropleth) ----------
const priceLayers = {};
async function togglePrice(typeId, on) {
  const id = `price_${typeId}`;
  const status = document.querySelector(`[data-layer="${id}"] .status`);
  const legend = $('#price-legend');
  if (on) {
    if (status) status.textContent = 'loading…';
    try {
      const data = await loadHousing();
      if (!document.querySelector(`input[value="${id}"]`)?.checked) { if (status) status.textContent = ''; return; } // turned off while loading
      // One price layer at a time: they cover the same areas and share the legend.
      for (const other of Object.keys(priceLayers)) {
        if (other === typeId) continue;
        const box = document.querySelector(`input[value="price_${other}"]`);
        if (box?.checked) { box.checked = false; togglePrice(other, false); }
      }
      const g = priceLayer(L, data, typeId, esc);
      priceLayers[typeId] = g;
      g.addTo(map);
      if (status) status.textContent = `latest quarter`;
      legend.innerHTML = g._legend + '<small>Median sale price per municipality, most recent quarter Statbel published in the last year. Dashed grey: too few sales.</small>';
      // The price legend lives in the map key with the other legends (the drawer copy stays hidden).
      state.layers.add(id);
      showLegend('price');
    } catch {
      if (status) status.textContent = 'not available right now';
      const box = document.querySelector(`input[value="${id}"]`);
      if (box) box.checked = false;
      state.layers.delete(id);
      renderLegends();
    }
  } else {
    if (priceLayers[typeId]) map.removeLayer(priceLayers[typeId]);
    if (status) status.textContent = '';
    state.layers.delete(id);
    renderLegends();
  }
  writeHash();
}

// ---------- look and feel (presentation only; the data lives in config.js) ----------
const STRATUM_UI = {
  sky: { emoji: '☁️', depth: 'above' },
  surface: { emoji: '🌱', depth: '± 0 m' },
  outdoors: { emoji: '🌲', depth: 'out there' },
  rules: { emoji: '📜', depth: 'on paper' },
  water: { emoji: '💧', depth: 'just below' },
  underground: { emoji: '🪨', depth: 'deeper' },
  home: { emoji: '🏠', depth: 'on the market' },
  nearby: { emoji: '🚶', depth: '≤ 1.2 km' },
};
const ui = (id) => STRATUM_UI[id] || { emoji: '•', depth: '' };

// Places to start from on the welcome card. Coordinates checked with OpenStreetMap Nominatim.
const TRY = CITY.tryHere || [];

// A short message at the top. With `action` ({label, run}) it carries a button, such as Undo.
function toast(msg, ms = 2600, action = null) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.addEventListener('click', action.run);
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { hideToast(); action?.done?.(); }, ms);
}
function hideToast() {
  const el = $('#toast');
  el.classList.remove('show', 'has-action');
  el.querySelector('button')?.remove(); // nothing to tab to once it is gone
}

const isPhone = () => matchMedia('(max-width: 760px)').matches;
// "Something wrong here?", "Add a missing place" and the check-by-hand links: pinned under the
// readings on a wide screen, but at the end of the scroll on a phone, where height is scarce.
function placeCoreLinks() {
  const links = $('#core-links');
  const strata = $('#strata');
  if (!links || !strata) return;
  if (isPhone()) { if (links.parentElement !== strata) strata.appendChild(links); } else if (links.previousElementSibling !== strata) strata.after(links);
}
matchMedia('(max-width: 760px)').addEventListener('change', placeCoreLinks);

// Centre a point in the part of the map that no panel covers.
function focusPoint(lat, lon, zoom = map.getZoom(), { fly = true, onlyIfHidden = false } = {}) {
  const size = map.getSize();
  let dx = 0; let dy = 0;
  if (document.body.classList.contains('has-core')) {
    if (isPhone()) dy = ($('#core').offsetHeight - $('#top').getBoundingClientRect().bottom) / 2;
    else dx = ($('#core').offsetWidth + 12) / 2;
  }
  if (onlyIfHidden) {
    const p = map.latLngToContainerPoint([lat, lon]);
    const free = isPhone() ? p.y < size.y - $('#core').offsetHeight - 30 && p.y > $('#top').getBoundingClientRect().bottom + 50 : p.x < size.x - 2 * dx - 30;
    if (free) return;
  }
  const c = map.unproject(map.project([lat, lon], zoom).add([dx, dy]), zoom);
  if (fly) map.flyTo(c, zoom, { duration: 0.9 }); else map.setView(c, zoom);
}

// ---------- reporting mistakes ----------
// Popups carry their report context in a small registry, so the button only needs an id.
const reportCtx = new Map();
let reportSeq = 0;
function reportBtn(ctx) {
  const id = String(++reportSeq);
  reportCtx.set(id, ctx);
  // ctx.edit: {target, lat, lon, source, was} lets visitors suggest an edit to this place (openEdit).
  const edit = ctx.edit ? `<button type="button" class="flag flag-pop flag-edit" data-edit-place="${id}">${esc(t('suggest.edit.button'))}</button>` : '';
  return `<div class="pop-report" data-ctx="${id}">${checkHtml(ctx.check)}${votesHtml(ctx.item)}<span class="pop-acts">${edit}<button type="button" class="flag flag-pop" data-report="${id}">🚩 Report a mistake</button></span></div>`;
}
// The item key for a core sample card: the card at this spot, to about 10 m.
const spotItem = (key) => `${key}@${state.point.lat.toFixed(4)},${state.point.lon.toFixed(4)}`;
function cardCtx(cardEl) {
  return {
    item: spotItem(cardEl ? cardEl.dataset.key : 'spot'),
    layer: cardEl ? cardEl.dataset.title : 'The core sample as a whole',
    source: cardEl?.dataset.source || '', osm: cardEl?.dataset.osm === '1',
    check: cardEl ? cardEl._check : [viewerFor('dv', state.point.lat, state.point.lon), viewerFor('dov', state.point.lat, state.point.lon), viewerFor('osm', state.point.lat, state.point.lon)],
    shown: cardEl ? $('.body', cardEl).innerText.replace(/\s+/g, ' ').trim().slice(0, 300) : '',
    lat: state.point.lat, lon: state.point.lon, where: $('#core-place').textContent === 'This spot' ? '' : $('#core-place').textContent,
  };
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-comments]');
  if (t) return toggleComments(t);
  const v = e.target.closest('[data-metoo]');
  if (v) {
    const pop = v.closest('[data-ctx]');
    if (pop) return meToo({ ...reportCtx.get(pop.dataset.ctx), where: '' }, v);
    if (state.point) return meToo(cardCtx(v.closest('.card')), v);
    return;
  }
  const ed = e.target.closest('[data-edit-place]');
  if (ed) return openEdit(reportCtx.get(ed.dataset.editPlace)?.edit);
  if (e.target.closest('[data-suggest]') && state.point) {
    const where = $('#core-place').textContent;
    return openSuggest({ lat: state.point.lat, lon: state.point.lon, where: where === 'This spot' ? '' : where });
  }
  const b = e.target.closest('[data-report], [data-report-card]');
  if (!b) return;
  if (b.dataset.report) return openReport({ ...reportCtx.get(b.dataset.report), where: '' });
  if (state.point) openReport(cardCtx(b.closest('.card')));
});

// ---------- layer drawer ----------
const TILE = { z: 14, x: 8406, y: 5493 }; // a tile over the city centre, for the base map thumbnails

function buildDrawer() {
  const el = $('#layers-body');
  const baseHtml = BASEMAPS.map((b) => {
    const thumb = b.url.replace('{z}', TILE.z).replace('{x}', TILE.x).replace('{y}', TILE.y);
    return `<label class="base" title="${esc(tn(b.name))}"><input type="radio" name="base" value="${b.id}">
      <span class="thumb ${esc(b.className || '')}" style="background-image:url('${esc(thumb)}')"></span><span>${esc(tn(b.name).replace(/\s*\(.*\)/, '').replace('OpenStreetMap', 'OSM'))}</span></label>`;
  }).join('');
  const groups = STRATA.filter((s) => s.id !== 'nearby').map((s) => {
    const items = OVERLAYS.filter((o) => o.group === s.id);
    if (!items.length) return '';
    return `<h3 style="--c:var(--${s.id})"><span class="dot">${ui(s.id).emoji}</span>${esc(t(`stratum.${s.id}`))}</h3>` + items.map((o) => `
      <label class="row" data-layer="${o.id}" title="${esc(o.explain || '')}" style="--c:var(--${s.id})">
        <input type="checkbox" value="${o.id}"><span class="switch"></span><span class="label">${esc(tn(o.name))}</span><em class="status"></em>
      </label>${o.kind === 'sentinel' ? satOptsHtml() : ''}`).join('') + (s.id === 'sky' ? VRESTO_BTN : '');
  }).join('');
  const placeHtml = `<h3 style="--c:var(--nearby)"><span class="dot">📍</span>Everyday places</h3><div class="chips">` + PLACES.map((p) => `
      <label class="chip" data-layer="${p.id}" style="--c:${p.color}">
        <input type="checkbox" value="${p.id}"><span class="emo">${p.icon}</span><span>${esc(tn(p.name))}</span><em class="status"></em>
      </label>`).join('') + '</div>';
  const routeHtml = ROUTES.length ? `<h3 style="--c:var(--outdoors)"><span class="dot">🥾</span>Routes and trails</h3><div class="chips">` + ROUTES.map((r) => `
      <label class="chip" data-layer="${r.id}" style="--c:${r.color}">
        <input type="checkbox" value="${r.id}"><span class="emo">${r.icon}</span><span>${esc(tn(r.name))}</span><em class="status"></em>
      </label>`).join('') + '</div>' : '';
  const homeHtml = !HOUSING ? '' : `<h3 style="--c:var(--home)"><span class="dot">🏠</span>Home prices (Statbel)</h3>` + Object.entries(HOUSING.types).map(([id, t]) => `
      <label class="row" data-layer="price_${id}" title="Median sale price per municipality, latest published quarter" style="--c:var(--home)">
        <input type="checkbox" value="price_${id}"><span class="switch"></span><span class="label">${esc(t.short)}s</span><em class="status"></em>
      </label>`).join('') + '<p class="legend" id="price-legend" hidden></p>';
  el.innerHTML = `<h3><span class="dot">🖼️</span>Base map</h3><div class="bases">${baseHtml}</div>${groups}${homeHtml}${placeHtml}${suggestLayerHtml()}${businessHtml()}${routeHtml}${myRoutesHtml()}${scoreChipHtml()}`;
  bindMyRoutes(el);
  initBusinessPanel();

  el.addEventListener('change', () => renderLegends()); // the "On the map" chips show a layer while it loads
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sat-cloud') return setSatCloud(t.value);
    if (t.name === 'base') return setBase(t.value);
    const o = OVERLAYS.find((x) => x.id === t.value);
    if (o) return toggleOverlay(o, t.checked);
    const p = PLACES.find((x) => x.id === t.value);
    if (p) return togglePlace(p, t.checked);
    const bz = BUSINESSES.find((x) => x.id === t.value);
    if (bz) return toggleBusiness(bz, t.checked);
    const r = ROUTES.find((x) => x.id === t.value);
    if (r) return toggleRoute(r, t.checked);
    if (t.value === SUGGEST_LAYER) return toggleSuggestLayer(t.checked);
    if (t.value === MY_LAYER) return showMyRoutes(t.checked);
    if (t.value === SCORE_LAYER) return toggleScoreLayer(t.checked);
    if (t.value?.startsWith('price_')) return togglePrice(t.value.slice(6), t.checked);
  });
}

// The personal score map (js/everyday.js): the weekly grid of distances, coloured with the visitor's weights.
async function toggleScoreLayer(on) {
  const status = document.querySelector(`[data-layer="${SCORE_LAYER}"] .status`);
  if (on) { state.layers.add(SCORE_LAYER); showLegend('score'); } else state.layers.delete(SCORE_LAYER);
  writeHash();
  if (status) status.textContent = on ? '…' : '';
  const ok = await toggleScoreMap(on);
  if (status) status.textContent = on && !ok ? t('score.none') : '';
  renderLegends();
}

function setDrawer(open) {
  document.body.classList.toggle('drawer-open', open);
  $('#btn-layers').setAttribute('aria-pressed', String(open));
}

// ---------- the core sample panel ----------
let marker = null;
let walkRing = null;
let drillId = 0;
let drillCount = 0;

const WMO = {
  0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain',
  66: 'freezing rain', 67: 'heavy freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light showers', 81: 'showers', 82: 'violent showers', 85: 'snow showers', 86: 'heavy snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};
const wmoEmoji = (c) => (c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️');
const WORLDCOVER = { 10: 'Trees', 20: 'Shrubland', 30: 'Grassland', 40: 'Cropland', 50: 'Built-up', 60: 'Bare or sparse vegetation', 70: 'Snow and ice', 80: 'Open water', 90: 'Herbaceous wetland', 95: 'Mangroves', 100: 'Moss and lichen' };
const WORLDCOVER_EMOJI = { 10: '🌳', 20: '🌿', 30: '🌾', 40: '🚜', 50: '🏘️', 60: '🏜️', 70: '❄️', 80: '🌊', 90: '🪷', 95: '🌴', 100: '🍄' };
const AQI = [[20, 'good', '😊'], [40, 'fair', '🙂'], [60, 'moderate', '😐'], [80, 'poor', '😷'], [100, 'very_poor', '😫'], [Infinity, 'extremely_poor', '☠️']];
// One row per pollutant: plain name, what it is, a coloured level and a bar over the EEA bands (js/air.js).
const aqRow = (r) => `<li class="aq-row" data-level="${r.levelId}">
    <div class="aq-head"><span class="aq-name">${esc(t(`air.${r.key}.name`))}</span><span class="aq-lvl">${esc(t(`air.level.${r.levelId}`))}</span></div>
    <div class="aq-bar" aria-hidden="true"><b style="left:${r.pos}%"></b></div>
    <p class="aq-foot"><span>${esc(t(`air.${r.key}.what`))}</span><span class="aq-raw">${r.value} µg/m³</span></p></li>`;

function translate(s) {
  const k = String(s).trim().toLowerCase();
  return GLOSSARY[k] ? `${GLOSSARY[k]} <span class="nl">(${esc(s)})</span>` : esc(s);
}
// Field names: plain English only, upper-cased first letter; the Dutch original is in the tooltip.
function fieldName(s) {
  const k = String(s).replace(/_/g, ' ').trim();
  const en = GLOSSARY[k.toLowerCase()];
  return en ? `<span title="${esc(k)}">${esc(en[0].toUpperCase() + en.slice(1))}</span>` : esc(k);
}
const BORING = /^(fid|gid|id|objectid|oidn|uidn|shape.*|geom.*|the_geom|bbox|ogc_fid|lengte|oppervl|area|perimeter|versie.*|datum.*|lbl.*|grbref|grb.*ref|uri|url|link|kleur|color|style.*)$/i;

// Some values read better formatted: areas, dates, decibel classes.
const FIELD_FMT = {
  OPPERVL: (v) => `${Math.round(Number(v))} m²`,
  categorie: (v) => { const m = String(v).match(/^Lden(\d\d)(\d\d)?$/i); return m ? (m[2] ? `${m[1]}–${+m[2] + 1} dB` : `${m[1]} dB or more`) : v; },
};
const isDate = (v) => /^\d{4}-\d{2}-\d{2}/.test(String(v));
const niceDate = (v) => new Date(String(v).slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function propsHtml(feats, cfg) {
  if (cfg.id === 'dtm') {
    const h = Number(feats[0]?.['Pixel Value'] ?? feats[0]?.['Stretched value']);
    if (Number.isFinite(h)) return `<p class="big">⛰️ ${h.toFixed(1)} m <small>above sea level</small></p>`;
  }
  if (cfg.id === 'worldcover') {
    const v = Object.values(feats[0] || {}).map(Number).find((n) => WORLDCOVER[n]);
    if (v) return `<p class="big">${WORLDCOVER_EMOJI[v] || ''} ${WORLDCOVER[v]}</p>`;
  }
  if (cfg.classes) {
    // Coded values with a legend in config: show the class, worst first.
    const codes = feats.map((f) => Number(f[cfg.classes.field])).filter((n) => cfg.classes.values[n]);
    if (codes.length) return `<p class="big">${esc(cfg.classes.values[Math.max(...codes)])}</p>`;
  }
  if (cfg.fields) feats = feats.map((f) => Object.fromEntries(cfg.fields.filter((k) => f[k] != null && f[k] !== '').map((k) => [k, f[k]])));
  return feats.slice(0, 3).map((f) => {
    const rows = Object.entries(f).filter(([k, v]) => v !== null && v !== '' && (cfg.fields || !BORING.test(k)) && String(v).length < 200).slice(0, 6);
    if (!rows.length) return '<p class="muted">Mapped here (no details returned).</p>';
    const val = (k, v) => (FIELD_FMT[k] ? esc(FIELD_FMT[k](v)) : isDate(v) ? esc(niceDate(v)) : translate(v));
    return `<dl>${rows.map(([k, v]) => `<dt>${fieldName(k)}</dt><dd>${val(k, v)}</dd>`).join('')}</dl>`;
  }).join('');
}

function section(s, i) {
  const u = ui(s.id);
  return `<section class="stratum s-${s.id}" id="st-${s.id}" style="--i:${i}">
    <span class="badge" aria-hidden="true">${u.emoji}</span>
    <header><span class="depth">${esc(u.depth)}</span><h2>${esc(t(`stratum.${s.id}`))}</h2><p>${esc(t(`stratum.${s.id}.tagline`))}</p></header>
    <div class="cards"></div>
  </section>`;
}

// Progress across all the readings of one drill.
const progress = { total: 0, done: 0, failed: 0 };
function updateProgress() {
  const { total, done, failed } = progress;
  $('#progress-fill').style.width = `${total ? (done / total) * 100 : 0}%`;
  const box = $('.progress');
  const finished = total && done >= total;
  box.classList.toggle('done', !!finished);
  $('#progress-text').textContent = finished
    ? `✓ ${t('progress.done', { ok: total - failed, total })}${failed ? ` · ${t('progress.unreachable', { n: failed })}` : ''}`
    : t('progress.drilling', { done, total });
}

// Links that let anyone double-check a card against the publisher: the raw answer and a viewer.
const checkHtml = (links) => (links?.length ? `<p class="check">🔍 Check the source: ${links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)} ↗</a>`).join(' · ')}</p>` : '');
const viewerFor = lookupLink;
const osmLink = (pt) => (pt.osm ? `https://www.openstreetmap.org/${pt.osm}` : LINKS.osm(pt.lat, pt.lon));
// Where to check a place by hand: its OpenStreetMap feature, or for a kind the city keeps itself
// (a `source` and no OpenStreetMap id) the publisher's page, with no "fix it on OpenStreetMap" hint.
const placeCheck = (p, pt) => (p.source && !pt.osm && SOURCES[p.source]?.url
  ? { osm: false, check: [{ text: SOURCES[p.source].title, href: SOURCES[p.source].url }] }
  : { osm: true, check: [{ text: 'this item on OpenStreetMap', href: osmLink(pt) }] });

function card(stratumId, key, title, sourceId, check = []) {
  const box = $(`#st-${stratumId} .cards`);
  const el = document.createElement('div');
  el.className = 'card loading';
  el.dataset.key = key;
  const src = SOURCES[sourceId];
  el.innerHTML = `<h4>${esc(title)}</h4><div class="body"><span class="dig"><i></i>digging…</span></div>
    <footer><span>${src ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.publisher)}</a> · ${esc(src.licence)}` : ''}</span><span class="foot-r"><span class="vote-slot"></span><button type="button" class="flag" data-report-card title="Report a mistake in this card">🚩 Report</button></span></footer>${checkHtml(check)}`;
  el._check = check;
  if (state.point) {
    const item = spotItem(key);
    countsReady.then(() => { if (el.isConnected) $('.vote-slot', el).innerHTML = votesHtml(item); });
  }
  el.dataset.title = title;
  el.dataset.source = src?.publisher || '';
  el.dataset.osm = sourceId === 'osm' ? '1' : '';
  box.appendChild(el);
  progress.total++;
  updateProgress();
  let settled = false;
  const settle = (failed) => {
    if (settled) return;
    settled = true;
    progress.done++;
    if (failed) progress.failed++;
    updateProgress();
  };
  return {
    set(html) { el.classList.remove('loading'); el.classList.add('landed'); $('.body', el).innerHTML = html; settle(false); },
    fail(msg, link) {
      el.classList.remove('loading'); el.classList.add('failed');
      $('.body', el).innerHTML = `<p class="muted shrug"><span>${esc(msg)}${link ? ` <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : ''}</span></p>`;
      settle(true);
    },
  };
}

// ---------- reach: how far you can get from the spot ----------
const metres = (d) => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(/\.0$/, '')} km`);
// The straight-line radius for the current choice: metres as chosen, or minutes at the profile's speed.
function reachMetres() {
  const { profile, value } = state.reach;
  return profile.id === 'dist' ? value : (profile.kmh * 1000 / 60) * value;
}
function reachTitle() {
  const { profile, value } = state.reach;
  if (profile.id === 'dist') return `Within ${metres(value)}`;
  if (profile.id === 'walk') return `Within a ${value}-minute walk`;
  return `Within ${value} minutes ${profile.label}`;
}
function travelLabel(d) {
  const { profile } = state.reach;
  if (profile.id === 'dist') return metres(d);
  const mins = Math.max(1, Math.round(d / (profile.kmh * 1000 / 60)));
  return `${metres(d)} · ${mins} min ${profile.id === 'walk' ? 'walk' : profile.label}`;
}

// What the map knows about the reach of the current spot. `area` is the street-following shape
// from the routing service once it has answered; until then (or if it can't) the circle stands in.
const reach = { area: null, status: 'circle', key: '' };
let reachArea = null;
let reachTimer = 0;
const reachKey = () => `${state.point?.lat},${state.point?.lon},${state.reach.profile.id},${state.reach.value}`;
const inReach = (pt, d) => (reach.area ? insideArea(pt, reach.area) : d <= reachMetres());

const RING = { color: '#8b5cf6', weight: 2, dashArray: '2 8', lineCap: 'round', fillColor: '#8b5cf6', fillOpacity: 0.05, interactive: false };
function drawReach() {
  const p = state.point;
  if (!p) return;
  if (reachArea) { map.removeLayer(reachArea); reachArea = null; }
  if (reach.area) {
    reachArea = L.polygon(reach.area, { color: '#8b5cf6', weight: 2, lineJoin: 'round', fillColor: '#8b5cf6', fillOpacity: 0.1, interactive: false }).addTo(map);
  }
  const ringStyle = reach.area ? { ...RING, opacity: 0.35, fillOpacity: 0 } : RING;
  if (walkRing) walkRing.setLatLng([p.lat, p.lon]).setRadius(reachMetres()).setStyle(ringStyle);
  else walkRing = L.circle([p.lat, p.lon], { ...ringStyle, radius: reachMetres() }).addTo(map);
  renderLegends();
}

// Ask the routing service for the street-following area, once the visitor has settled on a spot
// and a profile for a moment (FOSSGIS allows one request a second; answers are cached for a week).
function updateReach() {
  const p = state.point;
  clearTimeout(reachTimer);
  reach.area = null;
  reach.key = reachKey();
  const { profile, value } = state.reach;
  reach.status = profile.costing ? 'loading' : 'circle';
  drawReach();
  refreshNearby();
  if (!p || !profile.costing) return;
  const key = reach.key;
  reachTimer = setTimeout(() => {
    isochrone(p.lat, p.lon, profile, value).then((area) => {
      if (key !== reach.key) return;
      reach.area = area;
      reach.status = 'streets';
      drawReach();
      refreshNearby();
    }).catch(() => {
      if (key !== reach.key) return;
      reach.status = 'failed';
      refreshNearby();
    });
  }, 800);
}

function reachControlsHtml() {
  const { profile, value } = state.reach;
  const steps = profile.id === 'dist' ? TRAVEL_METRES : TRAVEL_MINUTES;
  const idx = Math.max(0, steps.indexOf(value));
  // Folded into one line by default, so what is near comes first; the header already says how far.
  return `<details class="reach"${reachOpen ? ' open' : ''}><summary><span class="reach-now"><span aria-hidden="true">${profile.icon}</span> ${esc(profile.name)} · <b>${profile.id === 'dist' ? metres(value) : `${value} min`}</b></span><span class="reach-change">${esc(t('reach.change'))}</span></summary>
    <div role="group" aria-label="${esc(t('reach.aria'))}">
    <div class="reach-modes">${TRAVEL.map((t) => `<button type="button" data-mode="${t.id}" aria-pressed="${t.id === profile.id}" title="${esc(t.name)}${t.hint ? ` (${esc(t.hint)})` : ''}"><span aria-hidden="true">${t.icon}</span> ${esc(t.name)}</button>`).join('')}</div>
    <label class="reach-range"><span class="reach-what">${profile.id === 'dist' ? 'Radius' : 'Time'}</span>
      <input type="range" min="0" max="${steps.length - 1}" step="1" value="${idx}" aria-valuetext="${esc(reachTitle())}">
      <output>${profile.id === 'dist' ? metres(value) : `${value} min`}</output></label>
    <p class="reach-note" aria-live="polite"></p>
  </div></details>`;
}
let reachOpen = false;
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.reach')) reachOpen = e.target.open; }, true);
function reachNoteHtml() {
  const { profile } = state.reach;
  const r = `about ${metres(reachMetres())}`;
  if (profile.id === 'dist') return `📏 A plain circle of ${metres(reachMetres())} around the spot.`;
  const p = state.point;
  const src = `<a href="${esc(SOURCES.valhalla.url)}" target="_blank" rel="noopener">Valhalla by FOSSGIS</a> on <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> data (<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">fix the map</a>) · <a href="${esc(isochroneUrl(p.lat, p.lon, profile, state.reach.value))}" target="_blank" rel="noopener">raw answer ↗</a>`;
  if (reach.status === 'streets') return `🛣️ The shaded area follows real streets and paths ${esc(profile.label)} (${profile.kmh} km/h). The faint circle is the straight-line ${r}.<br><small>${src}</small>`;
  if (reach.status === 'loading') return `⏳ Working out which streets you can reach… Meanwhile the dotted circle shows a straight-line estimate (${r} at ${profile.kmh} km/h).`;
  return `⚠️ The route service did not answer, so this is a <b>straight-line estimate</b>: ${r} at ${profile.kmh} km/h. Real streets usually reach less far.`;
}
function syncReachControls() {
  const box = $('#st-nearby .reach');
  if (!box) return;
  box.outerHTML = reachControlsHtml();
  $('#st-nearby .reach-note').innerHTML = reachNoteHtml();
}
function setReach(profileId, value) {
  const profile = TRAVEL.find((t) => t.id === profileId) || TRAVEL[0];
  const steps = profile.id === 'dist' ? TRAVEL_METRES : TRAVEL_MINUTES;
  if (!steps.includes(value)) value = profile.id === 'dist' ? Math.round(reachMetres() / 250) * 250 : state.reach.profile.id === 'dist' ? 15 : state.reach.value;
  if (!steps.includes(value)) value = steps.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));
  const modeChanged = profile.id !== state.reach.profile.id;
  state.reach = { profile, value };
  writeHash();
  syncReachControls();
  updateReach();
  if (modeChanged) { travelChanged(); refreshEveryday(); loopsTravelChanged(); if (state.layers.has(SCORE_LAYER)) renderLegends(); }
}

// The Nearby cards are drawn from data already in hand, so changing the reach just redraws them.
// `targets` maps each row's key to what the map should point out when that row is tapped.
const nearbyCards = { nb: null, rc: null, lat: 0, lon: 0, all: false, targets: new Map() };
const NEAR_FIRST = 8;
document.addEventListener('click', (e) => { if (e.target.closest('[data-near-all]')) { nearbyCards.all = true; refreshNearby(); } });
function nearRow(key, icon, name, best, color, i, aria) {
  const R = reachMetres();
  const on = key === hl.key;
  return `<li class="${inReach(best, best.d) ? '' : 'far'}${on ? ' on' : ''}" style="--pc:${color};--n:${i}">
        <button type="button" data-hl="${esc(key)}" aria-pressed="${on}" title="Show which one on the map" aria-label="${esc(aria)}">${icon}</button>
        <span><span class="what"><b>${esc(name)}</b>${best.name ? ` · ${esc(best.name)}` : ''}</span>
        <span class="walk"><span class="meter"><i style="width:${Math.min(100, (best.d / R) * 100)}%"></i></span>${travelLabel(best.d)}</span></span></li>`;
}
function refreshNearby() {
  const head = $('#st-nearby header');
  if (head) {
    $('h2', head).textContent = reachTitle();
    $('.depth', head).textContent = `≤ ${metres(reachMetres())}`;
    const badge = $('#st-nearby .badge');
    if (badge) badge.textContent = state.reach.profile.icon;
  }
  const note = $('#st-nearby .reach-note');
  if (note) note.innerHTML = reachNoteHtml();
  const nb = $('#st-nearby .reach input');
  if (nb) nb.setAttribute('aria-valuetext', reachTitle());
  const { lat, lon } = nearbyCards;
  const here = { lat, lon };
  if (nearbyCards.nb && places) {
    const rows = PLACES.map((pl) => {
      let best = null;
      for (const pt of places[pl.id] || []) { const d = distance(here, pt); if (!best || d < best.d) best = { ...pt, d }; }
      return { pl, best };
    }).filter((r) => r.best).sort((a, b) => a.best.d - b.best.d);
    const close = rows.filter((r) => inReach(r.best, r.best.d)).length;
    for (const { pl, best } of rows) nearbyCards.targets.set(`p:${pl.id}`, { icon: pl.icon, color: pl.color, kind: one(tn(pl.name)), best, osm: best.osm });
    // The closest few first; the rest fold out, so a phone shows what is near without scrolling past 28 rows.
    const all = nearbyCards.all || rows.length <= NEAR_FIRST + 2;
    const shown = all ? rows : rows.slice(0, NEAR_FIRST);
    nearbyCards.nb.set(`<p class="big">${close} / ${rows.length} <small>${esc(t('near.count', { reach: reachTitle().toLowerCase() }))}</small></p>
      <ul class="nearby">${shown.map(({ pl, best }, i) => nearRow(`p:${pl.id}`, pl.icon, one(tn(pl.name)), best, pl.color, i, t('near.show_aria', { name: one(tn(pl.name)) }))).join('')}</ul>
      ${shown.length < rows.length ? `<p class="near-more"><button type="button" class="pill" data-near-all>${esc(t('near.all', { n: rows.length - shown.length }))}</button></p>` : ''}
      <p class="explain">${esc(t('near.explain'))} ${esc(t(reach.area ? 'near.faded_area' : 'near.faded_circle'))} ${esc(state.reach.profile.id === 'dist' ? t('near.straight') : t('near.straight_time', { kmh: state.reach.profile.kmh }))} ${esc(t('near.inside', { city: CITY.name }))}</p>`);
  }
  if (nearbyCards.rc && routes) {
    const rows = ROUTES.map((r) => {
      let best = null;
      for (const rt of routes[r.id] || []) {
        for (const line of rt.lines) {
          for (const [plat, plon] of line) {
            const d = distance(here, { lat: plat, lon: plon });
            if (!best || d < best.d) best = { name: routeTitle(r, rt), lat: plat, lon: plon, d, route: rt };
          }
        }
      }
      return { r, best };
    }).filter((x) => x.best).sort((a, b) => a.best.d - b.best.d);
    for (const { r, best } of rows) nearbyCards.targets.set(`r:${r.id}`, { icon: r.icon, color: r.color, kind: one(tn(r.name)), best, lines: best.route.lines });
    if (!rows.length) return nearbyCards.rc.set(`<p class="muted">${esc(t('near.no_routes'))}</p>`);
    nearbyCards.rc.set(`<ul class="nearby">${rows.map(({ r, best }, i) => nearRow(`r:${r.id}`, r.icon, one(tn(r.name)), best, r.color, i, t('near.show_aria', { name: one(tn(r.name)) }))).join('')}</ul>
      <p class="explain">${esc(t('routes.nearby_explain'))}</p>`);
  }
}

// ---------- pointing out one place from the Nearby list ----------
// Tapping a row puts a large labelled pin on that exact place, a dashed line from the spot to it,
// and, for places mapped as an area (a park, a playground, a station), its outline. The outline is
// asked from OpenStreetMap only for the one place tapped, and remembered for 30 days (data.js).
const hl = { key: '', seq: 0, layer: L.layerGroup().addTo(map) };
function markHighlightRows() {
  document.querySelectorAll('#st-nearby button[data-hl]').forEach((b) => {
    const on = b.dataset.hl === hl.key;
    b.setAttribute('aria-pressed', on);
    b.closest('li')?.classList.toggle('on', on);
  });
}
// The pointed-out place stays on the map when the sheet is lowered or closed, until the visitor
// takes it off (its chip in the map key, or Clear) or points out another one.
function clearHighlight() {
  const had = !!hl.key;
  hl.layer.clearLayers();
  hl.key = '';
  hl.item = null;
  hl.seq++;
  markHighlightRows();
  if (had) renderLegends();
}
// Fit bounds in the part of the map that no panel covers.
function fitClear(bounds) {
  const phone = isPhone();
  const core = document.body.classList.contains('has-core') ? $('#core') : null;
  const top = $('#top').getBoundingClientRect().bottom + 40;
  const right = core && !phone ? core.offsetWidth + 50 : 40;
  const bottom = core && phone && !document.body.classList.contains('core-min') ? core.offsetHeight + 30 : 60;
  map.flyToBounds(bounds, { paddingTopLeft: [40, top], paddingBottomRight: [right, bottom], maxZoom: 18, duration: 0.9 });
}
function highlight(key) {
  const t = nearbyCards.targets.get(key);
  if (!t) return;
  hl.layer.clearLayers();
  hl.key = key;
  hl.item = { icon: t.icon, kind: t.kind, color: t.color };
  const my = ++hl.seq;
  markHighlightRows();
  renderLegends();
  const { best, color } = t;
  const at = [best.lat, best.lon];
  const from = state.point && [state.point.lat, state.point.lon];
  const style = { color, interactive: false };
  if (t.lines) {
    // The whole route, with a white edge so it stands out from the base map and other layers.
    L.polyline(t.lines, { ...style, color: '#fff', weight: 9, opacity: 0.9 }).addTo(hl.layer);
    L.polyline(t.lines, { ...style, weight: 5, opacity: 1 }).addTo(hl.layer);
  }
  // Along streets and paths when the street graph knows the way (js/everyday.js), else a straight dashed line.
  const path = t.path?.();
  if (path?.length > 1) {
    const line = from ? [from, ...path, at] : path;
    L.polyline(line, { ...style, color: '#fff', weight: 7, opacity: 0.85 }).addTo(hl.layer);
    L.polyline(line, { ...style, weight: 4, opacity: 0.95, lineCap: 'round' }).addTo(hl.layer);
  } else if (from) L.polyline([from, at], { ...style, weight: 3, opacity: 0.9, dashArray: '2 8', lineCap: 'round' }).addTo(hl.layer);
  const title = `${t.kind}${best.name ? ` · ${best.name}` : ''}`;
  const pin = L.marker(at, {
    zIndexOffset: 2000, keyboard: false,
    icon: L.divIcon({ className: 'poi hl-pin', html: `<i class="hl-ring" style="--c:${color}"></i><span style="--c:${color}"><b>${t.icon}</b></span>`, iconSize: [40, 40], iconAnchor: [20, 40] }),
    title,
  }).bindTooltip(`<b>${esc(title)}</b><small>${esc(t.lines ? `nearest point: ${travelLabel(best.d)}` : t.label || travelLabel(best.d))}</small>`,
    { permanent: true, direction: 'top', offset: [0, -42], className: 'hl-tip', interactive: false })
    .addTo(hl.layer);
  // Show the spot and the place together, close enough to tell which one it is.
  const pts = from ? [from, at] : [at];
  if (from && distance(state.point, best) > 1500) fitClear(L.latLngBounds([at]).pad(0.002)); // far away: go to the place
  else fitClear(L.latLngBounds(pts).pad(0.15));
  if (!t.osm || t.lines) return;
  loadShape(t.osm).then((shapes) => {
    if (my !== hl.seq || !shapes.length) return;
    const outline = L.featureGroup(shapes.map((s) => (s.closed
      ? L.polygon(s.pts, { ...style, weight: 3, fillColor: color, fillOpacity: 0.28 })
      : L.polyline(s.pts, { ...style, weight: 5, opacity: 0.9 }))));
    // A white halo underneath keeps the edge readable on aerial photos.
    L.featureGroup(shapes.map((s) => (s.closed ? L.polygon : L.polyline)(s.pts, { interactive: false, color: '#fff', weight: 7, opacity: 0.8, fill: false }))).addTo(hl.layer);
    outline.addTo(hl.layer);
    const b = outline.getBounds();
    if (!map.getBounds().contains(b)) fitClear(from && distance(state.point, best) <= 1500 ? b.extend(from) : b);
  }).catch(() => {});
}

// Street name for the clicked spot, from OpenStreetMap Nominatim (one request per drill).
// Nominatim allows one request per second: wait until the visitor settles on a spot, round the
// point (about 10 m) so nearby clicks share the cached answer, and let politeFetch pace the rest.
async function placeName(lat, lon, stillWanted) {
  await new Promise((r) => setTimeout(r, 700));
  if (!stillWanted()) throw new Error('stale');
  const r = await politeFetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const a = (await r.json()).address || {};
  const street = a.road || a.pedestrian || a.footway || a.path || a.square || a.park || a.neighbourhood;
  const area = a.suburb || a.village || a.city_district || a.town || a.city;
  return { title: street ? `${street}${a.house_number ? ` ${a.house_number}` : ''}` : (area || ''), area: street ? area : '' };
}

async function drill(lat, lon, { pan = false } = {}) {
  const id = ++drillId;
  drillCount++;
  clearHighlight();
  nearbyCards.targets.clear();
  state.point = { lat, lon };
  writeHash();
  if (marker) map.removeLayer(marker);
  marker = L.marker([lat, lon], {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: 'drill', html: '<span class="ring"></span><span class="pin"><span><b>⛏️</b></span></span>', iconSize: [0, 0] }),
  }).addTo(map);

  const panel = $('#core');
  panel.hidden = false;
  document.body.classList.add('has-core');
  document.body.classList.remove('core-min', 'core-full');
  if (isPhone()) setDrawer(false);
  focusPoint(lat, lon, pan ? Math.max(map.getZoom(), 16) : map.getZoom(), { onlyIfHidden: !pan });

  $('#core-no').textContent = `#${drillCount}`;
  $('#core-place').textContent = 'This spot';
  $('#core-where').textContent = `${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
  placeName(lat, lon, () => id === drillId).then((n) => {
    if (id !== drillId || !n.title) return;
    $('#core-place').textContent = n.title;
    $('#core-where').textContent = `${n.area ? `${n.area} · ` : ''}${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
  }).catch(() => {});
  $('#core-links').innerHTML = `<button type="button" class="flag" data-report-card>🚩 Something wrong here?</button><button type="button" class="flag flag-add" data-suggest>${esc(t('suggest.button'))}</button> <span class="core-lookup">🔎 Check by hand: ${[...new Map(Object.values(LOOKUP).map((l) => [l.text, l])).values()].map((l) => `<a target="_blank" rel="noopener" href="${esc(l.url(lat, lon))}">${esc(l.text)}</a>`).join(' · ')}</span>`;
  $('#core-nav').innerHTML = STRATA.map((s) => `<button type="button" data-go="${s.id}" style="--c:var(--${s.id})">${ui(s.id).emoji} ${esc(t(s.id === 'nearby' ? 'stratum.nearby.tab' : `stratum.${s.id}`))}</button>`).join('');
  $('#strata').after($('#core-links')); // out of the way before the readings are replaced
  $('#strata').innerHTML = STRATA.map(section).join('');
  placeCoreLinks();
  $('#st-sky .cards')?.insertAdjacentHTML('afterend', VRESTO_BTN);
  $('#st-surface .cards')?.insertAdjacentHTML('afterend', '<p class="sat-ask"><button type="button" class="pill" data-sat>🛰️ Show the latest satellite image here</button></p>');
  $('#strata').scrollTop = 0;
  markNav();
  renderLegends();
  progress.total = 0; progress.done = 0; progress.failed = 0;
  const alive = () => id === drillId;

  // Sky
  const w = card('sky', 'weather', 'Weather now and rain in the next 24 hours', 'openmeteo', [{ text: 'raw forecast', href: API_URLS.weather(lat, lon) }, ...(CITY.weatherFallback ? [CITY.weatherFallback] : [])]);
  weather(lat, lon).then((j) => {
    if (!alive()) return;
    const c = j.current;
    const probs = j.hourly.precipitation_probability || [];
    const mm = j.hourly.precipitation || [];
    const times = j.hourly.time || [];
    const maxP = Math.max(0, ...probs);
    const next3 = mm.slice(0, 3).reduce((a, b) => a + (b || 0), 0);
    const firstWet = probs.findIndex((p) => p >= 50);
    const bars = probs.map((p, i) => `<i style="height:${Math.max(4, p)}%;--p:${p};--n:${i}" title="${times[i]?.slice(11, 16)} · ${p}% · ${mm[i]} mm"></i>`).join('');
    const verdict = firstWet === -1 ? `☂️ Leave the umbrella: rain is unlikely in the next 24 hours (highest chance ${maxP}%).`
      : firstWet === 0 ? `☔ Rain is likely right now (${probs[0]}%).`
      : `☔ Rain becomes likely around <b>${times[firstWet].slice(11, 16)}</b> (${probs[firstWet]}%).`;
    w.set(`<div class="wx"><span class="emo" aria-hidden="true">${wmoEmoji(c.weather_code)}</span>
        <div><p class="big">${Math.round(c.temperature_2m)} °C</p><p>${esc(WMO[c.weather_code] || 'weather code ' + c.weather_code)} · wind ${Math.round(c.wind_speed_10m)} km/h</p></div></div>
      <p>${verdict}${next3 > 0 ? ` About ${next3.toFixed(1)} mm expected in the next 3 hours.` : ''}</p>
      <div class="bars" aria-label="Chance of rain per hour">${bars}</div>
      <div class="bars-axis"><span>now</span><span>+12 h</span><span>+24 h</span></div>`);
  }).catch(() => alive() && w.fail('The forecast service did not answer.', CITY.weatherFallback));

  const aq = card('sky', 'air', 'Air quality', 'openmeteo', [{ text: 'raw model values', href: API_URLS.air(lat, lon) }, { text: 'IRCEL measurements', href: 'https://www.irceline.be/en' }]);
  airQuality(lat, lon).then((j) => {
    if (!alive()) return;
    const c = j.current;
    const [, level, face] = AQI.find(([max]) => c.european_aqi <= max) || [];
    const pos = Math.min(100, Math.max(0, c.european_aqi));
    const rows = rateAir(c);
    const main = worstAir(rows);
    aq.set(`<p class="big">${face} ${esc(t(`air.level.${level}`))} <small>· ${esc(t('air.index'))} ${Math.round(c.european_aqi)}</small></p>
      <div class="gauge" aria-hidden="true"><b style="left:${pos}%"></b><span style="left:0">${esc(t('air.level.good'))}</span><span style="right:0">${esc(t('air.level.very_poor'))}</span></div>
      <p class="aq-sum">${esc(t(`air.advice.${level}`))}${main && main.level > 0 ? ` ${esc(t('air.main', { name: t(`air.${main.key}.name`) }))}` : ''}</p>
      <ul class="aq-list">${rows.map(aqRow).join('')}</ul>
      <p class="explain">${esc(t('air.explain'))}</p>`);
  }).catch(() => alive() && aq.fail('The air quality service did not answer.', { href: 'https://www.irceline.be/en', text: 'IRCEL-CELINE' }));

  // Surface: elevation, shown as a stack of 3 m storeys.
  const el = card('surface', 'elev', 'Height above sea level', 'openmeteo', [{ text: 'raw value', href: API_URLS.elevation(lat, lon) }, viewerFor('dv', lat, lon)]);
  elevation(lat, lon).then((h) => {
    if (!alive()) return;
    const floors = Math.max(0, Math.round(h / 3));
    const stack = Array.from({ length: Math.min(floors, 14) }, (_, i) => `<i style="--n:${i}"></i>`).join('');
    el.set(`<div class="elev"><div class="stack" aria-hidden="true">${stack}</div><div>
        <p class="big">⛰️ ${Math.round(h)} m</p>
        <p>${floors ? `About ${floors} storeys above sea level.` : 'Practically at sea level.'}</p></div></div>
      <p class="explain">Copernicus DEM, 90 m resolution. For 1 m detail turn on the terrain height layer.</p>`);
  }).catch(() => alive() && el.fail('The elevation service did not answer.'));

  // WMS strata
  for (const cfg of OVERLAYS.filter((o) => o.query)) {
    const lyr = cfg.layer || cfg.fallback;
    const c = card(cfg.group, cfg.id, tn(cfg.name), cfg.source, [
      ...(lyr && cfg.kind !== 'worldcover' ? [{ text: 'raw answer', href: featureInfoUrl(cfg.url, lyr, lat, lon, cfg.radius || 15) }] : []),
      viewerFor(cfg.source, lat, lon)]);
    (async () => {
      if (cfg.kind === 'areas') {
        try { await loadAreas(cfg); } catch { if (alive()) c.fail('This map is not saved yet.', lookupLink(cfg.source, lat, lon)); return; }
        if (!alive()) return;
        const here = (cfg.areas || []).filter((a) => a.polygons.some((p) => inPolygon(lat, lon, p)));
        const body = here.length
          ? here.map((a) => `<p><i class="sw sw-fill" style="--c:${esc(a.color)};--c2:${esc(a.color)};--s:rgba(0,0,0,.25);--o:0.6" aria-hidden="true"></i> <b>${esc(a.label)}</b>${a.info ? `<br>${esc(a.info)}` : ''}</p>`).join('')
          : `<p class="muted">${esc(cfg.none || 'Nothing mapped at this spot.')}</p>`;
        return c.set(body + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''));
      }
      if (cfg.kind === 'worldcover') {
        let code = null;
        try { code = await landCoverAt(lat, lon); } catch { if (alive()) c.fail('The land cover map could not be read. Try reloading the page.', { href: WC_VIEWER, text: 'Look it up in the Terrascope viewer' }); return; }
        if (!alive()) return;
        if (!code) return c.set(`<p class="muted">This spot is outside the land cover map we keep for the ${esc(CITY.name)} area.</p>`);
        return c.set(propsHtml([{ class_code: code }], cfg) + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''));
      }
      const res = await resolveLayer(cfg);
      if (!alive()) return;
      if (!res.name) return c.fail('This layer could not be found on the service today.', lookupLink(cfg.source, lat, lon));
      const info = await featureInfo(cfg.url, res.name, lat, lon, cfg.radius || 15, cfg.infoFormat ? [].concat(cfg.infoFormat) : undefined);
      if (!alive()) return;
      if (info.error) return c.fail(`Live lookup ${info.error}.`, { ...lookupLink(cfg.source, lat, lon), text: 'Look it up by hand' });
      if (!info.features.length) return c.set(`<p class="muted">${cfg.radius ? `Nothing within about ${cfg.radius} m.` : 'Nothing mapped at this spot.'}</p>`);
      c.set(propsHtml(info.features, cfg) + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''));
    })().catch(() => alive() && c.fail('Lookup failed.'));
  }

  // Home: buying, renting, safety
  if (HOUSING) homeCards({ card, esc, lat, lon, alive });

  // Nearby
  nearbyCards.lat = lat; nearbyCards.lon = lon; nearbyCards.nb = null; nearbyCards.rc = null;
  $('#st-nearby .cards').insertAdjacentHTML('beforebegin', reachControlsHtml());
  forgetCard();
  nearbyCards.all = false;
  // What is near comes first: it is why most people drill. The cityScore sums it up below.
  const nb = card('nearby', 'nearby', t('near.title'), 'osm', [viewerFor('osm', lat, lon)]);
  placesReady.then((p) => {
    if (!alive()) return;
    if (!p || p.failed) return nb.fail(t('near.failed'));
    nearbyCards.nb = nb;
    refreshNearby();
  });
  const ev = card('nearby', 'services', t('every.title'), 'osm', [viewerFor('osm', lat, lon)]);
  everydayCard(ev, lat, lon, alive, nearbyCards.targets);

  const rc = card('nearby', 'routes', t('near.routes'), 'osm', [{ text: 'route map', href: `https://hiking.waymarkedtrails.org/#?map=15/${lat}/${lon}` }, viewerFor('osm', lat, lon)]);
  routesReady.then((rs) => {
    if (!alive()) return;
    if (!rs) return rc.fail(t('near.failed'));
    nearbyCards.rc = rc;
    refreshNearby();
  });
  loopsCard(card('nearby', 'loops', t('loops.title'), 'osm', [viewerFor('osm', lat, lon)]), lat, lon);
  if (TRANSIT.providers.length) transitCard(lat, lon, alive);
  updateReach();
}

// ---------- public transport: next departures from the stops near the spot ----------
function departureTime(d, now = Date.now()) {
  const when = Date.parse(d.expected || d.scheduled);
  const mins = Math.round((when - now) / 60e3);
  if (mins <= 0) return t('transit.now');
  if (mins < 60) return t('transit.in', { n: mins });
  return new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', timeZone: CITY.timezone }).format(when);
}
function departureRow(d) {
  const style = d.color ? ` style="background:${d.color};color:${d.textColor || '#fff'}"` : '';
  const late = d.cancelled ? `<small class="tx-late">${esc(t('transit.cancelled'))}</small>`
    : d.delay_min > 0 ? `<small class="tx-late">+${d.delay_min}′</small>` : '';
  const live = d.realtime ? `<i class="tx-live" title="${esc(t('transit.live'))}"></i>` : '';
  return `<li${d.cancelled ? ' class="tx-off"' : ''}><span class="tx-line"${style}>${MODES[d.mode] || MODES.other} ${esc(d.line)}</span>
    <span class="tx-head">${esc(d.headsign)}${d.track ? ` <small class="muted">· ${esc(t('transit.track', { n: d.track }))}</small>` : ''}</span>
    <span class="tx-time">${live}${esc(departureTime(d))}${late}</span></li>`;
}
function transitCard(lat, lon, alive) {
  const r = TRANSIT.radius;
  const c = card('nearby', 'transit', t('transit.title'), PROVIDERS[TRANSIT.providers[0]]?.source);
  nearbyDepartures({ lat, lon }, { ...TRANSIT, lang }).then((ans) => {
    if (!alive()) return;
    const check = ans.check ? `<p class="check">🔍 ${esc(t('transit.check'))} <a href="${esc(ans.check)}" target="_blank" rel="noopener">${esc(t('transit.raw'))} ↗</a></p>` : '';
    const src = SOURCES[ans.source];
    const via = ans.provider !== TRANSIT.providers[0] && src ? `<p class="explain">${esc(t('transit.via', { source: src.title }))}</p>` : '';
    if (!ans.stops.length) return c.set(`<p class="muted">${esc(t('transit.none', { m: r }))}</p>${check}`);
    c.set(ans.stops.map((s) => `<div class="tx-stop"><p><b>🚏 ${esc(s.name)}</b> <small class="muted">· ${metres(s.distance_m)}</small></p>
      ${s.departures.length ? `<ul class="tx-list">${s.departures.map(departureRow).join('')}</ul>` : `<p class="muted">${esc(t('transit.quiet'))}</p>`}</div>`).join('')
      + `<p class="explain">${esc(t('transit.explain'))}</p>${via}${check}`);
  }).catch(() => alive() && c.fail(t('transit.failed')));
}

function markNav() {
  const box = $('#strata');
  let cur = STRATA[0]?.id;
  for (const s of box.querySelectorAll('.stratum')) if (s.offsetTop - box.offsetTop <= box.scrollTop + 40) cur = s.id.slice(3);
  if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) cur = box.querySelector('.stratum:last-of-type')?.id.slice(3) || cur;
  document.querySelectorAll('#core-nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === cur));
}
$('#strata').addEventListener('scroll', markNav, { passive: true });
$('#core-nav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-go]');
  if (!b) return;
  const s = $(`#st-${b.dataset.go}`);
  $('#strata').scrollTo({ top: s.offsetTop - $('#strata').offsetTop });
  document.body.classList.remove('core-min');
});
$('#strata').addEventListener('click', (e) => {
  // The icon, or anywhere else on its row.
  const b = e.target.closest('button[data-hl]') || (!e.target.closest('a, button') && e.target.closest('ul.nearby li')?.querySelector('button[data-hl]'));
  if (!b) return;
  const key = b.dataset.hl;
  if (key === hl.key && !isPhone()) return clearHighlight(); // a second tap on the same row clears it
  if (isPhone()) document.body.classList.add('core-min');
  setTimeout(() => highlight(key), isPhone() ? 360 : 0);
});
$('#strata').addEventListener('click', (e) => {
  if (!e.target.closest('button[data-sat]')) return;
  const input = document.querySelector('#layers-body input[value="satellite"]');
  if (input.checked) {
    const s = sat.scene;
    toast(s ? `🛰️ Already showing the Sentinel-2 image of ${niceDate(s.date)}. Set a cloud limit under Layers for a clearer one.` : '🛰️ Fetching the image…', 4500);
    return;
  }
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  toast('🛰️ Fetching the newest Sentinel-2 image of this spot…');
});
$('#strata').addEventListener('click', (e) => {
  const b = e.target.closest('.reach button[data-mode]');
  if (b) setReach(b.dataset.mode, state.reach.value);
});
$('#strata').addEventListener('input', (e) => {
  if (!e.target.matches('.reach input[type=range]')) return;
  const steps = state.reach.profile.id === 'dist' ? TRAVEL_METRES : TRAVEL_MINUTES;
  const v = steps[Number(e.target.value)];
  state.reach.value = v;
  e.target.nextElementSibling.textContent = state.reach.profile.id === 'dist' ? metres(v) : `${v} min`;
  writeHash();
  updateReach();
});
function closeCore() {
  $('#core').hidden = true;
  document.body.classList.remove('has-core', 'core-min', 'core-full');
  if (marker) { map.removeLayer(marker); marker = null; }
  if (walkRing) { map.removeLayer(walkRing); walkRing = null; }
  if (reachArea) { map.removeLayer(reachArea); reachArea = null; }
  forgetCard();
  forgetLoops();
  clearTimeout(reachTimer);
  reach.key = '';
  state.point = null;
  drillId++;
  writeHash();
  renderLegends();
}
$('#core-close').addEventListener('click', closeCore);
const sheet = initSheet({ panel: $('#core'), handles: [$('#core-grip'), $('.core-head')], isPhone, onDismiss: closeCore });

// ---------- phones: keep the map free ----------
// Moving the map tidies everything away, the way map apps do: the core sample drops to its peek,
// the map key shrinks to its button, the welcome card and the layers sheet go. The "hide panels"
// button does the same and also folds the row of buttons under the search; a second tap brings
// them back.
function tidyForMap() {
  if (!isPhone()) return;
  if (document.body.classList.contains('drawer-open')) setDrawer(false);
  if (!$('#core').hidden && sheet.state() !== 'min') sheet.set('min');
  setLegendsMin(true);
  document.body.classList.add('welcome-hidden');
}
function setFocus(on) {
  document.body.classList.toggle('map-focus', on);
  const b = $('#btn-focus');
  if (b) {
    b.setAttribute('aria-pressed', String(on));
    b.title = t(on ? 'map.unfocus' : 'map.focus');
    b.setAttribute('aria-label', b.title);
  }
  if (on) tidyForMap();
  requestAnimationFrame(syncLayout);
}
map.on('dragstart quickzoomstart', () => { if (!booting) tidyForMap(); });
const FocusControl = L.Control.extend({
  options: { position: 'bottomright' },
  onAdd() {
    const b = L.DomUtil.create('button', 'focus-btn');
    b.id = 'btn-focus';
    b.type = 'button';
    b.title = t('map.focus');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f-in" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/><path class="f-out" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    L.DomEvent.disableClickPropagation(b);
    b.addEventListener('click', () => setFocus(!document.body.classList.contains('map-focus')));
    return b;
  },
});
// Double-tap zooms in and double-tap-and-drag zooms in and out (js/gestures.js), so a tap on the
// map drills only once it is clear it was not the first half of a double-tap.
initQuickZoom(map);
singleTap(map, (e) => {
  // On a phone the layers sheet covers most of the map: a tap on what is left of it closes the
  // sheet, like tapping outside any other sheet, instead of drilling a spot by accident.
  if (isPhone() && document.body.classList.contains('drawer-open')) return setDrawer(false);
  if (onMapTap(e.latlng)) return; // drawing a route (js/myroutes.js)
  drill(e.latlng.lat, e.latlng.lng);
  find?.mapPicked?.(); // a "click the map" answer to the search's where-are-you prompt (js/find.js)
});

// ---------- my location: the blue dot (js/locate.js) ----------
const locate = initLocate(map, {
  focus: (lat, lon, zoom, opts) => focusPoint(lat, lon, zoom, opts),
  drill: (lat, lon) => drill(lat, lon, { pan: true }),
  toast,
  inArea: (p) => L.latLngBounds(map.options.maxBounds).contains([p.lat, p.lon]),
  position: () => (isPhone() ? 'bottomright' : 'bottomleft'),
});

// ---------- search: "What are you looking for?" (js/find.js), else an address via Nominatim ----------
find = initFind({
  map, placesReady, routesReady, walkLabel: travelLabel, travelMode: () => state.reach.profile.id,
  getPlaces: () => places, getRoutes: () => routes, getPoint: () => state.point,
  drill: (lat, lon, opts) => drill(lat, lon, opts),
  myFix: () => locate.fix(), sawFix: (coords) => locate.saw(coords),
  showLayer: (id) => {
    const input = document.querySelector(`#layers-body input[value="${id}"]`);
    if (input && !input.checked) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
  },
  changed: () => renderLegends(),
});

// ---------- surprise me: drill a random spot ----------
const SURPRISE = ['🎲 Rolling the dice…', '🎯 Throwing a dart at the map…', '🪂 Parachuting in…', '🐿️ Following a squirrel…', ...(CITY.surprise ? [CITY.surprise] : [])];
$('#btn-surprise').addEventListener('click', () => {
  const [[s, w], [n, e]] = CITY.surpriseBounds || CITY.bounds;
  const lat = s + Math.random() * (n - s);
  const lon = w + Math.random() * (e - w);
  toast(SURPRISE[Math.floor(Math.random() * SURPRISE.length)]);
  drill(lat, lon, { pan: true });
});

// ---------- welcome card ----------
$('#try').insertAdjacentHTML('beforeend', TRY.map((t, i) => `<button type="button" data-i="${i}">${esc(t.name)}</button>`).join(''));
$('#try').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (b) { const t = TRY[+b.dataset.i]; drill(t.lat, t.lon, { pan: true }); }
});
$('#welcome-close').addEventListener('click', () => document.body.classList.add('welcome-hidden'));

// ---------- clearing the map: what is on, take one off, take all off, undo ----------
// Everything the visitor put on the map: switched-on layers (also those still loading), the
// results of a search and the picked spot with its reach area. The map key lists them as chips;
// a tap takes one off, the Clear button takes them all off, and Undo puts back what was there.
function activeItems() {
  const items = [];
  for (const input of document.querySelectorAll('#layers-body input[type="checkbox"]:checked')) {
    const id = input.value;
    const o = OVERLAYS.find((x) => x.id === id);
    const bz = BUSINESSES.find((x) => x.id === id);
    const p = PLACES.find((x) => x.id === id) || (bz && { ...bz, name: bizName(bz) }) || ROUTES.find((x) => x.id === id);
    const price = HOUSING && id.startsWith('price_') && HOUSING.types[id.slice(6)];
    if (o) items.push({ key: `l:${id}`, icon: ui(o.group).emoji, name: tn(o.name), c: `var(--${o.group})` });
    else if (p) items.push({ key: `l:${id}`, icon: p.icon, name: tn(p.name), c: p.color });
    else if (id === SUGGEST_LAYER) items.push({ key: `l:${id}`, icon: '🙋', name: t('suggest.layer.name'), c: '#0f766e' });
    else if (id === MY_LAYER) items.push({ key: `l:${id}`, icon: '🧭', name: t('my.title'), c: '#7c3aed' });
    else if (id === SCORE_LAYER) items.push({ key: `l:${id}`, icon: '🎯', name: t('score.layer'), c: '#0868ac' });
    else if (price) items.push({ key: `l:${id}`, icon: '🏠', name: `${price.short}s`, c: 'var(--home)' });
  }
  const s = find?.active();
  if (s) items.push({ key: 'search', icon: s.icon, name: t('clear.search', { name: s.name.toLowerCase() }), c: 'var(--accent)' });
  if (state.point) items.push({ key: 'spot', icon: '📍', name: t('clear.spot'), c: 'var(--nearby)' });
  if (hl.item) items.push({ key: 'hl', icon: hl.item.icon, name: t('clear.closest', { name: hl.item.kind.toLowerCase() }), c: hl.item.color });
  return items;
}
function onMapHtml(items) {
  if (!items.length) return '';
  return `<div class="on-map"><p class="on-map-t">${esc(t('clear.on_map'))} <small>${esc(t('clear.hint'))}</small></p><ul>${items.map((i) => `
    <li><button type="button" data-off="${esc(i.key)}" style="--c:${i.c}" aria-label="${esc(t('clear.remove', { name: i.name }))}" title="${esc(t('clear.remove', { name: i.name }))}">
      <span aria-hidden="true">${i.icon}</span><span>${esc(i.name)}</span><i aria-hidden="true">×</i></button></li>`).join('')}</ul></div>`;
}
const checkedLayers = () => [...document.querySelectorAll('#layers-body input[type="checkbox"]:checked')].map((i) => i.value);
function setLayer(id, on) {
  const input = document.querySelector(`#layers-body input[value="${id}"]`);
  if (!input || input.checked === on) return;
  input.checked = on;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
let undoSnap = null;
const snapshot = () => ({ layers: checkedLayers(), point: state.point && { ...state.point }, search: find?.snapshot() });
function offerUndo(snap, msg) {
  undoSnap = snap;
  toast(msg, 8000, { label: t('clear.undo'), run: undoClear, done: () => { if (undoSnap === snap) undoSnap = null; } });
}
function removeItem(key) {
  const item = activeItems().find((i) => i.key === key);
  if (!item) return;
  const snap = snapshot();
  if (key === 'spot') closeCore();
  else if (key === 'hl') clearHighlight();
  else if (key === 'search') find.clear();
  else setLayer(key.slice(2), false);
  renderLegends();
  offerUndo(snap, t('clear.removed', { name: item.name }));
}
function clearMap() {
  if (!activeItems().length) return;
  const snap = snapshot();
  for (const id of snap.layers) setLayer(id, false);
  if (snap.search) find.clear();
  if (state.point) closeCore();
  clearHighlight();
  renderLegends();
  offerUndo(snap, t('clear.done'));
}
// Puts back what was on before the last clear, leaving alone anything switched on since.
function undoClear() {
  const snap = undoSnap;
  if (!snap) return;
  undoSnap = null;
  hideToast();
  for (const id of snap.layers) setLayer(id, true);
  if (snap.point && !state.point) drill(snap.point.lat, snap.point.lon);
  if (snap.search && !find.active()) find.restore(snap.search);
  renderLegends();
}
$('#map-clear').addEventListener('click', clearMap);
$('#layers-clear').addEventListener('click', clearMap);
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || !undoSnap || e.target.matches('input, textarea, select')) return;
  e.preventDefault();
  undoClear();
});

// ---------- phones: quick searches, sheet sizes, popups clear of the header ----------
$('#quick').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-q]');
  if (!b) return;
  $('#q').value = b.dataset.q;
  $('#search').requestSubmit();
});
// The layers sheet closes with a tap on its handle or a swipe down from its title.
{
  let y0 = null;
  const head = [$('#layers .grip'), $('#layers .panel-title')];
  for (const el of head) {
    el.addEventListener('pointerdown', (e) => { if (isPhone() && !e.target.closest('button')) y0 = e.clientY; });
    el.addEventListener('pointerup', (e) => {
      if (y0 == null) return;
      const dy = e.clientY - y0;
      y0 = null;
      if (dy > 40 || (Math.abs(dy) < 6 && e.currentTarget.classList.contains('grip'))) setDrawer(false);
    });
    el.style.touchAction = 'none';
  }
}
// Keep a few sizes in CSS variables: the header's height (it wraps differently on each phone)
// and the welcome card's, so the map controls sit above it; and keep popups clear of both.
function syncLayout() {
  const root = document.documentElement.style;
  const phone = isPhone();
  const top = Math.ceil($('#top').getBoundingClientRect().bottom);
  if (phone) root.setProperty('--top', `${top}px`); else root.removeProperty('--top');
  $('#q').placeholder = t(phone ? 'search.placeholder.phone' : 'search.placeholder');
  const w = $('#welcome');
  root.setProperty('--welcome-h', `${w.offsetHeight ? w.offsetHeight + 8 : 0}px`);
  const bottom = !$('#core').hidden && phone ? $('#core').offsetHeight : 0;
  L.Popup.mergeOptions({ autoPanPaddingTopLeft: L.point(10, top + 10), autoPanPaddingBottomRight: L.point(10, bottom + 10) });
}
if (window.ResizeObserver) {
  const ro = new ResizeObserver(syncLayout);
  for (const el of [$('#top'), $('#welcome'), $('#core')]) ro.observe(el);
}
addEventListener('resize', syncLayout);
syncLayout();

// ---------- Almanac ----------
function buildAlmanac() {
  $('#almanac-body').innerHTML = Object.values(SOURCES).map((s) => `
    <article><h3><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a></h3>
      <p>${esc(s.note)}</p>
      <p class="muted">${esc(s.publisher)}</p>
      <span class="tag">${esc(s.licence)}</span> <span class="tag">${esc(s.via)}</span></article>`).join('') +
    `<p class="muted foot">Everything is fetched live from the publishers when you open the page or click the map, ${HOUSING ? 'except the home prices, which are saved from Statbel into this site (data/housing.json) because Statbel has no live service for them' : 'except the files saved with the site, which the Sources list names'}. See <a href="https://github.com/kalfasyan/citycore/blob/main/docs/DATA.md" target="_blank" rel="noopener">docs/DATA.md</a> for the full dataset plan.</p>` +
    `<p class="muted foot">No tracking, no cookies, no ads. <a href="privacy.html" target="_blank" rel="noopener">How we handle your data</a>.</p>` +
    `<p class="muted foot">Free and ad-free. If it helps you, you can <a href="https://buymeacoffee.com/kalfasyan" target="_blank" rel="noopener">buy me a coffee ☕</a>.</p>`;
}
$('#btn-almanac').addEventListener('click', () => $('#almanac').showModal());
$('#almanac-close').addEventListener('click', () => $('#almanac').close());
$('#almanac').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#btn-layers').addEventListener('click', () => setDrawer(!document.body.classList.contains('drawer-open')));
$('#layers-close').addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('#almanac').open || e.target.matches('input')) return;
  if (document.body.classList.contains('drawer-open')) setDrawer(false);
  else if (!$('#core').hidden) closeCore();
});

// ---------- boot ----------
buildDrawer();
buildAlmanac();
if (isPhone()) setLegendsMin(true); // on a phone the key starts as a small button
initReport();
initBusiness({ map, state, reportBtn, writeHash, showLegend, renderLegends });
initUnverified({ reportBtn });
initSuggest({ map, state, reportBtn, writeHash, showLegend, renderLegends });
initMyRoutes({ map, state, toast, writeHash, showLegend, renderLegends, closeDrawer: () => { if (isPhone()) setDrawer(false); } });
initEveryday({
  map, placesReady, writeHash, setLayer, toast, activeKey: () => hl.key,
  getProfile: () => state.reach.profile, setProfile: (id) => setReach(id, state.reach.value),
});
initLoops({ map, fit: fitClear });
new FocusControl().addTo(map); // after my-location, so it sits just above it
setBase(state.base);
setDrawer(state.layers.size > 0 && !isPhone());
loadBoundary().then((lines) => {
  L.polyline(lines, { color: '#ea580c', weight: 3, opacity: 0.55, dashArray: '1 7', lineCap: 'round', interactive: false }).addTo(map);
}).catch(() => {});
for (const id of state.layers) {
  const input = document.querySelector(`input[value="${id}"]`);
  if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
}
if (state.point) drill(state.point.lat, state.point.lon, { pan: true });
renderLegends();
setTimeout(() => { booting = false; }, 0);
