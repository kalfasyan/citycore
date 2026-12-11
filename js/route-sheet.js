// The route panel: what one of My routes is like, opened by tapping it on the map or in the list.
// A side panel on a computer, a sheet from the bottom on a phone (tap its head to fold it).
//
// It shows the distance, the time at the visitor's pace, the climb (once asked for), a height
// chart that follows the finger and moves a dot along the route on the map, the visitor's notes,
// the actions, and where each part of it comes from. On the map: start and finish, which way the
// route goes, and kilometre marks.
//
// js/myroutes.js owns the routes; this file only draws. It calls back with `act(what, id)`.
import { SOURCES } from './config.js';
import { SITE } from './site.js';
import { t, lang } from './i18n.js';
import { esc } from './dom.js';
import { profileSvg, profileScale, heightAt, gradeLevel } from '../lib/climb.js';
import { estimate, splitDuration, PACE_IDS } from '../lib/route-time.js';
import { routeLength, pointAlong, marksAlong, markStep } from '../lib/route-geo.js';
import { modeIcon } from './route-dialogs.js';
import { heightServiceFor } from './heights.js';

const L = window.L;
const CHART_W = 600; const CHART_H = 150; const CHART_PAD = 4;

let ctx = null; // { map, act, climbState, pace, setPace, closeCore }
let el = null;
let deco = null; // start, finish, arrows and kilometre marks on the map
let dot = null; // the point the chart is pointing at
let cur = null; // the route shown

export const km = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${new Intl.NumberFormat(lang, { maximumFractionDigits: m < 100000 ? 1 : 0, minimumFractionDigits: m < 100000 ? 1 : 0 }).format(m / 1000)} km`);
export const pct = (v) => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: v < 10 ? 1 : 0 }).format(v / 100);
export function duration(seconds) {
  const { h, m } = splitDuration(seconds);
  if (!h) return t('rt.dur_m', { m });
  return m ? t('rt.dur_hm', { h, m: String(m).padStart(2, '0') }) : t('rt.dur_h', { h });
}
/** The time for a route at the visitor's pace, using its climb when there is one. */
export function timeFor(r, pace) {
  const metres = routeLength(r.lines);
  return estimate({ metres, mode: r.mode || 'walk', pace, profile: r.climb?.profile || null });
}

export function initRouteSheet(c) {
  ctx = c;
  el = document.createElement('aside');
  el.id = 'route-sheet';
  el.className = 'panel';
  el.hidden = true;
  el.setAttribute('aria-labelledby', 'rs-title');
  document.body.append(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rs]');
    if (b) { ctx.act(b.dataset.rs, cur?.id); return; }
    if (e.target.closest('#rs-close')) return closeRouteSheet();
    // On a phone, a tap on the head folds or unfolds the sheet.
    if (e.target.closest('.rs-head') && matchMedia('(max-width: 760px)').matches) el.classList.toggle('rs-min');
  });
  el.addEventListener('change', (e) => {
    if (e.target.matches('#rs-pace')) { ctx.setPace(cur.mode || 'walk', e.target.value); paint(); }
    if (e.target.matches('#rs-marks')) { ctx.marks = e.target.checked; drawDeco(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden && !document.querySelector('dialog[open]')) closeRouteSheet(); });
}

export const sheetRouteId = () => (el && !el.hidden ? cur?.id : null);

export function openRouteSheet(r) {
  ctx.closeCore?.();
  cur = r;
  el.hidden = false;
  el.classList.remove('rs-min');
  document.body.classList.add('has-rsheet');
  paint();
  drawDeco();
}
/** Show the route again after it changed (renamed, climb arrived, reversed); closes if it is gone. */
export function refreshRouteSheet(r) {
  if (!el || el.hidden || !cur) return;
  if (!r) { closeRouteSheet(); return; }
  if (r.id !== cur.id) return;
  cur = r;
  paint();
  drawDeco();
}
export function closeRouteSheet() {
  if (!el || el.hidden) return;
  el.hidden = true;
  document.body.classList.remove('has-rsheet');
  cur = null;
  if (deco) { ctx.map.removeLayer(deco); deco = null; }
  if (dot) { ctx.map.removeLayer(dot); dot = null; }
  ctx.onClose?.();
}

function sourceRows(r) {
  const rows = [];
  const src = (id) => SOURCES[id] || {};
  const link = (id, text) => (src(id).url ? `<a href="${esc(src(id).url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text));
  const line = r.source === 'upload' ? t('rt.src.line_file', { file: r.file || t('rt.src.your_file') }) : r.source === 'loop' ? t('rt.src.line_loop') : r.source === 'suggested' ? t('rt.src.line_suggested') : t('rt.src.line_drawn');
  rows.push([t('rt.src.line'), esc(line)]);
  const via = r.via || {};
  const paths = [];
  if (via.graph) paths.push(`${esc(t('rt.src.graph'))} (${link('osm', '© OpenStreetMap')})`);
  if (via.valhalla) paths.push(`${link('valhalla', t('rt.src.valhalla'))} (${link('osm', '© OpenStreetMap')})`);
  if (r.source === 'loop' && !via.graph) paths.push(`${esc(t('rt.src.graph'))} (${link('osm', '© OpenStreetMap')})`);
  if (via.straight) paths.push(esc(t('rt.src.straight', { n: via.straight })));
  if (paths.length) rows.push([t('rt.src.paths'), paths.join('; ')]);
  if (r.climb) rows.push([t('rt.src.heights'), heightsLine(r.climb)]);
  rows.push([t('rt.src.time'), `${esc(t(r.mode === 'bike' ? 'rt.src.time_bike' : 'rt.src.time_foot'))} <a href="${esc(SITE.docs)}ROUTES.md#how-the-time-is-worked-out" target="_blank" rel="noopener">${esc(t('rt.src.time_how'))}</a>`]);
  return rows;
}

