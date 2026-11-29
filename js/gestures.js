// Touch gestures Leaflet does not have, the way phone map apps do them.
//
// Double-tap and hold, then drag: one-finger zoom. Drag down to zoom in, up to zoom out, around the
// spot you tapped. A plain double-tap zooms in one step there. A mouse double-click is left to
// Leaflet's own doubleClickZoom.
//
// The first tap of a double-tap is also a click, so the map's single-tap action must wait a moment
// to see whether a second tap follows: `singleTap(map, fn)` does that, and is cancelled by a
// double-tap, by a one-finger zoom and by a pinch.

const TAP_GAP = 300;   // ms between the first tap's release and the second tap's touch
const TAP_SLOP = 40;   // px the second tap may land away from the first
const DRAG_SLOP = 8;   // px of vertical drag before a second tap turns into a zoom
const PX_PER_ZOOM = 150; // px of drag for one zoom level

export function initQuickZoom(map) {
  const box = map.getContainer();
  let last = null;     // { t, x, y } of the last single-finger tap release
  let q = null;        // the one-finger zoom in progress
  let touches = 0;
  let frame = 0;

  const pt = (e) => { const r = box.getBoundingClientRect(); return L.point(e.clientX - r.left, e.clientY - r.top); };
  const stop = (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };

  // Listen on the container's parent in the capture phase, so we see the touch before Leaflet's
  // own drag and pinch handlers on the container do, and can keep it from them while zooming.
  const host = box.parentNode;
  host.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !box.contains(e.target)) return;
    touches++;
    if (q) { end(); return; }  // a second finger: let the pinch take over
    if (touches !== 1 || !last || e.timeStamp - last.t > TAP_GAP || Math.hypot(e.clientX - last.x, e.clientY - last.y) > TAP_SLOP) return;
    // A second tap: maybe a one-finger zoom. Hold it from Leaflet's drag until we know.
    map.fire('quickzoompending');
    const p = pt(e);
    q = { id: e.pointerId, y0: e.clientY, zoom0: map.getZoom(), at: p, latlng: map.containerPointToLatLng(p), moving: false };
    stop(e);
  }, { capture: true });

  host.addEventListener('pointermove', (e) => {
    if (!q || e.pointerId !== q.id) return;
    stop(e);
    const dy = e.clientY - q.y0;
    if (!q.moving) {
      if (Math.abs(dy) < DRAG_SLOP) return;
      q.moving = true;
      map._stop();
      map._moveStart(true, false);
      map.fire('quickzoomstart');
    }
    const zoom = clampZoom(q.zoom0 + dy / PX_PER_ZOOM);
    q.zoom = zoom;
    // Keep the tapped spot under the finger, as a pinch does (Leaflet's TouchZoom).
    const delta = q.at.subtract(map.getSize()._divideBy(2));
    q.center = map.unproject(map.project(q.latlng, zoom).subtract(delta), zoom);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => map._move(q.center, q.zoom, { pinch: true, round: false }));
  }, { capture: true });

  const up = (e) => {
    if (e.pointerType !== 'touch') return;
    touches = Math.max(0, touches - 1);
    if (q && e.pointerId === q.id) {
      const q0 = q, moved = q.moving;
      stop(e);
      end();
      last = null;
      // A still second tap is a double-tap: zoom in one step around it, as Leaflet does for a mouse.
      if (!moved && e.type === 'pointerup') map.setZoomAround(q0.at, map.getZoom() + 1);
      swallowClick(); // the browser's own click and dblclick for this tap would zoom or drill again
      return;
    }
    if (e.type === 'pointerup' && touches === 0) last = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  };
  host.addEventListener('pointerup', up, { capture: true });
  host.addEventListener('pointercancel', up, { capture: true });

  function end() {
    if (!q) return;
    const z = q;
    q = null;
    if (!z.moving) return;
    cancelAnimationFrame(frame);
    const zoom = map._limitZoom(z.zoom);
    if (map.options.zoomAnimation) map._animateZoom(z.center, zoom, true, map.options.zoomSnap);
    else map._resetView(z.center, zoom);
    map.fire('quickzoomend');
  }

  function clampZoom(z) { return Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z)); }

  // The browser may still fire a click and a dblclick for the second tap.
  function swallowClick() {
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
    host.addEventListener('click', eat, { capture: true, once: true });
    host.addEventListener('dblclick', eat, { capture: true, once: true });
    setTimeout(() => { host.removeEventListener('click', eat, { capture: true }); host.removeEventListener('dblclick', eat, { capture: true }); }, 400);
  }
}

// Run `fn(e)` for a map click only once it is clear no second tap is coming.
export function singleTap(map, fn, wait = TAP_GAP) {
  let timer = 0;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  map.on('click', (e) => { cancel(); timer = setTimeout(() => { timer = 0; fn(e); }, wait); });
  map.on('dblclick quickzoompending quickzoomstart zoomstart', cancel);
}
