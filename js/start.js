// The start map (index.html): all of CityCore on one map. Zoomed out you pick a country, in a country you pick a
// city, and a city opens its own page (<id>/index.html) at the very view the map has flown to.
//
//   a country   its outline and the outlines of its cities, and layers that cover it as a whole (REGION.overview)
//   the anchor  the city the map is resting on, or under the mouse: it lights up. The "Open" button is for the first only
//   a spot      a tap anywhere else in the country: what its region packs know about that point (js/start-spot.js)
//
// It loads no city (nothing here may import js/config.js or js/city.js, which do): only the list
// npm run brand writes, the outlines npm run fetch-outlines saves, and a region pack once its country is open.
import { $, esc } from './dom.js';
import { initI18n, lang, LANGUAGE_NAMES, t } from './i18n.js';
import { LEGENDS, legendHtml } from './legend-html.js';
import { START_CITIES, START_LAYERS, START_PACKS } from './start-cities.js';
import { initThemeButton } from './theme-button.js';
import { isDark, onThemeChange } from './theme.js';
import { anchorAt, byCountry, cityHref, countryAt, formatStart, inBox, inlandSpots, nearestCity, parseStart, placeCountries, placeLabels } from '../lib/start-map.js';

const L = window.L;
const COUNTRIES = byCountry(START_CITIES);
const LANGS = ['en', ...['nl', 'fr', 'es', 'el'].filter((c) => LANGUAGE_NAMES[c])];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = () => matchMedia('(max-width: 760px)').matches;
const ENTER_ZOOM = 7; // zooming in this far over a country opens it
const SPOT_ZOOM = 12; // from here on a tap says which field or street is meant; further out the map zooms in to it first

await initI18n(LANGS, { city: 'CityCore' });
const names = new Intl.DisplayNames([lang], { type: 'region' });
const countryName = (code) => { try { return names.of(code); } catch { return code; } };
const flag = (code) => String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));

let toastTimer = null;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

// ---------- state ----------
let country = null; // the open country's code, or null: all of them
let layerId = null; // the layer that is on, one at a time
let anchor = null; // the lit city's id
let hovered = null; // the city under the mouse, which wins from the one in the middle
let middle = null; // the city the map is resting on: the "Open" button is for this one
let spot = null; // the spot whose core sample is open: { lat, lon }
let moved = false; // whether the visitor moved the map since the country opened
let outlines = {}; // data/start/countries.json
const cityRings = {}; // country -> { city id: rings }
const inCountry = () => COUNTRIES[country] || [];
const cityOf = (id) => START_CITIES.find((c) => c.id === id);

// ---------- map ----------
const map = L.map('map', { zoomControl: false, minZoom: 3, maxZoom: 17, zoomSnap: 0.25, maxBounds: [[20, -40], [72, 60]] });
L.control.zoom({ position: 'bottomright' }).addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');

// The part of the map the panel leaves free: beside it on a wide screen, above it on a phone.
function free() {
  const top = $('#top').getBoundingClientRect().bottom;
  const p = $('#start').getBoundingClientRect();
  const s = map.getSize();
  return isPhone() ? { left: 0, top, right: s.x, bottom: Math.max(top + 80, p.top) } : { left: p.right, top, right: s.x, bottom: s.y };
}
const middlePoint = () => { const f = free(); return L.point((f.left + f.right) / 2, (f.top + f.bottom) / 2); };
function show(bounds, { animate = true, margin = 16 } = {}) {
  const f = free(); const s = map.getSize();
  const opts = { paddingTopLeft: [f.left + margin, f.top + margin], paddingBottomRight: [s.x - f.right + margin, s.y - f.bottom + margin] };
  if (animate && !calm()) map.flyToBounds(bounds, { ...opts, duration: 0.8 }); else map.fitBounds(bounds, { ...opts, animate: false });
}
const countryBounds = (code) => outlines[code]?.bounds || L.latLngBounds(COUNTRIES[code].flatMap((c) => c.bounds));
const inland = {}; // country -> the points its name can go, the best one first
const spotsOf = (code) => (outlines[code] ? (inland[code] ||= inlandSpots(outlines[code].rings)) : [L.latLngBounds(countryBounds(code)).getCenter()]);
const middleOf = (code) => spotsOf(code)[0];
// All countries: their names must fit, not every island. On a phone most are only a flag, so the map can be larger.
const showCountry = (opts) => (country ? show(countryBounds(country), opts) : show(L.latLngBounds(Object.keys(COUNTRIES).map(middleOf)), { margin: isPhone() ? 36 : 82, ...opts }));
map.setView(L.latLngBounds(START_CITIES.map((c) => c.center)).getCenter(), 4, { animate: false });
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, className: 'base-light',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
}).addTo(map);

