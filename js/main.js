// The app: creates the parts in js/ and wires them together. Where each thing lives:
//   app.js         the map, the visitor's state in the URL, the toast, what every part shares
//   overlays.js    map-service layers (WMS, areas, land cover, radar, satellite)   data-layers.js  places, routes, home prices
//   drawer.js      the Layers drawer                                               legend-panel.js the map key
//   core-panel.js  drilling a spot: the core sample's cards                        reach.js        how far you can get from the spot
//   nearby.js      the Nearby cards and pointing one out                           clear-map.js    what is on the map, Clear and Undo
//   shell.js       header size, Almanac, theme button, Escape                      report-ui.js    the report and edit buttons in popups

import { baseLayers, doneBooting, isBooting, isPhone, L, map, setBase, state, toast, ui, writeHash } from './app.js';
import { initBoundary } from './boundary.js';
import { initBusiness } from './business.js';
import { activeItems, initClearMap, onMapHtml, removeItem, setLayer } from './clear-map.js';
import { BASEMAPS, CITY, OVERLAYS, SOURCES, STRATA, TRANSIT, TRANSLATIONS } from './config.js';
import { closeCore, drill, focusPoint, initCorePanel } from './core-panel.js';
import { initDataLayers, places, placesReady, routes, routesReady } from './data-layers.js';
import { $, esc } from './dom.js';
import { buildDrawer, initDrawer, setDrawer } from './drawer.js';
import { getGraph, initEveryday } from './everyday.js';
import { initFind } from './find.js';
import { initQuickZoom, singleTap } from './gestures.js';
import { initI18n, t, tn } from './i18n.js';
import { knownSpot, surpriseSpot } from '../lib/surprise.js';
import { initLegendPanel } from './legend-panel.js';
import { initLocate } from './locate.js';
import { initLoops } from './loops.js';
import { initMyRoutes, onMapTap } from './myroutes.js';
import { fitClear, hl, initNearby, nearestRows, refreshNearby } from './nearby.js';
import { initOverlays, loadAreas, satLegend } from './overlays.js';
import { initReach, layerColor, reach, reachMetres, reachPalette, reachTitle, setReach, shedLayers, travelLabel, usingShed } from './reach.js';
import { reportBtn } from './report-ui.js';
import { initReport } from './report.js';
import { initSheet } from './sheet.js';
import { buildAlmanac, initShell, syncLayout } from './shell.js';
import { coffeeHtml, SITE } from './site.js';
import { initSkyChip } from './sky-chip.js';
import { initStationBoard, setTrainPlanner } from './station-board.js';
import { initJourneys } from './journeys.js';
import { initGetThere } from './get-there.js';
import { initSuggest } from './suggest.js';
import { initTripMap } from './trip-map.js';
import { initUnverified } from './unverified.js';

// Interface language first, so everything drawn below can use t() and tn().
await initI18n(CITY.languages || ['en'], { city: CITY.name }, TRANSLATIONS);

let find = null; // the search box (js/find.js), set once it is ready

// Layers that a server draws only when zoomed in: keep their 'zoom in to see' hint current.
map.on('zoomend', () => {
  for (const cfg of OVERLAYS.filter((o) => o.minZoom && state.layers.has(o.id))) {
    const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
    if (status) status.textContent = map.getZoom() < cfg.minZoom ? 'zoom in to see' : '';
  }
  updateZoomNotes();
});

const { showLegend, renderLegends, updateZoomNotes, setLegendsMin } = initLegendPanel({
  map, state, satLegend, removeItem, focusPoint, setFocus, activeItems, onMapHtml, reachTitle,
  // Read when the key is drawn, not now.
  isBooting, isPhone, hasReachArea: () => (usingShed() ? 'streets' : !!reach.area), reachPalette: () => reachPalette,
  onRender: () => syncWelcomeLayers(),
});

// Places to start from on the welcome card. Coordinates checked with OpenStreetMap Nominatim.
const TRY = CITY.tryHere || [];

