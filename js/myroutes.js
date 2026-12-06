// "My routes": walking and cycling routes the visitor uploads (GPX, KML, GeoJSON) or draws on the
// map, kept in their own browser only. Nothing is sent anywhere: no account, no server copy.
//
// A route is { id, name, color, mode: 'walk'|'bike', source: 'upload'|'drawn'|'loop', points,
// snap, lines, created, updated }. `lines` is what is drawn and exported. Drawn routes also keep
// their control `points` and, per leg, whether it follows paths (`snap[i]`), so moving a point
// re-routes only the legs next to it. Uploaded routes are edited on their own points when they
// have at most EDIT_MAX of them.
//
// Following paths: the street graph saved with the site (js/graph.js) when it is there, otherwise
// Valhalla by FOSSGIS (one request per leg, at most one a second, remembered). A bike route that
// avoids hills (`hills: 'avoid'`) always asks Valhalla first, since the saved graph has no heights.
//
// Climb: the heights along a route come from the same Valhalla server (/height), and lib/climb.js
// turns them into the total climb, the steepest stretch and a small chart. This sends the route's
// line out, so it is only asked when the visitor presses "Show the climb"; the answer is kept with
// the route (`climb`) for as long as its line stays the same.
import { CITY, ROUTING } from './config.js';
import { politeFetch } from './net.js';
import { distance } from './data.js';
import { t, lang } from './i18n.js';
import { parseTracks, toGpx, toGeoJson, fileNameFor, TrackError, simplify } from '../lib/tracks.js';
import { saveFile } from './files.js';
import { esc } from './dom.js';
import { r5 } from './geo.js';
import { samplePoints, heightQuery, climbStats, gradeLevel, profileSvg, routeKey } from '../lib/climb.js';

const L = window.L;
export const MY_LAYER = 'my_routes';
const EDIT_MAX = 400;
const COLORS = ['#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#4f46e5', '#059669'];
const km = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
export const routeMetres = (lines) => lines.reduce((s, l) => s + l.reduce((a, p, i) => a + (i ? distance({ lat: l[i - 1][0], lon: l[i - 1][1] }, { lat: p[0], lon: p[1] }) : 0), 0), 0);

// ---------- storage: IndexedDB, with localStorage as a fallback ----------
const DB = 'citycore';
const STORE = `myroutes.${CITY.id}`;
const LS = `${CITY.id}.myroutes.v1`;
let dbp = null;
function db() {
  dbp ||= new Promise((res, rej) => {
    if (!globalThis.indexedDB) return rej(new Error('no indexedDB'));
    const req = indexedDB.open(DB);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => {
      const d = req.result;
      if (d.objectStoreNames.contains(STORE)) return res(d);
      // Another city on the same site made the database first: open it one version up to add this city's store.
      const v = d.version + 1;
      d.close();
      const up = indexedDB.open(DB, v);
      up.onupgradeneeded = () => up.result.createObjectStore(STORE, { keyPath: 'id' });
      up.onsuccess = () => res(up.result);
      up.onerror = () => rej(up.error);
    };
    req.onerror = () => rej(req.error);
  }).catch(() => null);
  return dbp;
}
const lsRead = () => { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch { return []; } };
const lsWrite = (all) => { try { localStorage.setItem(LS, JSON.stringify(all)); return true; } catch { return false; } };
async function tx(mode, fn) {
  const d = await db();
  if (!d) return null;
  return new Promise((res, rej) => {
    const x = d.transaction(STORE, mode);
    const out = fn(x.objectStore(STORE));
    x.oncomplete = () => res(out?.result ?? true);
    x.onerror = () => rej(x.error);
  });
}
async function listAll() {
  try { const r = await tx('readonly', (s) => s.getAll()); if (r) return r; } catch { /* fall back */ }
  return lsRead();
}
async function put(route) {
  try { if (await tx('readwrite', (s) => s.put(route))) return true; } catch { /* fall back */ }
  const all = lsRead().filter((r) => r.id !== route.id);
  all.push(route);
  return lsWrite(all);
}
async function remove(id) {
  try { if (await tx('readwrite', (s) => s.delete(id))) return; } catch { /* fall back */ }
  lsWrite(lsRead().filter((r) => r.id !== id));
}

