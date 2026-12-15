// How far you can get from the drilled spot: the profile and slider, the walkshed drawn from the saved
// street graph (js/everyday.js getGraph, lib/walkshed.js) or the routing service's area, the layers
// as a column in the panel, and the colour map picker.

import { L, map, state, writeHash } from './app.js';
import { metres } from './card-format.js';
import { DEFAULT_MINUTES, SOURCES, TRAVEL, TRAVEL_METRES, TRAVEL_MINUTES } from './config.js';
import { insideArea, isochrone, isochroneUrl } from './data.js';
import { $, esc } from './dom.js';
import { getGraph, refreshEveryday, SCORE_LAYER, travelChanged } from './everyday.js';
import { t } from './i18n.js';
import { loopsTravelChanged } from './loops.js';
import { afterMove } from './reveal.js';
import { isDark, onThemeChange } from './theme.js';
import { bands, DEFAULT_PALETTE, frontOrder, layerStep, PALETTES, strataColor, walkshed } from '../lib/walkshed.js';

let renderLegends, refreshNearby, nearestRows;

function initReach(ctx) {
  ({ renderLegends, refreshNearby, nearestRows } = ctx);
}

// ---------- reach: how far you can get from the spot ----------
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
// What the map knows about the reach of the current spot. Walking and cycling use the street graph
// saved with the site (lib/walkshed.js): one search per spot and mode, every street coloured by the
// minute you reach it, and the time slider only regroups what is already worked out (status
// 'graph'). Car, or a city with no saved graph, asks the routing service for a street-following
// `area`; until it answers (or if it can't) the circle stands in.
const reach = { area: null, status: 'circle', key: '', shed: null, shedKey: '', graph: null, snaps: new Map() };
let reachArea = null;
let shedLayer = null;

let walkRing = null;

let reachTimer = 0;
const reachKey = () => `${state.point?.lat},${state.point?.lon},${state.reach.profile.id},${state.reach.value}`;
// Profiles drawn from the saved graph, and the mode each uses. Wheelchairs use the walking ways
// without steps; a graph saved before steps were marked (Graph.knowsSteps false) cannot tell them
// apart, so wheelchairs then still ask the routing service.
const LOCAL_MODE = { walk: 'walk', slow: 'walk', wheel: 'wheel', bike: 'bike' };
const shedKeyNow = () => {
  const mode = LOCAL_MODE[state.reach.profile.id];
  return state.point && mode ? `${state.point.lat},${state.point.lon},${mode},${state.reach.profile.kmh}` : '';
};
const usingShed = () => reach.status === 'graph' && reach.shed && reach.shedKey === shedKeyNow();
// Metres along the streets from the spot to a point, when the graph has the answer (null when the
// point is too far from any street to tell).
function streetMetres(pt) {
  const k = `${pt.lat},${pt.lon}`;
  let s = reach.snaps.get(k);
  if (s === undefined) { s = reach.graph.snap(pt.lat, pt.lon, reach.shed.mode, 150); reach.snaps.set(k, s); }
  return s ? reach.graph.reach(reach.shed.tree, s) : null;
}
// Along the streets when the graph has the answer; otherwise inside the area, or the circle.
function inReach(pt, d) {
  if (usingShed()) {
    const m = streetMetres(pt);
    return m != null ? m <= reachMetres() : d <= reachMetres();
  }
  return reach.area ? insideArea(pt, reach.area) : d <= reachMetres();
}
// The reach as a core sample: the time split into a few even layers, each one shade of violet,
// deepest where you stand. A thin halo under every layer leaves a pale seam where one layer meets
// the next. A new spot is "drilled" layer by layer, outward; moving the slider redraws at once.
const shedRenderer = L.canvas({ padding: 0.3 });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// The layer colours follow the light or dark look (lib/walkshed.js LAYER_COLORS; js/theme.js).
// The colour map for the layers, as the visitor picked it (kept in this browser only).
const PALETTE_KEY = 'citycore.reachPalette';
let reachPalette = DEFAULT_PALETTE;
try { const v = localStorage.getItem(PALETTE_KEY); if (PALETTES[v]) reachPalette = v; } catch { /* storage blocked */ }
const layerColor = (i, n) => strataColor(i, n, isDark(), reachPalette);
function setPalette(id) {
  if (!PALETTES[id] || id === reachPalette) return;
  reachPalette = id;
  try { localStorage.setItem(PALETTE_KEY, id); } catch { /* storage blocked */ }
  syncReachControls();
  drawReach();
}
document.addEventListener('click', (e) => { const b = e.target.closest('.reach-pal button[data-pal]'); if (b) setPalette(b.dataset.pal); });
// The palette picker: one stepped swatch per colour map, shown while the streets are drawn in layers.
function paletteHtml() {
  if (!LOCAL_MODE[state.reach.profile.id]) return '';
  const look = isDark() ? 'dark' : 'light';
  return `<div class="reach-pal" role="group" aria-label="${esc(t('reach.colours_aria'))}"><span class="reach-what">${esc(t('reach.colours'))}</span>
    ${Object.entries(PALETTES).map(([id, p]) => `<button type="button" data-pal="${id}" aria-pressed="${id === reachPalette}" title="${esc(p.name)}"><i aria-hidden="true" style="background:linear-gradient(90deg,${p[look].map((c, k) => `${c} ${k * 20}% ${(k + 1) * 20}%`).join(',')})"></i>${esc(p.name)}</button>`).join('')}</div>`;
}