// ---------- what is drawn ----------
const shapes = L.layerGroup().addTo(map); // countries, or the open country and its cities
const marks = L.layerGroup().addTo(map); // their names
const cityShapes = {};
const violet = () => (isDark() ? '#A996FF' : '#6D4AFF');
const cityStyle = (id) => ({ color: violet(), weight: id === anchor ? 3 : 1.5, opacity: id === anchor ? 1 : 0.75, fillColor: violet(), fillOpacity: id === anchor ? (layerId ? 0.12 : 0.32) : (layerId ? 0 : 0.14) });
const flip = (ring) => ring.map(([lon, lat]) => [lat, lon]);

function draw() {
  shapes.clearLayers();
  for (const k of Object.keys(cityShapes)) delete cityShapes[k];
  for (const code of Object.keys(COUNTRIES)) {
    if (!outlines[code] || (country && code !== country)) continue;
    const rest = { color: violet(), weight: 1.5, opacity: 0.6, fillColor: violet(), fillOpacity: 0.16 };
    const p = L.polygon(outlines[code].rings.map((r) => [flip(r)]), country ? { ...rest, fill: false, interactive: false } : { ...rest, bubblingMouseEvents: false }).addTo(shapes);
    if (country) continue;
    p.on('mouseover', () => p.setStyle({ fillOpacity: 0.34, weight: 2.5 })).on('mouseout', () => p.setStyle(rest)).on('click', () => openCountry(code));
  }
  for (const c of inCountry()) {
    const rings = cityRings[country]?.[c.id];
    const look = { ...cityStyle(c.id), bubblingMouseEvents: false }; // a tap on a city is not a tap on the map
    const s = rings?.length ? L.polygon(rings.map((r) => [r]), look) : L.rectangle(c.bounds, look);
    s.addTo(shapes).on('click', (e) => openCity(c, map.getZoom() >= SPOT_ZOOM ? e.latlng : null)).on('mouseover', () => hover(c.id)).on('mouseout', () => hover(null));
    cityShapes[c.id] = s;
  }
  label();
}

// The names on the map: a country with its number of cities, or a city beside its dot.
const plural = (n) => (n === 1 ? t('start.city') : t('start.cities', { n }));
const measure = document.createElement('canvas').getContext('2d');
function label() {
  marks.clearLayers();
  if (!country) {
    // A flag for every country, its name where there is room, and its number of cities where there are more than one.
    measure.font = '600 13px Onest, sans-serif';
    const items = Object.entries(COUNTRIES).map(([code, cities]) => {
      const b = L.latLngBounds(countryBounds(code));
      const small = 36 + (cities.length > 1 ? 23 : 0);
      return { id: code, spots: spotsOf(code).map((p) => map.latLngToContainerPoint(p)), small, full: small + 5 + measure.measureText(countryName(code)).width, h: 28, size: (b.getNorth() - b.getSouth()) * (b.getEast() - b.getWest()), weight: cities.length };
    });
    for (const [code, { x, y, full }] of Object.entries(placeCountries(items, free()))) {
      const n = COUNTRIES[code].length;
      const icon = L.divIcon({ className: 'st-country', iconSize: [0, 0], html: `<span><i>${flag(code)}</i>${full ? `<b>${esc(countryName(code))}</b>` : ''}${n > 1 ? `<small>${n}</small>` : ''}</span>` });
      // The panel below lists the same countries as buttons, so these stay out of the tab order.
      L.marker(map.containerPointToLatLng([x, y]), { icon, keyboard: false, title: `${countryName(code)}: ${plural(n)}` }).addTo(marks).on('click', () => openCountry(code));
    }
    return;
  }
  measure.font = '600 13px Onest, sans-serif';
  const pts = inCountry().map((c) => ({ id: c.id, ...map.latLngToContainerPoint(c.center), w: measure.measureText(c.name).width + 18, h: 24 }));
  const sides = placeLabels(pts);
  for (const c of inCountry()) {
    const icon = L.divIcon({ className: `st-city st-${sides[c.id]}${c.id === anchor ? ' on' : ''}`, iconSize: [18, 18], html: `<i></i><span>${esc(c.name)}</span>` });
    L.marker(c.center, { icon, keyboard: false }).addTo(marks).on('click', () => openCity(c)).on('mouseover', () => hover(c.id)).on('mouseout', () => hover(null))
      .getElement().dataset.city = c.id;
  }
}