// ---------- following paths ----------
let graphSnap = null; // set by js/everyday.js: async (a, b, mode) => [[lat, lon], ...] along the saved street graph, or null
export function setGraphSnap(fn) { graphSnap = fn; }
const legCache = new Map();
function decode6(str) {
  const out = []; let i = 0; let lat = 0; let lon = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0; let res = 0; let b;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = res & 1 ? ~(res >> 1) : res >> 1;
      if (k === 0) lat += d; else lon += d;
    }
    out.push([r5(lat / 1e6), r5(lon / 1e6)]);
  }
  return out;
}
// Valhalla's bicycle setting for hills, from 0 (keep to flatter streets) to 1; its default is 0.25.
const FLAT = { bicycle: { use_hills: 0 } };
async function valhallaLeg(a, b, mode, flat) {
  const q = { locations: [{ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }], costing: mode === 'bike' ? 'bicycle' : 'pedestrian', ...(flat ? { costing_options: FLAT } : {}), directions_options: { units: 'kilometers' }, directions_type: 'none' };
  const url = `${ROUTING.isochrone.replace(/isochrone$/, 'route')}?json=${encodeURIComponent(JSON.stringify(q))}`;
  try {
    const r = await politeFetch(url, {}, 15000);
    if (r.ok) return (await r.json()).trip?.legs?.flatMap((l) => decode6(l.shape)) || null;
  } catch { /* no answer */ }
  return null;
}
async function snapLeg(a, b, mode, hills) {
  const flat = mode === 'bike' && hills === 'avoid';
  const key = `${mode}${flat ? '-flat' : ''}:${a.join(',')}:${b.join(',')}`;
  if (legCache.has(key)) return legCache.get(key);
  let line = flat ? await valhallaLeg(a, b, mode, true) : null;
  if (!line) {
    try { line = (await graphSnap?.(a, b, mode)) || null; } catch { line = null; }
  }
  if (!line && !flat) line = await valhallaLeg(a, b, mode, false);
  if (line && line.length > 1) {
    line = simplify(line, 2);
    line[0] = a; line[line.length - 1] = b;
  } else line = null;
  legCache.set(key, line);
  return line;
}
// The route's line from its control points; `missed` counts legs that should follow paths but
// could not (no street graph and no answer from the routing service), drawn straight instead.
async function buildLines(points, snap, mode, hills) {
  if (points.length < 2) return { lines: [], missed: 0 };
  const legs = [];
  let missed = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]; const b = points[i];
    const leg = snap[i - 1] ? await snapLeg(a, b, mode, hills) : [a, b];
    if (!leg) missed++;
    legs.push(leg || [a, b]);
  }
  return { lines: [legs.flatMap((l, i) => (i ? l.slice(1) : l))], missed };
}

