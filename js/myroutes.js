// "My routes": walks, hikes and bike rides the visitor plans on the map, uploads (GPX, KML, GeoJSON)
// or keeps from a suggested loop. Kept in their own browser only: no account, no server copy.
//
// A route is { id, name, color, mode: 'walk'|'hike'|'bike', hills, notes, source: 'upload'|'drawn'|
// 'loop', file, points, snap, lines, via, climb, created, updated }. `lines` is what is drawn and
// exported. Planned routes also keep their control `points` and, per leg, whether it follows paths
// (`snap[i]`), so moving a point re-routes only the legs next to it. Uploaded routes are edited on
// their own points when they have at most EDIT_MAX of them. `via` counts where the legs came from
// ({ graph, valhalla, straight }), for the "Where this comes from" part of the route panel.
//
// Following paths: the street graph saved with the site (js/everyday.js) when it is there, otherwise
// Valhalla by FOSSGIS (one request per leg, at most one a second, remembered). A bike route that
// avoids hills and a hike always ask Valhalla first, since the saved graph has no heights or trail
// grades.
//
// Climb: the heights along a route come from FOSSGIS Valhalla's /height service, and lib/climb.js
// turns them into the total climb, the steepest stretch and the chart. This sends the route's line
// out, so it is only asked when the visitor presses "Show the climb", or switches on "Heights" while
// planning (remembered in this browser). The answer is kept with the route (`climb`) for as long as
// its line stays the same. Times come from lib/route-time.js, at the visitor's pace per activity.
//
// The route panel (js/route-sheet.js) shows one route; the dialogs are in js/route-dialogs.js.
import { CITY, CITY_IDS, ROUTING } from './config.js';
import { politeFetch } from './net.js';
import { t } from './i18n.js';
import { parseTracks, toGpx, toGeoJson, fileNameFor, TrackError, simplify } from '../lib/tracks.js';
import { saveFile } from './files.js';
import { esc } from './dom.js';
import { r5 } from '../lib/geo.js';
import { decodePolyline } from '../lib/polyline.js';
import { routeKey, CLIMB_VERSION } from '../lib/climb.js';
import { climbFor, heightServiceFor } from './heights.js';
import { routeLength, reverseRoute, closeLoop, outAndBack } from '../lib/route-geo.js';
import { PACE_IDS } from '../lib/route-time.js';
import { confirmDialog, routeForm, MODES, modeIcon } from './route-dialogs.js';
import { initRouteSheet, openRouteSheet, refreshRouteSheet, closeRouteSheet, sheetRouteId, km, duration, timeFor } from './route-sheet.js';
import { initSuggest, openSuggest, closeSuggest, suggestTap } from './route-suggest.js';

const L = window.L;
export const MY_LAYER = 'my_routes';
const EDIT_MAX = 400;
const COLORS = ['#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#4f46e5', '#059669', '#ea580c', '#475569'];
export const routeMetres = routeLength;
/** Close the route panel and the "From A to B" panel (js/core-panel.js, when the core sample opens). */
export function closeRoutePanels() { closeRouteSheet(); closeSuggest(); }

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
// Routes saved under a former id of the city (CITY.formerIds) move into this city's store once, and
// the old store is emptied so a route deleted here does not come back. (localStorage: js/city.js.)
let adopted = null;
function adoptFormer() {
  adopted ||= (async () => {
    const d = await db();
    const old = d ? CITY_IDS.slice(1).map((id) => `myroutes.${id}`).filter((n) => d.objectStoreNames.contains(n)) : [];
    for (const name of old) {
      await new Promise((res) => {
        const x = d.transaction([name, STORE], 'readwrite');
        const from = x.objectStore(name);
        const to = x.objectStore(STORE);
        const all = from.getAll();
        all.onsuccess = () => { for (const r of all.result) to.add(r).onerror = (e) => { e.preventDefault(); e.stopPropagation(); }; from.clear(); };
        x.oncomplete = res;
        x.onerror = x.onabort = res;
      });
    }
  })().catch(() => { /* old routes stay where they were */ });
  return adopted;
}
async function listAll() {
  if (CITY_IDS.length > 1) await adoptFormer();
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

// ---------- preferences, kept in this browser ----------
const PREFS = `${CITY.id}.myroutes.prefs`;
const prefs = (() => { try { return { pace: {}, heights: false, marks: true, sort: 'new', filter: '', ...JSON.parse(localStorage.getItem(PREFS)) }; } catch { return { pace: {}, heights: false, marks: true, sort: 'new', filter: '' }; } })();
const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* private mode */ } };
const paceFor = (mode) => (PACE_IDS.includes(prefs.pace[mode]) ? prefs.pace[mode] : 'normal');

