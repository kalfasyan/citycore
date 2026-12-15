// "Getting there": door-to-door options for a search such as "bus to Naamsestraat 20" (lib/trip-query.js
// reads the words, js/find.js hands them here). Finds the address (OpenStreetMap Nominatim), starts from
// the visitor (their location, else the spot they picked, else the middle of the map, which they can
// change), and asks Transitous for the whole way: the walk to a stop, the rides, the changes and the walk
// to the door (js/transit.js doorToDoor). The chosen way is drawn on the map: walks dotted, rides in
// their line's colour, and any ride can be followed with its estimated vehicle (js/trip-map.js).
// tripRow and tripDetail are pure, so they are tested in Node (test/get-there.test.js).

import { CITY, SOURCES } from './config.js';
import { esc } from './dom.js';
import { lang, t } from './i18n.js';
import { politeFetch } from './net.js';
import { clock, tripName } from './transit-card.js';
import { doorToDoor, legRoute, MODES } from './transit.js';
import { duration } from './journeys.js';
import { afterMove, trace } from './reveal.js';

const ICON = { bus: '🚌', tram: '🚋', train: '🚆', metro: '🚇', any: '🚏' };
const delayHtml = (d) => (d > 0 ? ` <small class="tx-late">+${d}′</small>` : '');
const metresText = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace(/\.0$/, '')} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);
const mins = (s) => Math.max(1, Math.round(s / 60));
const style = (l) => (l.color ? ` style="background:${l.color};color:${l.textColor || '#fff'}"` : '');
const badge = (l) => `<span class="tr-badge"${style(l)}>${MODES[l.mode] || MODES.bus} ${esc(l.line)}</span>`;

/** One way in the list: when to leave and arrive, how long, and the chain of walks and rides. Pure. */
export function tripRow(j, i) {
  const chain = j.legs.map((l) => (l.walk ? `<span class="gt-walk">🚶 ${mins(l.seconds)}′</span>` : badge(l))).join('<i aria-hidden="true">›</i>');
  const first = j.legs.find((l) => !l.walk);
  const meta = j.direct ? t('gt.walkonly', { n: metresText(j.legs.reduce((s, l) => s + l.metres, 0)) })
    : [j.transfers ? t(j.transfers === 1 ? 'trains.change.one' : 'trains.change', { n: j.transfers }) : t('trains.direct'),
      j.walking ? t('gt.walking', { n: mins(j.walking) }) : ''].filter(Boolean).join(' · ');
  const board = first ? `<span class="gt-board">${esc(t('gt.boardat', { stop: first.from.name, time: clock(first.from.time) }))}${delayHtml(first.from.delay)}</span>` : '';
  return `<li class="tr-item${j.cancelled ? ' tr-off' : ''}"><button type="button" class="tr-j" data-j="${i}" aria-expanded="false" aria-controls="gt-d-${i}">
    <span class="tr-times"><b>${esc(clock(j.dep))}</b> → <b>${esc(clock(j.arr))}</b>${delayHtml(j.arrDelay)} <small class="muted">· ${esc(duration(j.duration))}</small></span>
    <span class="tr-trains">${chain}</span>
    <span class="tr-meta">${esc(meta)}</span>${board}
  </button><div class="tr-detail" id="gt-d-${i}" hidden></div></li>`;
}

/** A way step by step. `place` names the destination (MOTIS calls it END). Pure. */
export function tripDetail(j, i, place = '') {
  return j.legs.map((l, k) => {
    const to = l.to.name || place;
    if (l.walk) {
      const where = k === j.legs.length - 1 ? t('gt.walk.end', { to }) : t('gt.walk.to', { to });
      return `<p class="tr-walk">🚶 ${esc(t('gt.walk', { n: mins(l.seconds), m: metresText(l.metres) }))} ${esc(where)}</p>`;
    }
    const plat = l.from.platform ? ` <span class="tr-plat">${esc(t('gt.platform', { n: l.from.platform }))}</span>` : '';
    return `<div class="tr-leg" style="--lc:${l.color || 'var(--transit)'}">
      <p class="tr-call"><time>${esc(clock(l.from.time))}</time>${delayHtml(l.from.delay)} <b>${esc(l.from.name)}</b>${plat}</p>
      <p class="tr-ride">${badge(l)} ${l.towards ? esc(t('trains.towards', { to: l.towards })) : ''}${l.realtime ? ` <i class="tx-live" title="${esc(t('transit.live'))}"></i>` : ''}</p>
      ${l.stops.length ? `<details class="tr-stops"><summary>${esc(t(l.stops.length === 1 ? 'trains.stops.one' : 'trains.stops', { n: l.stops.length }))}</summary><ol>${l.stops.map((s) => `<li><time>${esc(clock(s.time))}</time> ${esc(s.name)}</li>`).join('')}</ol></details>` : ''}
      <p class="tr-call"><time>${esc(clock(l.to.time))}</time>${delayHtml(l.to.delay)} ${esc(t('gt.getoff'))} <b>${esc(to)}</b></p>
      ${l.tripId ? `<p class="tr-acts"><button type="button" class="pill" data-follow="${i}:${k}">🗺️ ${esc(t('gt.follow', { line: l.line }))}</button></p>` : ''}
    </div>`;
  }).join('');
}