// ---------- climb ----------
const HEIGHT_URL = ROUTING.isochrone.replace(/isochrone$/, 'height');
let compactOk = true; // false once the server turns down the encoded form: then plain points only
const climbing = new Map(); // route id -> the promise of its climb, while it is being asked
const climbFailed = new Set(); // route ids whose last ask got no answer (the button says so)
async function heightsFor(line, compact) {
  const url = `${HEIGHT_URL}?json=${encodeURIComponent(JSON.stringify(heightQuery(line, { compact })))}`;
  const r = await politeFetch(url, {}, 15000);
  if (r.ok) {
    const rh = (await r.json()).range_height;
    if (Array.isArray(rh)) return rh;
    throw new Error('no heights in the answer');
  }
  const e = new Error(`HTTP ${r.status}`);
  e.status = r.status;
  throw e;
}
async function askClimb(lines) {
  const parts = [];
  // Up to 200 points (about 4 kB as a polyline); the plain form is longer, so it gets 50.
  const many = samplePoints(lines.slice(0, 10), 200);
  for (let i = 0; i < many.length; i++) {
    if (compactOk) {
      try { parts.push(await heightsFor(many[i], true)); continue; } catch (e) {
        if (!(e.status >= 400 && e.status < 500 && e.status !== 429)) throw e;
        compactOk = false;
      }
    }
    parts.push(await heightsFor(samplePoints([lines[i]], 50)[0], false));
  }
  return climbStats(parts);
}
/** The route's climb, asked once per shape of the route and saved with it. null: not available. */
function ensureClimb(r) {
  const key = routeKey(r.lines);
  if (r.climb?.key === key) return Promise.resolve(r.climb);
  if (climbing.has(r.id)) return climbing.get(r.id);
  const p = askClimb(r.lines).then(async (c) => {
    if (!c) return null;
    const cur = state.routes.find((x) => x.id === r.id);
    if (!cur || routeKey(cur.lines) !== key) return null; // edited or deleted meanwhile
    cur.climb = { key, ...c };
    await put(cur);
    renderList({ keepLayer: true });
    return cur.climb;
  }).catch(() => null).finally(() => climbing.delete(r.id));
  climbing.set(r.id, p);
  return p;
}
const pct = (v) => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: v < 10 ? 1 : 0 }).format(v / 100);
function climbLine(c) {
  return `↗ ${c.ascent} m · ↘ ${c.descent} m`;
}
function climbHtml(r) {
  const c = r.climb?.key === routeKey(r.lines) ? r.climb : null;
  if (!c) {
    const busy = climbing.has(r.id);
    return `<div class="my-climb" data-climb="${esc(r.id)}"><button type="button" class="chipbtn" data-my="climb" data-id="${esc(r.id)}"${busy ? ' disabled' : ''}>⛰️ ${esc(t(busy ? 'climb.loading' : 'climb.show'))}</button>
      <small class="muted climb-note">${esc(t(!busy && climbFailed.has(r.id) ? 'climb.failed' : 'climb.privacy'))}</small></div>`;
  }
  const level = gradeLevel(c.up.pct);
  const where = c.up.pct >= 3 ? t('climb.at', { km: km(c.up.at) }) : '';
  return `<div class="my-climb" data-climb="${esc(r.id)}">
    <p class="climb-head"><b>${climbLine(c)}</b> <span class="climb-level lv-${level}">${esc(t(`climb.level.${level}`))}</span></p>
    ${profileSvg(c.profile)}
    <p class="climb-axis muted"><span>0</span><span>${km(c.metres)}</span></p>
    <small class="muted">${esc(t('climb.steepest', { up: pct(c.up.pct), down: pct(c.down.pct) }) + where)}. ${esc(t('climb.range', { min: c.min, max: c.max }))} ${esc(t('climb.source'))}</small></div>`;
}
function fillClimb(r) {
  const boxes = () => document.querySelectorAll(`[data-climb="${CSS.escape(r.id)}"]`);
  const done = ensureClimb(r);
  boxes().forEach((el) => { el.outerHTML = climbHtml(r); }); // shows "Working out the climb…"
  climbFailed.delete(r.id);
  done.then((c) => {
    if (c) r.climb = c; else climbFailed.add(r.id);
    boxes().forEach((el) => { el.outerHTML = climbHtml(r); });
    ctx.map.eachLayer((l) => l.getPopup?.()?.isOpen?.() && l.getPopup().update());
  });
}

// ---------- the module ----------
let ctx = null;
const state = { routes: [], on: false, layer: null, draw: null, edit: null };

/** `c`: { map, toast, setLayer, renderLegends, writeHash, state (main state), showLegend } */
export async function initMyRoutes(c) {
  ctx = c;
  state.layer = L.layerGroup();
  state.routes = (await listAll()).sort((a, b) => (a.created || 0) - (b.created || 0));
  renderList();
  // Files dropped on the map are read as routes.
  const el = ctx.map.getContainer();
  el.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); el.classList.add('drop-on'); } });
  el.addEventListener('dragleave', () => el.classList.remove('drop-on'));
  el.addEventListener('drop', (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    el.classList.remove('drop-on');
    importFiles(e.dataTransfer.files);
  });
}

export function myRoutesHtml() {
  return `<h3 style="--c:#7c3aed"><span class="dot">🧭</span>${esc(t('my.title'))}</h3>
    <div class="chips"><label class="chip" data-layer="${MY_LAYER}" style="--c:#7c3aed"><input type="checkbox" value="${MY_LAYER}"><span class="emo">🧭</span><span>${esc(t('my.show'))}</span><em class="status"></em></label></div>
    <div class="my-acts">
      <label class="pill my-up"><input type="file" id="my-file" accept=".gpx,.kml,.geojson,.json,application/gpx+xml,application/vnd.google-earth.kml+xml,application/geo+json" multiple hidden><span aria-hidden="true">⬆️</span> ${esc(t('my.upload'))}</label>
      <button type="button" class="pill" data-my="draw"><span aria-hidden="true">✏️</span> ${esc(t('my.draw'))}</button>
    </div>
    <p class="drawer-hint">${esc(t('my.hint'))}</p>
    <ul id="my-list" class="my-list"></ul>`;
}

