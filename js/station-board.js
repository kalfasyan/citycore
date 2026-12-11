// Departure and arrival boards in the popups of train stations and bus stops, and the shortcut from
// a ride (on a board, or a moving vehicle on the map) to its whole route.
//
// boardHtml() is put into a popup by whoever builds it (js/data-layers.js for the station and bus
// stop places, js/vehicles-layer.js for its stations). When the popup opens, the board asks
// js/transit.js stationBoard() for the next departures; a tab switches to arrivals. A row with a
// trip id is a button: it draws that ride's route on the map with its estimated vehicle (js/trip-map.js).

import { TRANSIT, SOURCES } from './config.js';
import { esc } from './dom.js';
import { lang, t } from './i18n.js';
import { clock, departureTime, tripName } from './transit-card.js';
import { MODES, stationBoard, stopIndex, tripRoute } from './transit.js';

let trips = null; // js/trip-map.js, set by initStationBoard
let theMap = null;
let planner = null; // js/journeys.js, set by setTrainPlanner: opens "Train times"
/** Lets boards open "Train times" (a trip from or to a station, a train's details). */
export function setTrainPlanner(p) { planner = p; }
/** The function that opens "Train times", or null (no train providers). */
export const trainPlanner = () => planner;
const SHOWN = 8;

/** The board's frame, filled when its popup opens. `rail` for a train station. */
export function boardHtml({ lat, lon, name = '', rail = false }) {
  if (!TRANSIT.providers?.length) return '';
  return `<div class="sb" data-lat="${lat}" data-lon="${lon}" data-name="${esc(name)}" data-rail="${rail ? 1 : 0}">
    <div class="sb-tabs" role="tablist">
      <button type="button" role="tab" data-sb="dep" aria-selected="true">${esc(t('board.dep'))}</button>
      <button type="button" role="tab" data-sb="arr" aria-selected="false">${esc(t('board.arr'))}</button>
    </div>
    <div class="sb-body" role="tabpanel" aria-live="polite"><p class="muted">${esc(t('board.loading'))}</p></div>
    ${rail && TRANSIT.trains?.length ? `<p class="sb-plan"><button type="button" class="pill" data-plan="from">🚆 ${esc(t('board.from.here'))}</button><button type="button" class="pill" data-plan="to">🏁 ${esc(t('board.to.here'))}</button></p>` : ''}
  </div>`;
}

/** One row of a board. Pure (tested in test/station-board.test.js). */
export function boardRow(d, { arrivals = false, now = Date.now() } = {}) {
  const style = d.color ? ` style="background:${d.color};color:${d.textColor || '#fff'}"` : '';
  const late = d.cancelled ? `<small class="tx-late">${esc(t('transit.cancelled'))}</small>`
    : d.delay_min > 0 ? `<small class="tx-late">+${d.delay_min}′</small>` : '';
  const live = d.realtime ? `<i class="tx-live" title="${esc(t('transit.live'))}"></i>` : '';
  const place = arrivals ? (d.headsign ? t('board.from', { place: d.headsign }) : '') : (d.to || d.headsign);
  const cells = `<span class="tx-line"${style}>${MODES[d.mode] || MODES.other} ${esc(d.line)}</span>
    <span class="tx-head">${esc(place)}${d.track ? ` <small class="muted">· ${esc(t('transit.track', { n: d.track }))}</small>` : ''}</span>
    <span class="tx-time">${live}${esc(departureTime(d, now))}${late}</span>`;
  const label = t('board.show', { line: d.line });
  // A ride with a trip id draws its route; a Belgian train from iRail opens its details in "Train times".
  return `<li${d.cancelled ? ' class="tx-off"' : ''}>${d.tripId
    ? `<button type="button" class="tx-row sb-row" data-trip="${esc(d.tripId)}" data-mode="${esc(d.mode)}" data-line="${esc(d.line)}" data-to="${esc(d.to || (arrivals ? '' : d.headsign))}" data-at="${esc(d.scheduled)}" aria-label="${esc(label)}">${cells}</button>`
    : d.vehicle ? `<button type="button" class="tx-row sb-row" data-vehicle="${esc(d.vehicle)}" data-at="${esc(d.scheduled)}" aria-label="${esc(t('board.train', { line: d.line }))}">${cells}</button>`
      : `<div class="tx-row">${cells}</div>`}</li>`;
}