// ---------- following paths ----------
let graphSnap = null; // set by js/everyday.js: async (a, b, mode) => [[lat, lon], ...] along the saved street graph, or null
export function setGraphSnap(fn) { graphSnap = fn; }
const legCache = new Map();
// Valhalla costing per activity. Bike hills: 0 keeps to flatter streets (Valhalla's default is 0.25).
// Hike: trails up to SAC T3, "demanding mountain hiking" (default 1, T1 only), and tracks welcome.
function costing(mode, flat) {
  if (mode === 'bike') return { costing: 'bicycle', ...(flat ? { costing_options: { bicycle: { use_hills: 0 } } } : {}) };
  if (mode === 'hike') return { costing: 'pedestrian', costing_options: { pedestrian: { max_hiking_difficulty: 3, use_tracks: 1 } } };
  return { costing: 'pedestrian' };
}
async function valhallaLeg(a, b, mode, flat) {
  const q = { locations: [{ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }], ...costing(mode, flat), directions_options: { units: 'kilometers' }, directions_type: 'none' };
  const url = `${ROUTING.isochrone.replace(/isochrone$/, 'route')}?json=${encodeURIComponent(JSON.stringify(q))}`;
  try {
    const r = await politeFetch(url, {}, 15000);
    if (r.ok) {
      const legs = (await r.json()).trip?.legs;
      // A leg without a shape fails the whole route, as it always did, rather than drawing a gap.
      if (!legs || legs.some((l) => typeof l.shape !== 'string')) return null;
      return legs.flatMap((l) => decodePolyline(l.shape, 6).map(([a, b]) => [r5(a), r5(b)]));
    }
  } catch { /* no answer */ }
  return null;
}
/** One leg along paths: { line, via: 'graph'|'valhalla' }, or null (then it is drawn straight). */
const legKey = (a, b, mode, hills) => `${mode}${hills === 'avoid' ? '-flat' : ''}:${a.join(',')}:${b.join(',')}`;
/**
 * Before editing: the route's own line, cut at its control points, is the path of each leg that
 * follows paths, so only the legs next to a moved point are planned again. Does nothing when the
 * points are not on the line in order (an older route, or one drawn straight). Each leg is kept both
 * ways round.
 */
function seedLegs(points, snap, lines, mode, hills, via = 'graph') {
  const line = lines.length === 1 ? lines[0] : null;
  if (!line || points.length < 2) return;
  const idx = [];
  let from = 0;
  for (const p of points) {
    let i = from;
    while (i < line.length && (line[i][0] !== p[0] || line[i][1] !== p[1])) i++;
    if (i >= line.length) return;
    idx.push(i); from = i;
  }
  for (let k = 1; k < points.length; k++) {
    if (!snap[k - 1] || idx[k] - idx[k - 1] < 1) continue;
    const seg = line.slice(idx[k - 1], idx[k] + 1);
    const fwd = legKey(points[k - 1], points[k], mode, hills);
    const back = legKey(points[k], points[k - 1], mode, hills); // so reversing, or out and back, asks nothing
    if (!legCache.has(fwd)) legCache.set(fwd, { line: seg, via });
    if (!legCache.has(back)) legCache.set(back, { line: seg.slice().reverse(), via });
  }
}
async function snapLeg(a, b, mode, hills) {
  const valhallaFirst = mode === 'hike' || (mode === 'bike' && hills === 'avoid');
  const key = legKey(a, b, mode, hills);
  if (legCache.has(key)) return legCache.get(key);
  let line = null; let via = null;
  if (valhallaFirst) { line = await valhallaLeg(a, b, mode, hills === 'avoid'); via = 'valhalla'; }
  if (!line) {
    try { line = (await graphSnap?.(a, b, mode === 'bike' ? 'bike' : 'walk')) || null; via = 'graph'; } catch { line = null; }
  }
  if (!line && !valhallaFirst) { line = await valhallaLeg(a, b, mode, false); via = 'valhalla'; }
  let out = null;
  if (line && line.length > 1) {
    line = simplify(line, 2);
    line[0] = a; line[line.length - 1] = b;
    out = { line, via };
  }
  legCache.set(key, out);
  return out;
}
// The route's line from its control points; `via` counts where each leg came from, `missed` the legs
// that should follow paths but could not (no street graph and no answer), drawn straight instead.
async function buildLines(points, snap, mode, hills) {
  const via = { graph: 0, valhalla: 0, straight: 0 };
  if (points.length < 2) return { lines: [], missed: 0, via };
  const legs = [];
  let missed = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]; const b = points[i];
    const leg = snap[i - 1] ? await snapLeg(a, b, mode, hills) : null;
    if (leg) via[leg.via]++;
    else { via.straight++; if (snap[i - 1]) missed++; }
    legs.push(leg ? leg.line : [a, b]);
  }
  return { lines: [legs.flatMap((l, i) => (i ? l.slice(1) : l))], missed, via };
}

