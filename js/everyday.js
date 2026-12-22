// Everyday services near a spot, and the personal score.
//
// - The "Everyday services" card at the top of Nearby: for each category in CATEGORIES, the nearest
//   place with its distance along streets and paths (from the saved street graph, lib/graph.js),
//   the straight-line distance, and the time at the chosen travel speed. With no graph saved it
//   says so and uses straight lines.
// - The personal score on the same card (lib/score.js), from the visitor's own weights.
// - "What matters to me": the weights, presets and advanced settings, kept in this browser and in
//   the link (#w=...), so a person can share their priorities.
// - The score map: the saved grid (data/osm/<id>/access.json, lib/access.js) coloured with the
//   visitor's weights, redrawn at once when a weight changes.
import { CATEGORIES, SCORE, BUSINESSES, CITY, TRAVEL } from './config.js';
import { loadGraphJson, readSnapshot, loadBusinesses, distance, OSM_DATES } from './data.js';
import { Graph } from '../lib/graph.js';
import { categoryPoints, cellAt, gridRanks, openGrid, openTile, tileAt, tilesIn, ACCESS_CAP } from '../lib/access.js';
import { overall, minutesFor, scoreColor, RAMP, grade, LEVELS, levelWeight, CHOICE, proximity } from '../lib/score.js';
import { t } from './i18n.js';

// A score category's name in the interface language (locales: cat.<id>); English from config otherwise.
const catName = (c) => { const k = `cat.${c.id}`; const v = t(k); return v === k ? c.name : v; };
import { setGraphSnap } from './myroutes.js';
import { esc } from './dom.js';
import { SITE } from './site.js';