function bindDrawer(root) {
  root.addEventListener('change', (e) => {
    if (e.target.id === 'my-file') { importFiles(e.target.files); e.target.value = ''; return; }
    if (e.target.matches('.my-name')) rename(e.target.closest('[data-id]').dataset.id, e.target.value);
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-my]');
    if (!b) return;
    const id = b.closest('[data-id]')?.dataset.id;
    act(b.dataset.my, id);
  });
}
export { bindDrawer as bindMyRoutes };

document.addEventListener('click', (e) => {
  const b = e.target.closest('.leaflet-popup [data-my]');
  if (!b) return;
  if (b.dataset.my !== 'climb') ctx.map.closePopup();
  act(b.dataset.my, b.dataset.id);
});

function act(what, id) {
  const r = state.routes.find((x) => x.id === id);
  if (what === 'draw') return startDraw();
  if (!r) return;
  if (what === 'zoom') { show(true); return fit(r); }
  if (what === 'edit') return startEdit(r);
  if (what === 'gpx') return saveFile(fileNameFor(r.name, 'gpx'), toGpx({ name: r.name, lines: r.lines, desc: t('my.gpx_desc') }), 'application/gpx+xml');
  if (what === 'geojson') return saveFile(fileNameFor(r.name, 'geojson'), JSON.stringify(toGeoJson({ name: r.name, lines: r.lines, mode: r.mode })), 'application/geo+json');
  if (what === 'delete') return del(r);
  if (what === 'mode') { r.mode = r.mode === 'bike' ? 'walk' : 'bike'; return save(r); }
  if (what === 'climb') return fillClimb(r);
}

function fit(r) {
  const b = L.latLngBounds(r.lines.flat());
  if (b.isValid()) ctx.map.flyToBounds(b, { padding: [60, 60], maxZoom: 17, duration: 0.8 });
}

function renderList({ keepLayer = false } = {}) {
  const ul = document.getElementById('my-list');
  if (ul) {
    ul.innerHTML = state.routes.length ? state.routes.map((r) => `<li data-id="${esc(r.id)}" style="--c:${r.color}">
      <i class="my-sw" aria-hidden="true"></i>
      <input class="my-name" value="${esc(r.name)}" maxlength="120" aria-label="${esc(t('my.rename'))}">
      <small class="muted">${r.mode === 'bike' ? '🚲' : '🚶'} ${km(routeMetres(r.lines))}${r.climb?.key === routeKey(r.lines) ? ` · ${climbLine(r.climb)}` : ''}</small>
      <span class="my-btns">
        <button type="button" data-my="zoom" title="${esc(t('my.zoom'))}" aria-label="${esc(t('my.zoom'))}">🔍</button>
        <button type="button" data-my="edit" title="${esc(t('my.edit'))}" aria-label="${esc(t('my.edit'))}">✏️</button>
        <button type="button" data-my="gpx" title="${esc(t('my.export'))}" aria-label="${esc(t('my.export'))}">⬇️</button>
        <button type="button" data-my="delete" title="${esc(t('my.delete'))}" aria-label="${esc(t('my.delete'))}">🗑️</button>
      </span></li>`).join('') : `<li class="muted my-empty">${esc(t('my.none'))}</li>`;
  }
  const chip = document.querySelector(`[data-layer="${MY_LAYER}"] .status`);
  if (chip) chip.textContent = state.routes.length ? String(state.routes.length) : '';
  if (!keepLayer) drawLayer();
}