// ---------- climb (the heights come from js/heights.js) ----------
const climbing = new Map(); // route id -> the promise of its climb, while it is being asked
const climbFailed = new Set(); // route ids whose last ask got no answer (the button says so)
const draftClimbs = new Map(); // routeKey -> climb, for routes being planned
const askClimb = (lines, opts) => climbFor(lines, opts);
const hasClimb = (r) => !!r.climb && r.climb.v === CLIMB_VERSION && r.climb.key === routeKey(r.lines);
function climbState(r) {
  if (hasClimb(r)) return 'have';
  if (climbing.has(r.id)) return 'busy';
  return climbFailed.has(r.id) ? 'failed' : 'none';
}
/** The route's climb, asked once per shape of the route and saved with it. null: not available. */
function ensureClimb(r) {
  if (hasClimb(r)) return Promise.resolve(r.climb);
  if (climbing.has(r.id)) return climbing.get(r.id);
  climbFailed.delete(r.id);
  const key = routeKey(r.lines);
  const p = askClimb(r.lines).then(async (c) => {
    const cur = state.routes.find((x) => x.id === r.id);
    if (!c || !cur || routeKey(cur.lines) !== key) return null; // no answer, or edited or deleted meanwhile
    cur.climb = c;
    await put(cur);
    return c;
  }).catch(() => null).then((c) => {
    climbing.delete(r.id);
    if (!c) climbFailed.add(r.id);
    renderList({ keepLayer: true });
    refreshRouteSheet(state.routes.find((x) => x.id === r.id));
    return c;
  });
  climbing.set(r.id, p);
  renderList({ keepLayer: true });
  refreshRouteSheet(r);
  return p;
}

// ---------- the module ----------
let ctx = null;
const state = { routes: [], on: false, layer: null, draw: null, edit: null };

/** `c`: { map, toast, writeHash, state (main state), showLegend, renderLegends, closeDrawer, closeCore } */
export async function initMyRoutes(c) {
  ctx = c;
  state.layer = L.layerGroup();
  initRouteSheet({
    map: ctx.map,
    act: (what, id) => act(what, id),
    climbState,
    pace: paceFor,
    setPace: (mode, p) => { prefs.pace[mode] = p; savePrefs(); renderList({ keepLayer: true }); },
    get marks() { return prefs.marks; },
    set marks(v) { prefs.marks = v; savePrefs(); },
    closeCore: () => ctx.closeCore?.(),
    onClose: () => drawLayer(),
  });
  initSuggest({
    map: ctx.map,
    pace: paceFor,
    save: saveSuggested,
    plan: planFrom,
    toast: ctx.toast,
    closeOthers: () => { stopEdit(false); closeRouteSheet(); ctx.closeCore?.(); ctx.closeDrawer?.(); show(true); },
  });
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
  document.addEventListener('keydown', onKey);
  // "Plan a route" buttons outside the drawer (the welcome card), and ?plan in a link opens the planner.
  document.addEventListener('click', (e) => { if (e.target.closest('[data-plan]')) startDraw(); });
  const url = new URL(location.href);
  for (const k of ['plan', 'ab']) {
    if (!url.searchParams.has(k)) continue;
    url.searchParams.delete(k);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    if (k === 'plan') startDraw(); else openSuggest({ mode: lastMode() });
    break;
  }
}

export function myRoutesHtml() {
  return `<h3 style="--c:#7c3aed"><span class="dot">🧭</span>${esc(t('my.title'))}</h3>
    <div class="chips"><label class="chip" data-layer="${MY_LAYER}" style="--c:#7c3aed"><input type="checkbox" value="${MY_LAYER}"><span class="emo">🧭</span><span>${esc(t('my.show'))}</span><em class="status"></em></label></div>
    <div class="my-acts">
      <button type="button" class="pill pill-hot" data-my="ab"><span aria-hidden="true">🔀</span> ${esc(t('ab.title'))}</button>
      <button type="button" class="pill" data-my="draw"><span aria-hidden="true">✏️</span> ${esc(t('my.draw'))}</button>
      <label class="pill my-up"><input type="file" id="my-file" accept=".gpx,.kml,.geojson,.json,application/gpx+xml,application/vnd.google-earth.kml+xml,application/geo+json" multiple hidden><span aria-hidden="true">⬆️</span> ${esc(t('my.upload'))}</label>
    </div>
    <p class="drawer-hint">${esc(t('my.hint'))}</p>
    <div id="my-tools" class="my-tools" hidden>
      <select id="my-sort" aria-label="${esc(t('rt.sort'))}">
        ${['new', 'old', 'name', 'long', 'short'].map((s) => `<option value="${s}"${prefs.sort === s ? ' selected' : ''}>${esc(t(`rt.sort.${s}`))}</option>`).join('')}
      </select>
      <div class="my-filter" role="group" aria-label="${esc(t('rt.filter'))}">
        <button type="button" data-filter="" aria-pressed="${!prefs.filter}">${esc(t('rt.filter_all'))}</button>
        ${MODES.map((m) => `<button type="button" data-filter="${m.id}" aria-pressed="${prefs.filter === m.id}" title="${esc(t(`rt.mode.${m.id}`))}" aria-label="${esc(t(`rt.mode.${m.id}`))}">${m.icon}</button>`).join('')}
      </div>
    </div>
    <ul id="my-list" class="my-list"></ul>`;
}