async function fill(sb, arrivals, popup) {
  const body = sb.querySelector('.sb-body');
  const my = String(Date.now() + Math.random());
  sb.dataset.req = my;
  for (const b of sb.querySelectorAll('[data-sb]')) b.setAttribute('aria-selected', String((b.dataset.sb === 'arr') === arrivals));
  body.innerHTML = `<p class="muted">${esc(t('board.loading'))}</p>`;
  const q = { lat: +sb.dataset.lat, lon: +sb.dataset.lon, rail: sb.dataset.rail === '1', arrivals };
  try {
    const ans = await stationBoard(q, { providers: q.rail ? TRANSIT.trains : TRANSIT.providers, lang, n: SHOWN });
    if (sb.dataset.req !== my) return;
    const src = SOURCES[ans.source]?.title;
    const foot = `<p class="sb-foot muted">${src ? esc(t('board.via', { source: src })) : ''}${ans.check ? ` · <a href="${esc(ans.check)}" target="_blank" rel="noopener">${esc(t('transit.raw'))} ↗</a>` : ''}</p>`;
    body.innerHTML = ans.rows.length
      ? `<ul class="tx-list sb-list">${ans.rows.map((d) => boardRow(d, { arrivals })).join('')}</ul>${ans.rows.some((d) => d.tripId) ? `<p class="sb-tip muted">${esc(t('board.tip'))}</p>` : ''}${foot}`
      : `<p class="muted">${esc(t(arrivals ? 'board.none.arr' : 'board.none'))}</p>${foot}`;
  } catch {
    if (sb.dataset.req !== my) return;
    body.innerHTML = `<p class="muted">${esc(t('board.failed'))}</p>`;
  }
  popup?.update();
}

/**
 * Draws one ride's route on the map with its estimated vehicle. `ride` = { tripId, mode, line, to,
 * at (ISO, the time at `here`) }; `here` ({ name, lat, lon }) is the stop it was picked from, or null.
 */
export async function showTrip(ride, here = null) {
  if (!trips || !ride.tripId) return false;
  try {
    const route = await tripRoute(ride.tripId, { lang });
    const idx = here ? stopIndex(route, here, ride.at) : -1;
    const dep = { mode: ride.mode, line: ride.line || route.line, to: ride.to || route.stops[route.stops.length - 1]?.name || '', headsign: route.headsign, tripId: ride.tripId };
    theMap?.closePopup();
    trips.show({ route, idx, dep, name: tripName(dep), icon: MODES[dep.mode] || MODES.other, clock });
    return true;
  } catch {
    return false;
  }
}

/** Wires the boards in every popup of `map`. `trips` is js/trip-map.js's instance. */
export function initStationBoard({ map, trips: tm }) {
  trips = tm;
  theMap = map;
  const popups = new WeakMap(); // board element -> its popup, to resize it when filled
  map.on('popupopen', (e) => {
    const el = e.popup.getElement();
    if (!el) return;
    // Leaflet stops clicks at the popup, so the listener goes on the popup itself (once per popup).
    if (!el.dataset.sbWired) { el.dataset.sbWired = '1'; el.addEventListener('click', onClick); }
    const sb = el.querySelector('.sb');
    if (!sb || sb.dataset.req) return;
    // A popup built by a function is built again on every update(), which would wipe the board. So
    // while it is open its content is the board as built now, and the function comes back on close.
    const fn = e.popup.getContent();
    if (typeof fn === 'function') {
      const box = document.createElement('div');
      box.append(...el.querySelector('.leaflet-popup-content').childNodes);
      e.popup._sbBuild = fn;
      e.popup.setContent(box);
    }
    popups.set(sb, e.popup);
    fill(sb, false, e.popup);
  });
  map.on('popupclose', (e) => {
    if (e.popup._sbBuild) { e.popup.setContent(e.popup._sbBuild); e.popup._sbBuild = null; }
  });
  async function onClick(e) {
    // Handled here, so not a tap on the map: Leaflet 1.9 tells popup clicks from map taps by walking up
    // from the target, and showing a trip closes the popup (detaching the target) before it looks.
    if (e.target.closest('[data-sb], [data-trip], [data-vehicle], [data-plan]')) e.stopPropagation();
    const plan = e.target.closest('[data-plan]');
    const veh = e.target.closest('[data-vehicle]');
    if ((plan || veh) && planner) {
      const sb = (plan || veh).closest('.sb');
      const here = { name: sb.dataset.name, lat: +sb.dataset.lat, lon: +sb.dataset.lon };
      if (veh) planner({ train: veh.dataset.vehicle, when: Date.parse(veh.dataset.at) || Date.now() });
      else planner(plan.dataset.plan === 'from' ? { from: here } : { to: here });
      return;
    }
    const tab = e.target.closest('[data-sb]');
    if (tab) {
      const sb = tab.closest('.sb');
      fill(sb, tab.dataset.sb === 'arr', popups.get(sb));
      return;
    }
    const row = e.target.closest('[data-trip]');
    if (!row) return;
    const sb = row.closest('.sb');
    const here = sb ? { name: sb.dataset.name, lat: +sb.dataset.lat, lon: +sb.dataset.lon } : null;
    row.disabled = true;
    row.classList.add('sb-wait');
    const ok = await showTrip({ tripId: row.dataset.trip, mode: row.dataset.mode, line: row.dataset.line, to: row.dataset.to, at: row.dataset.at }, here);
    row.disabled = false;
    row.classList.remove('sb-wait');
    if (!ok) row.insertAdjacentHTML('afterend', `<small class="tx-late sb-err">${esc(t('trip.failed'))}</small>`);
  }
}
