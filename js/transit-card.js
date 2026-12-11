// The "Public transport" card: the next departures from the stops near the spot (js/transit.js finds
// them). departureTime and departureRow are pure, so they are tested in Node (test/transit-card.test.js).
import { CITY, SOURCES, TRANSIT } from './config.js';
import { esc } from './dom.js';
import { t, lang } from './i18n.js';
import { metres } from './card-format.js';
import { nearbyDepartures, tripRoute, stopIndex, MODES, PROVIDERS } from './transit.js';
import { positionAt, delayMinutes, stopsAway } from '../lib/trip-position.js';

export function departureTime(d, now = Date.now()) {
  const when = Date.parse(d.expected || d.scheduled);
  const mins = Math.round((when - now) / 60e3);
  if (mins <= 0) return t('transit.now');
  if (mins < 60) return t('transit.in', { n: mins });
  return new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: CITY.timezone }).format(when);
}
/** A clock time such as 09:12 in the city's time zone, or '' when there is none. */
export function clock(iso) {
  const when = Date.parse(iso);
  return Number.isFinite(when) ? new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: CITY.timezone }).format(when) : '';
}
/** "Bus 40 to the hospital": what the map key calls a drawn trip. */
export function tripName(d) {
  const mode = t(`trip.mode.${MODES[d.mode] ? d.mode : 'other'}`);
  const to = d.to || d.headsign;
  return to ? t('trip.chip', { mode, line: d.line, to }) : t('trip.chip.short', { mode, line: d.line });
}
/** One departure. With a `tripId` the row is a button that opens that trip's route; `id` names its panel. */
export function departureRow(d, id = '') {
  const style = d.color ? ` style="background:${d.color};color:${d.textColor || '#fff'}"` : '';
  const late = d.cancelled ? `<small class="tx-late">${esc(t('transit.cancelled'))}</small>`
    : d.delay_min > 0 ? `<small class="tx-late">+${d.delay_min}′</small>` : '';
  const live = d.realtime ? `<i class="tx-live" title="${esc(t('transit.live'))}"></i>` : '';
  const cells = `<span class="tx-line"${style}>${MODES[d.mode] || MODES.other} ${esc(d.line)}</span>
    <span class="tx-head">${esc(d.headsign)}${d.track ? ` <small class="muted">· ${esc(t('transit.track', { n: d.track }))}</small>` : ''}</span>
    <span class="tx-time">${live}${esc(departureTime(d))}${late}</span>`;
  const to = d.to || d.headsign;
  const label = to ? t('trip.show', { line: d.line, to }) : t('trip.show.short', { line: d.line });
  const row = d.tripId && id
    ? `<button type="button" class="tx-row tx-go" data-trip="${esc(d.tripId)}" aria-expanded="false" aria-controls="${esc(id)}" aria-label="${esc(label)}">${cells}<i class="tx-chev" aria-hidden="true"></i></button>
      <div class="tx-trip" id="${esc(id)}" hidden></div>`
    : `<div class="tx-row">${cells}</div>`;
  return `<li${d.cancelled ? ' class="tx-off"' : ''}>${row}</li>`;
}

/** What the bus is doing now, as parts to put into words: { main: [key, vars], delay: [key, vars], away: [key, vars] | null }.
 *  `pos` is positionAt() of the route; `idx` the tapped stop (or -1). Pure, so tests read the parts. */
export function tripStatus(route, pos, idx) {
  if (!pos) return null;
  const name = (i) => route.stops[i]?.name || '';
  let main;
  if (pos.state === 'between') main = ['trip.now.between', { from: name(pos.from), to: name(pos.to) }];
  else if (pos.state === 'at') main = ['trip.now.at', { stop: name(pos.stopIndex) }];
  else if (pos.state === 'before') main = ['trip.now.before', { stop: name(pos.stopIndex) }];
  else main = ['trip.now.done', {}];
  let delay = null;
  if (pos.state !== 'done') {
    const m = route.realtime ? delayMinutes(route, pos) : null;
    delay = m === null ? ['trip.delay.none', {}] : m > 0 ? ['trip.delay.late', { n: m }] : m < 0 ? ['trip.delay.early', { n: -m }] : ['trip.delay.ontime', {}];
  }
  const n = stopsAway(route, pos, idx);
  const away = n > 0 ? [n === 1 ? 'trip.away.one' : 'trip.away', { n }] : null;
  return { main, delay, away };
}
/** The status as one line: "Now between A and B · 2 min late · 3 stops from you". */
export function statusText(st) {
  return st ? [st.main, st.delay, st.away].filter(Boolean).map(([k, v]) => t(k, v)).join(' · ') : '';
}
// The line about where the bus is, and why it is only a guess. Empty when the stops have no times.
function statusBlock(route, idx, now) {
  const st = tripStatus(route, positionAt(route, now), idx);
  return st ? `<p class="tx-now" role="status">${esc(statusText(st))}</p><p class="muted tx-est">${esc(t('trip.estimate'))}</p>` : '';
}