function drawLayer() {
  const g = state.layer;
  g.clearLayers();
  for (const r of state.routes) {
    if (state.edit?.id === r.id) continue; // drawn by the editor meanwhile
    L.polyline(r.lines, { color: '#fff', weight: 8, opacity: 0.85, interactive: false }).addTo(g);
    const line = L.polyline(r.lines, { color: r.color, weight: 4.5, opacity: 0.95 }).addTo(g);
    L.polyline(r.lines, { color: r.color, weight: 16, opacity: 0 }).addTo(g).bindPopup(() => popup(r));
    line.bindPopup(() => popup(r));
  }
}
function popup(r) {
  const tag = r.source === 'loop' ? t('my.from_loop') : r.source === 'drawn' ? t('my.drawn') : t('my.uploaded');
  const flat = r.mode === 'bike' && r.hills === 'avoid' ? ` · 🌾 ${esc(t('my.hills_avoid'))}` : '';
  return `<b>${esc(r.name)}</b><br><small class="muted">🧭 ${esc(tag)} · ${r.mode === 'bike' ? '🚲' : '🚶'} ${km(routeMetres(r.lines))}${flat}</small>
    ${climbHtml(r)}
    <p class="route-acts">
      <button type="button" class="chipbtn" data-my="edit" data-id="${esc(r.id)}">✏️ ${esc(t('my.edit'))}</button>
      <button type="button" class="chipbtn" data-my="gpx" data-id="${esc(r.id)}">⬇️ GPX</button>
      <button type="button" class="chipbtn" data-my="geojson" data-id="${esc(r.id)}">⬇️ GeoJSON</button>
      <button type="button" class="chipbtn" data-my="delete" data-id="${esc(r.id)}">🗑️ ${esc(t('my.delete'))}</button></p>
    <small class="muted">${esc(t('my.private'))}</small>`;
}

/** Turn the layer on or off (the drawer chip calls this through main.js). */
export function show(on) {
  state.on = on;
  const input = document.querySelector(`#layers-body input[value="${MY_LAYER}"]`);
  if (input && input.checked !== on) input.checked = on;
  if (on) { state.layer.addTo(ctx.map); ctx.state.layers.add(MY_LAYER); ctx.showLegend?.('routes'); } else { ctx.map.removeLayer(state.layer); ctx.state.layers.delete(MY_LAYER); ctx.renderLegends?.(); }
  ctx.writeHash?.();
}
export const myRoutesOn = () => state.on;
export const myRoutes = () => state.routes;

const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nextColor = () => COLORS[state.routes.length % COLORS.length];

async function save(r, { quiet = false } = {}) {
  r.updated = Date.now();
  const i = state.routes.findIndex((x) => x.id === r.id);
  if (i < 0) state.routes.push(r); else state.routes[i] = r;
  const ok = await put(r);
  if (!ok && !quiet) ctx.toast(t('my.not_saved'), 6000);
  renderList();
  return ok;
}

/** Add a finished route (a suggested loop, say) to My routes and show it. */
export async function addRoute({ name, lines, mode = 'walk', source = 'loop' }) {
  const r = { id: newId(), name: name.slice(0, 120), color: nextColor(), mode, source, lines, points: null, snap: null, created: Date.now() };
  await save(r);
  show(true);
  ctx.toast(t('my.saved', { name: r.name }));
  return r;
}

async function rename(id, name) {
  const r = state.routes.find((x) => x.id === id);
  const v = String(name || '').trim().slice(0, 120);
  if (!r || !v || v === r.name) return;
  r.name = v;
  await save(r);
}

async function del(r) {
  state.routes = state.routes.filter((x) => x.id !== r.id);
  await remove(r.id);
  if (state.edit?.id === r.id) stopEdit(false);
  renderList();
  ctx.toast(t('my.deleted', { name: r.name }), 8000, { label: t('clear.undo'), run: async () => { await save(r); } });
}

async function importFiles(files) {
  let added = 0;
  let last = null;
  for (const f of files) {
    let text;
    try { text = await f.text(); } catch { ctx.toast(t('my.err.read', { file: f.name }), 6000); continue; }
    let found;
    try { found = parseTracks(text, f.name); } catch (e) {
      const code = e instanceof TrackError ? e.code : 'format';
      ctx.toast(t(`my.err.${code}`, { file: f.name }), 7000);
      continue;
    }
    for (const tr of found) {
      const pts = tr.lines.length === 1 && tr.lines[0].length <= EDIT_MAX ? tr.lines[0] : null;
      last = { id: newId(), name: tr.name, color: nextColor(), mode: 'walk', source: 'upload', lines: tr.lines, points: pts, snap: pts ? pts.slice(1).map(() => false) : null, created: Date.now() };
      await save(last, { quiet: added > 0 });
      added++;
    }
  }
  if (!added) return;
  show(true);
  fit(last);
  const outside = !L.latLngBounds(CITY.maxBounds || CITY.bounds).intersects(L.latLngBounds(last.lines.flat()));
  ctx.toast(added === 1 ? t('my.added_one', { name: last.name }) + (outside ? ` ${t('my.outside')}` : '') : t('my.added', { n: added }), 5000);
}

