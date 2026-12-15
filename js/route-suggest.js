// "From A to B": pick two places, get a few routes to choose from, compared by time and climb.
//
// A and B come from a tap on the map, a dragged marker, or a place typed in (OpenStreetMap Nominatim,
// only on Enter). For the chosen activity, Valhalla by FOSSGIS is asked for its usual route with up
// to two alternates, a flatter one and, by bike, a quieter one (lib/route-suggest.js), one request a
// second. Near-identical routes are merged. Each option then gets its time at the visitor's pace and,
// one after the other, its climb from the best height source for it (js/heights.js), so the cards
// can say which is fastest, flattest and quietest. An option can be saved to My routes, or opened in
// the planner to change it first.
//
// A panel like the route panel: beside the map on a computer, a sheet from the bottom on a phone.
import { CITY, ROUTING } from './config.js';
import { politeFetch } from './net.js';
import { t } from './i18n.js';
import { esc } from './dom.js';
import { afterMove, trace } from './reveal.js';
import { r5 } from '../lib/geo.js';
import { VARIANTS, suggestQuery, tripsFrom, mergeOptions, labelOptions, editPoints, apart } from '../lib/route-suggest.js';
import { profileSvg, gradeLevel } from '../lib/climb.js';
import { simplify } from '../lib/tracks.js';
import { climbFor, heightServiceFor } from './heights.js';
import { MODES } from './route-dialogs.js';
import { km, pct, duration, timeFor, heightsLine } from './route-sheet.js';

const L = window.L;
const COLORS = ['#2563eb', '#db2777', '#0d9488', '#ea580c', '#7c3aed', '#4d7c0f'];
const ROUTE_URL = ROUTING.isochrone.replace(/isochrone$/, 'route');

let ctx = null; // { map, pace(mode), save(route), plan(draft), closeOthers(), toast }
let el = null;
const st = { a: null, b: null, aName: '', bName: '', mode: 'bike', want: 'a', options: [], sel: 0, seq: 0, waiting: false, busy: false, failed: false, layer: null, pins: null };

export function initSuggest(c) {
  ctx = c;
  st.layer = L.layerGroup();
  st.pins = L.layerGroup();
}
const suggestOpen = () => !!el && !el.hidden;

export function openSuggest({ mode } = {}) {
  ctx.closeOthers?.();
  if (mode) st.mode = mode;
  if (!el) build();
  el.hidden = false;
  document.body.classList.add('has-ab');
  st.layer.addTo(ctx.map); st.pins.addTo(ctx.map);
  st.want = !st.a ? 'a' : !st.b ? 'b' : null;
  paint();
  drawMap();
}
export function closeSuggest() {
  if (!el || el.hidden) return;
  el.hidden = true;
  document.body.classList.remove('has-ab');
  ctx.map.removeLayer(st.layer); ctx.map.removeLayer(st.pins);
  st.seq++; // anything still running is no longer wanted
  st.waiting = false;
}

/** main.js (through js/myroutes.js) asks this on every map tap: true means it set A or B. */
export function suggestTap(latlng) {
  if (!suggestOpen() || !st.want) return false;
  setPoint(st.want, [r5(latlng.lat), r5(latlng.lng)], '');
  return true;
}

function build() {
  el = document.createElement('aside');
  el.id = 'ab-panel';
  el.className = 'panel';
  el.hidden = true;
  el.setAttribute('aria-labelledby', 'ab-title');
  document.body.append(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ab]');
    if (!b) {
      if (e.target.closest('.rs-head') && !e.target.closest('button') && matchMedia('(max-width: 760px)').matches) el.classList.toggle('rs-min');
      return;
    }
    const i = Number(b.dataset.i);
    const a = b.dataset.ab;
    if (a === 'close') closeSuggest();
    if (a === 'mode' && b.dataset.v !== st.mode) { st.mode = b.dataset.v; run(); }
    if (a === 'swap') { [st.a, st.b] = [st.b, st.a]; [st.aName, st.bName] = [st.bName, st.aName]; drawPins(); run(); }
    if (a === 'tap') { st.want = b.dataset.v; paint(); }
    if (a === 'pick') { st.sel = i; paint(); drawMap(); fitAll(); }
    if (a === 'save') saveOption(i);
    if (a === 'plan') planOption(i);
    if (a === 'retry') run();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input[data-place]')) { e.preventDefault(); findPlace(e.target.dataset.place, e.target.value.trim()); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && suggestOpen() && !document.querySelector('dialog[open]') && !e.target.closest?.('input')) closeSuggest(); });
}