const SHOWN = 7; // stops listed before "and N more"
/** The panel under an opened departure: where it goes, and its next stops (the ones after `idx`). Pure. */
export function tripPanel(route, dep, idx, now = Date.now()) {
  const to = dep.to || route.stops[route.stops.length - 1]?.name || '';
  const sameAs = (a) => a && (a.toLowerCase() === (dep.headsign || '').toLowerCase());
  const towards = to && !sameAs(to) ? `<p class="tx-towards">${esc(t('trip.towards', { to }))}</p>` : '';
  const longName = dep.longName || route.longName;
  const adds = longName && ![dep.headsign, to, dep.line].some((x) => x && x.toLowerCase() === longName.toLowerCase());
  const long = adds ? `<p class="muted tx-long">${esc(longName)}</p>` : '';
  const rest = idx >= 0 ? route.stops.slice(idx + 1) : route.stops;
  const lastStop = route.stops[route.stops.length - 1];
  const more = rest.length - SHOWN; // stops left after the list
  const listed = more > 1 ? rest.slice(0, SHOWN) : rest; // a single stop left is listed, not counted
  const item = (s) => `<li${s.cancelled ? ' class="tx-off"' : ''}><span>${esc(s.name)}${s.cancelled ? ` <small class="tx-late">${esc(t('transit.cancelled'))}</small>` : ''}</span><time datetime="${esc(s.time || '')}">${esc(clock(s.time))}</time></li>`;
  let body;
  if (!rest.length) body = `<p class="muted">${esc(t('trip.last'))}</p>`;
  else {
    body = `<p class="tx-next-t">${esc(t(idx >= 0 ? 'trip.next' : 'trip.all'))}</p><ol class="tx-next">${listed.map(item).join('')}</ol>`;
    if (more > 1) body += `<p class="muted tx-more">${esc(t('trip.more', { n: more, to: lastStop?.name || to }))}</p>`;
  }
  return `${towards}${long}${statusBlock(route, idx, now)}${body}<p class="tx-hide-row"><button type="button" class="pill tx-hide">${esc(t('trip.hide'))}</button></p>`;
}
/** Fills a new Nearby card with the next departures from the stops near the spot. `card` is the core
 *  panel's card maker (js/core-panel.js); `alive()` says whether the visitor is still on this spot. `trips`
 *  (js/trip-map.js) draws a tapped departure's route on the map; one trip is open at a time. */
export function showDepartures({ card, lat, lon, alive, trips }) {
  const r = TRANSIT.radius;
  const c = card('nearby', 'transit', t('transit.title'), PROVIDERS[TRANSIT.providers[0]]?.source);
  let n = 0;
  nearbyDepartures({ lat, lon }, { ...TRANSIT, lang }).then((ans) => {
    if (!alive()) return;
    const check = ans.check ? `<p class="check">🔍 ${esc(t('transit.check'))} <a href="${esc(ans.check)}" target="_blank" rel="noopener">${esc(t('transit.raw'))} ↗</a></p>` : '';
    const src = SOURCES[ans.source];
    const via = ans.provider !== TRANSIT.providers[0] && src ? `<p class="explain">${esc(t('transit.via', { source: src.title }))}</p>` : '';
    if (!ans.stops.length) return c.set(`<p class="muted">${esc(t('transit.none', { m: r }))}</p>${check}`);
    // Each row keeps its departure and stop here, so a tap needs no lookup in the page.
    const rows = new Map();
    c.set(ans.stops.map((s) => `<div class="tx-stop"><p><b>🚏 ${esc(s.name)}</b> <small class="muted">· ${metres(s.distance_m)}</small></p>
      ${s.departures.length ? `<ul class="tx-list">${s.departures.map((d) => {
        const id = `tx-trip-${++n}`;
        rows.set(id, { dep: d, stop: s });
        return departureRow(d, id);
      }).join('')}</ul>` : `<p class="muted">${esc(t('transit.quiet'))}</p>`}</div>`).join('')
      + `<p class="explain">${esc(t('transit.explain'))}</p>${via}${check}`);
    if (trips && c.el) wireTrips(c.el, rows, trips, alive);
  }).catch(() => alive() && c.fail(t('transit.failed')));
}

