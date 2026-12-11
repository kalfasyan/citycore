// Clearing the map: what the visitor has put on it, taking one thing off, taking everything off, and Undo.

import { hideToast, state, toast, ui } from './app.js';
import { bizName } from './biz-names.js';
import { BUSINESSES, HOUSING, OVERLAYS, PLACES, ROUTES } from './config.js';
import { closeCore, drill } from './core-panel.js';
import { $, esc } from './dom.js';
import { SCORE_LAYER } from './everyday.js';
import { t, tn } from './i18n.js';
import { MY_LAYER } from './myroutes.js';
import { clearHighlight, hl } from './nearby.js';
import { SUGGEST_LAYER } from './suggest.js';

let renderLegends, trips, getFind;

function initClearMap(ctx) {
  ({ renderLegends, trips, getFind } = ctx);
}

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
    if (o) items.push({ key: `l:${id}`, icon: o.icon || ui(o.group).emoji, name: tn(o.name), c: `var(--${o.group})` });
    else if (p) items.push({ key: `l:${id}`, icon: p.icon, name: tn(p.name), c: p.color });
    else if (id === SUGGEST_LAYER) items.push({ key: `l:${id}`, icon: '🙋', name: t('suggest.layer.name'), c: '#0f766e' });
    else if (id === MY_LAYER) items.push({ key: `l:${id}`, icon: '🧭', name: t('my.title'), c: '#7c3aed' });
    else if (id === SCORE_LAYER) items.push({ key: `l:${id}`, icon: '🎯', name: t('score.layer'), c: '#0868ac' });
    else if (price) items.push({ key: `l:${id}`, icon: '🏠', name: `${price.short}s`, c: 'var(--home)' });
  }
  const s = getFind()?.active();
  if (s) items.push({ key: 'search', icon: s.icon, name: t('clear.search', { name: s.name.toLowerCase() }), c: 'var(--accent)' });
  if (state.point) items.push({ key: 'spot', icon: '📍', name: t('clear.spot'), c: 'var(--nearby)' });
  if (hl.item) items.push({ key: 'hl', icon: hl.item.icon, name: t('clear.closest', { name: hl.item.kind.toLowerCase() }), c: hl.item.color });
  const trip = trips.item();
  if (trip) items.push(trip);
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
const snapshot = () => ({ layers: checkedLayers(), point: state.point && { ...state.point }, search: getFind()?.snapshot() });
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
  else if (key === 'trip') trips.clear();
  else if (key === 'search') getFind().clear();
  else setLayer(key.slice(2), false);
  renderLegends();
  offerUndo(snap, t('clear.removed', { name: item.name }));
}
function clearMap() {
  if (!activeItems().length) return;
  const snap = snapshot();
  for (const id of snap.layers) setLayer(id, false);
  if (snap.search) getFind().clear();
  if (state.point) closeCore();
  clearHighlight();
  trips.clear();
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
  if (snap.search && !getFind().active()) getFind().restore(snap.search);
  renderLegends();
}
$('#map-clear').addEventListener('click', clearMap);
$('#layers-clear').addEventListener('click', clearMap);
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || !undoSnap || e.target.matches('input, textarea, select')) return;
  e.preventDefault();
  undoClear();
});

export { activeItems, onMapHtml, removeItem, clearMap, setLayer, initClearMap };