function shedLayers() {
  const { profile, value } = state.reach;
  const step = layerStep(value);
  const groups = bands(reach.shed, (profile.kmh * 1000) / 60, value, step);
  return { step, groups, n: groups.length };
}
// The front spreads from 0 to the limit in about a second and a half (a little less for a short walk),
// slowing as it goes. The panel rows use the same curve to know when the front reaches their layer.
const easeOut = (x) => 1 - (1 - x) ** 3;
const drillMs = (minutes) => 1100 + 500 * Math.min(1, minutes / Math.max(...TRAVEL_MINUTES));
const drillDelay = (i, n, minutes) => Math.round(drillMs(minutes) * (1 - (1 - i / n) ** (1 / 3)));
// One canvas for the whole spread: every piece is projected once, and each frame draws the halo pass
// and then the colour pass for the pieces the front has passed (the last ones cut back to the front).
// Nothing here makes a Leaflet layer per frame. When it ends, `done` draws the final polylines.
const SpreadLayer = L.Layer.extend({
  initialize(list, halo, colours, limit, ms, done) {
    this._list = list; this._halo = halo; this._colours = colours; this._limit = limit; this._ms = ms; this._done = done;
    this._px = new Float32Array(list.length * 4);
    // The pieces of each layer, nearest first: a frame draws the start of each such list.
    this._byBand = colours.map(() => []);
    list.forEach((e, i) => this._byBand[e.band].push(i));
    this._raf = 0; this._t0 = 0;
  },
  onAdd(m) {
    this._canvas = L.DomUtil.create('canvas', 'leaflet-zoom-hide');
    this._canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
    m.getPanes().overlayPane.appendChild(this._canvas);
    this._project();
    m.on('zoomend viewreset', this._project, this);
    // Spread only once the map has settled on the spot (a fly to a new spot is still under way).
    afterMove(m, () => {
      if (this._map !== m || this._raf) return;
      this._project();
      this._raf = requestAnimationFrame(this._tick.bind(this));
    });
  },
  onRemove(m) {
    cancelAnimationFrame(this._raf); this._raf = 0;
    m.off('zoomend viewreset', this._project, this);
    this._canvas.remove();
  },
  _project() {
    const { _list: list, _px: px, _map: m } = this;
    for (let i = 0; i < list.length; i++) {
      const a = list[i].a;
      const p = m.latLngToLayerPoint([a[0], a[1]]); const q = m.latLngToLayerPoint([a[2], a[3]]);
      px[4 * i] = p.x; px[4 * i + 1] = p.y; px[4 * i + 2] = q.x; px[4 * i + 3] = q.y;
    }
    if (this._raf) this._draw(this._front);
  },
  _tick(now) {
    if (!this._t0) this._t0 = now;
    const x = Math.min(1, (now - this._t0) / this._ms);
    this._front = this._limit * easeOut(x);
    this._draw(this._front);
    if (x >= 1) { this._raf = 0; this._done(); return; }
    this._raf = requestAnimationFrame(this._tick.bind(this));
  },
  _draw(front) {
    const m = this._map; const c = this._canvas;
    const size = m.getSize(); const dpr = window.devicePixelRatio || 1;
    const w = Math.round(size.x * dpr); const h = Math.round(size.y * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; c.style.width = `${size.x}px`; c.style.height = `${size.y}px`; }
    const origin = m.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(c, origin);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, -origin.x * dpr, -origin.y * dpr);
    g.clearRect(origin.x, origin.y, size.x, size.y);
    if (!(front > 0)) return;
    const { _list: list, _px: px } = this;
    g.lineJoin = 'round';
    const pass = (colourOf, weight, cap, alpha) => {
      g.lineWidth = weight; g.lineCap = cap; g.globalAlpha = alpha;
      this._byBand.forEach((ids, b) => {
        g.beginPath();
        for (let k = 0; k < ids.length; k++) {
          const i = ids[k]; const e = list[i];
          if (e.m0 >= front) break;
          let x1 = px[4 * i + 2]; let y1 = px[4 * i + 3];
          if (e.m1 > front) { const f = (front - e.m0) / (e.m1 - e.m0); x1 = px[4 * i] + (x1 - px[4 * i]) * f; y1 = px[4 * i + 1] + (y1 - px[4 * i + 1]) * f; }
          g.moveTo(px[4 * i], px[4 * i + 1]); g.lineTo(x1, y1);
        }
        g.strokeStyle = colourOf(b); g.stroke();
      });
    };
    pass(() => this._halo, 7, 'butt', 0.85);
    pass((b) => this._colours[b], 4, 'round', 1);
    g.globalAlpha = 1;
  },
});
function drawShed() {
  if (shedLayer) { map.removeLayer(shedLayer); shedLayer = null; } // also stops a spread in progress
  if (!usingShed()) return;
  const { groups, n } = shedLayers();
  const halo = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim() || '#fffdf9';
  shedLayer = L.layerGroup().addTo(map);
  const group = shedLayer;
  const final = () => groups.forEach((b, i) => {
    if (!b.lines.length) return;
    L.polyline(b.lines, { renderer: shedRenderer, color: halo, weight: 7, opacity: 0.85, lineCap: 'butt', interactive: false }).addTo(group);
    L.polyline(b.lines, { renderer: shedRenderer, color: layerColor(i, n), weight: 4, opacity: 1, lineCap: 'round', interactive: false }).addTo(group);
  });
  if (reach.fresh && !calm.matches) {
    const { profile, value } = state.reach;
    const perMin = (profile.kmh * 1000) / 60;
    const limit = Math.min(value * perMin, reach.shed.maxMetres);
    const spread = new SpreadLayer(frontOrder(reach.shed, limit, perMin, layerStep(value), n), halo,
      groups.map((_, i) => layerColor(i, n)), limit, drillMs(value), () => {
        if (shedLayer !== group) return;
        group.removeLayer(spread);
        final();
      });
    group.addLayer(spread);
  } else final();
  reach.fresh = false;
}
// The layers as a column in the panel: per layer, its minutes, how many kinds of everyday place
// you first reach in it, and how much street it adds.
function coreColumnHtml() {
  const { profile } = state.reach;
  const perMin = (profile.kmh * 1000) / 60;
  const { step, groups, n } = shedLayers();
  const first = new Array(n).fill(0);
  const rows = nearestRows();
  for (const { best } of rows) {
    const m = streetMetres(best);
    if (m == null || m > reachMetres()) continue;
    first[Math.min(n - 1, Math.floor(m / perMin / step))]++;
  }
  const drill = reach.drilled !== reach.shedKey && !calm.matches;
  reach.drilled = reach.shedKey;
  return `<ol class="reach-core${drill ? ' drill' : ''}">${groups.map((b, i) => `<li style="--c:${layerColor(i, n)};--d:${drillDelay(i, n, state.reach.value)}ms"><i aria-hidden="true"></i>
    <span><b>${b.minute}–${b.minute + step} min</b>${rows.length ? ` · ${esc(t('reach.layer_places', { n: first[i] }))}` : ''}</span>
    <span class="km">${esc(t('reach.layer_street', { km: (b.metres / 1000).toFixed(1) }))}</span></li>`).join('')}</ol>`;
}
const RING = { color: '#8b5cf6', weight: 2, dashArray: '2 8', lineCap: 'round', fillColor: '#8b5cf6', fillOpacity: 0.05, interactive: false };
function drawReach() {
  const p = state.point;
  if (!p) return;
  if (reachArea) { map.removeLayer(reachArea); reachArea = null; }
  drawShed();
  if (reach.area) {
    reachArea = L.polygon(reach.area, { color: '#8b5cf6', weight: 2, lineJoin: 'round', fillColor: '#8b5cf6', fillOpacity: 0.1, interactive: false }).addTo(map);
  }
  const ringStyle = reach.area || usingShed() ? { ...RING, opacity: 0.35, fillOpacity: 0 } : RING;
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
  const mode = LOCAL_MODE[profile.id];
  if (p && mode && reach.shed && reach.shedKey === shedKeyNow()) {
    // Same spot and mode: only the minutes changed, so regroup what is already worked out.
    reach.status = 'graph';
    drawReach();
    refreshNearby();
    return;
  }
  reach.status = profile.costing ? 'loading' : 'circle';
  drawReach();
  refreshNearby();
  if (!p || !profile.costing) return;
  if (mode) { localReach(p, profile, mode); return; }
  askRoutingService(p, profile, value);
}
// One search of the saved graph from the spot, out to the longest time the slider offers. With no
// graph, or a spot too far from any street, the routing service answers instead.
function localReach(p, profile, mode) {
  const sk = shedKeyNow();
  getGraph().then((g) => {
    if (sk !== shedKeyNow()) return;
    const s = g && (mode !== 'wheel' || g.knowsSteps) && g.snap(p.lat, p.lon, mode, 300);
    if (!s) { askRoutingService(p, profile, state.reach.value); return; }
    const perMin = (profile.kmh * 1000) / 60;
    // Pieces of about 15 seconds of travel: fine enough for smooth colours, few enough to draw fast.
    reach.fresh = true;
    reach.shed = walkshed(g, s, mode, Math.max(...TRAVEL_MINUTES) * perMin, Math.max(15, perMin / 4));
    reach.graph = g;
    reach.shedKey = sk;
    reach.snaps = new Map();
    reach.status = 'graph';
    drawReach();
    refreshNearby();
  }).catch(() => { if (sk === shedKeyNow()) askRoutingService(p, profile, state.reach.value); });
}
function askRoutingService(p, profile, value) {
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
    ${paletteHtml()}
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
  if (usingShed()) {
    const osm = `<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">fix the map</a>)`;
    return `⛏️ ${esc(t('reach.streets_note', { how: profile.label, kmh: profile.kmh, step: layerStep(state.reach.value) }))}${profile.id === 'wheel' ? ` ${esc(t('reach.wheel_note'))}` : ''}
      ${coreColumnHtml()}
      <small>${esc(t('reach.streets_source'))} ${osm}</small>`;
  }
  const src = `<a href="${esc(SOURCES.valhalla.url)}" target="_blank" rel="noopener">Valhalla by FOSSGIS</a> on <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> data (<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">fix the map</a>) · <a href="${esc(isochroneUrl(p.lat, p.lon, profile, state.reach.value))}" target="_blank" rel="noopener">raw answer ↗</a>`;
  if (reach.status === 'streets') return `🛣️ The shaded area follows real streets and paths ${esc(profile.label)} (${profile.kmh} km/h). The faint circle is the straight-line ${r}.<br><small>${src}</small>`;
  if (reach.status === 'loading') return `⏳ Working out which streets you can reach… Meanwhile the dotted circle shows a straight-line estimate (${r} at ${profile.kmh} km/h).`;
  return `⚠️ The route service did not answer, so this is a <b>straight-line estimate</b>: ${r} at ${profile.kmh} km/h. Real streets usually reach less far.`;
}
function syncReachControls() {
  const box = $('#st-nearby .reach');
  if (!box || !state.point) return; // a closed core sample keeps its panel, hidden, with no spot to describe
  box.outerHTML = reachControlsHtml();
  $('#st-nearby .reach-note').innerHTML = reachNoteHtml();
}
function setReach(profileId, value) {
  const profile = TRAVEL.find((t) => t.id === profileId) || TRAVEL[0];
  const steps = profile.id === 'dist' ? TRAVEL_METRES : TRAVEL_MINUTES;
  if (!steps.includes(value)) value = profile.id === 'dist' ? Math.round(reachMetres() / 250) * 250 : state.reach.profile.id === 'dist' ? DEFAULT_MINUTES : state.reach.value;
  if (!steps.includes(value)) value = steps.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));
  const modeChanged = profile.id !== state.reach.profile.id;
  state.reach = { profile, value };
  writeHash();
  syncReachControls();
  updateReach();
  if (modeChanged) { travelChanged(); refreshEveryday(); loopsTravelChanged(); if (state.layers.has(SCORE_LAYER)) renderLegends(); }
}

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

// Takes the reach off the map when the core sample closes.
function closeReach() {
  if (walkRing) { map.removeLayer(walkRing); walkRing = null; }
  if (reachArea) { map.removeLayer(reachArea); reachArea = null; }
  if (shedLayer) { map.removeLayer(shedLayer); shedLayer = null; }
  clearTimeout(reachTimer);
  reach.key = '';
}
onThemeChange(() => { syncReachControls(); renderLegends(); if (usingShed()) { drawReach(); refreshNearby(); } });

export { reach, reachNoteHtml, reachMetres, reachTitle, travelLabel, usingShed, inReach, layerColor, shedLayers, updateReach, setReach, reachControlsHtml, closeReach, reachPalette, initReach };
