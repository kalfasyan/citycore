// The controls every 3D view shares (js/strata3d-view.js: the core sample's stack and the 3D map):
//
//   one finger or left drag       turn and tilt
//   two fingers, right drag,      move (pan) the view across the ground
//     middle drag or shift + drag
//   pinch or wheel                zoom
//   arrow keys                    turn and tilt;  shift + arrows: move;  + and -: zoom
//
// and the hint that says so, shown the first time any 3D view opens. Part of the optional 3D view
// (see the header of js/strata3d.js). The maths is plain functions, tested in test/orbit.test.js;
// attachOrbit() and firstTimeHint() are the only parts that touch the page.

const HINT_KEY = 'citycore.s3d-hint';

/** How far the camera's target may stray from the middle of the sheet, in sheet half-widths. */
export const PAN_LIMIT = 0.92;

/** Ground units under one screen pixel at the target, for a camera `dist` away with field of view `fov` (radians). */
export const unitsPerPixel = (dist, fov, viewportH) => (2 * dist * Math.tan(fov / 2)) / Math.max(1, viewportH);

/**
 * Where the target [x, z] goes when the picture is dragged `dx` pixels right and `dy` down, so the
 * ground under the finger stays under it: dragging right slides the scene right, dragging down
 * slides it towards you. `k` is the ground units per pixel; a flatter camera (small pitch, radians)
 * covers more ground per vertical pixel.
 */
export function panTarget([x, z], yaw, pitch, dx, dy, k) {
  const fwd = dy * k / Math.max(0.3, Math.sin(pitch));
  const side = dx * k;
  return [x - Math.cos(yaw) * side - Math.sin(yaw) * fwd, z + Math.sin(yaw) * side - Math.cos(yaw) * fwd];
}

/** The target kept inside the sheet: no further than `limit` from the middle along either axis. */
export const clampTarget = ([x, z], limit = PAN_LIMIT) => [Math.max(-limit, Math.min(limit, x)), Math.max(-limit, Math.min(limit, z))];

/** A distance times `factor`, kept between `min` and `max`. */
export const zoomDist = (dist, factor, min, max) => Math.max(min, Math.min(max, dist * factor));

/**
 * Wires the controls to `el` (the canvas) and the document's keys. `state` holds { yaw, pitch, dist, tx, tz }
 * and is changed in place. Options:
 *   scale()     ground units per pixel now (see unitsPerPixel)
 *   minDist, maxDist, minPitch, maxPitch, limit
 *   onInput()   called on every change the visitor makes (the view stops its own animation, hides the hint)
 * Returns a function that removes the key listener.
 */
export function attachOrbit(el, state, { scale, minDist = 2, maxDist = 9, minPitch = 0.12, maxPitch = 1.5, limit = PAN_LIMIT, onInput = () => {} }) {
  const ptrs = new Map(); // pointerId -> { x, y, pan }
  let gesture = null; // two fingers: { d, x, y } (distance and middle at the last step)
  const clampPitch = (p) => Math.max(minPitch, Math.min(maxPitch, p));
  const pan = (dx, dy) => {
    [state.tx, state.tz] = clampTarget(panTarget([state.tx, state.tz], state.yaw, state.pitch, dx, dy, scale()), limit);
  };
  const zoom = (factor) => { state.dist = zoomDist(state.dist, factor, minDist, maxDist); };
  const two = () => {
    const [a, b] = [...ptrs.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey) });
    gesture = ptrs.size === 2 ? two() : null;
    onInput();
  });
  el.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x; const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) {
      if (p.pan) pan(dx, dy);
      else { state.yaw -= dx * 0.006; state.pitch = clampPitch(state.pitch + dy * 0.005); }
    } else if (ptrs.size === 2 && gesture) {
      const now = two();
      zoom(gesture.d / now.d);
      pan(now.x - gesture.x, now.y - gesture.y);
      gesture = now;
    }
    if (dx || dy) onInput();
  });
  const up = (e) => { ptrs.delete(e.pointerId); gesture = ptrs.size === 2 ? two() : null; };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); onInput(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });

  const STEP = 60; // pixels' worth of movement for one press of shift + an arrow
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, select, textarea')) return;
    const k = e.key;
    let used = true;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      const left = k === 'ArrowLeft';
      if (e.shiftKey) pan(left ? STEP : -STEP, 0); else state.yaw += left ? 0.15 : -0.15;
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      const upKey = k === 'ArrowUp';
      if (e.shiftKey) pan(0, upKey ? STEP : -STEP); else state.pitch = clampPitch(state.pitch + (upKey ? 0.1 : -0.1));
    } else if (k === '+' || k === '=') zoom(0.85);
    else if (k === '-' || k === '_') zoom(1 / 0.85);
    else used = false;
    if (used) { e.preventDefault(); onInput(); }
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}

/**
 * Shows `text` over `parent` the first time any 3D view opens, and remembers that in this browser.
 * It fades after `seconds`, or when the visitor first drags (call the returned `dismiss`).
 * Returns { dismiss }; with the hint already seen (or storage blocked from reading), nothing shows.
 */
export function firstTimeHint(parent, text, { seconds = 7 } = {}) {
  let seen = false;
  try { seen = !!localStorage.getItem(HINT_KEY); } catch { /* storage blocked: show it, never remember it */ }
  if (seen) return { dismiss() {} };
  try { localStorage.setItem(HINT_KEY, '1'); } catch { /* not remembered */ }
  const el = document.createElement('p');
  el.className = 's3d-tip';
  el.setAttribute('role', 'status');
  el.textContent = text;
  parent.append(el);
  let timer = setTimeout(() => dismiss(), seconds * 1000);
  function dismiss() {
    if (!timer) return;
    clearTimeout(timer); timer = 0;
    el.classList.add('gone'); // fades (css/strata3d.css), then is removed
    setTimeout(() => el.remove(), 800);
  }
  return { dismiss };
}