function bindDrawer(root) {
  root.addEventListener('change', (e) => {
    if (e.target.id === 'my-file') { importFiles(e.target.files); e.target.value = ''; return; }
    if (e.target.id === 'my-sort') { prefs.sort = e.target.value; savePrefs(); renderList({ keepLayer: true }); }
  });
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter]');
    if (f && f.closest('.my-filter')) {
      prefs.filter = f.dataset.filter; savePrefs();
      f.closest('.my-filter').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === f)));
      renderList({ keepLayer: true });
      return;
    }
    const b = e.target.closest('[data-my]');
    if (!b) return;
    const id = b.closest('[data-id]')?.dataset.id;
    act(b.dataset.my, id);
  });
}
export { bindDrawer as bindMyRoutes };

async function act(what, id) {
  const r = state.routes.find((x) => x.id === id);
  if (what === 'draw') return startDraw();
  if (what === 'ab') return openSuggest({ mode: lastMode() });
  if (!r) return;
  if (what === 'open') { closeSuggest(); show(true); ctx.closeDrawer?.(); openRouteSheet(r); drawLayer(); renderList({ keepLayer: true }); return fit(r); }
  if (what === 'zoom') { show(true); return fit(r); }
  if (what === 'edit') return startEdit(r);
  if (what === 'details') return editDetails(r);
  if (what === 'reverse') return reverse(r);
  if (what === 'duplicate') return duplicate(r);
  if (what === 'gpx') return saveFile(fileNameFor(r.name, 'gpx'), toGpx({ name: r.name, lines: r.lines, desc: [r.notes, t('my.gpx_desc')].filter(Boolean).join('\n\n') }), 'application/gpx+xml');
  if (what === 'geojson') return saveFile(fileNameFor(r.name, 'geojson'), JSON.stringify(toGeoJson({ name: r.name, lines: r.lines, mode: r.mode, ...(r.notes ? { notes: r.notes } : {}) })), 'application/geo+json');
  if (what === 'delete') return del(r);
  if (what === 'climb') return ensureClimb(r);
}

/** Fly to the route, leaving room for the route panel (right, or bottom on a phone) and the layers drawer. */
function fit(r) {
  const b = L.latLngBounds(r.lines.flat());
  if (!b.isValid()) return;
  const phone = matchMedia('(max-width: 760px)').matches;
  const sheet = !!sheetRouteId();
  const left = !phone && document.body.classList.contains('drawer-open') ? 340 : 40;
  const opts = phone
    ? { paddingTopLeft: [24, 170], paddingBottomRight: [24, sheet ? Math.round(innerHeight * 0.62) + 20 : 60] }
    : { paddingTopLeft: [left, 110], paddingBottomRight: [sheet ? 460 : 40, 40] };
  ctx.map.flyToBounds(b, { ...opts, maxZoom: 17, duration: 0.8 });
}

const sorters = {
  new: (a, b) => (b.created || 0) - (a.created || 0),
  old: (a, b) => (a.created || 0) - (b.created || 0),
  name: (a, b) => a.name.localeCompare(b.name),
  long: (a, b) => routeLength(b.lines) - routeLength(a.lines),
  short: (a, b) => routeLength(a.lines) - routeLength(b.lines),
};
function metaLine(r) {
  const mode = r.mode || 'walk';
  const parts = [`${modeIcon(mode)} ${km(routeLength(r.lines))}`, `⏱ ${duration(timeFor(r, paceFor(mode)).seconds)}`];
  if (hasClimb(r)) parts.push(`↗ ${r.climb.ascent} m`);
  return parts.join(' · ');
}
function renderList({ keepLayer = false } = {}) {
  const ul = document.getElementById('my-list');
  const tools = document.getElementById('my-tools');
  if (tools) tools.hidden = state.routes.length < 2;
  if (ul) {
    const shown = state.routes.filter((r) => !prefs.filter || (r.mode || 'walk') === prefs.filter).sort(sorters[prefs.sort] || sorters.new);
    ul.innerHTML = state.routes.length ? (shown.length ? shown.map((r) => `<li data-id="${esc(r.id)}" style="--c:${esc(r.color)}"${sheetRouteId() === r.id ? ' class="on"' : ''}>
      <i class="my-sw" aria-hidden="true"></i>
      <button type="button" class="my-open" data-my="open"><b>${esc(r.name)}</b><small class="muted">${esc(metaLine(r))}</small></button>
      <span class="my-btns">
        <button type="button" data-my="edit" title="${esc(t('rt.edit_route'))}" aria-label="${esc(t('rt.edit_route'))}: ${esc(r.name)}">✏️</button>
        <button type="button" data-my="gpx" title="${esc(t('my.export'))}" aria-label="${esc(t('my.export'))}: ${esc(r.name)}">⬇️</button>
        <button type="button" data-my="delete" title="${esc(t('my.delete'))}" aria-label="${esc(t('my.delete'))}: ${esc(r.name)}">🗑️</button>
      </span></li>`).join('') : `<li class="muted my-empty">${esc(t('rt.none_filtered'))}</li>`) : `<li class="muted my-empty">${esc(t('my.none'))}</li>`;
  }
  const chip = document.querySelector(`[data-layer="${MY_LAYER}"] .status`);
  if (chip) chip.textContent = state.routes.length ? String(state.routes.length) : '';
  if (!keepLayer) drawLayer();
}

