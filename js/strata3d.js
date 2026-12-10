// 3D, an optional feature, in two forms. The core sample in 3D: a "3D" button on the core sample opens the
// spot's strata lifted apart into floating sheets. The 3D map: a "View in 3D" button on the map (and a
// line in the "Buildings by height" key) tilts the area on screen into 3D, buildings standing up at their
// real height. This small file is all the page loads up front; on the first press it loads the view itself
// (js/strata3d-view.js) and its styles (css/strata3d.css).
//
// The feature is self-contained:
//   js/strata3d.js          this entry: the buttons, loading the rest
//   js/strata3d-view.js     the 3D view, both forms (plain WebGL, no library)
//   js/orbit.js             the controls both forms share (turn, move, zoom) and the first-time hint
//   lib/strata3d.js         the parts with no browser: ground square, map requests, layers per sheet, camera maths, blocks
//   css/strata3d.css        its styles
//   test/strata3d.test.js, test/orbit.test.js
//                           its tests (and the check that it stays removable)
//   locales/*.json          its texts, every key starting with "s3d."
// and touches the rest of the site in two places only: `features.strata3d` in js/site.js, and the
// block between `// >>> strata3d` and `// <<< strata3d` in js/main.js, which tells it what the map
// shows (strata3dSpot, strata3dMap).
//
// What it uses but does NOT own, because the "Buildings by height" map layer needs them too, so removing
// the 3D view leaves them: lib/buildings.js (saved cells, heights, classes), js/buildings-data.js,
// data/buildings/, scripts/fetch-buildings.py and .github/workflows/buildings-snapshot.yml. Two small
// leftovers of the map key's "Tilt the map into 3D" line stay harmless when 3D is off: the
// `bld.tilt` text, and `.lg-action` in css/style.css, which only shows with `<html data-map3d>`, set here.
//
// To switch it off: set `features: { strata3d: false }` in js/site.js (no 3D buttons; the buildings layer stays).
// To remove it: delete the files above, the block in js/main.js, the `strata3d` line in js/site.js,
// the "s3d." keys from every locale, and its lines in the AGENTS.md repo map. test/strata3d.test.js
// lists every other mention, so nothing is left behind.

import { t } from './i18n.js';

const CSS = new URL('../css/strata3d.css', import.meta.url).href;
let view = null; // Promise of js/strata3d-view.js, once asked for

function addStyles() {
  if (document.querySelector(`link[href="${CSS}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = CSS;
  document.head.append(link);
}
function loadView() {
  addStyles();
  view ||= import('./strata3d-view.js').catch((e) => { view = null; throw e; });
  return view;
}

// A small stack of tilted sheets in the strata's colours: the button's picture of what it opens.
const ICON = `<svg viewBox="0 0 28 24" width="28" height="24" aria-hidden="true">${['sky', 'surface', 'water', 'underground'].map((id, i) =>
  `<path d="M14 ${2 + i * 5} L26 ${6 + i * 5} L14 ${10 + i * 5} L2 ${6 + i * 5} Z" fill="var(--${id})" fill-opacity="${i ? 0.85 : 0.6}" stroke="var(--panel)" stroke-width="1"/>`).join('')}</svg>`;

/**
 * Adds the 3D button to the core sample `panel`, on its own row between the progress bar and the
 * strata chips. `spot()` returns what the view needs for the spot on screen (see openStrata3d in
 * js/strata3d-view.js), or null when there is none. `map3d` ({ L, map, env }) adds the "View in 3D" button
 * to the map; `env()` returns the same for the area on screen.
 */
export function initStrata3d({ panel, spot, map3d }) {
  if (map3d) initMap3d(map3d);
  if (!panel || panel.querySelector('#core-3d')) return;
  const btn = document.createElement('button');
  btn.id = 'core-3d'; btn.type = 'button';
  btn.title = t('s3d.open_title');
  btn.innerHTML = `${ICON}<span></span><i aria-hidden="true">→</i>`;
  btn.querySelector('span').textContent = t('s3d.open');
  panel.insertBefore(btn, panel.querySelector('#core-nav'));
  addStyles(); // early (they are small), so the button looks right before the first press
  btn.addEventListener('click', async () => {
    const env = spot();
    if (!env) return;
    btn.disabled = true;
    try {
      const { openStrata3d } = await loadView();
      openStrata3d(env);
    } catch {
      btn.title = t('s3d.nowebgl');
    } finally {
      btn.disabled = false;
    }
  });
}

// A cube: the map button's picture.
const CUBE = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.5 21 7.2v9.6L12 21.5 3 16.8V7.2z"/><path d="M3 7.2 12 12l9-4.8M12 12v9.5"/></svg>';

/** The "View in 3D" button on the map (a Leaflet control above my-location), and the same action from the map key. */
function initMap3d({ L, map, env }) {
  if (document.querySelector('#btn-map3d')) return;
  addStyles();
  const phone = matchMedia('(max-width: 760px)'); // the app's isPhone()
  let busy = false; let btn;
  const openMap = async () => {
    if (busy) return;
    busy = true; btn.disabled = true;
    try {
      const { openStrata3d } = await loadView();
      openStrata3d(env());
    } catch {
      btn.title = t('s3d.nowebgl');
    } finally {
      busy = false; btn.disabled = false;
    }
  };
  const Control = L.Control.extend({
    options: { position: phone.matches ? 'bottomright' : 'bottomleft' }, // with my-location, which sits there too
    onAdd() {
      btn = L.DomUtil.create('button', 'map3d-btn');
      btn.id = 'btn-map3d'; btn.type = 'button';
      btn.title = t('s3d.map_open_title');
      btn.setAttribute('aria-label', t('s3d.map_open'));
      btn.innerHTML = CUBE;
      L.DomEvent.disableClickPropagation(btn);
      btn.addEventListener('click', openMap);
      return btn;
    },
  });
  const control = new Control().addTo(map);
  phone.addEventListener('change', () => control.setPosition(phone.matches ? 'bottomright' : 'bottomleft'));
  // The map key's line "Tilt the map into 3D" (js/legend.js) is hidden until a 3D view can answer it.
  document.documentElement.dataset.map3d = '';
  document.addEventListener('click', (e) => { if (e.target.closest('button[data-map3d]')) openMap(); });
}