/** Where the heights came from and how far to trust them, with a link to the source. */
export function heightsLine(c) {
  const id = c.source || 'heights';
  const s = SOURCES[id] || {};
  const name = id === 'heights' ? t('rt.src.heights_v') : s.title || id;
  const a = s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(name)}</a>` : esc(name);
  return `${esc(t('rt.src.heights_from'))} ${a}. ${esc(t(c.quality === 'fine' ? 'rt.src.heights_fine' : 'rt.src.heights_coarse'))}`;
}

function climbBlock(r) {
  const st = ctx.climbState(r); // 'have' | 'busy' | 'failed' | 'none'
  if (st !== 'have') {
    return `<div class="rs-ask">
      <button type="button" class="pill" data-rs="climb"${st === 'busy' ? ' disabled' : ''}>⛰️ ${esc(t(st === 'busy' ? 'climb.loading' : 'climb.show'))}</button>
      <p class="muted">${esc(st === 'failed' ? t('climb.failed') : t('climb.privacy', { who: heightServiceFor(r.lines) }))}</p></div>`;
  }
  const c = r.climb;
  const level = gradeLevel(c.up.pct);
  const where = c.up.pct >= 3 ? t('climb.at', { km: km(c.up.at) }) : '';
  const sc = profileScale(c.profile, { width: CHART_W, height: CHART_H, pad: CHART_PAD });
  const ticks = [0, 0.5, 1].map((f) => `<span style="left:${f * 100}%">${f ? km(sc.d0 + f * (sc.d1 - sc.d0)) : '0'}</span>`).join('');
  return `<div class="rs-level"><span class="climb-level lv-${level}">${esc(t(`climb.level.${level}`))}</span>
      <span class="muted">${esc(t('climb.steepest', { over: c.over || 100, up: pct(c.up.pct), down: pct(c.down.pct) }) + where)}</span></div>
    <div class="rs-chart" tabindex="0" role="img" aria-label="${esc(t('rt.chart_label', { min: c.min, max: c.max, km: km(c.metres) }))}">
      ${profileSvg(c.profile, { width: CHART_W, height: CHART_H, pad: CHART_PAD })}
      <span class="rs-y rs-y-hi">${Math.round(sc.hi)} m</span><span class="rs-y rs-y-lo">${Math.round(sc.lo)} m</span>
      <i class="rs-cursor" hidden></i><b class="rs-tip" hidden></b>
    </div>
    <div class="rs-x">${ticks}</div>
    <p class="rs-hsrc muted">${heightsLine(c)}</p>`;
}

function paint() {
  const r = cur;
  if (!r) return;
  const mode = r.mode || 'walk';
  const pace = ctx.pace(mode);
  const metres = routeLength(r.lines);
  const time = timeFor(r, pace);
  const c = r.climb;
  const stat = (k, v, sub = '') => `<div><dt>${esc(t(k))}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd></div>`;
  const timeSub = [
    esc(t(time.model === 'flat' ? 'rt.time_flat' : 'rt.time_hills')),
    time.pushedMetres > 50 ? esc(t('rt.pushed', { km: km(time.pushedMetres) })) : '',
  ].filter(Boolean).join(' · ');
  el.innerHTML = `<div class="grip" aria-hidden="true"></div>
    <div class="rs-head" style="--c:${esc(r.color)}">
      <div><p class="kicker">🧭 ${esc(t('my.title'))} · ${modeIcon(mode)} ${esc(t(`rt.mode.${mode}`))}${mode === 'bike' && r.hills === 'avoid' ? ` · 🌾 ${esc(t('my.hills_avoid'))}` : ''}</p>
      <h2 id="rs-title"><i class="my-sw" aria-hidden="true"></i>${esc(r.name)}</h2></div>
      <button id="rs-close" class="x" type="button" aria-label="${esc(t('rt.close'))}">×</button>
    </div>
    <div class="rs-body">
      <dl class="rs-stats">
        ${stat('rt.distance', esc(km(metres)))}
        ${stat('rt.time', esc(duration(time.seconds)), timeSub)}
        ${stat('rt.climb', c ? `↗ ${c.ascent} m` : '–')}
        ${stat('rt.descent', c ? `↘ ${c.descent} m` : '–')}
        ${c ? stat('rt.highest', `${c.max} m`) + stat('rt.lowest', `${c.min} m`) : ''}
      </dl>
      <label class="rs-pace">${esc(t('rt.pace'))}
        <select id="rs-pace">${PACE_IDS.map((p) => `<option value="${p}"${p === pace ? ' selected' : ''}>${esc(t(`rt.pace.${mode === 'bike' ? 'bike' : 'foot'}.${p}`))}</option>`).join('')}</select></label>
      <section class="rs-profile"><h3>${esc(t('rt.profile'))}</h3>${climbBlock(r)}</section>
      ${r.notes ? `<section class="rs-notes"><h3>${esc(t('rt.notes'))}</h3><p>${esc(r.notes)}</p></section>` : ''}
      <label class="field-check rs-marks"><input type="checkbox" id="rs-marks"${ctx.marks ? ' checked' : ''}> ${esc(t('rt.marks'))}</label>
      <div class="rs-acts">
        <button type="button" class="pill pill-hot" data-rs="edit">✏️ ${esc(t('rt.edit_route'))}</button>
        <button type="button" class="pill" data-rs="details">📝 ${esc(t('rt.edit_details'))}</button>
        <button type="button" class="pill" data-rs="reverse">⇄ ${esc(t('rt.reverse'))}</button>
        <button type="button" class="pill" data-rs="duplicate">⧉ ${esc(t('rt.duplicate'))}</button>
        <button type="button" class="pill" data-rs="gpx">⬇️ GPX</button>
        <button type="button" class="pill" data-rs="geojson">⬇️ GeoJSON</button>
        <button type="button" class="pill pill-danger" data-rs="delete">🗑️ ${esc(t('my.delete'))}</button>
      </div>
      <section class="rs-src"><h3>${esc(t('rt.src.title'))}</h3>
        <dl>${sourceRows(r).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <p class="muted">${esc(t('my.private'))}</p></section>
    </div>`;
  bindChart();
}

// ---------- the chart follows the pointer, and a dot follows it on the map ----------
function bindChart() {
  const box = el.querySelector('.rs-chart');
  if (!box || !cur?.climb) return;
  const prof = cur.climb.profile;
  const sc = profileScale(prof, { width: CHART_W, height: CHART_H, pad: CHART_PAD });
  const cursor = box.querySelector('.rs-cursor'); const tip = box.querySelector('.rs-tip');
  let at = null;
  const showAt = (metres) => {
    at = Math.max(sc.d0, Math.min(sc.d1, metres));
    const hv = heightAt(prof, at);
    const xPct = (sc.x(at) / CHART_W) * 100;
    cursor.hidden = false; tip.hidden = false;
    cursor.style.left = `${xPct}%`;
    tip.style.left = `${Math.max(12, Math.min(88, xPct))}%`;
    tip.textContent = `${km(at)} · ${Math.round(hv.h)} m · ${hv.pct >= 0 ? '↗' : '↘'} ${pct(Math.abs(hv.pct))}`;
    // The profile is measured along sample points; scale to the drawn line's length for the dot.
    const p = pointAlong(cur.lines, at * (routeLength(cur.lines) / (sc.d1 || 1)));
    if (!p) return;
    if (!dot) dot = L.circleMarker([p.lat, p.lon], { radius: 7, color: getComputedStyle(document.documentElement).getPropertyValue('--panel').trim() || '#fff', weight: 3, fillColor: cur.color, fillOpacity: 1, interactive: false }).addTo(ctx.map);
    else dot.setLatLng([p.lat, p.lon]).setStyle({ fillColor: cur.color });
  };
  const hide = () => { cursor.hidden = true; tip.hidden = true; if (dot) { ctx.map.removeLayer(dot); dot = null; } };
  const fromEvent = (e) => { const rect = box.getBoundingClientRect(); return sc.metresAt(((e.clientX - rect.left) / rect.width) * CHART_W); };
  box.addEventListener('pointermove', (e) => showAt(fromEvent(e)));
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture?.(e.pointerId); showAt(fromEvent(e)); });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  box.addEventListener('blur', hide);
  box.addEventListener('keydown', (e) => {
    const step = (sc.d1 - sc.d0) / 50;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); showAt((at ?? sc.d0) + (e.key === 'ArrowRight' ? step : -step)); }
    if (e.key === 'Home') { e.preventDefault(); showAt(sc.d0); }
    if (e.key === 'End') { e.preventDefault(); showAt(sc.d1); }
  });
}

// ---------- start, finish, direction and kilometre marks on the map ----------
const pin = (cls, html, size = 22) => L.divIcon({ className: `rs-pin ${cls}`, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
function drawDeco() {
  if (deco) { ctx.map.removeLayer(deco); deco = null; }
  const r = cur;
  if (!r || !r.lines.length) return;
  deco = L.layerGroup().addTo(ctx.map);
  const first = r.lines[0][0];
  const lastLine = r.lines[r.lines.length - 1];
  const last = lastLine[lastLine.length - 1];
  const len = routeLength(r.lines);
  // Arrows show which way the route runs: about ten along it, never closer than 250 m.
  for (const m of marksAlong(r.lines, Math.max(250, len / 10))) {
    L.marker([m.lat, m.lon], { interactive: false, keyboard: false, icon: pin('rs-arrow', `<i style="--b:${m.bearing}deg;--c:${esc(r.color)}"></i>`, 16) }).addTo(deco);
  }
  if (ctx.marks) {
    const step = markStep(len);
    for (const m of marksAlong(r.lines, step)) {
      L.marker([m.lat, m.lon], { interactive: false, keyboard: false, icon: pin('rs-km', `<span style="--c:${esc(r.color)}">${Math.round(m.at / 1000)}</span>`, 22) }).addTo(deco);
    }
  }
  const loop = len > 0 && first[0] === last[0] && first[1] === last[1];
  L.marker(first, { keyboard: false, title: t(loop ? 'rt.start_finish' : 'rt.start'), icon: pin('rs-start', loop ? '🔁' : '▶', 24) }).addTo(deco);
  if (!loop) L.marker(last, { keyboard: false, title: t('rt.finish'), icon: pin('rs-finish', '🏁', 24) }).addTo(deco);
}
