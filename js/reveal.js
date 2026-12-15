// Lines that show a way (a walk to a place, a street, a route, the walkshed) appear only once the map
// has stopped moving, so they never draw somewhere the camera has not reached yet; then they trace
// themselves from start to end. Fly first, then draw: `fly(); afterMove(map, () => { draw(); trace(lines); })`.
// No imports: js/app.js and modules tested without a browser can use it.

// Whether each map is moving, from its own movestart / moveend (js/app.js watches the one map).
const moving = new WeakMap();
function watchMoves(map) {
  if (moving.has(map)) return;
  moving.set(map, false);
  map.on('movestart', () => moving.set(map, true));
  map.on('moveend', () => moving.set(map, false));
}
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Run `fn` once the map is still: at once if it is, else when the current move (a fly, a pan, a drag)
// ends. A move that never reports its end (cancelled) lets `fn` run after `maxMs` all the same.
function afterMove(map, fn, maxMs = 2500) {
  if (!moving.get(map)) { fn(); return; }
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    map.off('moveend', go);
    clearTimeout(timer);
    fn();
  };
  const timer = setTimeout(go, maxMs);
  map.on('moveend', go);
}

// Draw each line (an L.Polyline on the map's SVG renderer) from its start to its end over `ms`.
// Dashed and dotted lines keep their dashes and fade in instead. With reduced motion: shown at once.
function trace(lines, ms = 650) {
  if (calm()) return;
  for (const line of lines) {
    const p = line?.getElement?.();
    if (!p || typeof p.getTotalLength !== 'function') continue;
    const dashed = !!line.options.dashArray;
    const len = dashed ? 0 : p.getTotalLength();
    if (!dashed && !(len > 0)) continue;
    if (dashed) p.style.opacity = '0';
    else { p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = `${len}`; }
    p.getBoundingClientRect(); // the start state, before the transition
    p.style.transition = dashed ? `opacity ${ms}ms ease-out` : `stroke-dashoffset ${ms}ms cubic-bezier(.3,.6,.4,1)`;
    if (dashed) p.style.opacity = '';
    else p.style.strokeDashoffset = '0';
    // Hand the path back to Leaflet: a zoom changes its length, so the dash trick must not outlive the draw.
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      p.style.transition = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; p.style.opacity = '';
    };
    p.addEventListener('transitionend', end, { once: true });
    setTimeout(end, ms + 150);
  }
}

export { afterMove, trace, watchMoves };
