// A tapped departure's route on the map (the card is js/transit-card.js): the path in the line's
// colour with a casing, small dots for its stops, a ring at the stop you tapped from and an end
// marker at the last stop. One trip at a time. It shows in the map key as a chip ("Bus 40 to ...")
// that takes it off, and Clear and a new spot take it off too.
//
// On top of the route: small chevrons showing the direction of travel (redrawn on every zoom, about
// every 100 px, kept off the stop dots), a gentle flow of dots along the part still ahead of the
// tapped stop, and an estimated bus (js/../lib/trip-position.js) that moves once a second. The bus is
// worked out from the stop times, not from GPS, and its tooltip says so.
//
// Colours come from CSS classes (css/style.css, ".trip-*") that read the theme's own tokens, so
// the light and dark looks both work; only a line's own colour is set here.
import { esc } from './dom.js';
import { t } from './i18n.js';
import { positionAt, spotOf, pathFrom, pathPlace, tripLine } from '../lib/trip-position.js';
import { arrowsAlong } from '../lib/trip-arrows.js';

const TICK_MS = 1000;
const ARROW_GAP = 100; // screen px between direction arrows

export function initTripMap({ map, fitClear, shrinkSheet, renderLegends }) {
  const layer = L.layerGroup().addTo(map);
  const arrows = L.layerGroup().addTo(map);
  let cur = null; // { name, icon, color, route, idx, pts, stopDots: [[lat, lon]], bus }
  let listener = () => {};
  let posListener = () => {};
  let timer = null;
  let seq = 0;

  // The chevrons: laid out in screen pixels from the line as drawn now, so they are redone on zoom.
  function drawArrows() {
    arrows.clearLayers();
    if (!cur || cur.pts.length < 2) return;
    const px = cur.pts.map((p) => { const q = map.latLngToLayerPoint(p); return [q.x, q.y]; });
    const dots = cur.route.stops.map((s) => { const q = map.latLngToLayerPoint([s.lat, s.lon]); return [q.x, q.y]; });
    const here = cur.idx >= 0 ? pathPlace(cur.route, cur.idx) : -1;
    const colour = cur.color;
    for (const a of arrowsAlong(px, { spacing: ARROW_GAP, avoid: dots, clear: 16 })) {
      const past = here >= 0 && a.at < here;
      L.marker(map.layerPointToLatLng([a.x, a.y]), {
        interactive: false, keyboard: false, zIndexOffset: -100,
        icon: L.divIcon({
          className: `trip-arrow${past ? ' trip-past' : ''}`, iconSize: [16, 16], iconAnchor: [8, 8],
          html: `<svg viewBox="-8 -8 16 16" style="transform:rotate(${a.angle.toFixed(1)}deg);--c:${colour}" aria-hidden="true"><path class="ta-case" d="M-2.5 -4.5 L2.5 0 L-2.5 4.5"/><path class="ta-line" d="M-2.5 -4.5 L2.5 0 L-2.5 4.5"/></svg>`,
        }),
      }).addTo(arrows);
    }
  }
  map.on('zoomend', drawArrows);

  // The estimated bus: a line badge with a small arrow around it that turns to the bearing.
  function placeBus(pos) {
    const spot = cur && spotOf(cur.route, pos);
    if (!spot) { if (cur?.bus) { layer.removeLayer(cur.bus); cur.bus = null; } return; }
    if (!cur.bus) {
      const style = `--c:${cur.color};--tc:${cur.textColor || '#fff'}`;
      cur.bus = L.marker(spot.latlng, {
        zIndexOffset: 2000, keyboard: false,
        icon: L.divIcon({ className: 'trip-bus', iconSize: [38, 38], iconAnchor: [19, 19],
          html: `<span class="tb-dir" style="${style}"></span><span class="tb-badge" style="${style}">${esc(cur.route.line || '')}</span>` }),
      }).bindTooltip(`<b>${esc(cur.name)}</b><br>${esc(t('trip.estimate'))}`, { direction: 'top', offset: [0, -16], className: 'trip-tip' }).addTo(layer);
    } else cur.bus.setLatLng(spot.latlng);
    const dir = cur.bus.getElement()?.querySelector('.tb-dir');
    if (dir) dir.style.transform = `rotate(${Math.round(spot.bearing)}deg)`;
  }
  function tick() {
    if (!cur || document.hidden) return;
    const pos = positionAt(cur.route, Date.now());
    placeBus(pos);
    posListener(pos);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  function clear() {
    const had = !!cur;
    layer.clearLayers();
    arrows.clearLayers();
    clearInterval(timer); timer = null;
    cur = null;
    seq++;
    if (had) renderLegends();
    listener();
  }

  // Draws `route` (from transit.js tripRoute); `idx` is the tapped stop's place in route.stops, or -1.
  function show({ route, idx, name, icon, clock }) {
    layer.clearLayers();
    clearInterval(timer);
    const pts = tripLine(route);
    cur = { name, icon, color: route.color || 'var(--accent)', textColor: route.textColor, route, idx, pts, bus: null };
    const my = ++seq;
    const own = route.color ? { color: route.color } : { className: 'trip-plain' };
    L.polyline(pts, { className: 'trip-casing', weight: 9, opacity: 0.9, interactive: false }).addTo(layer);
    L.polyline(pts, { ...own, weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(layer);

    const last = route.stops.length - 1;
    cur.clock = clock;
    // A popup reads the stop from the latest answer, so a refresh is shown without redrawing.
    const popup = (i, extra = '') => () => { const s = cur?.route.stops[i]; return s ? `<b>${esc(s.name)}</b><br>${esc(clock(s.time))}${extra}` : ''; };
    if (route.path.length > 1 || route.stops.length > 1) {
      // The flow of dots over the part still ahead of the tapped stop (hidden by CSS under reduced motion).
      L.polyline(idx >= 0 ? pathFrom(route, idx) : pts, { className: 'trip-flow', weight: 2, interactive: false, lineCap: 'round' }).addTo(layer);
    }
    route.stops.forEach((s, i) => {
      if (i === last) return;
      L.circleMarker([s.lat, s.lon], {
        ...own, radius: i === idx ? 6 : 4, weight: 2.5, fillOpacity: 1,
        className: `trip-stop${idx >= 0 && i < idx ? ' trip-past' : ''}${route.color ? '' : ' trip-plain'}`,
      }).bindPopup(popup(i), { closeButton: false }).addTo(layer);
    });
    if (idx >= 0 && idx < last) {
      const s = route.stops[idx];
      L.circleMarker([s.lat, s.lon], { className: 'trip-here-casing', radius: 12, weight: 7, fill: false, interactive: false }).addTo(layer);
      L.circleMarker([s.lat, s.lon], { ...own, className: `trip-here${route.color ? '' : ' trip-plain'}`, radius: 12, weight: 3.5, fill: false, interactive: false }).addTo(layer);
    }
    const end = route.stops[last];
    if (end) {
      L.marker([end.lat, end.lon], {
        zIndexOffset: 1500, keyboard: false, title: end.name,
        icon: L.divIcon({ className: 'trip-end', html: `<span style="--c:${route.color || 'var(--accent)'}"></span>`, iconSize: [24, 24], iconAnchor: [12, 12] }),
      }).bindPopup(popup(last, `<br><small>${esc(t('trip.last.stop'))}</small>`), { closeButton: false }).addTo(layer);
    }
    drawArrows();
    tick();
    timer = setInterval(tick, TICK_MS);
    renderLegends();
    // On a phone the sheet is lowered first, so the fit sees the map it will really have.
    const fit = () => { if (my === seq && cur && pts.length) fitClear(L.latLngBounds(pts).pad(0.08)); };
    if (shrinkSheet()) setTimeout(fit, 360); else fit();
  }

  return {
    show, clear,
    /** A newer answer for the trip on the map (same geometry, fresh times): the bus is placed from it at once. */
    update(route, idx) { if (!cur) return; cur.route = route; if (idx !== undefined) cur.idx = idx; tick(); },
    /** One listener, called each second with positionAt()'s answer while a trip is on the map (the card's status line). */
    onPosition(fn) { posListener = fn; },
    /** The map key's chip for the trip on the map, or null. */
    item: () => (cur ? { key: 'trip', icon: cur.icon, name: cur.name, c: cur.color } : null),
    /** One listener: runs whenever the trip leaves the map (so the card can close its panel). */
    onClear(fn) { listener = fn; },
  };
}