// ---------- drawing and editing ----------
// One editor for both: control points as draggable handles, a small "+" in the middle of each
// leg to add a point there, a tap on a handle to remove it, and a bar with Undo, Finish, Cancel.
function editorBar(title) {
  let bar = document.getElementById('my-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'my-bar';
    bar.className = 'panel my-bar';
    bar.setAttribute('role', 'region');
    document.body.append(bar);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-bar]');
      if (!b) return;
      const a = b.dataset.bar;
      if (a === 'undo') undo();
      if (a === 'done') finish();
      if (a === 'cancel') stopEdit(false);
      if (a === 'snap') { state.draw.snapNext = !state.draw.snapNext; paintBar(); }
      if (a === 'mode') { state.draw.mode = state.draw.mode === 'bike' ? 'walk' : 'bike'; legCache.clear(); rebuild(); paintBar(); }
      if (a === 'hills') { state.draw.hills = state.draw.hills === 'avoid' ? null : 'avoid'; rebuild(); paintBar(); }
    });
  }
  bar.dataset.title = title;
  bar.hidden = false;
  document.body.classList.add('my-drawing');
  return bar;
}
function paintBar() {
  const d = state.draw;
  const bar = document.getElementById('my-bar');
  if (!d || !bar) return;
  const len = routeMetres(d.lines);
  bar.innerHTML = `<p class="my-bar-t"><b>${esc(bar.dataset.title)}</b> <span class="muted">${d.points.length < 2 ? esc(t('my.tap_first')) : `${km(len)} · ${esc(t('my.tap_more'))}`}</span>${d.busy ? ' <span class="muted">⏳</span>' : ''}</p>
    <div class="my-bar-b">
      <button type="button" class="pill" data-bar="snap" aria-pressed="${d.snapNext}" title="${esc(t('my.snap_hint'))}">${d.snapNext ? '🛣️' : '📏'} ${esc(d.snapNext ? t('my.snap_on') : t('my.snap_off'))}</button>
      <button type="button" class="pill" data-bar="mode" title="${esc(t('my.mode_hint'))}">${d.mode === 'bike' ? '🚲' : '🚶'} ${esc(d.mode === 'bike' ? t('my.bike') : t('my.walk'))}</button>
      ${d.mode === 'bike' ? `<button type="button" class="pill" data-bar="hills" aria-pressed="${d.hills === 'avoid'}" title="${esc(t('my.hills_hint'))}">${d.hills === 'avoid' ? '🌾' : '⛰️'} ${esc(d.hills === 'avoid' ? t('my.hills_avoid') : t('my.hills_ok'))}</button>` : ''}
      <button type="button" class="pill" data-bar="undo" ${d.history.length ? '' : 'disabled'}>↶ ${esc(t('my.undo'))}</button>
      <button type="button" class="pill" data-bar="cancel">${esc(t('my.cancel'))}</button>
      <button type="button" class="pill pill-hot" data-bar="done" ${d.points.length < 2 ? 'disabled' : ''}>✓ ${esc(t('my.finish'))}</button>
    </div>`;
}