function drawLayer() {
  const g = state.layer;
  g.clearLayers();
  const sel = sheetRouteId();
  for (const r of state.routes) {
    if (state.edit?.id === r.id) continue; // drawn by the editor meanwhile
    const on = sel === r.id; const dim = sel && !on;
    L.polyline(r.lines, { color: '#fff', weight: on ? 10 : 8, opacity: dim ? 0.5 : 0.85, interactive: false }).addTo(g);
    L.polyline(r.lines, { color: r.color, weight: on ? 6 : 4.5, opacity: dim ? 0.45 : 0.95, interactive: false }).addTo(g);
    // A wide, invisible line takes the taps, so a route is easy to hit with a finger.
    const hit = L.polyline(r.lines, { color: r.color, weight: 18, opacity: 0, bubblingMouseEvents: false }).addTo(g);
    hit.bindTooltip(`${esc(r.name)} · ${esc(metaLine(r))}`, { sticky: true, direction: 'top', className: 'my-tip' });
    hit.on('click', (e) => {
      if (state.draw) { onMapTap(e.latlng); return; } // planning: a tap on a route adds a point there
      act('open', r.id);
    });
  }
}

/** Turn the layer on or off (the drawer chip calls this through js/drawer.js). */
export function show(on) {
  state.on = on;
  const input = document.querySelector(`#layers-body input[value="${MY_LAYER}"]`);
  if (input && input.checked !== on) input.checked = on;
  if (on) { state.layer.addTo(ctx.map); ctx.state.layers.add(MY_LAYER); ctx.showLegend?.('routes'); } else { closeRouteSheet(); ctx.map.removeLayer(state.layer); ctx.state.layers.delete(MY_LAYER); ctx.renderLegends?.(); }
  ctx.writeHash?.();
}

const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nextColor = () => COLORS[state.routes.length % COLORS.length];

async function save(r, { quiet = false } = {}) {
  r.updated = Date.now();
  const i = state.routes.findIndex((x) => x.id === r.id);
  if (i < 0) state.routes.push(r); else state.routes[i] = r;
  const ok = await put(r);
  if (!ok && !quiet) ctx.toast(t('my.not_saved'), 6000);
  renderList();
  refreshRouteSheet(r);
  return ok;
}

/** Add a finished route (a suggested loop, say) to My routes and show it. */
export async function addRoute({ name, lines, mode = 'walk', source = 'loop' }) {
  const r = { id: newId(), name: name.slice(0, 120), color: nextColor(), mode, source, lines, points: null, snap: null, via: source === 'loop' ? { graph: 1 } : null, created: Date.now() };
  await save(r);
  show(true);
  ctx.toast(t('my.saved', { name: r.name }));
  return r;
}

async function editDetails(r) {
  const v = await routeForm({ title: t('rt.details_title'), route: r, colors: COLORS });
  if (!v) return;
  const modeChanged = (r.mode || 'walk') !== v.mode;
  Object.assign(r, v);
  if (v.mode !== 'bike') r.hills = null;
  await save(r);
  // A planned route that follows paths: plan them again for the new activity (a hike may take a trail).
  if (modeChanged && r.points && (r.snap || []).some(Boolean)) {
    ctx.toast(t('rt.replanning'), 4000);
    const { lines, via } = await buildLines(r.points, r.snap, r.mode, r.hills);
    const cur = state.routes.find((x) => x.id === r.id);
    if (!cur) return;
    Object.assign(cur, { lines, via });
    if (!hasClimb(cur)) cur.climb = draftClimbs.get(routeKey(lines)) || null;
    await save(cur);
  }
}

async function reverse(r) {
  const v = reverseRoute(r);
  if (v.climb) v.climb.key = routeKey(v.lines);
  Object.assign(r, v);
  await save(r);
  ctx.toast(t('rt.reversed', { name: r.name }));
}

async function duplicate(r) {
  const copy = { ...structuredClone(r), id: newId(), name: t('rt.copy_of', { name: r.name }).slice(0, 120), color: nextColor(), created: Date.now() };
  await save(copy);
  openRouteSheet(copy);
  drawLayer();
  ctx.toast(t('my.saved', { name: copy.name }));
}

async function del(r) {
  const ok = await confirmDialog({ title: t('rt.delete_title', { name: r.name }), text: t('rt.delete_text'), ok: `🗑️ ${t('my.delete')}`, danger: true });
  if (!ok) return;
  state.routes = state.routes.filter((x) => x.id !== r.id);
  await remove(r.id);
  if (state.edit?.id === r.id) stopEdit(false);
  if (sheetRouteId() === r.id) closeRouteSheet();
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
      last = { id: newId(), name: tr.name, color: nextColor(), mode: 'walk', source: 'upload', file: String(f.name || '').slice(0, 120), lines: tr.lines, points: pts, snap: pts ? pts.slice(1).map(() => false) : null, created: Date.now() };
      await save(last, { quiet: added > 0 });
      added++;
    }
  }
  if (!added) return;
  show(true);
  if (added === 1) { openRouteSheet(last); drawLayer(); }
  fit(last);
  const outside = !L.latLngBounds(CITY.maxBounds || CITY.bounds).intersects(L.latLngBounds(last.lines.flat()));
  ctx.toast(added === 1 ? t('my.added_one', { name: last.name }) + (outside ? ` ${t('my.outside')}` : '') : t('my.added', { n: added }), 5000);
}

