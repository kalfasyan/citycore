// What every part of the page shares: the map, the visitor's state (kept in the URL), the base maps,
// the toast, the phone test and the look of each stratum. Everything else imports from here, and this
// file imports none of the other parts of the app (js/main.js wires them together).

import { BASEMAPS, CITY, SOURCES } from './config.js';
import { $, esc } from './dom.js';
import { prefsHash, readPrefsHash } from './everyday.js';
import { watchMoves } from './reveal.js';
import { formatHash, parseHash } from './url-state.js';

const L = window.L;
// 'Benches' -> 'Bench', 'Libraries' -> 'Library', 'Outdoor fitness' stays.
const one = (s) => s.replace(/(ch|sh)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
// ---------- state in the URL (js/url-state.js) ----------
const state = parseHash(location.hash);
readPrefsHash(state.weights); // weights shared in a link (#w=...) count for this visit
function writeHash() {
  // Written in full: on a city's own page (<id>/index.html, <base href="../">) a bare "#..." would
  // resolve against the base and move the address to the front page (another city).
  history.replaceState(null, '', location.pathname + location.search + formatHash(state, prefsHash()));
}
// ---------- map ----------
// The city box with `m` degrees around it: how far the map lets you pan.
const pad = ([[s, w], [n, e]], m) => [[s - m, w - m], [n + m, e + m]];
const map = L.map('map', { zoomControl: false, minZoom: 11, maxBounds: CITY.maxBounds || pad(CITY.bounds, 0.25) })
  .setView(CITY.center, CITY.zoom);
watchMoves(map); // js/reveal.js: way lines wait for the camera to settle before they draw
L.control.zoom({ position: 'bottomleft' }).addTo(map);
L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
const baseLayers = {};
for (const b of BASEMAPS) {
  baseLayers[b.id] = L.tileLayer(b.url, {
    maxZoom: 21, maxNativeZoom: b.maxNativeZoom, className: b.className || '',
    attribution: `${esc(SOURCES[b.source].publisher)} (${esc(SOURCES[b.source].licence)})`,
  });
}
function setBase(id) {
  if (!baseLayers[id]) id = 'light';
  Object.values(baseLayers).forEach((l) => map.removeLayer(l));
  baseLayers[id].addTo(map).bringToBack();
  state.base = id;
  document.querySelectorAll('input[name=base]').forEach((i) => { i.checked = i.value === id; });
  writeHash();
}

// True until the page has finished loading what the address asked for: no toasts meanwhile.
let booting = true;
const isBooting = () => booting;
const doneBooting = () => { booting = false; };

// ---------- look and feel (presentation only; the data lives in config.js) ----------
const STRATUM_UI = {
  sky: { emoji: '☁️', depth: 'above' },
  surface: { emoji: '🌱', depth: '± 0 m' },
  outdoors: { emoji: '🌲', depth: 'out there' },
  rules: { emoji: '📜', depth: 'on paper' },
  water: { emoji: '💧', depth: 'just below' },
  underground: { emoji: '🪨', depth: 'deeper' },
  home: { emoji: '🏠', depth: 'on the market' },
  nearby: { emoji: '🚶', depth: '≤ 1.2 km' },
};
const ui = (id) => STRATUM_UI[id] || { emoji: '•', depth: '' };

// A short message at the top. With `action` ({label, run}) it carries a button, such as Undo.
function toast(msg, ms = 2600, action = null) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.addEventListener('click', action.run);
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { hideToast(); action?.done?.(); }, ms);
}
function hideToast() {
  const el = $('#toast');
  el.classList.remove('show', 'has-action');
  el.querySelector('button')?.remove(); // nothing to tab to once it is gone
}
const isPhone = () => matchMedia('(max-width: 760px)').matches;

export { L, one, state, writeHash, map, baseLayers, setBase, isBooting, doneBooting, toast, hideToast, isPhone, ui };
