// "Suggested loops" in Nearby: round trips of a chosen length from the picked spot, worked out in
// the browser on the saved street graph (lib/loops.js). They are CityCore's suggestions, not
// signposted routes, and the card and the map say so. Each can be downloaded as GPX or kept in
// My routes (js/myroutes.js).
import { suggestLoops } from '../lib/loops.js';
import { toGpx, fileNameFor } from '../lib/tracks.js';
import { getGraph, travel } from './everyday.js';
import { addRoute } from './myroutes.js';
import { saveFile } from './files.js';
import { t } from './i18n.js';

const L = window.L;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const km = (m) => (m / 1000).toFixed(1).replace(/\.0$/, '');
const LENGTHS = { walk: [3, 5, 10], bike: [10, 20, 30] };
const COLORS = ['#db2777', '#0891b2', '#65a30d'];
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

let ctx = null;
let layer = null;
let cur = null; // { c, lat, lon, loops, mode, kmTarget, shown }

function clearMap() { layer?.clearLayers(); }
function draw(i) {
  clearMap();
  const l = cur?.loops[i];
  if (!l) return;
  const color = COLORS[i];
  L.polyline(l.line, { color: '#fff', weight: 8, opacity: 0.85, interactive: false }).addTo(layer);
  L.polyline(l.line, { color, weight: 4, opacity: 0.95, dashArray: '10 8', interactive: false })
    .bindTooltip(t('loops.tip'), { sticky: true }).addTo(layer);
  ctx.fit(L.latLngBounds(l.line).pad(0.1));
  cur.shown = i;
  paint();
}

function paint() {
  const { c, mode, loops, kmTarget, busy, none } = cur;
  const opts = LENGTHS[mode].map((k) => `<button type="button" class="pill" data-loop-km="${k}" aria-pressed="${k === kmTarget}">${k} km</button>`).join('');
  let body = '';
  if (busy) body = `<p class="muted">${esc(t('loops.working'))}</p>`;
  else if (none) body = `<p class="muted">${esc(t(none))}</p>`;
  else if (loops) {
    body = `<ul class="loops">${loops.map((l, i) => `<li style="--pc:${COLORS[i]}" class="${cur.shown === i ? 'on' : ''}">
      <button type="button" class="loop-show" data-loop="${i}" aria-pressed="${cur.shown === i}">${esc(t('loops.name', { n: i + 1, dir: t(`loops.dir.${DIRS[Math.round(l.bearing / 45) % 8]}`) }))}</button>
      <span class="muted">${km(l.metres)} km · ${esc(t('loops.quiet', { pct: Math.round((1 - l.busy) * 100) }))}${l.repeat > 0.1 ? ` · ${esc(t('loops.repeat', { pct: Math.round(l.repeat * 100) }))}` : ''}</span>
      <span class="loop-acts"><button type="button" class="linkbtn" data-loop-gpx="${i}">GPX</button> <button type="button" class="linkbtn" data-loop-save="${i}">${esc(t('loops.save'))}</button></span></li>`).join('')}</ul>`;
  }
  c.set(`<p class="every-acts">${opts}</p>${body}<p class="explain">${esc(t(mode === 'bike' ? 'loops.explain_bike' : 'loops.explain'))}</p>`);
}

async function compute(k) {
  const { mode } = travel();
  Object.assign(cur, { mode, kmTarget: k, loops: null, none: '', busy: true, shown: -1 });
  clearMap();
  paint();
  const me = cur;
  const g = await getGraph();
  await new Promise((r) => setTimeout(r, 30)); // let the "working" line show first
  if (cur !== me) return;
  me.busy = false;
  if (!g) { me.none = 'loops.no_graph'; return paint(); }
  me.loops = suggestLoops(g, me.lat, me.lon, { mode, target: k * 1000 });
  if (!me.loops.length) me.none = 'loops.none';
  paint();
  if (me.loops.length) draw(0);
}

/** The card for a picked spot: `c` is main.js's card handle. */
export function loopsCard(c, lat, lon) {
  clearMap();
  const { mode } = travel();
  cur = { c, lat, lon, mode, loops: null, kmTarget: 0, shown: -1, busy: false, none: '' };
  c.set('');
  paint();
}
export function forgetLoops() { cur = null; clearMap(); }
/** The travel mode changed: offer the lengths for it. */
export function loopsTravelChanged() {
  if (!cur || travel().mode === cur.mode) return;
  Object.assign(cur, { mode: travel().mode, loops: null, kmTarget: 0, shown: -1, none: '' });
  clearMap();
  paint();
}

function onClick(e) {
  if (!cur) return;
  const b = e.target.closest('[data-loop-km], [data-loop], [data-loop-gpx], [data-loop-save]');
  if (!b) return;
  if (b.dataset.loopKm) return compute(Number(b.dataset.loopKm));
  const i = Number(b.dataset.loop ?? b.dataset.loopGpx ?? b.dataset.loopSave);
  const l = cur.loops?.[i];
  if (!l) return;
  const name = t('loops.file_name', { km: km(l.metres), dir: t(`loops.dir.${DIRS[Math.round(l.bearing / 45) % 8]}`) });
  if (b.dataset.loop != null) return cur.shown === i ? (clearMap(), (cur.shown = -1), paint()) : draw(i);
  if (b.dataset.loopGpx != null) return saveFile(fileNameFor(name, 'gpx'), toGpx({ name, desc: t('loops.tip'), lines: [l.line] }), 'application/gpx+xml');
  addRoute({ name, lines: [l.line], mode: cur.mode, source: 'loop' });
}

/** `c`: { map, fit(bounds) }. */
export function initLoops(c) {
  ctx = c;
  layer = L.layerGroup().addTo(c.map);
  document.addEventListener('click', onClick);
}
