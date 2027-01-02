// "Through time", an optional feature: a round button on the map opens a slider that fades between old maps of the
// city and today's map. It is always off when the page opens, and off means off: no old map is asked for, nothing is
// kept in the address or the browser, and the map is the one without this feature.
//
// The feature is self-contained:
//   js/past.js            this file: the button, the slider, the old maps
//   lib/past.js           the parts with no browser: how strongly each map shows
//   css/past.css          its styles
//   test/past.test.js     its tests
//   locales/*.json        its texts, every key starting with "past."
// and touches the rest of the site in a few places only: `features.past` in js/site.js, the block between
// `// >>> past` and `// <<< past` in js/main.js, `past` in KNOWN_CITY_KEYS (lib/validate-city.js), and, for a city that
// has old maps, `CITY.past` with its publisher in SOURCES (and the maps' names in TRANSLATIONS).
// A city without `CITY.past` has no button.
//
// To switch it off: set `features: { past: false }` in js/site.js.
//
// CITY.past: the old maps, oldest first: { id, year, name, source, url, maxNativeZoom }. `year` is the short label under
// the slider, `name` the line above it, `url` a Web Mercator tile address with {z}/{x}/{y}.

import { esc } from './dom.js';
import { t, tn } from './i18n.js';
import { opacities, shown, snap } from '../lib/past.js';

const CSS = new URL('../css/past.css', import.meta.url).href;
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.4"/><path d="M3.5 3.8v4.6h4.6"/><path d="M12 7.5V12l3.2 2"/></svg>';

/**
 * @param ctx.L, ctx.map   Leaflet and the map
 * @param ctx.maps         CITY.past
 * @param ctx.sources      SOURCES, for the credit
 * @param ctx.baseLayer    () => the base map's layer on show
 */
export function initPast({ L, map, maps, sources, baseLayer }) {
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = CSS;
  document.head.append(link);

  const n = maps.length;
  const credit = (m) => sources[m.source].publisher;
  let layers = null; // made the first time the slider opens
  let pos = n - 1; // it opens on the newest old map: the easiest one to recognise
  let on = false;
  let btn;

  function makeLayers() {
    layers = maps.map((m) => {
      const layer = L.tileLayer(m.url, { maxZoom: 21, maxNativeZoom: m.maxNativeZoom, attribution: esc(credit(m)) });
      layer._seen = 0; layer._failed = 0;
      layer.on('tileload', () => { layer._seen++; layer._failed = 0; label(); });
      layer.on('tileerror', () => { layer._failed++; label(); });
      return layer;
    });
  }

  const box = document.createElement('div');
  box.className = 'past-tl panel';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', t('past.title'));
  const years = [...maps.map((m) => m.year), t('past.today')];
  box.innerHTML = `<div class="past-head"><output class="past-what" aria-live="off"></output><button type="button" class="past-off">${esc(t('past.off'))}</button></div>
    <input type="range" min="0" max="${n}" step="0.01" aria-label="${esc(t('past.slider'))}">
    <div class="past-stops">${years.map((y, i) => `<button type="button" data-stop="${i}">${esc(y)}</button>`).join('')}</div>
    <p class="past-warn" role="status" hidden>${esc(t('past.down'))}</p>`;
  const range = box.querySelector('input');
  const nameOf = (i) => (i < n ? tn(maps[i].name) : t('past.today'));

  function label() {
    if (!on) return;
    const now = shown(pos);
    const text = now.length > 1 ? now.map((i) => years[i]).join(' → ') : nameOf(now[0]);
    box.querySelector('.past-what').textContent = text;
    range.setAttribute('aria-valuetext', text);
    const old = now.filter((i) => i < n);
    box.querySelectorAll('[data-stop]').forEach((b) => b.setAttribute('aria-current', String(pos === +b.dataset.stop)));
    // No tile came and several failed: say so, or today's map would pass for an old one.
    const down = old.some((i) => !layers[i]._seen && layers[i]._failed >= 3);
    const warn = box.querySelector('.past-warn');
    if (warn.hidden === down) warn.hidden = !down;
  }

  // Only the maps that show are on the map, above the base map and below every other layer.
  function draw() {
    let added = false;
    opacities(pos, n).forEach((o, k) => {
      const layer = layers[k];
      if (!o) { if (map.hasLayer(layer)) map.removeLayer(layer); return; }
      layer.setOpacity(o);
      if (!map.hasLayer(layer)) { layer._seen = 0; layer._failed = 0; layer.addTo(map); added = true; }
    });
    if (added) {
      for (const layer of layers) if (map.hasLayer(layer)) layer.bringToBack();
      baseLayer().bringToBack();
    }
    label();
  }
  function go(p) {
    pos = snap(p, n);
    range.value = String(pos);
    draw();
  }
  function turn(next) {
    if (next === on) return;
    on = next;
    btn.setAttribute('aria-pressed', String(on));
    btn.title = t(on ? 'past.off' : 'past.open');
    btn.setAttribute('aria-label', btn.title);
    document.body.classList.toggle('past-on', on);
    if (!on) {
      for (const layer of layers) map.removeLayer(layer);
      box.remove();
      return;
    }
    if (!layers) makeLayers();
    document.body.classList.add('welcome-hidden'); // the card covers the map this is about, and the slider's place
    map.getContainer().parentElement.append(box);
    go(n - 1);
  }

  range.addEventListener('input', () => { pos = snap(range.value, n); draw(); });
  range.addEventListener('change', () => go(range.value));
  box.addEventListener('click', (e) => {
    const stop = e.target.closest('[data-stop]');
    if (stop) go(+stop.dataset.stop);
    else if (e.target.closest('.past-off')) { turn(false); btn.focus(); }
  });
  // Taps and drags on the slider are not taps on the map.
  for (const ev of ['click', 'dblclick', 'pointerdown', 'touchstart', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  const phone = window.matchMedia('(max-width: 760px)'); // the app's isPhone()
  const Control = L.Control.extend({
    options: { position: phone.matches ? 'bottomright' : 'bottomleft' },
    onAdd() {
      btn = L.DomUtil.create('button', 'past-btn');
      btn.id = 'btn-past'; btn.type = 'button';
      btn.title = t('past.open');
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', String(on));
      btn.innerHTML = ICON;
      L.DomEvent.disableClickPropagation(btn);
      btn.addEventListener('click', () => turn(!on));
      return btn;
    },
  });
  const control = new Control().addTo(map);
  phone.addEventListener('change', () => control.setPosition(phone.matches ? 'bottomright' : 'bottomleft'));
}
