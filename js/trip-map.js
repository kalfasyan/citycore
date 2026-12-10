// A tapped departure's route on the map (the card is js/transit-card.js): the path in the line's
// colour with a casing, small dots for its stops, a ring at the stop you tapped from and an end
// marker at the last stop. One trip at a time. It shows in the map key as a chip ("Bus 40 to ...")
// that takes it off, and Clear and a new spot take it off too.
//
// Colours come from CSS classes (css/style.css, ".trip-*") that read the theme's own tokens, so
// the light and dark looks both work; only a line's own colour is set here.
import { esc } from './dom.js';
import { t } from './i18n.js';

export function initTripMap({ map, fitClear, shrinkSheet, renderLegends }) {
  const layer = L.layerGroup().addTo(map);
  let cur = null; // { name, icon, color }
  let listener = () => {};
  let seq = 0;

  function clear() {
    const had = !!cur;
    layer.clearLayers();
    cur = null;
    seq++;
    if (had) renderLegends();
    listener();
  }

  // Draws `route` (from transit.js tripRoute); `idx` is the tapped stop's place in route.stops, or -1.
  function show({ route, idx, name, icon, clock }) {
    layer.clearLayers();
    cur = { name, icon, color: route.color || 'var(--accent)' };
    const my = ++seq;
    const pts = route.path.length > 1 ? route.path : route.stops.map((s) => [s.lat, s.lon]);
    const own = route.color ? { color: route.color } : { className: 'trip-plain' };
    L.polyline(pts, { className: 'trip-casing', weight: 9, opacity: 0.9, interactive: false }).addTo(layer);
    L.polyline(pts, { ...own, weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(layer);

    const last = route.stops.length - 1;
    const popup = (s, extra = '') => `<b>${esc(s.name)}</b><br>${esc(clock(s.time))}${extra}`;
    route.stops.forEach((s, i) => {
      if (i === last) return;
      L.circleMarker([s.lat, s.lon], {
        ...own, radius: i === idx ? 6 : 4, weight: 2.5, fillOpacity: 1,
        className: `trip-stop${idx >= 0 && i < idx ? ' trip-past' : ''}${route.color ? '' : ' trip-plain'}`,
      }).bindPopup(popup(s), { closeButton: false }).addTo(layer);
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
      }).bindPopup(popup(end, `<br><small>${esc(t('trip.last.stop'))}</small>`), { closeButton: false }).addTo(layer);
    }
    renderLegends();
    // On a phone the sheet is lowered first, so the fit sees the map it will really have.
    const fit = () => { if (my === seq && cur && pts.length) fitClear(L.latLngBounds(pts).pad(0.08)); };
    if (shrinkSheet()) setTimeout(fit, 360); else fit();
  }

  return {
    show, clear,
    /** The map key's chip for the trip on the map, or null. */
    item: () => (cur ? { key: 'trip', icon: cur.icon, name: cur.name, c: cur.color } : null),
    /** One listener: runs whenever the trip leaves the map (so the card can close its panel). */
    onClear(fn) { listener = fn; },
  };
}