function setPoint(which, p, name) {
  st[which] = p;
  st[`${which}Name`] = name;
  if (!name) reverseName(which, p);
  st.want = !st.a ? 'a' : !st.b ? 'b' : null;
  drawPins();
  if (st.a && st.b) run(); else paint();
}

// A short name for a tapped spot (street and number), from Nominatim, paced like all its uses.
async function reverseName(which, p) {
  try {
    const r = await politeFetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${p[0].toFixed(5)}&lon=${p[1].toFixed(5)}`);
    const j = await r.json();
    if (st[which] !== p) return;
    const a = j.address || {};
    st[`${which}Name`] = [a.road || j.name, a.house_number].filter(Boolean).join(' ') || j.name || '';
    paint();
  } catch { /* the coordinates stay */ }
}
async function findPlace(which, q) {
  if (!q) return;
  const box = el.querySelector(`[data-place="${which}"]`);
  box?.setAttribute('aria-busy', 'true');
  try {
    const r = await politeFetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: CITY.geocoder.countrycodes, viewbox: CITY.geocoder.viewbox.join(','), bounded: '1', q })}`);
    const [hit] = await r.json();
    if (!hit) { ctx.toast(t('search.not_found', { city: CITY.name }), 4000); return; }
    setPoint(which, [r5(+hit.lat), r5(+hit.lon)], hit.name || hit.display_name.split(',').slice(0, 2).join(','));
  } catch { ctx.toast(t('search.unavailable'), 4000); } finally { box?.removeAttribute('aria-busy'); }
}

const label = (which) => st[`${which}Name`] || (st[which] ? `${st[which][0].toFixed(4)}, ${st[which][1].toFixed(4)}` : '');

async function run() {
  if (!st.a || !st.b) { paint(); return; }
  if (apart(st.a, st.b) < 30) { ctx.toast(t('ab.same_spot'), 4000); return; }
  const my = ++st.seq;
  st.options = []; st.sel = 0; st.busy = true; st.failed = false; st.waiting = false;
  paint(); drawMap();
  const raw = [];
  for (const v of VARIANTS[st.mode]) {
    let trips = [];
    try {
      const r = await politeFetch(`${ROUTE_URL}?json=${encodeURIComponent(JSON.stringify(suggestQuery(st.a, st.b, st.mode, v)))}`, {}, 20000);
      if (r.ok) trips = tripsFrom(await r.json());
    } catch { trips = []; }
    if (my !== st.seq) return;
    // Valhalla's alternates are not its usual route: they get their own tag, so a quiet route that
    // matches one can still be called the quietest.
    trips.forEach((tr, k) => raw.push({ line: tr.line, variants: [k > 0 ? 'alt' : v] }));
    st.options = mergeOptions(raw).slice(0, 5).map((o, i) => ({ ...o, color: COLORS[i % COLORS.length], climb: st.options.find((x) => x.line === o.line)?.climb || null }));
    paint();
    if (raw.length === trips.length && trips.length) { fitAll(); revealMap(); } else drawMap();
  }
  st.busy = false;
  if (!st.options.length) { st.failed = true; paint(); return; }
  paint();
  // Then the climbs, one option after the other.
  for (const o of st.options) {
    if (my !== st.seq) return;
    o.climbBusy = true; paint();
    try { o.climb = await climbFor([o.line], { draft: true }); } catch { o.climb = null; o.climbFailed = true; }
    o.climbBusy = false;
    if (my !== st.seq) return;
    paint();
  }
}

function withTimes() {
  const pace = ctx.pace(st.mode);
  return st.options.map((o) => ({ ...o, seconds: timeFor({ lines: [o.line], mode: st.mode, climb: o.climb }, pace).seconds }));
}

