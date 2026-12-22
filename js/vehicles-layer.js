// "Buses and trains, moving" (overlay kind 'vehicles'): every bus, tram and train in view, gliding
// along its route, and the train stations with their departure boards.
//
// Transitous answers which rides cross the area on screen in the next few minutes (js/transit.js
// vehicleSegments); lib/vehicles.js works out where each one is, once a second, from its stop times.
// The markers move by a CSS transition between those seconds (css/style.css, ".veh"). Asked again at
// most once a minute (FETCH_MS), after the map moves, and never while the tab is hidden, to keep to
// Transitous's "light use". A tap on a vehicle says where it is heading and offers its whole route.

import { PLACES } from './config.js';
import { esc } from './dom.js';
import { lang, t, tn } from './i18n.js';
import { placesReady } from './data-layers.js';
import { boardHtml, showTrip, trainPlanner } from './station-board.js';
import { TRANSIT } from './config.js';
import { clock } from './transit-card.js';
import { irailVehicleId, MODES, vehicleSegments } from './transit.js';
import { tripsFromSegments, vehiclesAt } from '../lib/vehicles.js';

const TICK_MS = 1000;
const FETCH_MS = 60e3;
const AHEAD_MS = 4 * 60e3; // the window asked for: from a minute ago to this far ahead
const MOVE_WAIT_MS = 1200;
const STATION_ZOOM = 12; // stations are drawn from this zoom