// A tapped departure's route (js/trip-map.js). On a phone the sheet is lowered, as for a tapped Nearby row.
const trips = initTripMap({
  map, fitClear, renderLegends: () => renderLegends(),
  shrinkSheet: () => { if (!isPhone()) return false; document.body.classList.add('core-min'); return true; },
});

// The parts that draw and answer. Each is told only what would make an import loop.
initOverlays({ renderLegends, showLegend });
initDataLayers({ renderLegends, showLegend });
initReach({ renderLegends, refreshNearby, nearestRows });
initNearby({ renderLegends });
initCorePanel({ renderLegends, trips });
initDrawer({ renderLegends, showLegend });
initClearMap({ renderLegends, trips, getFind: () => find });

// >>> strata3d: 3D views, an optional feature (js/strata3d.js says how to remove it).
// It only needs to know what the map shows; everything else lives in its own files. Two views: the core
// sample's stack of layers at the spot (strata3dSpot) and the map on screen tilted into 3D (strata3dMap).
if (SITE.features?.strata3d) {
  import('./strata3d.js').then(({ initStrata3d }) => initStrata3d({ panel: $('#core'), spot: strata3dSpot, map3d: { L, map, env: strata3dMap } })).catch(() => { /* the map works without it */ });
}
function strata3dShared() {
  const base = BASEMAPS.find((b) => b.id === state.base) || BASEMAPS[0];
  const credit = (cfg) => SOURCES[cfg.source]?.publisher || cfg.name;
  credit.base = SOURCES[base.source]?.publisher || '';
  credit.osm = SOURCES.osm?.publisher || 'OpenStreetMap';
  return { base: { url: base.url, maxNativeZoom: base.maxNativeZoom, light: base.id === 'light' }, credit, overlays: OVERLAYS, on: state.layers, loadAreas, layerName: (o) => tn(o.name) };
}
function strata3dSpot() {
  if (!state.point) return null;
  let reachShown = { metres: reachMetres() };
  if (state.reach.profile.id !== 'dist' && usingShed()) {
    const { groups, n } = shedLayers();
    reachShown = { layers: groups.map((g, i) => ({ lines: g.lines, color: layerColor(i, n) })).filter((l) => l.lines.length) };
  } else if (reach.area) reachShown = { area: reach.area };
  return {
    ...strata3dShared(),
    lat: state.point.lat, lon: state.point.lon, place: $('#core-place').textContent,
    // Wide enough for the reach, in whole 100 m: at least 1 km, at most 3 km (beyond that a street is a hair).
    metres: Math.max(1000, Math.min(3000, Math.ceil((reachMetres() * 2.2) / 100) * 100)),
    strata: STRATA.map((s) => ({ id: s.id, name: t(`stratum.${s.id}`), emoji: ui(s.id).emoji })),
    reach: reachShown,
  };
}
// The area on screen as a square around the map's centre, the longer side of the screen, 300 m to 2 km.
function strata3dMap() {
  const c = map.getCenter(); const b = map.getBounds();
  const across = Math.max(map.distance([c.lat, b.getWest()], [c.lat, b.getEast()]), map.distance([b.getSouth(), c.lng], [b.getNorth(), c.lng]));
  return {
    ...strata3dShared(), mode: 'map',
    lat: c.lat, lon: c.lng, place: state.point ? $('#core-place').textContent : CITY.name,
    metres: Math.max(300, Math.min(2000, Math.ceil(across / 100) * 100)),
    spot: state.point ? { lat: state.point.lat, lon: state.point.lon } : null,
  };
}
// <<< strata3d
// >>> past: "Through time", old maps with a slider, an optional feature (js/past.js says how to switch it off).
if (SITE.features?.past && CITY.past?.length) {
  import('./past.js').then(({ initPast }) => initPast({
    L, map, maps: CITY.past, sources: SOURCES, baseLayer: () => baseLayers[state.base],
  })).catch(() => { /* the map works without it */ });
}
// <<< past
// >>> chat: "Ask the map", an optional feature (js/chat.js says how to remove it). It only needs to open
// a spot and switch layers on and off, as a visitor would.
if (SITE.features?.chat) {
  import('./chat.js').then(({ initChat }) => initChat({
    L, map, isPhone, city: CITY,
    drill: (lat, lon, opts) => drill(lat, lon, opts),
    showLayer: (id, on) => showLayer(id, on),
  })).catch(() => { /* the map works without it */ });
}
// <<< chat
const sheet = initSheet({ panel: $('#core'), handles: [$('#core-grip'), $('.core-head')], isPhone, onDismiss: closeCore });
// ---------- phones: keep the map free ----------
// Moving the map tidies everything away, the way map apps do: the core sample drops to its peek,
// the map key shrinks to its button, the welcome card and the layers sheet go. The "hide panels"
// button does the same and also folds the row of buttons under the search; a second tap brings
// them back.
function tidyForMap() {
  if (!isPhone()) return;
  if (document.body.classList.contains('drawer-open')) setDrawer(false);
  if (!$('#core').hidden && sheet.state() !== 'min') sheet.set('min');
  setLegendsMin(true);
  document.body.classList.add('welcome-hidden');
}
function setFocus(on) {
  document.body.classList.toggle('map-focus', on);
  const b = $('#btn-focus');
  if (b) {
    b.setAttribute('aria-pressed', String(on));
    b.title = t(on ? 'map.unfocus' : 'map.focus');
    b.setAttribute('aria-label', b.title);
  }
  if (on) tidyForMap();
  requestAnimationFrame(syncLayout);
}
map.on('dragstart quickzoomstart', () => { if (!isBooting()) tidyForMap(); });
const FocusControl = L.Control.extend({
  options: { position: 'bottomright' },
  onAdd() {
    const b = L.DomUtil.create('button', 'focus-btn');
    b.id = 'btn-focus';
    b.type = 'button';
    b.title = t('map.focus');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f-in" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/><path class="f-out" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    L.DomEvent.disableClickPropagation(b);
    b.addEventListener('click', () => setFocus(!document.body.classList.contains('map-focus')));
    return b;
  },
});
// Double-tap zooms in and double-tap-and-drag zooms in and out (js/gestures.js), so a tap on the
// map drills only once it is clear it was not the first half of a double-tap.
initQuickZoom(map);
singleTap(map, (e) => {
  // On a phone the layers sheet covers most of the map: a tap on what is left of it closes the
  // sheet, like tapping outside any other sheet, instead of drilling a spot by accident.
  if (isPhone() && document.body.classList.contains('drawer-open')) return setDrawer(false);
  if (onMapTap(e.latlng)) return; // drawing a route (js/myroutes.js)
  if (getThere?.mapPick(e.latlng)) return; // "Tap the map" for where a trip starts (js/get-there.js)
  drill(e.latlng.lat, e.latlng.lng);
  find?.mapPicked?.(); // a "click the map" answer to the search's where-are-you prompt (js/find.js)
});
// ---------- my location: the blue dot (js/locate.js) ----------
const locate = initLocate(map, {
  focus: (lat, lon, zoom, opts) => focusPoint(lat, lon, zoom, opts),
  drill: (lat, lon) => drill(lat, lon, { pan: true }),
  toast,
  inArea: (p) => L.latLngBounds(map.options.maxBounds).contains([p.lat, p.lon]),
  position: () => (isPhone() ? 'bottomright' : 'bottomleft'),
});
// Switches a layer on (or off) as if its box in the Layers drawer was ticked (search, the sky chip).
// Answers whether that changed anything.
function showLayer(id, on = true) {
  const input = document.querySelector(`#layers-body input[value="${id}"]`);
  if (!input || input.checked === on) return false;
  input.checked = on; input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
// ---------- "bus to <address>": door-to-door ways from the visitor (js/get-there.js) ----------
const getThere = initGetThere({
  L, map, trips, getPoint: () => state.point,
  myFix: () => locate.fix(), sawFix: (coords) => locate.saw(coords),
});
// ---------- search: "What are you looking for?" (js/find.js), else an address via Nominatim ----------
find = initFind({
  map, placesReady, routesReady, walkLabel: travelLabel, travelMode: () => state.reach.profile.id,
  getPlaces: () => places, getRoutes: () => routes, getPoint: () => state.point,
  drill: (lat, lon, opts) => drill(lat, lon, opts),
  myFix: () => locate.fix(), sawFix: (coords) => locate.saw(coords),
  showLayer,
  getThere: (q) => getThere.open(q),
  changed: () => renderLegends(),
});
// ---------- surprise me: drill a random spot ----------
const SURPRISE = ['🎲 Rolling the dice…', '🎯 Throwing a dart at the map…', '🪂 Parachuting in…', '🐿️ Following a squirrel…', ...(CITY.surprise ? [CITY.surprise] : [])];
// Only spots on a walking street or path (lib/surprise.js), never in the sea or a river. Without the
// street graph: one of the city's known spots, else the centre.
$('#btn-surprise').addEventListener('click', async () => {
  toast(SURPRISE[Math.floor(Math.random() * SURPRISE.length)]);
  const g = await getGraph();
  const spot = surpriseSpot(CITY.surpriseBounds || CITY.bounds, { snap: g && ((la, lo, m) => g.snap(la, lo, 'walk', m)) })
    || knownSpot(TRY) || { lat: CITY.center[0], lon: CITY.center[1] };
  drill(spot.lat, spot.lon, { pan: true });
});
// ---------- welcome card ----------
$('#try').insertAdjacentHTML('beforeend', TRY.map((t, i) => `<button type="button" data-i="${i}">${esc(t.name)}</button>`).join(''));
$('#try').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (b) { const t = TRY[+b.dataset.i]; drill(t.lat, t.lon, { pan: true }); }
});
$('#welcome-close').addEventListener('click', () => document.body.classList.add('welcome-hidden'));
// A quiet note that the site is free and made in spare time, with the donation link (SITE.donate).
if (SITE.donate) { $('#welcome-coffee').innerHTML = coffeeHtml(t, esc); $('#welcome-coffee').hidden = false; }