/** Wires the panel. `trips` (js/trip-map.js) follows one ride; `getPoint()` is the spot the visitor picked. */
export function initGetThere({ L, map, trips, getPoint, myFix, sawFix }) {
  const panel = document.createElement('section');
  panel.id = 'getthere';
  panel.className = 'panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', t('gt.title'));
  document.body.append(panel);
  const drawn = L.layerGroup().addTo(map);
  let cur = null; // { q, to, from, ans, chosen }
  let seq = 0;
  let picking = false;

  // ---------- where to: the address, through Nominatim ----------
  async function geocode(text) {
    const near = { countrycodes: CITY.geocoder.countrycodes, viewbox: CITY.geocoder.viewbox.join(','), bounded: '0' };
    const r = await politeFetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '5', addressdetails: '1', q: text, ...near })}`);
    if (!r.ok) throw new Error(`Nominatim HTTP ${r.status}`);
    return (await r.json()).map((h) => {
      const a = h.address || {};
      const street = [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(' ');
      const name = h.name && h.name !== a.road ? h.name : street || h.display_name.split(',')[0];
      const town = a.city || a.town || a.village || a.suburb || '';
      return { lat: +h.lat, lon: +h.lon, name, sub: [street !== name ? street : '', town].filter(Boolean).join(', ') };
    });
  }

  // ---------- where from: the visitor, else their spot, else the middle of the map ----------
  function locate() {
    const fix = myFix?.();
    if (fix && Date.now() - fix.time < 120e3) return Promise.resolve({ lat: fix.lat, lon: fix.lon });
    if (!navigator.geolocation) return Promise.resolve(null);
    return new Promise((res) => navigator.geolocation.getCurrentPosition(
      (p) => { sawFix?.(p.coords); res({ lat: p.coords.latitude, lon: p.coords.longitude }); },
      () => res(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    ));
  }
  async function origin(want) {
    const spot = getPoint();
    const centre = () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, key: 'centre' }; };
    if (want === 'centre') return centre();
    if (want === 'spot' && spot) return { ...spot, key: 'spot' };
    if (want !== 'spot') {
      const me = await locate();
      if (me && L.latLngBounds(map.options.maxBounds || [[-90, -180], [90, 180]]).pad(0.5).contains([me.lat, me.lon])) return { ...me, key: 'me' };
    }
    return spot ? { ...spot, key: 'spot' } : centre();
  }

  // ---------- the panel ----------
  const head = () => `<div class="tr-head"><h2>${ICON[cur.q.mode] || '🚏'} ${esc(t('gt.title.to', { place: cur.to?.name || cur.q.place }))}</h2><button type="button" class="x" data-gt="close" aria-label="${esc(t('sky.close'))}">×</button></div>`;
  const fromLine = () => {
    const label = { me: t('gt.from.me'), spot: t('gt.from.spot'), centre: t('gt.from.centre'), map: t('gt.from.map') }[cur.from.key];
    const opts = [
      cur.from.key !== 'me' && `<button type="button" class="pill" data-from="me">📍 ${esc(t('gt.use.me'))}</button>`,
      getPoint() && cur.from.key !== 'spot' && `<button type="button" class="pill" data-from="spot">⛏️ ${esc(t('gt.use.spot'))}</button>`,
      `<button type="button" class="pill" data-from="pick">👆 ${esc(t('gt.use.pick'))}</button>`,
    ].filter(Boolean).join('');
    return `<p class="gt-from">${esc(t('gt.from', { from: label }))}</p><p class="gt-opts">${opts}</p>`;
  };
  const whenRow = () => `<div class="tr-when"><select data-gt="when" aria-label="${esc(t('trains.when'))}">
      <option value="now"${cur.when === 'now' ? ' selected' : ''}>${esc(t('trains.now'))}</option>
      <option value="dep"${cur.when === 'dep' ? ' selected' : ''}>${esc(t('trains.leaveat'))}</option>
      <option value="arr"${cur.when === 'arr' ? ' selected' : ''}>${esc(t('trains.arriveby'))}</option></select>
    <input type="datetime-local" data-gt="at" aria-label="${esc(t('trains.at'))}" value="${esc(cur.at || '')}"${cur.when === 'now' ? ' hidden' : ''}>
    <select data-gt="mode" aria-label="${esc(t('gt.by'))}">${['bus', 'tram', 'train', 'any'].map((m) => `<option value="${m}"${cur.q.mode === m ? ' selected' : ''}>${ICON[m]} ${esc(t(`gt.mode.${m}`))}</option>`).join('')}</select></div>`;
  function render(body) {
    panel.innerHTML = `${head()}${cur.from ? fromLine() + whenRow() : ''}<div class="tr-out" aria-live="polite">${body}</div>`;
  }
  const say = (key, vars) => render(`<p class="muted">${esc(t(key, vars))}</p>`);

  function localInput(ms) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: CITY.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }
  const fromLocalInput = (v) => { const g = Date.parse(`${v}:00Z`); return g - (Date.parse(`${localInput(g)}:00Z`) - g); };

  async function search({ cursor = '' } = {}) {
    const my = ++seq;
    render(`<p class="muted">${esc(t('gt.loading'))}</p>`);
    const when = cur.when === 'now' || !cur.at ? Date.now() : fromLocalInput(cur.at);
    try {
      const ans = await doorToDoor({ from: cur.from, to: cur.to, when, arriveBy: cur.when === 'arr', modes: cur.q.modes, cursor }, { lang });
      if (my !== seq) return;
      cur.ans = ans;
      const list = ans.journeys;
      const src = SOURCES.transitous?.title;
      const foot = `<p class="tr-foot muted">${src ? esc(t('board.via', { source: src })) : ''} · <a href="${esc(ans.check)}" target="_blank" rel="noopener">${esc(t('transit.raw'))} ↗</a></p>`;
      if (!list.length) {
        render(`<p class="muted">${esc(t(cur.q.mode === 'any' ? 'gt.none' : 'gt.none.mode', { mode: t(`gt.mode.${cur.q.mode}`).toLowerCase() }))}</p>${cur.q.mode !== 'any' ? `<p><button type="button" class="pill" data-mode-any>🚏 ${esc(t('gt.try.any'))}</button></p>` : ''}${foot}`);
        drawn.clearLayers(); drawSeq++;
        return;
      }
      render(`${ans.earlier ? `<p class="tr-pager"><button type="button" class="pill" data-page="earlier">↑ ${esc(t('trains.earlier'))}</button></p>` : ''}
        <ul class="tr-list">${list.map(tripRow).join('')}</ul>
        ${ans.later ? `<p class="tr-pager"><button type="button" class="pill" data-page="later">↓ ${esc(t('trains.later'))}</button></p>` : ''}${foot}`);
      choose(0, false);
    } catch {
      if (my === seq) say('gt.failed');
    }
  }

  // The chosen way on the map: walks dotted, rides in their colour, the start and the door marked.
  // With `fit`, the map flies to it first and the lines draw once it is there (js/reveal.js).
  let drawSeq = 0;
  function choose(i, fit = true) {
    const j = cur.ans?.journeys[i];
    if (!j) return;
    cur.chosen = i;
    drawn.clearLayers();
    const my = ++drawSeq;
    panel.querySelectorAll('.tr-item').forEach((li, k) => li.classList.toggle('gt-chosen', k === i));
    if (fit) {
      const pts = j.legs.flatMap((l) => l.path);
      if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.15), { paddingTopLeft: [20, 90], paddingBottomRight: [panel.offsetWidth + 30, 20], maxZoom: 17 });
    }
    afterMove(map, () => {
      if (my !== drawSeq) return;
      const lines = [];
      for (const l of j.legs) {
        if (l.path.length < 2) continue;
        if (l.walk) lines.push(L.polyline(l.path, { className: 'gt-line-walk', weight: 4, dashArray: '1 8', lineCap: 'round', interactive: false }).addTo(drawn));
        else {
          lines.push(L.polyline(l.path, { className: 'trip-casing', weight: 9, interactive: false }).addTo(drawn));
          lines.push(L.polyline(l.path, { color: l.color || '#2563eb', weight: 5, opacity: 1, interactive: false }).bindTooltip(`${MODES[l.mode] || ''} ${esc(l.line)}`).addTo(drawn));
          for (const c of [l.from, l.to]) L.circleMarker([c.lat, c.lon], { radius: 5, weight: 2.5, color: l.color || '#2563eb', fillColor: '#fff', fillOpacity: 1 }).bindTooltip(esc(c.name)).addTo(drawn);
        }
      }
      const mark = (p, html, cls) => L.marker([p.lat, p.lon], { keyboard: false, interactive: false, icon: L.divIcon({ className: `gt-pin ${cls}`, html, iconSize: [30, 30], iconAnchor: [15, 28] }) }).addTo(drawn);
      mark(cur.from, '<span>📍</span>', 'gt-start');
      mark(cur.to, '<span>🏁</span>', 'gt-end');
      trace(lines);
    });
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.gt === 'close') return close();
    if (b.dataset.from) {
      if (b.dataset.from === 'pick') { picking = true; panel.classList.add('gt-picking'); say('gt.pick.hint'); return; }
      origin(b.dataset.from).then((f) => { cur.from = f; search(); });
      return;
    }
    if (b.dataset.page) return search({ cursor: cur.ans?.[b.dataset.page] });
    if (b.matches('[data-mode-any]')) { cur.q = { ...cur.q, mode: 'any', modes: ['TRANSIT'] }; return search(); }
    if (b.dataset.hit) { cur.to = cur.hits[+b.dataset.hit]; return start(); }
    if (b.matches('.tr-j')) {
      const box = panel.querySelector(`#${b.getAttribute('aria-controls')}`);
      const on = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(on));
      if (on && !box.innerHTML) box.innerHTML = tripDetail(cur.ans.journeys[+b.dataset.j], +b.dataset.j, cur.to.name);
      box.hidden = !on;
      if (on) choose(+b.dataset.j);
      return;
    }
    if (b.dataset.follow) {
      const [i, k] = b.dataset.follow.split(':').map(Number);
      const l = cur.ans.journeys[i].legs[k];
      const dep = { mode: l.mode, line: l.line, to: l.towards, tripId: l.tripId };
      trips.show({ route: { ...legRoute(l), color: l.color, textColor: l.textColor }, idx: 0, dep, name: tripName(dep), icon: MODES[l.mode] || MODES.bus, clock });
    }
  });
  panel.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.gt === 'when') { cur.when = el.value; if (el.value !== 'now' && !cur.at) cur.at = localInput(Date.now() + 15 * 60e3); return search(); }
    if (el.dataset.gt === 'at') { cur.at = el.value; return search(); }
    if (el.dataset.gt === 'mode') { const m = el.value; cur.q = { ...cur.q, mode: m, modes: { bus: ['BUS', 'COACH'], tram: ['TRAM'], train: ['RAIL'], any: ['TRANSIT'] }[m] }; return search(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden || e.target.matches('input, select')) return;
    e.stopImmediatePropagation();
    close();
  }, true);

  async function start() {
    say('gt.where');
    cur.from ||= await origin();
    search();
  }
  function close() {
    seq++;
    picking = false;
    panel.hidden = true;
    drawn.clearLayers(); drawSeq++;
    document.body.classList.remove('gt-open');
  }

  /** A search like "bus to X": { mode, place, modes } from lib/trip-query.js. */
  async function open(q) {
    const my = ++seq;
    cur = { q, to: null, from: null, when: 'now', at: '', ans: null };
    panel.hidden = false;
    document.body.classList.add('gt-open', 'welcome-hidden');
    say('gt.finding', { place: q.place });
    let hits;
    try { hits = await geocode(q.place); } catch { if (my === seq) say('gt.geo.failed'); return; }
    if (my !== seq) return;
    if (!hits.length) return say('gt.notfound', { place: q.place });
    // The same place twice (a building and its address) counts once.
    hits = hits.filter((h, i) => !hits.slice(0, i).some((o) => Math.abs(o.lat - h.lat) < 3e-4 && Math.abs(o.lon - h.lon) < 4.5e-4));
    if (hits.length > 1) {
      cur.hits = hits;
      render(`<p class="muted">${esc(t('gt.which'))}</p><ol class="gt-hits">${hits.map((h, i) => `<li><button type="button" data-hit="${i}"><b>${esc(h.name)}</b>${h.sub ? `<small>${esc(h.sub)}</small>` : ''}</button></li>`).join('')}</ol>`);
      return;
    }
    cur.to = hits[0];
    start();
  }

  return {
    open,
    /** A tap on the map while "Tap the map" is on: the start of the trip. True when it was taken. */
    mapPick(latlng) {
      if (!picking || panel.hidden) return false;
      picking = false;
      panel.classList.remove('gt-picking');
      cur.from = { lat: latlng.lat, lon: latlng.lng, key: 'map' };
      search();
      return true;
    },
  };
}