/** The layer for overlay `cfg`; it starts asking and moving when added to the map and stops when removed. */
export function vehiclesLayer(cfg, { L, map }) {
  const group = L.layerGroup();
  const vehLayer = L.layerGroup().addTo(group);
  const stationLayer = L.layerGroup().addTo(group);
  const markers = new Map(); // tripId -> marker
  let trips = new Map();
  let fetchedAt = 0;
  let fetchSeq = 0;
  let tick = null;
  let refetch = null;
  let wait = null;
  let on = false;

  const status = (text) => {
    const el = document.querySelector(`[data-layer="${cfg.id}"] .status`);
    if (el) el.textContent = text;
  };

  async function load() {
    if (!on || document.hidden) return;
    const my = ++fetchSeq;
    const b = map.getBounds().pad(0.15);
    const now = Date.now();
    const minute = Math.floor(now / 60e3) * 60e3; // the same request within a minute, so the fetch cache can answer
    try {
      const { segments } = await vehicleSegments({
        box: [[b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]], zoom: map.getZoom(),
        from: minute - 60e3, to: minute + AHEAD_MS, lang,
      });
      if (my !== fetchSeq || !on) return;
      const z = Math.round(map.getZoom());
      trips = tripsFromSegments(segments, z >= 11 ? 5 : z >= 8 ? 4 : 3);
      fetchedAt = Date.now();
      move();
    } catch {
      if (my === fetchSeq && on) status(t('veh.failed'));
    }
  }

  function badge(v) {
    const style = v.color ? `--c:${v.color}` : '';
    return `<span class="veh-dir" style="${style}"></span><span class="veh-badge veh-${esc(v.mode)}" style="${style}"><span class="veh-emo" aria-hidden="true">${MODES[v.mode] || MODES.other}</span>${v.line ? `<b>${esc(v.line)}</b>` : ''}${v.realtime ? '<i class="veh-live"></i>' : ''}</span>`;
  }

  function popup(v) {
    const mode = t(`trip.mode.${MODES[v.mode] ? v.mode : 'other'}`);
    const where = v.state === 'moving'
      ? t('veh.next', { stop: v.next.name, time: clock(new Date(v.at).toISOString()) })
      : t('veh.at', { stop: v.next.name, time: clock(new Date(v.at).toISOString()) });
    // A Belgian train: its details (every stop, live delays, carriages) in "Train times".
    const info = v.mode === 'rail' && TRANSIT.trains?.includes('irail') && trainPlanner() ? irailVehicleId(v.line) : '';
    const late = !v.realtime || v.delay_min === null ? t('veh.plan')
      : v.delay_min > 0 ? t('veh.late', { n: v.delay_min }) : v.delay_min < 0 ? t('veh.early', { n: -v.delay_min }) : t('veh.ontime');
    return `<div class="veh-pop"><p><b>${MODES[v.mode] || MODES.other} ${esc(mode)} ${esc(v.line)}</b></p>
      <p>${esc(where)}</p><p class="${v.realtime && v.delay_min > 0 ? 'tx-late' : 'muted'}">${esc(late)}</p>
      <p class="muted veh-est">${esc(t('veh.estimate'))}</p>
      <p><button type="button" class="pill" data-veh-route="${esc(v.tripId)}" data-mode="${esc(v.mode)}" data-line="${esc(v.line)}">🗺️ ${esc(t('veh.route'))}</button>${info ? ` <button type="button" class="pill" data-veh-info="${esc(info)}">ℹ️ ${esc(t('trains.info'))}</button>` : ''}</p></div>`;
  }

  // Puts every vehicle where it is now: new ones appear, moved ones glide, gone ones leave.
  function move() {
    if (!on) return;
    if (document.hidden) return;
    const now = Date.now();
    const list = vehiclesAt(trips, now);
    const seen = new Set();
    for (const v of list) {
      seen.add(v.tripId);
      let m = markers.get(v.tripId);
      if (!m) {
        m = L.marker(v.latlng, {
          keyboard: false, zIndexOffset: v.mode === 'rail' ? 1200 : 1000, title: `${t(`trip.mode.${MODES[v.mode] ? v.mode : 'other'}`)} ${v.line}`,
          icon: L.divIcon({ className: `veh veh-m-${v.mode}`, iconSize: [34, 34], iconAnchor: [17, 17], html: badge(v) }),
        }).addTo(vehLayer);
        m.bindPopup(() => popup(m._veh), { closeButton: false, className: 'veh-popup' });
        markers.set(v.tripId, m);
      } else m.setLatLng(v.latlng);
      m._veh = v;
      const el = m.getElement();
      if (el) {
        const dir = el.querySelector('.veh-dir');
        if (dir) dir.style.transform = `rotate(${Math.round(v.bearing)}deg)`;
        el.classList.toggle('veh-stopped', v.state === 'stopped');
      }
    }
    for (const [id, m] of markers) if (!seen.has(id)) { vehLayer.removeLayer(m); markers.delete(id); }
    status(list.length ? t('veh.count', { n: list.length }) : t('veh.none'));
    if (now - fetchedAt > FETCH_MS) load();
  }

  // The train and metro stations in view, each with its board. Markers are kept across moves (only the
  // ones that come into or leave the view change), so a station's open popup survives a pan.
  const stationMarkers = new Map(); // key -> marker
  const STATION_KINDS = [{ id: 'station', rail: true, emoji: '🚉' }, { id: 'metro', rail: false, emoji: '🚇' }];
  async function drawStations() {
    const places = await placesReady();
    if (!on) return;
    const near = map.getZoom() >= STATION_ZOOM;
    const b = map.getBounds().pad(0.2);
    const want = new Set();
    for (const { id, rail, emoji } of STATION_KINDS) {
      const kind = PLACES.find((p) => p.id === id);
      for (const pt of (near && places?.[id]) || []) {
        if (!b.contains([pt.lat, pt.lon])) continue;
        const key = pt.osm || `${pt.lat},${pt.lon}`;
        want.add(key);
        if (stationMarkers.has(key)) continue;
        const name = pt.name || tn(kind?.name || 'Train stations');
        stationMarkers.set(key, L.marker([pt.lat, pt.lon], {
          zIndexOffset: 1500, title: name,
          icon: L.divIcon({ className: 'veh-station', iconSize: [28, 28], iconAnchor: [14, 14], html: `<span aria-hidden="true">${emoji}</span>` }),
        }).bindPopup(() => `<b>${esc(name)}</b>${boardHtml({ lat: pt.lat, lon: pt.lon, name, rail })}`, { className: 'sb-popup' }).addTo(stationLayer));
      }
    }
    for (const [key, m] of stationMarkers) {
      if (want.has(key) || m.isPopupOpen()) continue;
      stationLayer.removeLayer(m);
      stationMarkers.delete(key);
    }
  }

  const onMove = () => { clearTimeout(wait); wait = setTimeout(() => { load(); drawStations(); }, MOVE_WAIT_MS); };
  const onZoomStart = () => map.getContainer().classList.add('veh-zooming');
  const onZoomEnd = () => setTimeout(() => map.getContainer().classList.remove('veh-zooming'), 50);
  const onVisible = () => { if (!document.hidden && on) { move(); if (Date.now() - fetchedAt > FETCH_MS) load(); } };
  // "Show its route" in a vehicle's popup.
  const onPopupClick = (e) => {
    const info = e.target.closest('[data-veh-info]');
    if (info) { e.stopPropagation(); trainPlanner()?.({ train: info.dataset.vehInfo }); return; }
    const b = e.target.closest('[data-veh-route]');
    if (!b) return;
    e.stopPropagation(); // not a tap on the map (see js/station-board.js onClick)
    b.disabled = true;
    showTrip({ tripId: b.dataset.vehRoute, mode: b.dataset.mode, line: b.dataset.line }).then((ok) => {
      b.disabled = false;
      if (!ok) b.insertAdjacentHTML('afterend', `<br><small class="tx-late">${esc(t('trip.failed'))}</small>`);
    });
  };
  const onPopupOpen = (e) => {
    const el = e.popup.getElement();
    if (el && !el.dataset.vehWired) { el.dataset.vehWired = '1'; el.addEventListener('click', onPopupClick); }
  };

  group.on('add', () => {
    on = true;
    map.on('moveend', onMove);
    map.on('zoomstart', onZoomStart);
    map.on('zoomend', onZoomEnd);
    map.on('popupopen', onPopupOpen);
    document.addEventListener('visibilitychange', onVisible);
    status(t('veh.loading'));
    load();
    drawStations();
    tick = setInterval(move, TICK_MS);
    refetch = setInterval(() => load(), FETCH_MS);
  });
  group.on('remove', () => {
    on = false;
    fetchSeq++;
    clearInterval(tick); clearInterval(refetch); clearTimeout(wait);
    map.off('moveend', onMove);
    map.off('zoomstart', onZoomStart);
    map.off('zoomend', onZoomEnd);
    map.off('popupopen', onPopupOpen);
    document.removeEventListener('visibilitychange', onVisible);
    vehLayer.clearLayers(); stationLayer.clearLayers(); markers.clear(); stationMarkers.clear();
    trips = new Map();
  });
  group._status = t('veh.loading');
  group.options = { attribution: '<a href="https://transitous.org/sources/" target="_blank" rel="noopener">Transitous</a>' };
  return group;
}