// Three ways in: search, browse the layers, drill a spot. Clicking the map was the only one the card
// named, so most visitors never found the layers. The count is the city's real number of layers.
{
  const n = OVERLAYS.length;
  $('#welcome-lead').textContent = t('welcome.lead', { n });
  $('#welcome-layers-sub').textContent = t('welcome.way.layers.sub', { n });
}
$('#welcome .ways').addEventListener('click', (e) => {
  const way = e.target.closest('button[data-way]')?.dataset.way;
  if (way === 'search') { $('#q').focus(); $('#q').select(); }
  if (way === 'layers') {
    if (isPhone()) document.body.classList.add('welcome-hidden'); // the sheet takes its place
    setDrawer(true);
  }
  if (way === 'drill') {
    const c = map.getCenter();
    toast(t('welcome.drill_hint'));
    drill(c.lat, c.lng);
  }
});
// A few layers to switch on straight from the card: the city's own choice (CITY.welcomeLayers), else
// its first layer in each group, in the order a visitor most often asks about. Layers that only draw
// close in (minZoom) or are replaced by a newer one (supersededBy) would show nothing useful here.
{
  const GROUPS = ['water', 'rules', 'underground', 'surface', 'outdoors', 'sky'];
  const SKIP = new Set(['worldcover', 'satellite']);
  const picks = (CITY.welcomeLayers
    ? CITY.welcomeLayers.map((id) => OVERLAYS.find((o) => o.id === id))
    : GROUPS.map((g) => OVERLAYS.find((o) => o.group === g && o.query && !o.minZoom && !o.supersededBy && !SKIP.has(o.kind) && !SKIP.has(o.id))))
    .filter(Boolean).slice(0, 5);
  const row = $('#try-maps');
  if (picks.length < 2) row.remove();
  else {
    // Each one toggles: a second tap turns the layer off again, so the card adds no clutter that only
    // the drawer can clear. aria-pressed follows the layer however it was switched (drawer, search, Clear).
    row.insertAdjacentHTML('beforeend', picks.map((o) => `<button type="button" aria-pressed="false" data-layer-on="${esc(o.id)}"><span aria-hidden="true">${ui(o.group).emoji || '🗺️'}</span> ${esc(tn(o.name))}</button>`).join(''));
    row.addEventListener('click', (e) => {
      const id = e.target.closest('button[data-layer-on]')?.dataset.layerOn;
      const o = id && OVERLAYS.find((x) => x.id === id);
      const input = o && document.querySelector(`#layers-body input[value="${id}"]`);
      if (!input) return;
      input.checked = !input.checked;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      if (input.checked) toast(t('welcome.layer_on', { layer: tn(o.name) }), 5000);
      syncWelcomeLayers();
    });
  }
}
// Whether each "Switch on" layer is on, from the drawer's own box (the one truth for a layer).
function syncWelcomeLayers() {
  for (const b of document.querySelectorAll('#try-maps button[data-layer-on]')) {
    const on = !!document.querySelector(`#layers-body input[value="${b.dataset.layerOn}"]`)?.checked;
    b.setAttribute('aria-pressed', String(on));
  }
}