function paint() {
  if (!el) return;
  const opts = withTimes();
  const labels = labelOptions(opts);
  const field = (which) => `<div class="ab-field${st.want === which ? ' on' : ''}">
      <span class="ab-pin ab-pin-${which}" aria-hidden="true">${which.toUpperCase()}</span>
      <input data-place="${which}" type="search" enterkeyhint="search" autocomplete="off" value="${esc(label(which))}" placeholder="${esc(t(`ab.${which}_ph`))}" aria-label="${esc(t(`ab.${which}`))}">
      <button type="button" class="ab-tap" data-ab="tap" data-v="${which}" ${st.want === which ? 'aria-pressed="true"' : ''} title="${esc(t('ab.tap_hint'))}" aria-label="${esc(t('ab.tap_hint'))}">🎯</button>
    </div>`;
  const status = st.want ? t(st.want === 'a' ? 'ab.tap_a' : 'ab.tap_b') : st.busy ? t('ab.finding') : st.failed ? t('ab.none') : '';
  const cards = opts.map((o, i) => {
    const c = o.climb;
    const badges = labels[i].map((l) => `<span class="ab-badge ab-${l}">${esc(t(`ab.label.${l}`))}</span>`).join('');
    const climb = c ? `↗ ${c.ascent} m · ↘ ${c.descent} m · ${esc(t('ab.steepest', { pct: pct(c.up.pct) }))} <span class="climb-level lv-${gradeLevel(c.up.pct)}">${esc(t(`climb.level.${gradeLevel(c.up.pct)}`))}</span>`
      : o.climbBusy ? `⛰️ ${esc(t('climb.loading'))}` : o.climbFailed ? `⛰️ ${esc(t('rt.heights_failed'))}` : '⛰️ …';
    return `<li class="ab-opt${i === st.sel ? ' on' : ''}" style="--c:${o.color}">
      <button type="button" class="ab-pick" data-ab="pick" data-i="${i}" aria-pressed="${i === st.sel}">
        <span class="ab-top"><i class="my-sw" aria-hidden="true"></i><b>${esc(km(routeMetres(o.line)))} · ⏱ ${esc(duration(o.seconds))}</b>${badges}</span>
        <small class="ab-climb">${climb}</small>
        ${c ? `<span class="ab-prof">${profileSvg(c.profile, { width: 300, height: 36, pad: 2 })}</span>` : ''}
      </button>
      ${i === st.sel ? `<span class="ab-acts"><button type="button" class="pill pill-hot" data-ab="save" data-i="${i}">💾 ${esc(t('ab.save'))}</button>
        <button type="button" class="pill" data-ab="plan" data-i="${i}">✏️ ${esc(t('ab.plan'))}</button></span>` : ''}
    </li>`;
  }).join('');
  const withClimb = opts.find((o) => o.climb);
  el.innerHTML = `<div class="grip" aria-hidden="true"></div>
    <div class="rs-head"><div><p class="kicker">🧭 ${esc(t('my.title'))}</p><h2 id="ab-title">${esc(t('ab.title'))}</h2></div>
      <button class="x" type="button" data-ab="close" aria-label="${esc(t('rt.close'))}">×</button></div>
    <div class="rs-body">
      <div class="ab-fields">${field('a')}${field('b')}
        <button type="button" class="ab-swap" data-ab="swap" ${st.a && st.b ? '' : 'disabled'} title="${esc(t('ab.swap'))}" aria-label="${esc(t('ab.swap'))}">⇅</button></div>
      <div class="seg ab-modes" role="group" aria-label="${esc(t('rt.activity'))}">${MODES.map((m) => `<button type="button" data-ab="mode" data-v="${m.id}" aria-pressed="${st.mode === m.id}">${m.icon} ${esc(t(`rt.mode.${m.id}`))}</button>`).join('')}</div>
      ${status ? `<p class="ab-status muted" aria-live="polite">${st.busy ? '⏳ ' : ''}${esc(status)}${st.failed ? ` <button type="button" class="linkbtn" data-ab="retry">${esc(t('ab.retry'))}</button>` : ''}</p>` : ''}
      ${cards ? `<ol class="ab-list">${cards}</ol>` : ''}
      ${opts.length > 1 ? `<p class="ab-why muted">${esc(t(`ab.why.${st.mode === 'bike' ? 'bike' : 'foot'}`))}</p>` : ''}
      <section class="rs-src"><h3>${esc(t('rt.src.title'))}</h3><dl>
        <div><dt>${esc(t('rt.src.paths'))}</dt><dd>${esc(t('ab.src.routes'))} (<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>)</dd></div>
        ${withClimb ? `<div><dt>${esc(t('rt.src.heights'))}</dt><dd>${heightsLine(withClimb.climb)}</dd></div>` : ''}
        <div><dt>${esc(t('rt.src.time'))}</dt><dd>${esc(t(st.mode === 'bike' ? 'rt.src.time_bike' : 'rt.src.time_foot'))}</dd></div>
      </dl><p class="muted">${esc(t('ab.privacy', { who: heightServiceFor(st.options.length ? [st.options[0].line] : []) }))}</p></section>
    </div>`;
}

