// The "Public transport" card: the next departures from the stops near the spot (js/transit.js finds
// them). departureTime and departureRow are pure, so they are tested in Node (test/transit-card.test.js).
import { CITY, SOURCES, TRANSIT } from './config.js';
import { esc } from './dom.js';
import { t, lang } from './i18n.js';
import { metres } from './card-format.js';
import { nearbyDepartures, MODES, PROVIDERS } from './transit.js';

export function departureTime(d, now = Date.now()) {
  const when = Date.parse(d.expected || d.scheduled);
  const mins = Math.round((when - now) / 60e3);
  if (mins <= 0) return t('transit.now');
  if (mins < 60) return t('transit.in', { n: mins });
  return new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', timeZone: CITY.timezone }).format(when);
}
export function departureRow(d) {
  const style = d.color ? ` style="background:${d.color};color:${d.textColor || '#fff'}"` : '';
  const late = d.cancelled ? `<small class="tx-late">${esc(t('transit.cancelled'))}</small>`
    : d.delay_min > 0 ? `<small class="tx-late">+${d.delay_min}′</small>` : '';
  const live = d.realtime ? `<i class="tx-live" title="${esc(t('transit.live'))}"></i>` : '';
  return `<li${d.cancelled ? ' class="tx-off"' : ''}><span class="tx-line"${style}>${MODES[d.mode] || MODES.other} ${esc(d.line)}</span>
    <span class="tx-head">${esc(d.headsign)}${d.track ? ` <small class="muted">· ${esc(t('transit.track', { n: d.track }))}</small>` : ''}</span>
    <span class="tx-time">${live}${esc(departureTime(d))}${late}</span></li>`;
}
/** Fills a new Nearby card with the next departures from the stops near the spot. `card` is the core
 *  panel's card maker (js/main.js); `alive()` says whether the visitor is still on this spot. */
export function showDepartures({ card, lat, lon, alive }) {
  const r = TRANSIT.radius;
  const c = card('nearby', 'transit', t('transit.title'), PROVIDERS[TRANSIT.providers[0]]?.source);
  nearbyDepartures({ lat, lon }, { ...TRANSIT, lang }).then((ans) => {
    if (!alive()) return;
    const check = ans.check ? `<p class="check">🔍 ${esc(t('transit.check'))} <a href="${esc(ans.check)}" target="_blank" rel="noopener">${esc(t('transit.raw'))} ↗</a></p>` : '';
    const src = SOURCES[ans.source];
    const via = ans.provider !== TRANSIT.providers[0] && src ? `<p class="explain">${esc(t('transit.via', { source: src.title }))}</p>` : '';
    if (!ans.stops.length) return c.set(`<p class="muted">${esc(t('transit.none', { m: r }))}</p>${check}`);
    c.set(ans.stops.map((s) => `<div class="tx-stop"><p><b>🚏 ${esc(s.name)}</b> <small class="muted">· ${metres(s.distance_m)}</small></p>
      ${s.departures.length ? `<ul class="tx-list">${s.departures.map(departureRow).join('')}</ul>` : `<p class="muted">${esc(t('transit.quiet'))}</p>`}</div>`).join('')
      + `<p class="explain">${esc(t('transit.explain'))}</p>${via}${check}`);
  }).catch(() => alive() && c.fail(t('transit.failed')));
}
