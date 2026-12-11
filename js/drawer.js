// The Layers drawer: base maps, every layer's switch, and what each switch does.

import { isPhone, setBase, state, ui, writeHash } from './app.js';
import { businessHtml, initBusinessPanel, toggleBusiness } from './business.js';
import { BASEMAPS, BUSINESSES, HOUSING, OVERLAYS, PLACES, ROUTES, STRATA } from './config.js';
import { togglePlace, togglePrice, toggleRoute } from './data-layers.js';
import { $, esc } from './dom.js';
import { SCORE_LAYER, scoreChipHtml, toggleScoreMap } from './everyday.js';
import { housingProvider } from './housing.js';
import { t, tn } from './i18n.js';
import { bindMyRoutes, MY_LAYER, myRoutesHtml, show as showMyRoutes } from './myroutes.js';
import { satOptsHtml, setSatCloud, toggleOverlay, VRESTO_BTN } from './overlays.js';
import { SUGGEST_LAYER, suggestLayerHtml, toggleSuggestLayer } from './suggest.js';

let renderLegends, showLegend;

function initDrawer(ctx) {
  ({ renderLegends, showLegend } = ctx);
}

// ---------- layer drawer ----------
// The Nearby stratum's layers (the moving buses and trains, js/vehicles-layer.js) under a heading of their own,
// since Nearby has no section among the strata above.
function transitHtml() {
  const items = OVERLAYS.filter((o) => o.group === 'nearby');
  if (!items.length) return '';
  return `<h3 style="--c:var(--transit)"><span class="dot">🚆</span>${esc(t('veh.heading'))}</h3>` + items.map((o) => `
      <label class="row" data-layer="${o.id}" title="${esc(o.explain || '')}" style="--c:var(--transit)">
        <input type="checkbox" value="${o.id}"><span class="switch"></span><span class="label">${esc(tn(o.name))}</span><em class="status"></em>
      </label>`).join('');
}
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
  }).join('') + transitHtml();
  const placeHtml = `<h3 style="--c:var(--nearby)"><span class="dot">📍</span>Everyday places</h3><div class="chips">` + PLACES.map((p) => `
      <label class="chip" data-layer="${p.id}" style="--c:${p.color}">
        <input type="checkbox" value="${p.id}"><span class="emo">${p.icon}</span><span>${esc(tn(p.name))}</span><em class="status"></em>
      </label>`).join('') + '</div>';
  const routeHtml = ROUTES.length ? `<h3 style="--c:var(--outdoors)"><span class="dot">🥾</span>Routes and trails</h3><div class="chips">` + ROUTES.map((r) => `
      <label class="chip" data-layer="${r.id}" style="--c:${r.color}">
        <input type="checkbox" value="${r.id}"><span class="emo">${r.icon}</span><span>${esc(tn(r.name))}</span><em class="status"></em>
      </label>`).join('') + '</div>' : '';
  const homeHtml = !HOUSING ? '' : `<h3 style="--c:var(--home)"><span class="dot">🏠</span>Home prices (${esc(housingProvider(HOUSING).short)})</h3>` + Object.entries(HOUSING.types).map(([id, t]) => `
      <label class="row" data-layer="price_${id}" title="Median sale price per ${esc(housingProvider(HOUSING).area)}, latest published quarter" style="--c:var(--home)">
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

$('#btn-layers').addEventListener('click', () => setDrawer(!document.body.classList.contains('drawer-open')));
$('#layers-close').addEventListener('click', () => setDrawer(false));

export { buildDrawer, setDrawer, initDrawer };
