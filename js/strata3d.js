// The core sample in 3D: an optional feature. This small file is all the page loads up front; it
// puts a "3D" button in the core sample's header and, on the first press, loads the view itself
// (js/strata3d-view.js) and its styles (css/strata3d.css).
//
// The feature is self-contained:
//   js/strata3d.js          this entry: the button, loading the rest
//   js/strata3d-view.js     the 3D view (plain WebGL, no library)
//   lib/strata3d.js         the parts with no browser: ground square, map requests, layers per sheet, camera maths
//   css/strata3d.css        its styles
//   test/strata3d.test.js   its tests (and the check that it stays removable)
//   locales/*.json          its texts, every key starting with "s3d."
// and touches the rest of the site in two places only: `features.strata3d` in js/site.js, and the
// block between `// >>> strata3d` and `// <<< strata3d` in js/main.js, which tells it what the map
// shows at the spot (strata3dSpot).
//
// To switch it off: set `features: { strata3d: false }` in js/site.js.
// To remove it: delete the five files above, the block in js/main.js, the `strata3d` line in
// js/site.js, the "s3d." keys from every locale, and its two lines in the AGENTS.md repo map.
// test/strata3d.test.js lists every other mention, so nothing is left behind.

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

/**
 * Adds the 3D button to `head` (the core sample's header). `spot()` returns what the view needs for
 * the spot on screen (see openStrata3d in js/strata3d-view.js), or null when there is none.
 */
export function initStrata3d({ head, spot }) {
  if (!head || head.querySelector('#core-3d')) return;
  const btn = document.createElement('button');
  btn.id = 'core-3d'; btn.type = 'button'; btn.className = 'pill';
  btn.title = t('s3d.open_title');
  btn.innerHTML = `<span aria-hidden="true">🧊</span> <b></b>`;
  btn.querySelector('b').textContent = t('s3d.open');
  // Next to the score, before the close button.
  head.insertBefore(btn, head.querySelector('#core-close'));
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