// ---------- planning and editing ----------
// One editor for both: control points as draggable handles, a small "+" in the middle of each leg
// to add a point there, a tap on a handle to remove it, and a bar with the tools and live figures.
function editorBar() {
  let bar = document.getElementById('my-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'my-bar';
    bar.className = 'panel my-bar';
    bar.setAttribute('role', 'region');
    document.body.append(bar);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-bar]');
      if (!b || b.disabled) return;
      barAction(b.dataset.bar, b.dataset.v);
    });
  }
  bar.setAttribute('aria-label', t(state.edit ? 'rt.editing_aria' : 'rt.planning_aria'));
  bar.hidden = false;
  document.body.classList.add('my-drawing');
  return bar;
}
function barAction(a, v) {
  const d = state.draw;
  if (!d) return;
  const more = document.querySelector('#my-bar details[open]');
  if (more && a !== 'more') more.open = false;
  if (a === 'undo') undo();
  if (a === 'redo') redo();
  if (a === 'done') finish();
  if (a === 'cancel') cancel();
  if (a === 'snap') { d.snapNext = !d.snapNext; paintBar(); }
  if (a === 'mode' && v !== d.mode) { d.mode = v; if (v !== 'bike') d.hills = null; rebuild(); }
  if (a === 'hills') { d.hills = d.hills === 'avoid' ? null : 'avoid'; rebuild(); }
  if (a === 'heights') { prefs.heights = !prefs.heights; savePrefs(); if (prefs.heights) askDraftClimb(d); paintBar(); }
  if (a === 'reverse' && d.points.length > 1) { remember(); d.points.reverse(); d.snap.reverse(); rebuild(); }
  if (a === 'loop' && d.points.length > 1) { remember(); Object.assign(d, closeLoop(d.points, d.snap)); rebuild(); }
  if (a === 'outback' && d.points.length > 1) { remember(); Object.assign(d, outAndBack(d.points, d.snap)); rebuild(); }
  if (a === 'clear' && d.points.length) { remember(); d.points = []; d.snap = []; rebuild(); }
}
const pressed = (on) => `aria-pressed="${on ? 'true' : 'false'}"`;
function paintBar() {
  const d = state.draw;
  const bar = document.getElementById('my-bar');
  if (!d || !bar) return;
  const metres = routeLength(d.lines);
  const climb = draftClimbs.get(routeKey(d.lines)) || null;
  const time = timeFor({ lines: d.lines, mode: d.mode, climb }, paceFor(d.mode));
  const hint = d.points.length === 0 ? t('my.tap_first') : d.points.length === 1 ? t('rt.tap_second') : t('my.tap_more');
  const figures = d.points.length > 1 ? `<span class="my-figs"><b>${esc(km(metres))}</b> · ⏱ ${esc(duration(time.seconds))}${prefs.heights ? ` · ${climb ? `↗ ${climb.ascent} m ↘ ${climb.descent} m` : d.climbBusy ? `⛰️ ${esc(t('climb.loading'))}` : d.climbFailed ? `⛰️ ${esc(t('rt.heights_failed'))}` : '⛰️ …'}` : ''}</span>` : '';
  bar.innerHTML = `<div class="my-bar-t"><p><b>${esc(state.edit ? t('my.editing', { name: state.edit.name }) : t('my.drawing'))}</b>${d.busy ? ' <span class="muted" aria-label="busy">⏳</span>' : ''}</p>
      ${figures || `<span class="muted">${esc(hint)}</span>`}</div>
    <div class="my-bar-b">
      <div class="seg" role="group" aria-label="${esc(t('rt.activity'))}">${MODES.map((m) => `<button type="button" data-bar="mode" data-v="${m.id}" ${pressed(d.mode === m.id)} title="${esc(t(`rt.mode.${m.id}`))}">${m.icon}<span> ${esc(t(`rt.mode.${m.id}`))}</span></button>`).join('')}</div>
      <button type="button" class="pill" data-bar="snap" ${pressed(d.snapNext)} title="${esc(t('my.snap_hint'))}">${d.snapNext ? '🛣️' : '📏'} ${esc(d.snapNext ? t('my.snap_on') : t('my.snap_off'))}</button>
      ${d.mode === 'bike' ? `<button type="button" class="pill" data-bar="hills" ${pressed(d.hills === 'avoid')} title="${esc(t('my.hills_hint'))}">🌾 ${esc(t('my.hills_avoid'))}</button>` : ''}
      <button type="button" class="pill" data-bar="heights" ${pressed(prefs.heights)} title="${esc(t('rt.heights_hint', { who: heightServiceFor(d.lines) }))}">⛰️ ${esc(t('rt.heights'))}</button>
    </div>
    <div class="my-bar-b my-bar-acts">
      <button type="button" class="pill" data-bar="undo" ${d.history.length ? '' : 'disabled'} title="${esc(t('rt.undo_hint'))}" aria-label="${esc(t('my.undo'))}">↶<span> ${esc(t('my.undo'))}</span></button>
      <button type="button" class="pill" data-bar="redo" ${d.future.length ? '' : 'disabled'} title="${esc(t('rt.redo_hint'))}" aria-label="${esc(t('rt.redo'))}">↷<span> ${esc(t('rt.redo'))}</span></button>
      <details class="my-more"><summary class="pill" aria-label="${esc(t('rt.more'))}">⋯<span> ${esc(t('rt.more'))}</span></summary>
        <div class="my-menu panel" role="menu">
          <button type="button" role="menuitem" data-bar="loop" ${d.points.length > 1 ? '' : 'disabled'}>🔁 ${esc(t('rt.back_to_start'))}</button>
          <button type="button" role="menuitem" data-bar="outback" ${d.points.length > 1 ? '' : 'disabled'}>↩️ ${esc(t('rt.out_and_back'))}</button>
          <button type="button" role="menuitem" data-bar="reverse" ${d.points.length > 1 ? '' : 'disabled'}>⇄ ${esc(t('rt.reverse'))}</button>
          <button type="button" role="menuitem" data-bar="clear" ${d.points.length ? '' : 'disabled'}>🧹 ${esc(t('rt.clear'))}</button>
        </div></details>
      <span class="my-grow"></span>
      <button type="button" class="pill" data-bar="cancel">${esc(t('my.cancel'))}</button>
      <button type="button" class="pill pill-hot" data-bar="done" ${d.points.length < 2 || d.busy ? 'disabled' : ''}>✓ ${esc(state.edit ? t('rt.save_changes') : t('my.finish'))}</button>
    </div>
    ${prefs.heights ? `<p class="my-note muted">${esc(t('rt.heights_on', { who: heightServiceFor(d.lines) }))}</p>` : ''}`;
}

