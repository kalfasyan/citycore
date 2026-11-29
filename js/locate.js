// "Where am I?": a my-location button like the one on Google Maps.
//
// Tap it once and the browser is asked for the visitor's position; a blue dot with a pale circle
// for its accuracy appears and the map follows it as they walk. Drag the map and following stops
// (the button turns hollow); tap again to jump back and follow. Nothing is asked until the first
// tap, the position never leaves the browser, and watching pauses while the tab is hidden.
import { CITY } from './config.js';
const L = window.L;

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" class="lc-core"/><circle cx="12" cy="12" r="7.5" class="lc-ring"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3" class="lc-ticks"/></svg>';
const LABEL = {
  off: 'Show my location',
  locating: 'Finding your location…',
  follow: 'Following your location',
  shown: 'Centre the map on my location',
  denied: 'Location is blocked for this site',
};

/**
 * ctx: {
 *   focus(lat, lon, zoom, {fly}) centre a point in the part of the map no panel covers,
 *   drill(lat, lon)              read the core sample at a point,
 *   toast(msg, ms)               a short message,
 *   inArea({lat, lon})           whether the map can show this point,
 *   position()                   'bottomleft' or 'bottomright', where the button goes,
 * }
 * Returns { fix(), saw(coords) }: the last known position, and a way for other parts of the page
 * (the "near me" search) to hand over a position they were given, so the dot appears there too.
 */
export function initLocate(map, ctx) {
  let mode = 'off';
  let watch = null;
  let last = null; // {lat, lon, accuracy, heading, time}
  let firstFix = false;
  let quietStart = false; // started by the search, not by the button: do not move the map

  const pane = map.createPane('locate');
  pane.style.zIndex = 590; // over the data layers and routes, under markers (600) and popups
  const accuracy = L.circle([0, 0], { pane: 'locate', radius: 1, interactive: false, className: 'lc-acc' });
  const dot = L.marker([0, 0], {
    pane: 'locate', keyboard: false, title: 'You are here', zIndexOffset: -100,
    icon: L.divIcon({ className: 'lc-dot', html: '<i class="lc-cone"></i><i class="lc-pulse"></i><b></b>', iconSize: [22, 22], iconAnchor: [11, 11] }),
  });
  dot.bindPopup(() => {
    const acc = last ? Math.round(last.accuracy) : null;
    return `<b>You are here</b><br><small>${acc != null ? `Accurate to about ${acc < 1000 ? `${acc} m` : `${(acc / 1000).toFixed(1)} km`}` : ''}</small>` +
      '<br><button type="button" class="pill lc-drill" data-lc-drill="1"><span aria-hidden="true">⛏️</span> Drill here</button>';
  }, { className: 'lc-pop' });
  map.on('popupopen', (e) => {
    if (e.popup._source !== dot) return;
    e.popup.getElement()?.querySelector('[data-lc-drill]')?.addEventListener('click', () => {
      map.closePopup();
      if (last) ctx.drill(last.lat, last.lon);
    });
  });

  const Control = L.Control.extend({
    onAdd() {
      const b = L.DomUtil.create('button', 'lc-btn');
      b.type = 'button';
      b.innerHTML = ICON;
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, 'click', (e) => { L.DomEvent.preventDefault(e); tap(); });
      return b;
    },
  });
  const control = new Control({ position: ctx.position() });
  control.addTo(map);
  const btn = control.getContainer();
  const setMode = (m) => {
    mode = m;
    btn.dataset.state = m;
    btn.setAttribute('aria-label', LABEL[m]);
    btn.title = LABEL[m];
    btn.setAttribute('aria-pressed', String(m === 'follow'));
  };
  setMode('off');
  // Phones keep the button on the right, by the thumb; wide screens next to the zoom buttons.
  matchMedia('(max-width: 760px)').addEventListener('change', () => control.setPosition(ctx.position()));

  function tap() {
    if (mode === 'locating') return;
    if (!navigator.geolocation || !window.isSecureContext) {
      ctx.toast('📍 This browser cannot share your location with the page.', 4000);
      return;
    }
    if (last && watch != null) {
      firstFix = true;
      setMode('follow');
      return centre(true);
    }
    start(false);
  }

  function start(quiet) {
    if (watch != null) navigator.geolocation.clearWatch(watch);
    quietStart = quiet;
    firstFix = !quiet;
    if (!quiet) setMode('locating');
    watch = navigator.geolocation.watchPosition(onFix, onError, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }

  function stop() {
    if (watch != null) navigator.geolocation.clearWatch(watch);
    watch = null;
  }

  function onFix(p) {
    const c = p.coords;
    last = { lat: c.latitude, lon: c.longitude, accuracy: c.accuracy || 0, heading: c.heading, speed: c.speed, time: Date.now() };
    draw();
    if (quietStart) { quietStart = false; setMode('shown'); return; }
    if (mode === 'locating') {
      if (!ctx.inArea(last)) {
        setMode('shown');
        ctx.toast(`📍 You seem to be outside the ${CITY.name} area this map covers.`, 4500);
        return;
      }
      setMode('follow');
    }
    if (mode === 'follow') centre(firstFix);
    firstFix = false;
  }

  function onError(e) {
    if (e.code === 1) {
      stop();
      setMode('denied');
      ctx.toast('📍 Location is blocked for this site. Allow it in your browser’s site settings, then tap the button again.', 6000);
      return;
    }
    // Timeouts and "position unavailable" are often passing (indoors, GPS warming up): keep
    // watching if we already had a position, otherwise give up and say so.
    if (last) return;
    stop();
    setMode('off');
    ctx.toast(e.code === 3 ? '📍 Finding your location is taking too long. Try again outside or near a window.' : '📍 Your device could not tell where you are right now.', 5000);
  }

  function draw() {
    const ll = [last.lat, last.lon];
    accuracy.setLatLng(ll).setRadius(Math.max(last.accuracy, 3));
    dot.setLatLng(ll);
    if (!map.hasLayer(dot)) { accuracy.addTo(map); dot.addTo(map); }
    // A cone for the direction of travel, when the device knows it (only while moving).
    const el = dot.getElement();
    if (el) {
      const moving = Number.isFinite(last.heading) && (last.speed ?? 1) > 0.5;
      el.classList.toggle('lc-moving', moving);
      if (moving) el.style.setProperty('--heading', `${last.heading}deg`);
      el.classList.toggle('lc-rough', last.accuracy > 150);
    }
  }

  function centre(fly) {
    if (!last || !ctx.inArea(last)) return;
    // Zoom in to street level the first time, and keep the visitor's own zoom after that.
    const z = fly ? Math.max(map.getZoom(), last.accuracy > 500 ? 14 : 16) : map.getZoom();
    ctx.focus(last.lat, last.lon, z, { fly });
  }

  // Dragging the map means the visitor wants to look elsewhere: stop following, keep the dot.
  map.on('dragstart', () => { if (mode === 'follow') setMode('shown'); });

  // Do not keep the GPS busy while the page is in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (watch != null) { stop(); watch = 'paused'; } }
    else if (watch === 'paused') {
      watch = null;
      start(true);
      if (mode === 'follow') quietStart = false; // keep following after coming back
    }
  });

  return {
    fix: () => last,
    // A position the "near me" search got: show the dot, keep it updated, but do not move the map.
    saw(coords) {
      last = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy || 0, heading: null, time: Date.now() };
      draw();
      if (watch == null && mode !== 'denied') start(true);
      if (mode === 'off') setMode('shown');
    },
  };
}
