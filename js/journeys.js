// "Train times": from one station to another, like the operators' own planners, and everything about
// one train. Opened by the 🚆 Trains button, a station's board ("From here" / "To here"), a train on
// a board or on the map ("Train info"), and ?trains in the address (?trains&from=<station>&to=<station>).
//
// The journeys come from js/transit.js journeys() (iRail in Belgium: NMBS/SNCB's live delays,
// platforms and how busy; Transitous elsewhere), the train's stops and composition from trainInfo().
// The render functions below are pure, so they are tested in Node (test/journeys.test.js).

import { CITY, SOURCES, TRANSIT } from './config.js';
import { $, esc } from './dom.js';
import { lang, t } from './i18n.js';
import { clock, tripName } from './transit-card.js';
import { journeys, legRoute, MODES, nearestIrailStation, stationSearch, trainInfo, tripRoute } from './transit.js';

const OCC = { low: ['👤', 'trains.occ.low'], medium: ['👤👤', 'trains.occ.medium'], high: ['👤👤👤', 'trains.occ.high'] };
const STORE = 'citycore.trains';
const SEARCH_WAIT_MS = 200;

/** "2 h 32 min", "23 min". */
export function duration(seconds) {
  const m = Math.round(seconds / 60);
  return m < 60 ? t('trains.min', { n: m }) : t('trains.hmin', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') });
}
const delayHtml = (d) => (d > 0 ? ` <small class="tx-late">+${d}′</small>` : '');
const plat = (c) => (c.platform ? ` <span class="tr-plat${c.platformChanged ? ' tr-changed' : ''}" title="${esc(c.platformChanged ? t('trains.platform.changed') : '')}">${esc(t('trains.platform', { n: c.platform }))}</span>` : '');
const occHtml = (o) => (OCC[o] ? ` <span class="tr-occ tr-occ-${o}" title="${esc(t('trains.occ.title'))}">${OCC[o][0]} ${esc(t(OCC[o][1]))}</span>` : '');
const badge = (leg) => `<span class="tr-badge">${MODES[leg.mode] || MODES.rail} ${esc(leg.line)}</span>`;

/** One journey in the list: times, duration, changes, its trains, the first platform. Pure. */
export function journeyRow(j, i) {
  const rides = j.legs.filter((l) => !l.walk);
  const first = rides[0] || j.legs[0];
  const changes = j.transfers ? t(j.transfers === 1 ? 'trains.change.one' : 'trains.change', { n: j.transfers }) : t('trains.direct');
  return `<li class="tr-item${j.cancelled ? ' tr-off' : ''}"><button type="button" class="tr-j" data-j="${i}" aria-expanded="false" aria-controls="tr-d-${i}">
    <span class="tr-times"><b>${esc(clock(j.dep))}</b>${delayHtml(j.depDelay)} → <b>${esc(clock(j.arr))}</b>${delayHtml(j.arrDelay)}</span>
    <span class="tr-meta">${esc(duration(j.duration))} · ${esc(changes)}${j.cancelled ? ` · <span class="tx-late">${esc(t('transit.cancelled'))}</span>` : ''}</span>
    <span class="tr-trains">${rides.map(badge).join('<i aria-hidden="true">›</i>')}${first ? plat(first.from) : ''}${occHtml(first?.occupancy)}</span>
  </button><div class="tr-detail" id="tr-d-${i}" hidden></div></li>`;
}

/** A journey's legs: where to board, the train, its stops, where to change. Pure. */
export function journeyDetail(j, i) {
  const parts = [];
  j.legs.forEach((l, k) => {
    if (l.walk) {
      parts.push(`<p class="tr-walk">🚶 ${esc(t('trains.walk', { from: l.from.name, to: l.to.name }))}</p>`);
      return;
    }
    const prev = j.legs[k - 1];
    if (prev && !prev.walk) {
      const wait = Math.round((Date.parse(l.from.time) - Date.parse(prev.to.time)) / 60e3);
      parts.push(`<p class="tr-change">🔁 ${esc(t('trains.changeat', { station: l.from.name, n: wait }))}</p>`);
    }
    const info = l.vehicle || (l.tripId ? 'trip' : '');
    parts.push(`<div class="tr-leg${l.cancelled ? ' tr-off' : ''}">
      <p class="tr-call"><time>${esc(clock(l.from.time))}</time>${delayHtml(l.from.delay)} <b>${esc(l.from.name)}</b>${plat(l.from)}</p>
      <p class="tr-ride">${badge(l)} ${l.towards ? esc(t('trains.towards', { to: l.towards })) : ''}${occHtml(l.occupancy)}</p>
      ${l.stops.length ? `<details class="tr-stops"><summary>${esc(t(l.stops.length === 1 ? 'trains.stops.one' : 'trains.stops', { n: l.stops.length }))}</summary><ol>${l.stops.map((s) => `<li${s.cancelled ? ' class="tr-off"' : ''}><time>${esc(clock(s.time))}</time>${delayHtml(s.delay)} ${esc(s.name)}</li>`).join('')}</ol></details>` : ''}
      <p class="tr-call"><time>${esc(clock(l.to.time))}</time>${delayHtml(l.to.delay)} <b>${esc(l.to.name)}</b>${plat(l.to)}</p>
      <p class="tr-acts">${info ? `<button type="button" class="pill" data-info="${i}:${k}">ℹ️ ${esc(t('trains.info'))}</button>` : ''}<button type="button" class="pill" data-map="${i}:${k}">🗺️ ${esc(t('trains.onmap'))}</button></p>
    </div>`);
  });
  return parts.join('');
}

/** Where a train is between its stops now, from the stops it has left (iRail's `left`). */
function trainNow(train) {
  const last = train.stops.reduce((n, s, i) => (s.left ? i : n), -1);
  if (last < 0) return train.stops[0] ? t('trains.now.start', { stop: train.stops[0].name }) : '';
  if (last >= train.stops.length - 1) return t('trains.now.done');
  return t('trains.now.between', { from: train.stops[last].name, to: train.stops[last + 1].name });
}

/** Everything about one train: what it is like inside, where it is, every stop with delays and platforms. Pure. */
export function trainView(train) {
  const c = train.composition;
  const facts = c ? [
    t(c.carriages === 1 ? 'trains.cars.one' : 'trains.cars', { n: c.carriages }),
    c.seatsFirst ? `1️⃣ ${t('trains.first')}` : '',
    c.bikes ? `🚲 ${t(c.bikes === 1 ? 'trains.bikes.one' : 'trains.bikes', { n: c.bikes })}` : '',
    c.toilets ? `🚻 ${t('trains.toilets')}` : '',
    c.wheelchair ? `♿ ${t('trains.wheelchair')}` : '',
    c.airco ? `❄️ ${t('trains.airco')}` : '',
  ].filter(Boolean) : [];
  const strip = c?.cars?.length ? `<div class="tr-cars" aria-hidden="true">${c.cars.map((x) => `<i class="${x.first ? 'tr-car1' : ''}">${x.bike ? '🚲' : x.wheelchair ? '♿' : x.first ? '1' : ''}</i>`).join('')}</div>` : '';
  const comp = c ? `<div class="tr-comp"><p>${facts.map(esc).join(' · ')}</p>${strip}<p class="muted tr-small">${esc(t('trains.comp.note', { from: c.from, to: c.to }))}</p></div>`
    : `<p class="muted tr-small">${esc(t('trains.comp.none'))}</p>`;
  const now = trainNow(train);
  const stops = train.stops.map((s) => {
    const dep = s.departureDelay ?? s.delay;
    return `<li class="${s.left ? 'tr-past' : ''}${s.cancelled ? ' tr-off' : ''}"><time>${esc(clock(s.arrival || s.time))}</time>${delayHtml(s.arrivalDelay)}${s.departure && s.departure !== s.arrival ? ` <small class="muted">${esc(t('trains.leaves', { time: clock(s.departure) }))}</small>${delayHtml(dep)}` : ''} <b>${esc(s.name)}</b>${plat(s)}${occHtml(s.occupancy)}</li>`;
  }).join('');
  return `${comp}${now ? `<p class="tx-now">${esc(now)}</p>` : ''}<ol class="tr-line">${stops}</ol>
    <p class="tr-acts"><button type="button" class="pill" data-trainmap>🗺️ ${esc(t('trains.onmap'))}</button></p>`;
}

/** Wires the panel. `trips` is js/trip-map.js (to draw a leg or a train with its estimated position). */
export function initJourneys({ map, trips }) {
  if (!TRANSIT.trains?.length) return { open() {} };
  const panel = document.createElement('section');
  panel.id = 'trains';
  panel.className = 'panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', t('trains.title'));
  panel.innerHTML = `<div class="tr-head"><h2>🚆 ${esc(t('trains.title'))}</h2><button type="button" class="x" data-close aria-label="${esc(t('sky.close'))}">×</button></div>
    <div class="tr-main">
      <form class="tr-form" autocomplete="off">
        <div class="tr-fields">
          <label class="tr-field"><span>${esc(t('trains.from'))}</span><input name="from" type="search" placeholder="${esc(t('trains.station'))}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="tr-sug-from" enterkeyhint="next"><ul class="tr-sug" id="tr-sug-from" role="listbox" hidden></ul></label>
          <label class="tr-field"><span>${esc(t('trains.to'))}</span><input name="to" type="search" placeholder="${esc(t('trains.station'))}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="tr-sug-to" enterkeyhint="search"><ul class="tr-sug" id="tr-sug-to" role="listbox" hidden></ul></label>
          <button type="button" class="tr-swap" data-swap title="${esc(t('trains.swap'))}" aria-label="${esc(t('trains.swap'))}">⇅</button>
        </div>
        <div class="tr-when">
          <select name="when" aria-label="${esc(t('trains.when'))}"><option value="now">${esc(t('trains.now'))}</option><option value="dep">${esc(t('trains.leaveat'))}</option><option value="arr">${esc(t('trains.arriveby'))}</option></select>
          <input name="at" type="datetime-local" aria-label="${esc(t('trains.at'))}" hidden>
          <button type="submit" class="pill pill-hot">${esc(t('trains.search'))}</button>
        </div>
      </form>
      <div class="tr-out" aria-live="polite"></div>
    </div>
    <div class="tr-train" hidden></div>`;
  document.body.append(panel);
  const form = panel.querySelector('form');
  const out = panel.querySelector('.tr-out');
  const trainBox = panel.querySelector('.tr-train');
  const input = { from: form.elements.from, to: form.elements.to };
  const picked = { from: null, to: null };
  let found = null; // the last answer: { journeys, provider, source, check, when, arriveBy }
  let seq = 0;

  // ---------- stations: typed, suggested, picked ----------
  const sugOf = (k) => panel.querySelector(`#tr-sug-${k}`);
  const near = () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng }; };
  let waitTimer = null;
  let sugSeq = 0;
  function pick(k, s) {
    picked[k] = s;
    input[k].value = s.name;
    hideSug(k);
  }
  function hideSug(k) { sugOf(k).hidden = true; input[k].setAttribute('aria-expanded', 'false'); input[k].removeAttribute('aria-activedescendant'); }
  async function suggest(k) {
    const my = ++sugSeq;
    const list = await stationSearch(input[k].value, { providers: TRANSIT.trains, lang, near: near() });
    if (my !== sugSeq) return;
    const ul = sugOf(k);
    ul._list = list;
    ul.innerHTML = list.map((s, i) => `<li role="option" id="tr-o-${k}-${i}" data-i="${i}" aria-selected="false">🚉 ${esc(s.name)}${s.where ? ` <small class="muted">${esc(s.where)}</small>` : ''}</li>`).join('');
    ul.hidden = !list.length;
    input[k].setAttribute('aria-expanded', String(!!list.length));
  }
  for (const k of ['from', 'to']) {
    input[k].addEventListener('input', () => { picked[k] = null; clearTimeout(waitTimer); waitTimer = setTimeout(() => suggest(k), SEARCH_WAIT_MS); });
    input[k].addEventListener('keydown', (e) => {
      const ul = sugOf(k);
      const items = [...ul.querySelectorAll('li')];
      if (ul.hidden || !items.length) return;
      let at = items.findIndex((li) => li.getAttribute('aria-selected') === 'true');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((li, i) => li.setAttribute('aria-selected', String(i === at)));
        input[k].setAttribute('aria-activedescendant', items[at].id);
      } else if (e.key === 'Enter' && at >= 0) {
        e.preventDefault();
        pick(k, ul._list[at]);
        (k === 'from' ? input.to : form.querySelector('[type="submit"]')).focus();
      } else if (e.key === 'Escape') { e.stopPropagation(); hideSug(k); }
    });
    input[k].addEventListener('blur', () => setTimeout(() => hideSug(k), 150));
    sugOf(k).addEventListener('pointerdown', (e) => {
      const li = e.target.closest('li[data-i]');
      if (!li) return;
      e.preventDefault();
      pick(k, sugOf(k)._list[+li.dataset.i]);
    });
  }
  // A typed name that was not picked from the list: the best match.
  async function resolve(k) {
    if (picked[k]) return picked[k];
    const [s] = await stationSearch(input[k].value, { providers: TRANSIT.trains, lang, near: near() });
    if (s) pick(k, s);
    return s || null;
  }

  form.elements.when.addEventListener('change', () => {
    const at = form.elements.at;
    at.hidden = form.elements.when.value === 'now';
    if (!at.hidden && !at.value) at.value = localInput(Date.now() + 15 * 60e3);
  });
  panel.querySelector('[data-swap]').addEventListener('click', () => {
    [picked.from, picked.to] = [picked.to, picked.from];
    [input.from.value, input.to.value] = [input.to.value, input.from.value];
  });

  // ---------- searching ----------
  function localInput(ms) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: CITY.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }
  // The datetime-local value is the city's own clock time: find the moment that shows it there.
  function fromLocalInput(v) {
    const guess = Date.parse(`${v}:00Z`);
    const shown = Date.parse(`${localInput(guess)}:00Z`);
    return guess - (shown - guess);
  }
  async function search({ when = null, arriveBy = null } = {}) {
    const my = ++seq;
    showTrain(false);
    out.innerHTML = `<p class="muted">${esc(t('trains.loading'))}</p>`;
    const [from, to] = [await resolve('from'), await resolve('to')];
    if (my !== seq) return;
    if (!from || !to) { out.innerHTML = `<p class="muted">${esc(t('trains.pick'))}</p>`; (from ? input.to : input.from).focus(); return; }
    const mode = form.elements.when.value;
    arriveBy ??= mode === 'arr';
    when ??= mode === 'now' || !form.elements.at.value ? Date.now() : fromLocalInput(form.elements.at.value);
    try { localStorage.setItem(STORE, JSON.stringify({ from, to })); } catch { /* not kept: fine */ }
    try {
      const ans = await journeys({ from, to, when, arriveBy }, { providers: TRANSIT.trains, lang });
      if (my !== seq) return;
      found = { ...ans, when, arriveBy };
      render();
    } catch {
      if (my === seq) out.innerHTML = `<p class="muted">${esc(t('trains.failed'))}</p>`;
    }
  }
  function render() {
    const src = SOURCES[found.source]?.title;
    const foot = `<p class="tr-foot muted">${src ? esc(t('board.via', { source: src })) : ''}${found.check ? ` · <a href="${esc(found.check)}" target="_blank" rel="noopener">${esc(t('transit.raw'))} ↗</a>` : ''}</p>`;
    if (!found.journeys.length) { out.innerHTML = `<p class="muted">${esc(t('trains.none'))}</p>${foot}`; return; }
    out.innerHTML = `<p class="tr-pager"><button type="button" class="pill" data-page="-1">↑ ${esc(t('trains.earlier'))}</button></p>
      <ul class="tr-list">${found.journeys.map(journeyRow).join('')}</ul>
      <p class="tr-pager"><button type="button" class="pill" data-page="1">↓ ${esc(t('trains.later'))}</button></p>${foot}`;
  }

  // ---------- one train ----------
  let trainNowShown = null; // { train } for the map button
  function showTrain(on) {
    trainBox.hidden = !on;
    panel.querySelector('.tr-main').hidden = on;
    if (!on) trainNowShown = null;
  }
  async function openTrain({ vehicle, when, leg }) {
    showTrain(true);
    const back = `<p><button type="button" class="pill" data-back>← ${esc(t('trains.back'))}</button></p>`;
    trainBox.innerHTML = `${back}<p class="muted">${esc(t('trains.loading'))}</p>`;
    try {
      if (vehicle) {
        const train = await trainInfo(vehicle, { lang, when });
        trainNowShown = { train };
        const last = train.stops[train.stops.length - 1];
        trainBox.innerHTML = `${back}<h3 class="tr-title">🚆 ${esc(train.line)}${last ? ` <small>${esc(t('trains.towards', { to: last.name }))}</small>` : ''}</h3>${trainView(train)}`;
      } else if (leg?.tripId) {
        // Outside Belgium: the ride's stops from Transitous, without the train's inside.
        const route = await tripRoute(leg.tripId, { lang });
        const train = { line: leg.line, composition: null, stops: route.stops.map((s) => ({ ...s, arrival: s.scheduledArrival, departure: s.scheduledDeparture, arrivalDelay: null, platform: '', left: Date.parse(s.departure || s.time) < Date.now() })) };
        trainNowShown = { train, route };
        trainBox.innerHTML = `${back}<h3 class="tr-title">🚆 ${esc(leg.line)} <small>${esc(t('trains.towards', { to: leg.towards }))}</small></h3>${trainView(train)}`;
      }
    } catch {
      trainBox.innerHTML = `${back}<p class="muted">${esc(t('trains.train.failed'))}</p>`;
    }
  }
  function drawRoute(route, dep) {
    trips.show({ route, idx: -1, dep, name: tripName(dep), icon: MODES[dep.mode] || MODES.rail, clock });
  }

  // ---------- clicks in the panel ----------
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-close]')) return open(false);
    if (b.matches('[data-back]')) return showTrain(false);
    if (b.dataset.page) {
      // Earlier: an hour before the first; later: just after the first's departure + a minute.
      const list = found.journeys;
      const when = b.dataset.page === '1' ? Date.parse(list[list.length - 1].dep) + 60e3 : Date.parse(list[0].dep) - 60 * 60e3;
      return search({ when, arriveBy: false });
    }
    if (b.matches('.tr-j')) {
      const box = panel.querySelector(`#${b.getAttribute('aria-controls')}`);
      const on = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(on));
      if (on && !box.innerHTML) box.innerHTML = journeyDetail(found.journeys[+b.dataset.j], +b.dataset.j);
      box.hidden = !on;
      return;
    }
    if (b.dataset.info || b.dataset.map) {
      const [i, k] = (b.dataset.info || b.dataset.map).split(':').map(Number);
      const leg = found.journeys[i].legs[k];
      if (b.dataset.info) return openTrain({ vehicle: leg.vehicle, when: Date.parse(leg.from.time), leg });
      return drawRoute(legRoute(leg), { mode: leg.mode, line: leg.line, to: leg.towards, tripId: leg.tripId });
    }
    if (b.matches('[data-trainmap]') && trainNowShown) {
      const { train, route } = trainNowShown;
      const last = train.stops[train.stops.length - 1];
      return drawRoute(route || trainRoute(train), { mode: 'rail', line: train.line, to: last?.name || '' });
    }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); search(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden || e.target.matches('input')) return;
    e.stopImmediatePropagation();
    open(false);
  }, true);

  // A Belgian train from iRail as a route for the map: its stations joined in order, with live times.
  function trainRoute(train) {
    const at = (iso, d) => (iso && d ? new Date(Date.parse(iso) + d * 60e3).toISOString() : iso);
    const stops = train.stops.filter((s) => Number.isFinite(s.lat)).map((s) => ({
      id: s.id, parentId: '', name: s.name, lat: s.lat, lon: s.lon,
      time: at(s.departure, s.departureDelay), scheduled: s.departure,
      arrival: at(s.arrival, s.arrivalDelay), departure: at(s.departure, s.departureDelay),
      scheduledArrival: s.arrival, scheduledDeparture: s.departure, realtime: true, cancelled: s.cancelled,
    }));
    return { line: train.line, color: null, textColor: null, headsign: '', longName: '', realtime: true, path: stops.map((s) => [s.lat, s.lon]), stops };
  }

  // ---------- opening ----------
  async function stationFor(s) {
    if (!s) return null;
    if (s.provider) return s;
    // A station from the map (OpenStreetMap): the planner's own station nearest to it.
    if (TRANSIT.trains.includes('irail') && Number.isFinite(s.lat)) {
      const hit = await nearestIrailStation(s, { lang, reach: 600 }).catch(() => null);
      if (hit) return hit;
    }
    const [hit] = await stationSearch(s.name || '', { providers: TRANSIT.trains, lang, near: Number.isFinite(s.lat) ? s : near() });
    return hit || null;
  }
  /** Opens the panel. `from`/`to`: a station ({ name, lat, lon }, or one from stationSearch); `train`: an iRail id. */
  async function open(on = true, { from, to, train, when } = {}) {
    panel.hidden = !on;
    document.body.classList.toggle('trains-open', on);
    if (!on) return;
    if (train) { openTrain({ vehicle: train, when: when || Date.now() }); return; }
    showTrain(false);
    if (from || to) {
      const [f, d] = await Promise.all([stationFor(from), stationFor(to)]);
      if (f) pick('from', f);
      if (d) pick('to', d);
      if (!to && !picked.to) input.to.value = '';
    }
    if (!input.from.value) {
      // Start from the last trip asked, else the station nearest the middle of the map.
      let last = null;
      try { last = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { /* none */ }
      if (last?.from?.name) { pick('from', last.from); if (last.to?.name && !input.to.value) pick('to', last.to); }
      else if (TRANSIT.trains.includes('irail')) { const s = await nearestIrailStation(near(), { lang, reach: 15000 }).catch(() => null); if (s) pick('from', s); }
    }
    (input.from.value ? input.to : input.from).focus();
    if (picked.from && picked.to) search();
  }

  const q = new URLSearchParams(location.search);
  if (q.has('trains')) {
    const named = (k) => (q.get(k) ? { name: q.get(k) } : null);
    open(true, { from: named('from'), to: named('to') });
  }
  return { open: (opts) => open(true, opts || {}), close: () => open(false) };
}
