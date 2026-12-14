// The map key: one stacked legend for everything that is switched on, with a list of what is on
// the map and a button to take each thing off. The legends themselves are drawn by js/legend.js.
// js/main.js calls initLegendPanel() once with the map, the view state and the helpers it shares.
import { SOURCES, OVERLAYS, PLACES, ROUTES, HOUSING } from './config.js';
import { OSM_DATES } from './data.js';
import { $, esc } from './dom.js';
import { t, tn, lang } from './i18n.js';
import { legendBody, keyList, mapSymbols } from './legend.js';
import { businessOn } from './business.js';
import { bizName } from './biz-names.js';
import { unverifiedShown } from './unverified.js';
import { MY_LAYER } from './myroutes.js';
import { scoreLegendHtml, SCORE_LAYER } from './everyday.js';
import { SUGGEST_LAYER } from './suggest.js';
import { housingProvider } from './housing.js';


export function initLegendPanel({ map, state, satLegend, removeItem, focusPoint, setFocus, activeItems, onMapHtml, reachTitle, isBooting, isPhone, hasReachArea, reachPalette, onRender }) {
  // Sections never overlap: they stack in one scrolling panel, newest on top. On a phone only the
  // newest section starts open, so the key stays small; tap a title to open another.
  const legendOrder = [];
  const legendOpen = new Map();

  function showLegend(id) {
    const i = legendOrder.indexOf(id);
    if (i !== -1) legendOrder.splice(i, 1);
    legendOrder.unshift(id);
    if (isPhone()) for (const k of legendOpen.keys()) legendOpen.set(k, false);
    legendOpen.set(id, true);
    // On a phone the open key would cover most of the little map left between the header and the
    // sheet, so it stays a small button there and only nudges, to show something was added to it.
    if (!isBooting() && !isPhone()) setLegendsMin(false);
    else if (!isBooting()) bumpLegends();
    renderLegends();
  }

  function zoomNote(cfg) {
    if (!cfg?.minZoom) return '';
    return `<p class="lg-zoom" data-minzoom="${cfg.minZoom}"${map.getZoom() >= cfg.minZoom ? ' hidden' : ''}>🔍 <span>${cfg.kind === 'buildings' ? esc(t('bld.zoom_note')) : 'The publisher only draws this map when you zoom in to street level, so you won\'t see it yet.'}</span>
      <button type="button" data-zoomto="${cfg.minZoom}">Zoom in</button></p>`;
  }

  function updateZoomNotes() {
    document.querySelectorAll('#legends-body .lg-zoom').forEach((p) => { p.hidden = map.getZoom() >= +p.dataset.minzoom; });
    document.querySelectorAll('#legends-body .lg').forEach((sec) => {
      sec.classList.toggle('waiting', !!sec.querySelector('.lg-zoom:not([hidden])'));
    });
  }

  function renderLegends() {
    onRender?.(); // every layer switched on or off redraws the key, so others can follow along here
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
        if (t) sec('price', `Home prices: ${HOUSING.types[t].short.toLowerCase()}s`, `<p class="lg-lead">Median sale price per ${esc(housingProvider(HOUSING).area)}. Darker red means more expensive.</p><div class="legend">${$('#price-legend').innerHTML}</div>`, housingProvider(HOUSING).name);
        continue;
      }
      const cfg = OVERLAYS.find((o) => o.id === id);
      if (!cfg || !state.layers.has(id)) continue;
      sec(id, tn(cfg.name), zoomNote(cfg) + legendBody(id, cfg) + (cfg.kind === 'sentinel' ? satLegend() : '') + (cfg.query ? '<p class="lg-tip">Click any spot on the map for the exact value there.</p>' : ''), SOURCES[cfg.source]?.publisher || '');
    }
    const layerCount = sections.length;
    if (layerCount || state.point) sec('symbols', 'Other marks on the map', keyList(mapSymbols(state.point && { title: reachTitle(), area: hasReachArea(), palette: reachPalette?.() })));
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

  return { showLegend, renderLegends, updateZoomNotes, setLegendsMin };
}