// ---------- the anchor ----------
const prefetched = new Set();
function setAnchor(id) {
  if (id === anchor) return;
  anchor = id;
  for (const [k, s] of Object.entries(cityShapes)) s.setStyle(cityStyle(k));
  if (id) cityShapes[id]?.bringToFront();
  document.querySelectorAll('.st-city').forEach((el) => el.classList.toggle('on', el.dataset.city === id));
  syncGo();
  // The page this most likely leads to is fetched ahead, so opening it is quicker. Not with the data saver on.
  if (id && !prefetched.has(id) && !navigator.connection?.saveData) {
    prefetched.add(id);
    for (const href of [`${id}/`, `cities/${id}/city.js`]) {
      const l = document.createElement('link');
      l.rel = 'prefetch'; l.href = href;
      document.head.append(l);
    }
  }
}
// Pointing at a city only lights it up. The "Open" button keeps to the city in the middle: a button that came and
// went with the mouse pushed the list of cities down under it, and the click opened another city.
function hover(id) { hovered = id; setAnchor(id || middle); }
function findAnchor() { middle = middleCity(); setAnchor(hovered || middle); syncGo(); }
/** The city the "Open" button is for: the only one, or the one in the middle of a map moved by hand. */
function middleCity() {
  if (!country) return null;
  const cities = inCountry();
  if (cities.length === 1) return cities[0].id;
  if (!moved) return null;
  const f = free();
  const p = middlePoint();
  const at = map.containerPointToLatLng(p);
  return anchorAt(cities.map((c) => ({ id: c.id, ...map.latLngToContainerPoint(c.center), inside: inBox(at.lat, at.lng, c.bounds) })), p, Math.max(90, 0.16 * Math.min(f.right - f.left, f.bottom - f.top)));
}
function syncGo() {
  const a = $('#start-go'); const c = cityOf(middle);
  a.hidden = !c;
  if (c) { a.textContent = `${t('start.open', { name: c.name })} →`; a.href = cityHref(c, layerId); a.dataset.city = c.id; }
  document.querySelectorAll('#start-list [data-city]').forEach((el) => el.classList.toggle('on', el.dataset.city === anchor));
}

// ---------- going places ----------
const write = (push) => history[push ? 'pushState' : 'replaceState'](null, '', location.pathname + location.search + formatStart({ country, layer: layerId, spot }));