// ---------- the way back to the start map (index.html, js/start.js) ----------
// The button goes to this city's country there, and the start map offers the last city opened in one tap.
$('#btn-places').href = `./#c=${CITY.country}`;
try { localStorage.setItem('citycore.city', CITY.id); } catch { /* storage blocked: the start map just does not offer it */ }

// ---------- boot ----------
initShell();
buildDrawer();
buildAlmanac();
if (isPhone()) setLegendsMin(true); // on a phone the key starts as a small button
initReport();
initBusiness({ map, state, reportBtn, writeHash, showLegend, renderLegends });
initUnverified({ reportBtn });
initSuggest({ map, state, reportBtn, writeHash, showLegend, renderLegends });
initMyRoutes({ map, state, toast, writeHash, showLegend, renderLegends, closeDrawer: () => { if (isPhone()) setDrawer(false); }, closeCore: () => { if (!$('#core').hidden) closeCore(); } });
initEveryday({
  map, placesReady, writeHash, setLayer, toast, activeKey: () => hl.key,
  getProfile: () => state.reach.profile, setProfile: (id) => setReach(id, state.reach.value),
});
initLoops({ map, fit: fitClear });
// The weather and air at a glance in the header (js/sky-chip.js), and departure boards in the
// popups of stations and stops (js/station-board.js).
initSkyChip({ drill: (lat, lon, opts) => drill(lat, lon, opts), showLayer, isBooting });
initStationBoard({ map, trips });
// "Train times": journeys between stations and a train's details (js/journeys.js).
const trainTimes = initJourneys({ map, trips });
setTrainPlanner(trainTimes.open);
if ($('#btn-trains')) {
  $('#btn-trains').hidden = !TRANSIT.trains?.length;
  $('#btn-trains').addEventListener('click', () => trainTimes.open());
}
new FocusControl().addTo(map); // after my-location, so it sits just above it
setBase(state.base);
setDrawer(state.layers.size > 0 && !isPhone());
initBoundary();
for (const id of state.layers) {
  const input = document.querySelector(`input[value="${id}"]`);
  if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
}
if (state.point) drill(state.point.lat, state.point.lon, { pan: true });
renderLegends();
setTimeout(doneBooting, 0);

// The city's places and routes, once the map is drawn (or after 4 s on a slow map server): the first
// search, layer or spot finds them ready, without the map waiting behind them. One after the other, in
// quiet moments. With the browser's data saver on they load only when something asks for them.
if (!navigator.connection?.saveData) {
  const quiet = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
  let started = false;
  const warm = () => {
    if (started) return;
    started = true;
    quiet(() => placesReady().then(() => quiet(routesReady)));
  };
  baseLayers[state.base].once('load', warm);
  setTimeout(warm, 4000);
}