// Taps on the departures: open one trip's panel and draw its route; tap again (or another) to close.
// While a trip is open its stop times are read again every minute (REFRESH_MS) for at most 15
// minutes, and not while the tab is hidden, to keep to Transitous's "light use".
const REFRESH_MS = 60e3;
const REFRESH_LIMIT = 15 * 60e3;
function wireTrips(el, rows, trips, alive) {
  let open = null; // { id, seq }
  let seq = 0;
  let live = null; // { dep, stop, route, idx, since, last, timer } for the open trip
  const panel = (id) => el.querySelector(`#${id}`);
  const stopRefresh = () => { if (live?.timer) clearInterval(live.timer); live = null; };
  // The line "Now between A and B" follows the estimated position, which trip-map.js works out once a second.
  trips.onPosition((pos) => {
    const line = open && live && panel(open.id)?.querySelector('.tx-now');
    if (!line) return;
    const text = statusText(tripStatus(live.route, pos, live.idx));
    if (line.textContent !== text) line.textContent = text;
  });
  async function refresh(my) {
    const cur = live;
    if (!cur || my !== seq || document.hidden) return;
    if (Date.now() - cur.since > REFRESH_LIMIT) { clearInterval(cur.timer); cur.timer = null; return; } // the panel stays, the times are no longer renewed
    cur.last = Date.now();
    try {
      const route = await tripRoute(cur.dep.tripId, { fresh: true, lang });
      if (my !== seq || live !== cur || !alive()) return;
      cur.route = route;
      cur.idx = stopIndex(route, cur.stop, cur.dep.scheduled);
      const p = panel(open.id);
      const hadFocus = p.contains(document.activeElement);
      p.innerHTML = tripPanel(route, cur.dep, cur.idx);
      if (hadFocus) p.querySelector('.tx-hide')?.focus();
      trips.update(route, cur.idx);
    } catch { /* keep what is shown; the next minute tries again */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && live?.timer && open && Date.now() - live.last >= REFRESH_MS) refresh(open.seq);
  });
  const shut = () => {
    stopRefresh();
    if (!open) return;
    const b = el.querySelector(`[aria-controls="${open.id}"]`);
    b?.setAttribute('aria-expanded', 'false');
    b?.closest('li')?.classList.remove('tx-open');
    const p = panel(open.id);
    if (p) { p.hidden = true; p.innerHTML = ''; }
    open = null;
    seq++;
  };
  trips.onClear(shut); // the chip in the map key, Clear, or another spot closes the panel too
  el.addEventListener('click', async (e) => {
    if (e.target.closest('.tx-hide')) {
      const b = e.target.closest('li')?.querySelector('.tx-go');
      shut(); trips.clear();
      b?.focus();
      return;
    }
    const b = e.target.closest('.tx-go');
    if (!b) return;
    const id = b.getAttribute('aria-controls');
    const again = open?.id === id;
    shut(); trips.clear();
    if (again) return;
    const { dep, stop } = rows.get(id);
    const my = ++seq;
    open = { id, seq: my };
    b.setAttribute('aria-expanded', 'true');
    b.closest('li').classList.add('tx-open');
    const p = panel(id);
    p.hidden = false;
    p.innerHTML = `<p class="muted" role="status">${esc(t('trip.loading'))}</p>`;
    try {
      const route = await tripRoute(dep.tripId, { lang });
      if (my !== seq || !alive()) return;
      const idx = stopIndex(route, stop, dep.scheduled);
      p.innerHTML = tripPanel(route, dep, idx);
      trips.show({ route, idx, dep, name: tripName(dep), icon: MODES[dep.mode] || MODES.other, clock });
      live = { dep, stop, route, idx, since: Date.now(), last: Date.now(), timer: setInterval(() => refresh(my), REFRESH_MS) };
    } catch {
      if (my !== seq || !alive()) return;
      p.innerHTML = `<p class="muted" role="status">${esc(t('trip.failed'))}</p>`;
    }
  });
}