let asked = 0;
/** Opens a country (null: all of them). `fly`: move the map there; not when the visitor zoomed in by hand. */
async function openCountry(code, { fly = true, animate = true, push = true, layer = null, at = null } = {}) {
  const my = ++asked;
  if (spot) dropSpot();
  country = code;
  moved = !fly; hovered = null; anchor = null; middle = null;
  await setLayer(null, { quiet: true });
  panel();
  // The buttons come before the flight: they make the panel taller, and the country has to fit above it.
  if (code) {
    await Promise.all([
      cityRings[code] || fetch(`data/start/${code}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => { cityRings[code] = j; }),
      layerButtons(my),
    ]);
  }
  if (my !== asked) return;
  draw();
  if (fly && !at) showCountry({ animate });
  findAnchor();
  if (at) openSpot(at.lat, at.lon, { push: false, animate: false });
  write(push);
  if (layer && my === asked) await setLayer(layer);
}

/** `at`: the spot in the city that was tapped, when the map was close enough to mean one. */
function openCity(c, at = null) {
  const href = cityHref(c, layerId, at && { lat: at.lat, lon: at.lng });
  if (calm()) { location.href = href; return; }
  setAnchor(c.id);
  document.body.classList.add('leaving');
  // The city's page starts at this same view, so the change of page hardly shows.
  let gone = false;
  const go = () => { if (!gone) { gone = true; location.href = href; } };
  if (at) { setTimeout(go, 150); return; }
  map.once('moveend', go);
  setTimeout(go, 1100);
  map.flyTo(c.center, c.zoom, { duration: 0.8 });
}

// ---------- a spot outside the cities ----------
let pin = null;
let settling = false; // the map is moving to the spot by itself: that is not the visitor leaving it
const packsOf = (code) => Promise.all((START_PACKS[code] || []).map((id) => import(`../regions/${id}.js`).catch(() => null))).then((l) => l.filter(Boolean));
async function openSpot(lat, lon, { push = true, animate = true } = {}) {
  const was = !!spot; const code = country;
  spot = { lat, lon };
  moved = true;
  if (pin) map.removeLayer(pin);
  pin = L.marker([lat, lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'drill', html: '<span class="ring"></span><span class="pin"><span><b>⛏️</b></span></span>', iconSize: [0, 0] }) }).addTo(map);
  document.body.classList.add('has-spot');
  $('#start-spot').hidden = false;
  $('#start').scrollTop = 0;
  write(push && !was);
  const [{ showSpot }, packs] = await Promise.all([import('./start-spot.js'), packsOf(code)]);
  if (spot?.lat !== lat || spot.lon !== lon) return; // another tap, or closed meanwhile
  const near = nearestCity(lat, lon, inCountry());
  showSpot($('#start-spot'), { lat, lon, country: code, countryName: countryName(code), packs, near: near && { ...near, href: cityHref(near.city, layerId) } });
  // The panel has its new height now: keep the spot in the part of the map it leaves free.
  const f = free(); const p = map.latLngToContainerPoint([lat, lon]);
  const zoom = Math.max(map.getZoom(), SPOT_ZOOM);
  if (zoom === map.getZoom() && p.x > f.left + 30 && p.x < f.right - 30 && p.y > f.top + 60 && p.y < f.bottom - 20) return;
  const to = map.unproject(map.project([lat, lon], zoom).add(map.getSize().divideBy(2)).subtract(middlePoint()), zoom);
  settling = true;
  map.once('moveend', () => { settling = false; });
  if (animate && !calm()) map.flyTo(to, zoom, { duration: 0.8 }); else map.setView(to, zoom, { animate: false });
}
function dropSpot() {
  spot = null;
  if (pin) { map.removeLayer(pin); pin = null; }
  document.body.classList.remove('has-spot');
  $('#start-spot').hidden = true;
  $('#start-spot').innerHTML = '';
  import('./start-spot.js').then((m) => { if (!spot) m.forgetSpot(); });
}
/** Back to the whole country, with its cities and layers. */
function closeSpot() {
  if (!spot) return;
  dropSpot();
  moved = false;
  showCountry();
  findAnchor();
  write(true);
}
$('#start-spot').addEventListener('click', (e) => { if (e.target.closest('#spot-close')) { closeSpot(); $('#start-back').focus({ preventScroll: true }); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && spot) closeSpot(); });
// A double tap zooms: wait to see whether a second one follows.
let tap = 0;
map.on('click', (e) => { clearTimeout(tap); if (country) tap = setTimeout(() => { if (country) openSpot(e.latlng.lat, e.latlng.lng); }, 260); });
map.on('dblclick zoomstart dragstart', () => clearTimeout(tap));
// Coming back with the browser's Back button can show this page as it was left.
addEventListener('pageshow', (e) => { if (e.persisted) { document.body.classList.remove('leaving'); openCountry(country, { animate: false, push: false, layer: layerId, at: spot }); } });

// ---------- the panel ----------
function last() { try { return cityOf(localStorage.getItem('citycore.city')); } catch { return null; } }
function panel() {
  $('#start-back').hidden = !country;
  $('#start-title').textContent = country ? countryName(country) : t('start.heading');
  $('#start-lead').textContent = country ? t('start.hint') : t('start.lead');
  $('#start-layers').hidden = true;
  const list = $('#start-list');
  list.setAttribute('aria-label', country ? t('start.list', { name: countryName(country) }) : t('start.map'));
  if (country) {
    // One city needs no list: its "Open" button says it all.
    list.innerHTML = inCountry().length > 1 ? inCountry().map((c) => `<li><a class="st-pick" data-city="${esc(c.id)}" href="${esc(cityHref(c, layerId))}">${esc(c.name)}</a></li>`).join('') : '';
  } else {
    const was = last();
    list.innerHTML = (was ? `<li><a class="st-pick st-last" data-city="${esc(was.id)}" href="${esc(cityHref(was))}">${esc(t('start.continue', { name: was.name }))}</a></li>` : '')
      + Object.keys(COUNTRIES).sort((a, b) => countryName(a).localeCompare(countryName(b), lang))
        .map((code) => `<li><button type="button" class="st-pick" data-country="${code}" title="${esc(plural(COUNTRIES[code].length))}"><span aria-hidden="true">${flag(code)}</span> ${esc(countryName(code))} <small>${COUNTRIES[code].length}</small></button></li>`).join('');
  }
  syncGo();
}
$('#start-list').addEventListener('click', (e) => {
  const c = e.target.closest('[data-country]')?.dataset.country;
  if (c) openCountry(c);
});
// The cities are real links: a new tab, "copy link" and a keyboard work as everywhere.
$('#start').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-city]');
  if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  openCity(cityOf(a.dataset.city));
});
$('#start').addEventListener('mouseover', (e) => { const id = e.target.closest('#start-list a[data-city]')?.dataset.city; if (id && country) hover(id); });
$('#start-list').addEventListener('mouseleave', () => { if (hovered) hover(null); });
$('#start-back').addEventListener('click', () => openCountry(null));

// ---------- layers over a whole country ----------
const RADAR = { id: 'radar', opacity: 0.6 };
let shown = null; // the layer on the map
let choices = []; // [{ cfg, name, only, publisher }] of the open country
async function layerButtons(my) {
  const packs = START_LAYERS[country] || [];
  const mods = await Promise.all(packs.map((p) => import(`../regions/${p.id}.js`).catch(() => null)));
  if (my !== asked) return;
  choices = [{ cfg: RADAR, name: t('start.radar'), publisher: 'RainViewer' }];
  packs.forEach((p, i) => {
    const m = mods[i];
    if (!m) return;
    for (const id of [...p.country, ...p.region]) {
      const cfg = m.OVERLAYS.find((o) => o.id === id);
      if (cfg) choices.push({ cfg, name: m.TRANSLATIONS?.[lang]?.[cfg.name] ?? cfg.name, only: p.region.includes(id) ? p.name : null, publisher: m.SOURCES[cfg.source].publisher });
    }
  });
  $('#start-layers').innerHTML = `<h3>${esc(t('start.layers'))}</h3><div class="st-layers">${choices.map(({ cfg, name, only }) => `<button type="button" class="st-pick" aria-pressed="false" data-layer="${esc(cfg.id)}">${esc(name)}${only ? ` <small>${esc(t('start.only', { region: only }))}</small>` : ''}</button>`).join('')}</div>`;
  $('#start-layers').hidden = false;
}
$('#start-layers').addEventListener('click', (e) => {
  const id = e.target.closest('[data-layer]')?.dataset.layer;
  if (id) setLayer(id === layerId ? null : id);
});

// The rain radar's newest picture. Asked directly, not through politeFetch(): js/net.js reads the city's own
// rules and would load a city. One request when someone switches it on, kept five minutes.
let radar = null;
async function radarUrl() {
  if (radar && Date.now() - radar.at < 5 * 60e3) return radar.url;
  const r = await fetch('https://api.rainviewer.com/public/weather-maps.json');
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const f = j.radar?.past?.at(-1);
  if (!f) throw new Error('no picture');
  radar = { at: Date.now(), url: `${j.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` };
  return radar.url;
}

async function setLayer(id, { quiet = false } = {}) {
  const c = choices.find((x) => x.cfg.id === id);
  if (shown) { map.removeLayer(shown); shown = null; }
  layerId = c ? id : null;
  const restyle = () => { for (const [k, s] of Object.entries(cityShapes)) s.setStyle(cityStyle(k)); };
  if (c) {
    const { cfg } = c;
    try {
      const opts = { opacity: cfg.opacity, attribution: esc(c.publisher), maxZoom: 17 };
      const layer = id === 'radar'
        ? L.tileLayer(await radarUrl(), { ...opts, maxNativeZoom: 7 })
        : L.tileLayer.wms(cfg.url, { ...opts, layers: cfg.layer, format: 'image/png', transparent: true, version: '1.3.0' });
      if (layerId !== id) return; // another one was picked meanwhile
      let good = 0; let bad = 0;
      layer.on('tileload', () => { good++; }).on('tileerror', () => { bad++; })
        // After Leaflet is done with this tile: taking the layer away inside its own event breaks it.
        .on('load', () => { if (!good && bad) setTimeout(() => { if (shown === layer) { setLayer(null); toast(t('start.down')); } }); });
      shown = layer.addTo(map);
    } catch { if (layerId === id) { layerId = null; toast(t('start.down')); } }
  }
  restyle();
  document.querySelectorAll('#start-layers [data-layer]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.layer === layerId)));
  const key = $('#start-key');
  const lg = layerId && (layerId === 'radar' ? LEGENDS.radar : c.cfg.legend);
  key.hidden = !layerId;
  document.body.classList.toggle('has-layer', !!layerId);
  key.innerHTML = !layerId ? '' : `${lg ? legendHtml(lg, c.cfg) : `<p class="lg-lead">${esc(c.cfg.explain)}</p>`}<p class="lg-note">${esc(c.publisher)}</p>`;
  if (!quiet) {
    // Links to cities take the layer along.
    document.querySelectorAll('#start-list a[data-city]').forEach((a) => { a.href = cityHref(cityOf(a.dataset.city), layerId); });
    syncGo();
    write(false);
    if (!moved) showCountry(); // the key makes the panel taller
  }
}

// ---------- moving the map by hand ----------
const byHand = () => { moved = true; aim = null; };
let aim = null; // where the mouse wheel zooms to: the country under the mouse is the one meant
map.on('dragstart', byHand);
map.getContainer().addEventListener('wheel', (e) => { moved = true; aim = map.mouseEventToContainerPoint(e); }, { passive: true });
map.getContainer().addEventListener('touchmove', byHand, { passive: true });
$('.leaflet-control-zoom').addEventListener('click', byHand);
map.on('zoomend', () => { if (country) label(); });
// Where the countries' names fit depends on the zoom: they step aside while it changes, and find their places after.
map.on('zoomstart', () => document.body.classList.add('zooming'));
map.on('moveend', () => { document.body.classList.remove('zooming'); if (!country) label(); });
map.on('moveend', () => {
  if (!moved || settling || document.body.classList.contains('leaving')) return;
  // Zooming in over a country opens it, zooming far out closes it: the buttons are never the only way.
  const { lat, lng } = map.containerPointToLatLng(aim || middlePoint());
  const zoom = map.getZoom();
  const over = zoom >= ENTER_ZOOM ? countryAt(lat, lng, outlines) : null;
  if (over && over !== country) { openCountry(over, { fly: false }); return; }
  if (country && zoom < map.getBoundsZoom(countryBounds(country)) - 1.5) { openCountry(null, { fly: false }); return; }
  findAnchor();
});
// Back and Forward, and an address typed in by hand (some browsers send both events for it: the second changes nothing).
function follow() {
  const s = parseStart(location.hash, COUNTRIES);
  const same = s.spot?.lat.toFixed(5) === spot?.lat.toFixed(5) && s.spot?.lon.toFixed(5) === spot?.lon.toFixed(5);
  if (s.country === country && s.layer === layerId && same) return;
  openCountry(s.country, { push: false, layer: s.layer, at: s.spot });
}
addEventListener('popstate', follow);
addEventListener('hashchange', follow);
// The map's own event, not the window's: that one comes before Leaflet knows its new size, and the fit would be wrong.
map.on('resize', () => { if (!moved) showCountry({ animate: false }); });
onThemeChange(draw);

// The map's credits stay above the panel on a phone (css/start.css).
new ResizeObserver(() => document.documentElement.style.setProperty('--start-h', isPhone() ? `${Math.ceil(innerHeight - $('#start').getBoundingClientRect().top)}px` : '0px')).observe($('#start'));

// ---------- start ----------
initThemeButton(toast);
outlines = await fetch('data/start/countries.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const first = parseStart(location.hash, COUNTRIES);
await openCountry(first.country, { animate: false, push: false, layer: first.layer, at: first.spot });
document.body.classList.add('ready');