function newDraft(over = {}) {
  return { id: null, points: [], snap: [], lines: [], history: [], future: [], snapNext: true, mode: 'walk', hills: null, via: null, layer: L.layerGroup().addTo(ctx.map), busy: false, dirty: false, ...over };
}
const lastMode = () => state.routes[state.routes.length - 1]?.mode || 'walk';
function startDraw() {
  stopEdit(false);
  closeRouteSheet();
  closeSuggest();
  show(true);
  ctx.closeDrawer?.();
  ctx.closeCore?.();
  const last = state.routes[state.routes.length - 1];
  state.draw = newDraft({ mode: last?.mode || 'walk' });
  editorBar();
  paintBar();
  paintEditor();
}
function startEdit(r) {
  stopEdit(false);
  closeRouteSheet();
  show(true);
  ctx.closeDrawer?.();
  if (!r.points) { ctx.toast(t('my.too_big', { n: EDIT_MAX }), 6000); return fit(r); }
  state.edit = r;
  state.draw = newDraft({ id: r.id, points: r.points.map((p) => p.slice()), snap: (r.snap || r.points.slice(1).map(() => false)).slice(), lines: r.lines, snapNext: (r.snap || []).some(Boolean) || r.source === 'drawn', mode: r.mode || 'walk', hills: r.hills || null, via: r.via || null });
  if (hasClimb(r)) draftClimbs.set(r.climb.key, r.climb);
  seedLegs(state.draw.points, state.draw.snap, r.lines, state.draw.mode, state.draw.hills, r.via?.valhalla && !r.via?.graph ? 'valhalla' : 'graph');
  drawLayer();
  editorBar();
  paintBar();
  paintEditor();
  fit(r);
  if (prefs.heights) askDraftClimb(state.draw);
}
function stopEdit(keep) {
  const d = state.draw;
  if (!d) return;
  ctx.map.removeLayer(d.layer);
  clearTimeout(d.climbTimer);
  state.draw = null;
  state.edit = null;
  const bar = document.getElementById('my-bar');
  if (bar) bar.hidden = true;
  document.body.classList.remove('my-drawing');
  if (!keep) drawLayer();
}
async function cancel() {
  const d = state.draw;
  if (!d) return;
  if (d.dirty && d.points.length > 1) {
    const ok = await confirmDialog({ title: t(state.edit ? 'rt.discard_edit_title' : 'rt.discard_title'), text: t('rt.discard_text'), ok: t('rt.discard'), cancel: t('rt.keep_going'), danger: true });
    if (!ok || state.draw !== d) return;
  }
  const back = state.edit;
  stopEdit(false);
  if (back) { openRouteSheet(back); drawLayer(); }
}
const snapshot = (d) => ({ points: d.points.map((p) => p.slice()), snap: d.snap.slice() });
const remember = () => { const d = state.draw; d.history.push(snapshot(d)); if (d.history.length > 100) d.history.shift(); d.future = []; d.dirty = true; };
function undo() {
  const d = state.draw;
  const h = d?.history.pop();
  if (!h) return;
  d.future.push(snapshot(d));
  Object.assign(d, h);
  rebuild();
}
function redo() {
  const d = state.draw;
  const h = d?.future.pop();
  if (!h) return;
  d.history.push(snapshot(d));
  Object.assign(d, h);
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
  if (d.busy) {
    const { lines, missed, via } = await buildLines(d.points, d.snap, d.mode, d.hills);
    if (my !== buildSeq || state.draw !== d) return;
    d.lines = lines; d.via = via; d.busy = false;
    if (missed && !d.warned) { d.warned = true; ctx.toast(t('my.snap_failed'), 6000); }
  } else {
    d.via = { graph: 0, valhalla: 0, straight: Math.max(0, d.points.length - 1) };
  }
  paintEditor(); paintBar();
  if (prefs.heights) askDraftClimb(d);
}
// While planning with "Heights" on, the climb follows the route a moment after it stops changing.
function askDraftClimb(d) {
  clearTimeout(d.climbTimer);
  if (d.lines.length === 0 || d.busy) return;
  const key = routeKey(d.lines);
  if (draftClimbs.has(key)) { paintBar(); return; }
  d.climbTimer = setTimeout(async () => {
    if (state.draw !== d || routeKey(d.lines) !== key) return;
    d.climbBusy = true; d.climbFailed = false; paintBar();
    let c = null;
    try { c = await askClimb(d.lines, { draft: true }); } catch { c = null; }
    if (c) draftClimbs.set(key, c);
    if (draftClimbs.size > 40) draftClimbs.delete(draftClimbs.keys().next().value);
    d.climbBusy = false; d.climbFailed = !c;
    if (state.draw === d) paintBar();
  }, 1200);
}