const L = window.L;
const metres = (d) => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(/\.0$/, '')} km`);
export const SCORE_LAYER = 'score_map';
const DETOUR = 1.6; // along streets more than this times the straight line: say why it is far

// ---------- preferences ----------
const PREF_KEY = `${CITY.id}.prefs.v1`;
const defaults = () => ({
  weights: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.weight])),
  half: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.half])),
  choice: Object.fromEntries(CATEGORIES.map((c) => [c.id, !!c.choice])),
  steep: SCORE.steep,
});
function loadPrefs() {
  const p = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(PREF_KEY));
    for (const k of ['weights', 'half']) for (const c of CATEGORIES) if (Number.isFinite(s?.[k]?.[c.id])) p[k][c.id] = s[k][c.id];
    for (const c of CATEGORIES) if (typeof s?.choice?.[c.id] === 'boolean') p.choice[c.id] = s.choice[c.id];
    if ([2, 3, 5].includes(s?.steep)) p.steep = s.steep;
  } catch { /* storage blocked or empty */ }
  return p;
}
let prefs = loadPrefs();
const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* fine */ } };

/** The weights for the link: '' when they are the defaults, else one digit per category. */
export function prefsHash() {
  const w = CATEGORIES.map((c) => prefs.weights[c.id]).join('');
  return w === CATEGORIES.map((c) => c.weight).join('') ? '' : w;
}
/** Weights from a link (#w=554433222) override the saved ones for this visit. */
export function readPrefsHash(w) {
  if (!/^[0-6]+$/.test(w || '') || w.length !== CATEGORIES.length) return;
  CATEGORIES.forEach((c, i) => { prefs.weights[c.id] = Number(w[i]); });
}

// ---------- data: the graph, the category points, the grid ----------
let graph = null;
let graphP = null;
// While a spot's card is on its way, the street network (several MB in a large city, wanted on the
// same click by the walking-time area and the loops) waits for it, so the card's small files go
// first. At most GATE_MS; at once when no card is being made.
let gate = Promise.resolve();
const GATE_MS = 4000;
export function getGraph() {
  graphP ||= gate.then(() => loadGraphJson()).then((j) => (j ? (graph = new Graph(j)) : null)).catch(() => null);
  return graphP;
}
// Drawn routes follow paths along the same graph (js/myroutes.js); Valhalla only when there is none.
setGraphSnap(async (a, b, mode) => {
  const g = await getGraph();
  if (!g) return null;
  const sa = g.snap(a[0], a[1], mode, 200); const sb = g.snap(b[0], b[1], mode, 200);
  if (!sa || !sb) return null;
  const straight = distance({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] });
  const tree = g.fromPoint(sa, mode, straight * 4 + 1000);
  const line = g.path(tree, sb);
  return line ? [a, ...line, b] : null;
});

let ctx = null;
let pointsP = null;
function getPoints() {
  pointsP ||= (async () => {
    const places = await ctx.placesReady();
    const need = [...new Set(CATEGORIES.flatMap((c) => c.from.filter((f) => f.biz).map((f) => f.biz)))];
    const biz = {};
    await Promise.all(need.map(async (id) => { try { biz[id] = await loadBusinesses(BUSINESSES.find((b) => b.id === id)); } catch { biz[id] = null; } }));
    return Object.fromEntries(CATEGORIES.map((c) => {
      const failed = c.from.some((f) => (f.biz && !biz[f.biz]) || (f.places && (!places || places.failed)));
      return [c.id, { pts: categoryPoints(c, places || {}, biz), failed }];
    }));
  })();
  return pointsP;
}
const snapCache = { walk: new Map(), bike: new Map() };
function snapsFor(g, catId, pts, mode) {
  if (!snapCache[mode].has(catId)) snapCache[mode].set(catId, pts.map((p) => g.snap(p.lat, p.lon, mode, 300)));
  return snapCache[mode].get(catId);
}

// The grid behind the score map (lib/access.js). A tiled one (version 4): its index with the coarse
// overview, and the detail tiles read so far. An older file: one whole grid, read at once.
let gridP = null;
function getGrid() {
  gridP ||= readSnapshot('access').then((s) => {
    const d = s?.data;
    if (!d) return null;
    if (d.v >= 4 && d.tiles) {
      OSM_DATES.access = s.fetched;
      // The overview: in access.json in the first version 4 files, else access/over.json (read when drawn).
      return { index: d, f: d.overview || 1, over: d.over ? openTile(d, d.over) : null, tiles: new Map() };
    }
    if (!d.cells || !d.walk) return null;
    openGrid(d);
    OSM_DATES.access = s.fetched;
    return { index: d, f: 1, over: d, tiles: null };
  }).catch(() => null);
  return gridP;
}
// The overview of a tiled grid, read the first time the score map is drawn.
async function ensureOver(G) {
  if (G.over || !G.tiles) return G.over;
  G.overP ||= readSnapshot('access/over').then((s) => (s?.data?.cells ? (G.over = openTile(G.index, s.data)) : null)).catch(() => null);
  return G.overP;
}
// One detail tile (read once, then kept), opened.
async function tileFor(G, key) {
  if (G.tiles.get(key)) return G.tiles.get(key);
  const s = await readSnapshot(`access/${key}`);
  if (!s?.data?.cells) return null;
  const t = openTile(G.index, s.data);
  G.tiles.set(key, t);
  return t;
}
// From this zoom the detail tiles for what the map shows are read; further out the overview's
// 200 m blocks are as fine as the screen needs, and a view would take in much of the city.
const DETAIL_ZOOM = 14;
async function loadTiles(G, onTile) {
  if (!G.tiles || ctx.map.getZoom() < DETAIL_ZOOM) return;
  const b = ctx.map.getBounds().pad(0.1); // a little around the view, so a short pan is already there
  const mid = b.getCenter();
  const T = G.index.tile;
  const far = (k) => { const [r, c] = k.split('_').map(Number); return ((r + 0.5) * T * G.index.dLat + G.index.south - mid.lat) ** 2 + (((c + 0.5) * T * G.index.dLon + G.index.west - mid.lng) * 0.63) ** 2; };
  // The middle of the view first.
  const want = tilesIn(G.index, b.getSouth(), b.getWest(), b.getNorth(), b.getEast()).filter((k) => !G.tiles.has(k)).sort((a, z) => far(a) - far(z));
  await Promise.all(want.map(async (k) => {
    G.tiles.set(k, null); // asked for: not again while it loads
    const s = await readSnapshot(`access/${k}`);
    if (s?.data?.cells) { if (!G.tiles.get(k)) G.tiles.set(k, openTile(G.index, s.data)); onTile?.(); }
    else if (!G.tiles.get(k)) G.tiles.delete(k); // try again on the next move
  }));
}

// ---------- travel profile ----------
// The Nearby travel choice decides everything here: walking speeds use the walking graph, the bike
// uses the cycling graph; car and "just distance" are scored on foot (said on the card).
export function travel() {
  const p = ctx.getProfile();
  if (p.id === 'bike') return { mode: 'bike', kmh: p.kmh, profile: p, note: '' };
  if (p.costing === 'pedestrian') return { mode: 'walk', kmh: p.kmh, profile: p, note: '' };
  const walk = TRAVEL.find((x) => x.id === 'walk');
  return { mode: 'walk', kmh: walk.kmh, profile: walk, note: t('every.on_foot_note') };
}

// ---------- one spot ----------
let last = null; // { lat, lon, mode, tree, rows } of the spot on the card

/** Distances from a spot to every category: rows of { cat, items (nearest first), best, count, failed }. */
async function measure(lat, lon) {
  const [g, pts] = await Promise.all([getGraph(), getPoints()]);
  const { mode, kmh } = travel();
  const here = { lat, lon };
  const origin = g?.snap(lat, lon, mode, 400) || null;
  const tree = origin ? g.fromPoint(origin, mode, ACCESS_CAP[mode]) : null;
  const rows = CATEGORIES.map((cat) => {
    const { pts: P, failed } = pts[cat.id];
    const snaps = tree ? snapsFor(g, cat.id, P, mode) : null;
    const items = [];
    P.forEach((p, i) => {
      const straight = distance(here, p);
      if (straight > ACCESS_CAP[mode]) return;
      const along = tree && snaps[i] ? g.reach(tree, snaps[i]) : tree ? Infinity : null;
      if (along === Infinity || along > ACCESS_CAP[mode]) return;
      items.push({ ...p, straight, along, i });
    });
    items.sort((a, b) => (a.along ?? a.straight) - (b.along ?? b.straight));
    return { cat, items, best: items[0] || null, count: P.length, failed };
  });
  last = { lat, lon, mode, kmh, g, tree, rows };
  return pick(last);
}
/**
 * The card at once, from the score map's grid: the distances along streets from the 50 m square of
 * the spot, out of one tile of about 100 kB, instead of the whole street network (several MB in a
 * large city). Which place is nearest, and the way there, come from measure() when asked for. Null when
 * the grid cannot answer (no tiled grid, a square away from streets, a rank the grid did not keep).
 */
async function measureQuick(lat, lon) {
  const G = await getGrid();
  if (!G?.tiles) return null;
  const key = tileAt(G.index, lat, lon);
  if (!key) return null;
  const [part, pts] = await Promise.all([tileFor(G, key), getPoints()]);
  if (!part) return null;
  const j = cellAt(part, lat, lon);
  if (j < 0) return null;
  const { mode, kmh } = travel();
  const n = part.cells.length;
  let ok = true;
  const rows = CATEGORIES.map((cat) => {
    const { pts: P, failed } = pts[cat.id];
    const list = part[mode]?.[cat.id];
    const ranks = gridRanks(part, cat.id);
    const along = {};
    if (list) ranks.forEach((k, q) => { const v = list[q * n + j]; along[k] = v >= 0 ? v * part.unit : null; });
    if (prefs.choice[cat.id] && !CHOICE.ranks.every((k) => k in along)) ok = false;
    const best = along[1] != null ? { along: along[1] } : null;
    return { cat, items: [], best, count: P.length, failed, along };
  });
  // A square no street reaches: the exact measurement snaps the spot to the nearest street instead.
  if (!ok || rows.every((r) => !r.best)) return null;
  last = { lat, lon, mode, kmh, quick: true, rows };
  return pick(last);
}
/** The minutes that count for each category: to the nearest, or (choice) to the 1st, 3rd and 10th. */
function pick(m) {
  const mins = (x) => (x ? minutesFor(x.along ?? x.straight, m.kmh) : null);
  if (m.quick) {
    const at = (r, k) => (r.along[k] == null ? null : minutesFor(r.along[k], m.kmh));
    for (const r of m.rows) { r.minutes = prefs.choice[r.cat.id] ? CHOICE.ranks.map((k) => at(r, k)) : at(r, 1); r.within = null; }
    return m;
  }
  for (const r of m.rows) {
    r.minutes = prefs.choice[r.cat.id] ? CHOICE.ranks.map((k) => mins(r.items[k - 1])) : mins(r.items[0]);
    // How many are within the half-score time: the "choice" shown on the card.
    r.within = r.items.filter((x) => mins(x) <= prefs.half[r.cat.id]).length;
  }
  return m;
}

// Fewer places than this in the city's data means the map is probably incomplete there: the kind is
// left out rather than scored 0. A city may well have one train station, or none, so for stations
// any count is real (`min: 0` in CATEGORIES).
const minPoints = (cat) => cat.min ?? 3;
function scoreOf(rows) {
  return overall(rows.map((r) => ({
    id: r.cat.id, weight: prefs.weights[r.cat.id], minutes: r.minutes, half: prefs.half[r.cat.id],
    missing: r.failed || r.count < minPoints(r.cat),
  })), prefs.steep);
}

/** The street-following line to a category's nearest place, for the map. */
function pathTo(catId) {
  if (!last?.tree) return null;
  const r = last.rows.find((x) => x.cat.id === catId);
  if (!r?.best) return null;
  const s = snapsFor(last.g, catId, [], last.mode)?.[r.best.i];
  return s ? last.g.path(last.tree, s) : null;
}

function rowHtml(r, part, i, active) {
  const { cat, best } = r;
  const w = prefs.weights[cat.id];
  const off = !part.counted;
  const how = travel();
  if (!best) {
    return `<li class="every-row${off ? ' off' : ''}" style="--pc:${cat.color};--n:${i}">
      <button type="button" disabled aria-hidden="true">${cat.icon}</button>
      <span><span class="what"><b>${esc(catName(cat))}</b></span><span class="walk muted">${esc(r.failed || r.count < minPoints(cat) ? t('every.no_data') : t('every.none_near'))}</span></span>
      ${scoreBar(part, w, r)}</li>`;
  }
  const d = best.along ?? best.straight;
  const mins = Math.max(1, Math.round(minutesFor(d, how.kmh)));
  if (r.along) {
    // From the grid: how far along streets, not yet which place (the button above the list).
    return `<li class="every-row${off ? ' off' : ''}" style="--pc:${cat.color};--n:${i}">
    <button type="button" disabled aria-hidden="true">${cat.icon}</button>
    <span><span class="what"><b>${esc(catName(cat))}</b></span>
      <span class="walk">${esc(t('every.along', { d: metres(best.along) }))} · ${esc(t(how.mode === 'bike' ? 'every.min_bike' : 'every.min_walk', { n: mins }))}</span></span>
    ${scoreBar(part, w, r)}</li>`;
  }
  const detour = best.along != null && best.along > DETOUR * best.straight && best.along - best.straight > 150;
  const third = prefs.choice[cat.id] ? ` · <b class="every-choice">${esc(t(r.within === 1 ? 'every.choice_one' : 'every.choice', { n: r.within, min: prefs.half[cat.id] }))}</b>` : '';
  return `<li class="every-row${off ? ' off' : ''}${active ? ' on' : ''}" style="--pc:${cat.color};--n:${i}">
    <button type="button" data-hl="c:${cat.id}" aria-pressed="${active}" title="${esc(t('every.show'))}" aria-label="${esc(t('every.show_aria', { name: catName(cat) }))}">${cat.icon}</button>
    <span><span class="what"><b>${esc(catName(cat))}</b>${best.name ? ` · ${esc(best.name)}` : ''}</span>
      <span class="walk">${best.along != null ? esc(t('every.along', { d: metres(best.along) })) : esc(t('every.straight_only', { d: metres(best.straight) }))} · ${esc(t(how.mode === 'bike' ? 'every.min_bike' : 'every.min_walk', { n: mins }))}${best.along != null ? ` <small class="muted">(${esc(t('every.straight', { d: metres(best.straight) }))})</small>` : ''}${detour ? ` <em class="detour" title="${esc(t('every.detour_hint'))}">${esc(t('every.detour'))}</em>` : ''}${third}</span></span>
    ${scoreBar(part, w, r)}</li>`;
}
// A small picture of how points fall with time for this kind: full next door, half at its
// half-score time, little beyond twice that. Dots mark where the places that count sit on it.
function curveSvg(half, minutes, steep) {
  const W = 56; const H = 22; const max = half * 3;
  const x = (m) => (Math.min(m, max) / max) * W; const y = (sh) => 2 + (1 - sh) * (H - 4);
  let d = '';
  for (let k = 0; k <= 24; k++) { const m = (k / 24) * max; d += `${k ? 'L' : 'M'}${x(m).toFixed(1)},${y(proximity(m, half, steep)).toFixed(1)}`; }
  const dots = [].concat(minutes).map((m, i) => (m == null ? '' : `<circle cx="${x(m).toFixed(1)}" cy="${y(proximity(m, half, steep)).toFixed(1)}" r="${i ? 2 : 3}"${i ? ' class="o"' : ''}/>`)).join('');
  return `<svg class="every-curve" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="${x(half)}" x2="${x(half)}" y1="0" y2="${H}"/><path d="${d}"/>${dots}</svg>`;
}
function scoreBar(part, w, r) {
  if (!part.counted) return `<span class="every-pts muted" title="${esc(t('every.not_counted_hint'))}">${esc(w ? t('every.not_counted') : t('every.ignored'))}</span>`;
  const half = prefs.half[r.cat.id];
  return `<span class="every-pts" title="${esc(t('every.pts_hint', { w: t(`prefs.w${w}`), x: levelWeight(w), s: Math.round(part.s * 100), half }))}">${curveSvg(half, r.minutes, prefs.steep)}<span>+${Math.round(part.share)} <small>${Math.round(part.s * 100)}%</small></span></span>`;
}

// The two kinds that lift the score most, and the two important ones that hold it back.
function strengths(m, res) {
  const parts = m.rows.map((r, i) => ({ r, p: res.parts[i] })).filter(({ p }) => p.counted);
  const strong = parts.filter(({ p }) => p.s >= 0.6).sort((a, b) => b.p.share - a.p.share).slice(0, 2);
  const weak = parts.filter(({ p }) => p.s < 0.35 && p.weight >= 3).sort((a, b) => b.p.weight - a.p.weight || a.p.s - b.p.s).slice(0, 2);
  const names = (list) => list.map(({ r }) => `${r.cat.icon} ${catName(r.cat).toLowerCase()}`).join(', ');
  return { strong: names(strong), weak: names(weak) };
}
function cardHtml(m, res, activeKey) {
  const how = travel();
  const g = grade(res.score);
  const sw = res.score == null ? null : strengths(m, res);
  const head = res.score == null
    ? `<p class="muted">${esc(t('every.no_score'))}</p>`
    : `<div class="every-score"><p class="big" style="--sc:${scoreColor(res.score)}"><span class="every-num">${Math.round(res.score)}</span><span class="every-grade"><b>${esc(t(`every.grade.${g}`))}</b><small>${esc(t('every.my_score'))}</small></span></p>
       ${sw.strong ? `<p class="every-sum">👍 ${esc(t('every.strong', { list: sw.strong }))}</p>` : ''}${sw.weak ? `<p class="every-sum">👎 ${esc(t('every.weak', { list: sw.weak }))}</p>` : ''}
       ${res.coverage < 0.75 ? `<p class="every-cov muted">${esc(t('every.low_cov'))}</p>` : ''}</div>`;
  const rows = m.rows.map((r, i) => ({ r, part: res.parts[i], i }))
    .sort((a, b) => (b.part.weight - a.part.weight) || ((a.r.best?.along ?? a.r.best?.straight ?? 1e9) - (b.r.best?.along ?? b.r.best?.straight ?? 1e9)));
  const basis = m.quick ? t('every.basis_grid', { speed: how.kmh }) : m.tree ? t('every.basis_graph', { speed: how.kmh }) : t('every.basis_straight');
  const exact = m.quick ? `<p class="every-acts"><button type="button" class="pill" data-every-exact>📍 ${esc(t('every.exact'))}</button></p>` : '';
  // The card itself stays short: the score, what lifts it and what holds it back. The row by row
  // breakdown folds open on request (or from the score next to the spot's name).
  const open = fullOpen || String(activeKey || '').startsWith('c:');
  return `${head}
    <p class="every-acts"><button type="button" class="pill" data-prefs>🎯 ${esc(t('prefs.open'))}</button>${res.score == null ? '' : ` <button type="button" class="pill" data-share-score>📤 ${esc(t('every.share'))}</button>`} <span class="muted">${esc(t(`every.mode.${how.profile.id}`))}${how.note ? ` · ${esc(how.note)}` : ''}</span></p>
    <details class="every-full"${open ? ' open' : ''}><summary>${esc(t('every.full'))}</summary>
    ${res.score == null ? '' : `<p class="every-cov muted">${esc(t('every.coverage', { n: res.parts.filter((p) => p.counted).length, of: res.parts.filter((p) => p.weight > 0).length, pct: Math.round(res.coverage * 100) }))}${res.coverage < 0.75 ? ` ${esc(t('every.low_cov'))}` : ''}</p>`}
    ${exact}<ul class="nearby every">${rows.map(({ r, part, i }) => rowHtml(r, part, i, activeKey === `c:${r.cat.id}`)).join('')}</ul>
    <p class="explain">${esc(basis)} ${esc(t('every.explain'))}</p></details>`;
}
let fullOpen = false; // the breakdown stays open across redraws once the visitor opened it
/** Open the full cityScore on the card and bring it into view (the score next to the spot's name). */
function openFullScore() {
  fullOpen = true;
  const c = document.querySelector('[data-key="services"]');
  if (!c) return;
  const d = c.querySelector('details.every-full');
  if (d) d.open = true;
  c.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.every-full')) fullOpen = e.target.open; }, true);

/**
 * The card for a drilled spot. `card` is js/core-panel.js's card handle; `targets` its highlight map.
 */
export async function everydayCard(c, lat, lon, alive, targets) {
  let open;
  if (!graphP) { gate = new Promise((r) => { open = r; setTimeout(r, GATE_MS); }); }
  let m;
  try {
    m = await measureQuick(lat, lon).catch(() => null);
    open?.(); // the card no longer needs the bandwidth (or needs the network itself, below)
    m ||= await measure(lat, lon);
  } catch (e) { open?.(); if (alive()) c.fail(t('every.failed')); return; }
  if (!alive()) return;
  paintCard(c, m, targets);
}
let cardRef = null;
function paintCard(c, m, targets) {
  cardRef = { c, targets };
  const res = scoreOf(m.rows);
  for (const r of m.rows) {
    if (!r.best || m.quick) continue;
    targets.set(`c:${r.cat.id}`, { icon: r.cat.icon, color: r.cat.color, kind: catName(r.cat), best: { ...r.best, d: r.best.along ?? r.best.straight }, osm: r.best.osm, path: () => pathTo(r.cat.id) });
  }
  c.set(cardHtml(m, res, ctx.activeKey()));
  shown = { m, res };
  badge(res);
}
let shown = null; // the measurement and score on the card, for the badge and for sharing
// The score next to the spot's name at the top of the panel: the first thing people see.
function badge(res) {
  const b = document.getElementById('core-score');
  if (!b) return;
  b.hidden = res?.score == null;
  if (b.hidden) return;
  b.style.setProperty('--sc', scoreColor(res.score));
  b.innerHTML = `<span class="n">${Math.round(res.score)}</span><span class="w"><b>${esc(t(`every.grade.${grade(res.score)}`))}</b><small>${esc(t('every.name'))}</small></span>`;
  b.title = t('every.badge_hint');
}
// "Share": the score, its grade, the closest of the kinds that matter most, and the link (which
// carries the spot and the weights).
async function shareScore() {
  if (!shown) return;
  const { m, res } = shown;
  const how = travel();
  const top = m.rows.map((r, i) => ({ r, p: res.parts[i] })).filter(({ r, p }) => p.counted && r.best && p.weight >= 3)
    .sort((a, b) => b.p.weight - a.p.weight).slice(0, 4)
    .map(({ r }) => `${r.cat.icon} ${Math.max(1, Math.round(minutesFor(r.best.along ?? r.best.straight, how.kmh)))} min`).join(' · ');
  const where = document.getElementById('core-place')?.textContent || '';
  const text = t('every.share_text', { score: Math.round(res.score), grade: t(`every.grade.${grade(res.score)}`).toLowerCase(), where, mode: t(`every.mode.${how.profile.id}`).toLowerCase(), top });
  const url = location.href;
  try {
    if (navigator.share) { await navigator.share({ title: t('every.name'), text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    ctx.toast?.(t('every.copied'));
  } catch { /* the visitor closed the share sheet */ }
}
// The nearest places by name and the way to them: the street network is read now, and the card
// redrawn from the exact spot (its score can move a few points from the square's).
async function exactNow(btn) {
  if (!cardRef || !last?.quick) return;
  const { c, targets } = cardRef; const { lat, lon } = last;
  btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = `⏳ ${t('every.exact_loading')}`;
  let m;
  try { m = await measure(lat, lon); } catch { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = `📍 ${t('every.exact')}`; return; }
  if (cardRef?.c !== c || last?.lat !== lat || last?.lon !== lon) return;
  fullOpen = true;
  paintCard(c, m, targets);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-share-score]')) shareScore();
  if (e.target.closest('#core-score')) openFullScore();
  const ex = e.target.closest('[data-every-exact]');
  if (ex && !ex.disabled) exactNow(ex);
});
/** Redraw the card with new weights or a new travel mode (js/nearby.js calls this from refreshNearby). */
export async function refreshEveryday() {
  if (!cardRef || !last) return;
  const { c, targets } = cardRef;
  const { mode, kmh } = travel();
  // Same graph: only the speed, weights or choice changed, so the distances stay and are re-picked.
  const m = mode === last.mode ? pick(Object.assign(last, { kmh }))
    : last.quick ? ((await measureQuick(last.lat, last.lon).catch(() => null)) || await measure(last.lat, last.lon))
    : await measure(last.lat, last.lon);
  if (cardRef?.c === c) paintCard(c, m, targets);
}
export const forgetCard = () => { cardRef = null; fullOpen = false; last = null; shown = null; badge(null); };

// ---------- the score map ----------
let overlay = null;
let gridOn = false;
let paintSeq = 0;
async function paintGrid() {
  const G = await getGrid();
  if (!G || !gridOn) return G;
  const seq = ++paintSeq;
  await ensureOver(G);
  if (seq !== paintSeq || !gridOn) return G;
  paintNow(G); // the overview, and the tiles already read, straight away
  if (!G.tiles) return G;
  // Then the detail, tile by tile as it comes (at most every 250 ms), unless a newer paint took over.
  let timer = null;
  const later = () => { timer ||= setTimeout(() => { timer = null; if (seq === paintSeq && gridOn) paintNow(G); }, 250); };
  await loadTiles(G, later);
  clearTimeout(timer);
  if (seq === paintSeq && gridOn) paintNow(G);
  return G;
}
function paintNow(G) {
  const grid = G.index;
  const { mode, kmh } = travel();
  const canvas = document.createElement('canvas');
  canvas.width = grid.cols; canvas.height = grid.rows;
  const g2 = canvas.getContext('2d');
  const img = g2.createImageData(grid.cols, grid.rows);
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const cols = RAMP.map(hex);
  // Squares in rows r0..r1-1 and columns c0..c1-1 of the grid, set to one colour (or cleared).
  const fill = (r0, r1, c0, c1, rgba) => {
    for (let row = Math.max(0, r0); row < Math.min(grid.rows, r1); row++) {
      for (let col = Math.max(0, c0); col < Math.min(grid.cols, c1); col++) {
        const k = ((grid.rows - 1 - row) * grid.cols + col) * 4;
        img.data[k] = rgba[0]; img.data[k + 1] = rgba[1]; img.data[k + 2] = rgba[2]; img.data[k + 3] = rgba[3];
      }
    }
  };
  // One part of the grid; each of its squares covers f x f squares of the map (the overview's blocks).
  const paint = (part, f) => {
    const n = part.cells.length;
    const lists = CATEGORIES.map((c) => part[mode][c.id] || null);
    for (let j = 0; j < n; j++) {
      // A square no street reaches has -1 everywhere: leave it blank.
      if (lists.every((l) => !l || l[j] < 0)) continue;
      const s = gridScore(part, lists, j, kmh);
      if (s == null) continue;
      const [r, g, b] = cols[Math.max(0, Math.min(cols.length - 1, Math.floor((s / 100) * cols.length)))];
      const cell = part.cells[j];
      const row = Math.floor(cell / grid.cols); const col = cell % grid.cols;
      const r0 = row - (row % f); const c0 = col - (col % f);
      fill(r0, r0 + f, c0, c0 + f, [r, g, b, 255]);
    }
  };
  if (G.over) paint(G.over, G.f);
  // Detail tiles replace the overview where they are read, blank squares included.
  const T = grid.tile;
  for (const [key, part] of G.tiles || []) {
    if (!part) continue;
    const [tr, tc] = key.split('_').map(Number);
    fill(tr * T, tr * T + T, tc * T, tc * T + T, [0, 0, 0, 0]);
    paint(part, 1);
  }
  g2.putImageData(img, 0, 0);
  const bounds = [[grid.south, grid.west], [grid.south + grid.rows * grid.dLat, grid.west + grid.cols * grid.dLon]];
  if (overlay) overlay.setUrl(canvas.toDataURL());
  else overlay = L.imageOverlay(canvas.toDataURL(), bounds, { opacity: 0.6, className: 'score-img', interactive: false }).addTo(ctx.map);
  syncZoom();
}
function syncZoom() {
  if (!overlay) return;
  const z = ctx.map.getZoom();
  overlay.setOpacity(z < 12 || z > 18 ? 0 : z >= 16 ? 0.4 : 0.6); // fainter close up, so the streets show through
}

/** Turn the score map on or off (the drawer chip). Resolves to false when the city has no grid. */
export async function toggleScoreMap(on) {
  gridOn = on;
  if (!on) { if (overlay) { ctx.map.removeLayer(overlay); overlay = null; } return true; }
  const grid = await paintGrid();
  return !!grid;
}

export function scoreLegendHtml() {
  const stops = RAMP.map((c, i) => `${c} ${Math.round((i / (RAMP.length - 1)) * 100)}%`).join(', ');
  const { profile } = travel();
  return `<p class="lg-lead">${esc(t('score.legend', { mode: t(`every.mode.${profile.id}`).toLowerCase() }))}</p>
    <div class="score-ramp" style="background:linear-gradient(90deg, ${stops})" aria-hidden="true"></div>
    <div class="score-ramp-axis"><span>0</span><span>50</span><span>100</span></div>
    <p class="lg-lead"><button type="button" class="linkbtn" data-prefs>🎯 ${esc(t('prefs.open'))}</button></p>`;
}
export function scoreChipHtml() {
  return `<h3 style="--c:#0868ac"><span class="dot">🎯</span>${esc(t('score.group'))}</h3><div class="chips">
    <label class="chip" data-layer="${SCORE_LAYER}" style="--c:#0868ac"><input type="checkbox" value="${SCORE_LAYER}"><span class="emo">🎯</span><span>${esc(t('score.layer'))}</span><em class="status"></em></label></div>
    <p class="drawer-hint">${esc(t('score.hint'))} <button type="button" class="linkbtn" data-prefs>${esc(t('prefs.open'))}</button></p>`;
}

// ---------- "What matters to me" ----------
function dialogEl() {
  let d = document.getElementById('prefs');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'prefs';
  d.setAttribute('aria-labelledby', 'prefs-title');
  document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('input', onPrefsInput);
  d.addEventListener('change', onPrefsInput);
  d.addEventListener('click', onPrefsClick);
  return d;
}
// A preset shows as chosen while the weights still match it, so a tap visibly does something.
const presetOn = (k) => CATEGORIES.every((c) => prefs.weights[c.id] === SCORE.presets[k].weights[c.id]);
function prefsHtml() {
  const prof = ctx.getProfile();
  const modes = TRAVEL.filter((p) => ['walk', 'slow', 'wheel', 'bike'].includes(p.id));
  return `<div class="dlg-head"><div><p class="kicker">🎯 ${esc(t('prefs.kicker'))}</p><h2 id="prefs-title">${esc(t('prefs.title'))}</h2></div><button type="button" class="x" data-close aria-label="${esc(t('prefs.close'))}">×</button></div>
  <div class="prefs-body">
    <p class="muted">${esc(t('prefs.lead'))} ${esc(t('prefs.weights_note'))}</p>
    <div class="prefs-row" role="group" aria-label="${esc(t('prefs.presets'))}"><span class="prefs-lbl">${esc(t('prefs.presets'))}</span>
      ${Object.keys(SCORE.presets).map((k) => `<button type="button" class="pill" data-preset="${k}" aria-pressed="${presetOn(k)}">${esc(t(`prefs.preset.${k}`))}</button>`).join('')}
      <button type="button" class="pill" data-preset="reset">${esc(t('prefs.reset'))}</button></div>
    <p class="prefs-status" role="status" aria-live="polite"></p>
    <div class="prefs-row" role="group" aria-label="${esc(t('prefs.how'))}"><span class="prefs-lbl">${esc(t('prefs.how'))}</span>
      ${modes.map((p) => `<button type="button" class="pill" data-mode="${p.id}" aria-pressed="${p.id === prof.id}">${p.icon} ${esc(p.name)}</button>`).join('')}</div>
    <h3 class="prefs-step">1. ${esc(t('prefs.step_pick'))}</h3>
    <div class="prefs-picks" role="group" aria-label="${esc(t('prefs.step_pick'))}">${CATEGORIES.map((c) => `<button type="button" class="chipbtn" data-pick="${c.id}" aria-pressed="${prefs.weights[c.id] > 0}" style="--c:${c.color}"><span aria-hidden="true">${c.icon}</span> ${esc(catName(c))}</button>`).join('')}</div>
    <h3 class="prefs-step">2. ${esc(t('prefs.step_rate'))}</h3>
    ${CATEGORIES.some((c) => prefs.weights[c.id] > 0) ? '' : `<p class="muted">${esc(t('prefs.none_picked'))}</p>`}
    <ul class="prefs-list">${CATEGORIES.filter((c) => prefs.weights[c.id] > 0).map((c) => `<li style="--c:${c.color}">
      <label for="w-${c.id}"><span aria-hidden="true">${c.icon}</span> ${esc(catName(c))}</label>
      <input type="range" id="w-${c.id}" min="1" max="${LEVELS}" step="1" value="${prefs.weights[c.id]}" data-w="${c.id}" aria-valuetext="${esc(t(`prefs.w${prefs.weights[c.id]}`))}">
      <output for="w-${c.id}">${esc(t(`prefs.w${prefs.weights[c.id]}`))}</output>
      <span class="prefs-adv"><label>${esc(t('prefs.half'))} <input type="number" min="2" max="30" step="1" value="${prefs.half[c.id]}" data-half="${c.id}"> min</label>
        <label class="prefs-choice"><input type="checkbox" data-choice="${c.id}"${prefs.choice[c.id] ? ' checked' : ''}> ${esc(t('prefs.choice'))}</label></span>
    </li>`).join('')}</ul>
    <details class="prefs-more"><summary>${esc(t('prefs.advanced'))}</summary>
      <p class="muted">${esc(t('prefs.advanced_lead'))}</p>
      <label class="prefs-steep">${esc(t('prefs.steep'))} <select data-steep><option value="2"${prefs.steep === 2 ? ' selected' : ''}>${esc(t('prefs.steep2'))}</option><option value="3"${prefs.steep === 3 ? ' selected' : ''}>${esc(t('prefs.steep3'))}</option><option value="5"${prefs.steep === 5 ? ' selected' : ''}>${esc(t('prefs.steep5'))}</option></select></label>
      <p class="prefs-formula">${t('prefs.formula')}</p>
      <p><a href="${SITE.docs}SCORING.md" target="_blank" rel="noopener">${esc(t('prefs.more'))} ↗</a></p>
    </details>
    <label class="field-check prefs-map"><input type="checkbox" data-map${gridOn ? ' checked' : ''}> ${esc(t('prefs.map'))}</label>
    <p class="muted prefs-private">🔒 ${esc(t('prefs.private'))}</p>
  </div>`;
}
function openPrefs() {
  const d = dialogEl();
  d.innerHTML = prefsHtml();
  d.classList.toggle('adv', !!d.querySelector('.prefs-more[open]'));
  if (!d.open) d.showModal();
}
let applyTimer = 0;
function changed() {
  savePrefs();
  ctx.writeHash();
  clearTimeout(applyTimer);
  // The score map and the card follow the sliders straight away; the work is small.
  applyTimer = setTimeout(() => { if (gridOn) paintGrid(); refreshEveryday(); }, 30);
}
function onPrefsInput(e) {
  const el = e.target;
  if (el.dataset.w) {
    prefs.weights[el.dataset.w] = Number(el.value);
    const out = el.nextElementSibling;
    out.textContent = t(`prefs.w${el.value}`);
    el.setAttribute('aria-valuetext', out.textContent);
    return changed();
  }
  if (el.dataset.half && e.type === 'change') { const v = Math.max(2, Math.min(30, Math.round(Number(el.value) || 0))); el.value = v; prefs.half[el.dataset.half] = v; return changed(); }
  if (el.dataset.choice && e.type === 'change') { prefs.choice[el.dataset.choice] = el.checked; return changed(); }
  if (el.matches('[data-steep]')) { prefs.steep = Number(el.value); return changed(); }
  if (el.matches('[data-map]') && e.type === 'change') return ctx.setLayer(SCORE_LAYER, el.checked);
}
// A line under the buttons that says what a tap just did (a toast would sit behind the dialog).
function note(text) {
  const el = document.querySelector('#prefs .prefs-status');
  if (el) el.textContent = `✓ ${text}`;
}
const lastLevel = {}; // the level a kind had before it was un-picked, to give it back
function onPrefsClick(e) {
  const d = document.getElementById('prefs');
  if (e.target.closest('[data-close]')) return d.close();
  if (e.target.closest('summary')) { setTimeout(() => d.classList.toggle('adv', !!d.querySelector('.prefs-more[open]')), 0); return; }
  const p = e.target.closest('[data-preset]');
  if (p) {
    const k = p.dataset.preset;
    if (k === 'reset') prefs = defaults();
    else { Object.assign(prefs.weights, SCORE.presets[k].weights); ctx.setProfile(SCORE.presets[k].mode); }
    changed();
    openPrefs();
    return note(t(k === 'reset' ? 'prefs.reset_done' : 'prefs.preset_done', { name: t(`prefs.preset.${k}`) }));
  }
  const pk = e.target.closest('[data-pick]');
  if (pk) {
    const id = pk.dataset.pick;
    if (prefs.weights[id] > 0) { lastLevel[id] = prefs.weights[id]; prefs.weights[id] = 0; }
    else prefs.weights[id] = lastLevel[id] || CATEGORIES.find((c) => c.id === id).weight || 3;
    changed();
    const y = d.scrollTop;
    openPrefs();
    d.scrollTop = y;
    return note(t(prefs.weights[id] ? 'prefs.picked' : 'prefs.unpicked', { name: CATEGORIES.find((c) => c.id === id).name }));
  }
  const m = e.target.closest('[data-mode]');
  if (m) { const name = m.textContent.trim(); ctx.setProfile(m.dataset.mode); changed(); openPrefs(); return note(t('prefs.mode_done', { name })); }
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-prefs]')) { e.preventDefault(); openPrefs(); } });

/**
 * `c`: { map, placesReady(), getProfile(), setProfile(id), writeHash(), setLayer(id, on), activeKey() }.
 */
export function initEveryday(c) {
  ctx = c;
  ctx.map.on('zoomend', syncZoom);
  // A tiled grid reads the detail for wherever the map goes.
  ctx.map.on('moveend', () => { if (gridOn) paintGrid(); });
}
/** The travel mode changed: repaint the score map for it. */
export function travelChanged() { if (gridOn) paintGrid(); }
function gridScore(grid, lists, j, kmh) {
  const n = grid.cells.length;
  const at = (c, list, k) => { const q = gridRanks(grid, c.id).indexOf(k); const v = q < 0 ? -1 : list[q * n + j]; return v >= 0 ? minutesFor(v * grid.unit, kmh) : null; };
  // Where the grid did not keep the 3rd and 10th (version 1, or a kind saved as nearest only),
  // choice is scored by the nearest alone.
  const choice = (c) => prefs.choice[c.id] && CHOICE.ranks.every((k) => gridRanks(grid, c.id).includes(k));
  return overall(CATEGORIES.map((c, i) => ({
    id: c.id, weight: prefs.weights[c.id], half: prefs.half[c.id],
    minutes: !lists[i] ? null : choice(c) ? CHOICE.ranks.map((k) => at(c, lists[i], k)) : at(c, lists[i], 1),
    missing: !lists[i] || (grid.counts?.[c.id] ?? 0) < minPoints(c),
  })), prefs.steep).score;
}