function startDraw() {
  stopEdit(false);
  show(true);
  ctx.closeDrawer?.();
  state.draw = { id: null, points: [], snap: [], lines: [], history: [], snapNext: true, mode: 'walk', hills: null, layer: L.layerGroup().addTo(ctx.map), busy: false };
  editorBar(t('my.drawing'));
  paintBar();
  paintEditor();
}
function startEdit(r) {
  stopEdit(false);
  show(true);
  ctx.closeDrawer?.();
  if (!r.points) { ctx.toast(t('my.too_big', { n: EDIT_MAX }), 6000); return fit(r); }
  state.edit = r;
  state.draw = { id: r.id, points: r.points.map((p) => p.slice()), snap: (r.snap || r.points.slice(1).map(() => false)).slice(), lines: r.lines, history: [], snapNext: (r.snap || []).some(Boolean) || r.source === 'drawn', mode: r.mode || 'walk', hills: r.hills || null, layer: L.layerGroup().addTo(ctx.map), busy: false };
  drawLayer();
  editorBar(t('my.editing', { name: r.name }));
  paintBar();
  paintEditor();
  fit(r);
}
function stopEdit(keep) {
  const d = state.draw;
  if (!d) return;
  ctx.map.removeLayer(d.layer);
  state.draw = null;
  state.edit = null;
  const bar = document.getElementById('my-bar');
  if (bar) bar.hidden = true;
  document.body.classList.remove('my-drawing');
  if (!keep) drawLayer();
}
const remember = () => { const d = state.draw; d.history.push({ points: d.points.map((p) => p.slice()), snap: d.snap.slice() }); if (d.history.length > 50) d.history.shift(); };
function undo() {
  const d = state.draw;
  const h = d?.history.pop();
  if (!h) return;
  d.points = h.points; d.snap = h.snap;
  rebuild();
}
let buildSeq = 0;
async function rebuild() {
  const d = state.draw;
  if (!d) return;
  const my = ++buildSeq;
  d.lines = d.points.length > 1 ? [d.points.slice()] : [];
  d.busy = d.snap.some(Boolean);
  paintEditor(); paintBar();
  if (!d.busy) return;
  const { lines, missed } = await buildLines(d.points, d.snap, d.mode, d.hills);
  if (my !== buildSeq || state.draw !== d) return;
  d.lines = lines; d.busy = false;
  if (missed && !d.warned) { d.warned = true; ctx.toast(t('my.snap_failed'), 6000); }
  paintEditor(); paintBar();
}

/** main.js asks this first on every map tap: true means the tap was a drawing tap. */
export function onMapTap(latlng) {
  const d = state.draw;
  if (!d) return false;
  remember();
  d.points.push([r5(latlng.lat), r5(latlng.lng)]);
  if (d.points.length > 1) d.snap.push(d.snapNext);
  rebuild();
  return true;
}
export const isDrawing = () => !!state.draw;

function handle(cls, html) {
  return L.divIcon({ className: `my-h ${cls}`, html, iconSize: [18, 18], iconAnchor: [9, 9] });
}
function paintEditor() {
  const d = state.draw;
  if (!d) return;
  d.layer.clearLayers();
  const color = state.edit?.color || nextColor();
  if (d.lines.length) {
    L.polyline(d.lines, { color: '#fff', weight: 8, opacity: 0.9, interactive: false }).addTo(d.layer);
    L.polyline(d.lines, { color, weight: 4.5, opacity: 1, interactive: false, dashArray: d.busy ? '4 6' : null }).addTo(d.layer);
  }
  d.points.forEach((p, i) => {
    const m = L.marker(p, { draggable: true, keyboard: false, icon: handle(i === 0 ? 'my-start' : i === d.points.length - 1 ? 'my-end' : '', ''), title: t('my.handle') }).addTo(d.layer);
    m.on('dragstart', remember);
    m.on('dragend', () => { const ll = m.getLatLng(); d.points[i] = [r5(ll.lat), r5(ll.lng)]; rebuild(); });
    m.on('click', () => {
      if (d.points.length <= 2 && state.edit) return;
      remember();
      d.points.splice(i, 1);
      d.snap.splice(Math.max(0, i - 1), 1);
      rebuild();
    });
  });
  for (let i = 1; i < d.points.length; i++) {
    const a = d.points[i - 1]; const b = d.points[i];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m = L.marker(mid, { keyboard: false, icon: handle('my-mid', '+'), title: t('my.insert') }).addTo(d.layer);
    m.on('click', () => { remember(); d.points.splice(i, 0, [r5(mid[0]), r5(mid[1])]); d.snap.splice(i - 1, 0, d.snap[i - 1]); rebuild(); });
  }
}

async function finish() {
  const d = state.draw;
  if (!d || d.points.length < 2) return;
  if (d.busy) { const my = buildSeq; await new Promise((res) => { const w = () => (state.draw !== d || !d.busy || my !== buildSeq ? res() : setTimeout(w, 150)); w(); }); }
  const old = state.edit;
  const r = old ? { ...old } : { id: newId(), name: t('my.default_name', { n: state.routes.length + 1 }), color: nextColor(), source: 'drawn', created: Date.now() };
  Object.assign(r, { points: d.points, snap: d.snap, lines: d.lines, mode: d.mode, hills: d.mode === 'bike' ? d.hills : null });
  stopEdit(true);
  await save(r);
  ctx.toast(t(old ? 'my.updated' : 'my.saved', { name: r.name }));
}