/** main.js asks this first on every map tap: true means the tap was a planning tap. */
export function onMapTap(latlng) {
  if (suggestTap(latlng)) return true;
  const d = state.draw;
  if (!d) return false;
  remember();
  d.points.push([r5(latlng.lat), r5(latlng.lng)]);
  if (d.points.length > 1) d.snap.push(d.snapNext);
  rebuild();
  return true;
}

function onKey(e) {
  if (!state.draw || document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
  else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
  else if (e.key === 'Enter' && !e.target.closest?.('button, summary, a')) { e.preventDefault(); finish(); }
}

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
    const end = i === d.points.length - 1;
    const m = L.marker(p, { draggable: true, keyboard: false, icon: handle(i === 0 ? 'my-start' : end ? 'my-end' : '', ''), title: t('my.handle') }).addTo(d.layer);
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
  if (state.draw !== d) return;
  const old = state.edit;
  let r;
  if (old) r = { ...old };
  else {
    const draft = { name: t('my.default_name', { n: state.routes.length + 1 }), mode: d.mode, color: nextColor(), notes: '' };
    const v = await routeForm({ title: t('rt.save_title'), route: draft, colors: COLORS });
    if (!v || state.draw !== d) return; // back to planning
    r = { id: newId(), source: 'drawn', created: Date.now(), ...v };
  }
  const mode = old ? d.mode : r.mode;
  Object.assign(r, { points: d.points, snap: d.snap, lines: d.lines, via: d.via, mode, hills: mode === 'bike' ? d.hills : null });
  // A new activity on a planned route: its paths may differ for this activity, so plan them again.
  if (!old && mode !== d.mode && d.snap.some(Boolean)) {
    const { lines, via } = await buildLines(d.points, d.snap, mode, r.hills);
    r.lines = lines; r.via = via;
  }
  const c = draftClimbs.get(routeKey(r.lines));
  r.climb = c || (old && hasClimb({ ...old, lines: r.lines }) ? old.climb : null);
  stopEdit(true);
  await save(r);
  openRouteSheet(r);
  drawLayer();
  fit(r);
  ctx.toast(t(old ? 'my.updated' : 'my.saved', { name: r.name }));
}

// ---------- from "From A to B" (js/route-suggest.js) ----------
/** Save a suggested route after the name / activity / colour / notes form; null if cancelled. */
async function saveSuggested(sug) {
  const v = await routeForm({ title: t('rt.save_title'), route: { ...sug, color: nextColor(), notes: '' }, colors: COLORS });
  if (!v) return null;
  const r = { id: newId(), created: Date.now(), ...sug, ...v };
  if (r.mode !== sug.mode) r.hills = null;
  await save(r);
  openRouteSheet(r);
  drawLayer();
  fit(r);
  ctx.toast(t('my.saved', { name: r.name }));
  return r;
}
/** Open a suggested route in the planner, its corners as points, to change before saving. */
function planFrom(sug) {
  startDraw();
  const d = state.draw;
  Object.assign(d, { points: sug.points.map((p) => p.slice()), snap: sug.snap.slice(), lines: sug.lines, via: sug.via, mode: sug.mode, hills: sug.hills, snapNext: true, dirty: true, fromSuggest: true });
  if (sug.climb) draftClimbs.set(sug.climb.key, sug.climb);
  seedLegs(d.points, d.snap, sug.lines, d.mode, d.hills, 'valhalla');
  paintBar();
  paintEditor();
  fit({ lines: sug.lines });
}