const routeMetres = (line) => line.reduce((s, p, i) => s + (i ? apart(line[i - 1], p) : 0), 0);

function drawPins() {
  st.pins.clearLayers();
  for (const which of ['a', 'b']) {
    if (!st[which]) continue;
    const m = L.marker(st[which], { draggable: true, keyboard: false, title: t(`ab.${which}`), icon: L.divIcon({ className: `ab-mk ab-mk-${which}`, html: which.toUpperCase(), iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(st.pins);
    m.on('dragend', () => { const ll = m.getLatLng(); setPoint(which, [r5(ll.lat), r5(ll.lng)], ''); });
  }
}
// The first routes appear once the map has flown to them; the chosen one traces itself (js/reveal.js).
function revealMap() {
  const my = st.seq;
  st.layer.clearLayers();
  st.waiting = true;
  afterMove(ctx.map, () => {
    if (my !== st.seq) return;
    st.waiting = false;
    trace(drawMap());
  });
}
function drawMap() {
  if (st.waiting) return [];
  st.layer.clearLayers();
  const opts = st.options;
  // The others first, quieter; the chosen one on top.
  opts.forEach((o, i) => {
    if (i === st.sel) return;
    L.polyline(o.line, { color: '#fff', weight: 7, opacity: 0.8, interactive: false }).addTo(st.layer);
    L.polyline(o.line, { color: o.color, weight: 4, opacity: 0.55, interactive: false }).addTo(st.layer);
    L.polyline(o.line, { color: o.color, weight: 18, opacity: 0, bubblingMouseEvents: false }).addTo(st.layer).on('click', () => { st.sel = i; paint(); drawMap(); });
  });
  const o = opts[st.sel];
  if (!o) return [];
  return [
    L.polyline(o.line, { color: '#fff', weight: 10, opacity: 0.95, interactive: false }).addTo(st.layer),
    L.polyline(o.line, { color: o.color, weight: 6, opacity: 1, interactive: false }).addTo(st.layer),
  ];
}
function fitAll() {
  const pts = [...st.options.flatMap((o) => o.line), st.a, st.b].filter(Boolean);
  const b = L.latLngBounds(pts);
  if (!b.isValid()) return;
  const phone = matchMedia('(max-width: 760px)').matches;
  ctx.map.flyToBounds(b, phone ? { paddingTopLeft: [24, 150], paddingBottomRight: [24, Math.round(innerHeight * 0.6) + 20], maxZoom: 16, duration: 0.7 } : { paddingTopLeft: [40, 110], paddingBottomRight: [460, 40], maxZoom: 16, duration: 0.7 });
}

function asRoute(o) {
  const pts = editPoints(o.line, simplify);
  return {
    name: `${label('a') || 'A'} → ${label('b') || 'B'}`.slice(0, 120), mode: st.mode, lines: [o.line],
    points: pts, snap: pts.slice(1).map(() => true), via: { valhalla: 1 }, source: 'suggested',
    climb: o.climb || null, hills: o.variants.includes('flat') && st.mode === 'bike' ? 'avoid' : null,
  };
}
async function saveOption(i) {
  const o = st.options[i];
  if (!o) return;
  const saved = await ctx.save(asRoute(o));
  if (saved) closeSuggest();
}
function planOption(i) {
  const o = st.options[i];
  if (!o) return;
  const r = asRoute(o);
  closeSuggest();
  ctx.plan(r);
}
