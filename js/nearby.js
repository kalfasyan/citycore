// The Nearby cards (the nearest place of every kind, and the routes near the spot) and the pointing out
// of one of them on the map: a pin, a line from the spot and, for a place mapped as an area, its outline.

import { isPhone, L, map, one, state } from './app.js';
import { metres } from './card-format.js';
import { CITY, PLACES, ROUTES } from './config.js';
import { places, routes, routeTitle } from './data-layers.js';
import { distance, loadShape } from './data.js';
import { $, esc } from './dom.js';
import { t, tn } from './i18n.js';
import { inReach, reach, reachMetres, reachNoteHtml, reachTitle, travelLabel } from './reach.js';
import { afterMove, trace } from './reveal.js';

let renderLegends;

function initNearby(ctx) {
  ({ renderLegends } = ctx);
}

// The Nearby cards are drawn from data already in hand, so changing the reach just redraws them.
// `targets` maps each row's key to what the map should point out when that row is tapped.
const nearbyCards = { nb: null, rc: null, lat: 0, lon: 0, all: false, targets: new Map() };
const NEAR_FIRST = 8;
document.addEventListener('click', (e) => { if (e.target.closest('[data-near-all]')) { nearbyCards.all = true; refreshNearby(); } });
function nearRow(key, icon, name, best, color, i, aria) {
  const R = reachMetres();
  const on = key === hl.key;
  return `<li class="${inReach(best, best.d) ? '' : 'far'}${on ? ' on' : ''}" style="--pc:${color};--n:${i}">
        <button type="button" data-hl="${esc(key)}" aria-pressed="${on}" title="Show which one on the map" aria-label="${esc(aria)}">${icon}</button>
        <span><span class="what"><b>${esc(name)}</b>${best.name ? ` · ${esc(best.name)}` : ''}</span>
        <span class="walk"><span class="meter"><i style="width:${Math.min(100, (best.d / R) * 100)}%"></i></span>${travelLabel(best.d)}</span></span></li>`;
}
// The nearest place of every kind to the spot, as the crow flies, nearest first.
function nearestRows() {
  if (!places || !nearbyCards.nb) return [];
  const here = { lat: nearbyCards.lat, lon: nearbyCards.lon };
  return PLACES.map((pl) => {
    let best = null;
    for (const pt of places[pl.id] || []) { const d = distance(here, pt); if (!best || d < best.d) best = { ...pt, d }; }
    return { pl, best };
  }).filter((r) => r.best).sort((a, b) => a.best.d - b.best.d);
}
function refreshNearby() {
  const head = $('#st-nearby header');
  if (head) {
    $('h2', head).textContent = reachTitle();
    $('.depth', head).textContent = `≤ ${metres(reachMetres())}`;
    const badge = $('#st-nearby .badge');
    if (badge) badge.textContent = state.reach.profile.icon;
  }
  const note = $('#st-nearby .reach-note');
  if (note) note.innerHTML = reachNoteHtml();
  const nb = $('#st-nearby .reach input');
  if (nb) nb.setAttribute('aria-valuetext', reachTitle());
  const { lat, lon } = nearbyCards;
  const here = { lat, lon };
  if (nearbyCards.nb && places) {
    const rows = nearestRows();
    const close = rows.filter((r) => inReach(r.best, r.best.d)).length;
    for (const { pl, best } of rows) nearbyCards.targets.set(`p:${pl.id}`, { icon: pl.icon, color: pl.color, kind: one(tn(pl.name)), best, osm: best.osm });
    // The closest few first; the rest fold out, so a phone shows what is near without scrolling past 28 rows.
    const all = nearbyCards.all || rows.length <= NEAR_FIRST + 2;
    const shown = all ? rows : rows.slice(0, NEAR_FIRST);
    nearbyCards.nb.set(`<p class="big">${close} / ${rows.length} <small>${esc(t('near.count', { reach: reachTitle().toLowerCase() }))}</small></p>
      <ul class="nearby">${shown.map(({ pl, best }, i) => nearRow(`p:${pl.id}`, pl.icon, one(tn(pl.name)), best, pl.color, i, t('near.show_aria', { name: one(tn(pl.name)) }))).join('')}</ul>
      ${shown.length < rows.length ? `<p class="near-more"><button type="button" class="pill" data-near-all>${esc(t('near.all', { n: rows.length - shown.length }))}</button></p>` : ''}
      <p class="explain">${esc(t('near.explain'))} ${esc(t(reach.area ? 'near.faded_area' : 'near.faded_circle'))} ${esc(state.reach.profile.id === 'dist' ? t('near.straight') : t('near.straight_time', { kmh: state.reach.profile.kmh }))} ${esc(t('near.inside', { city: CITY.name }))}</p>`);
  }
  if (nearbyCards.rc && routes) {
    const rows = ROUTES.map((r) => {
      let best = null;
      for (const rt of routes[r.id] || []) {
        for (const line of rt.lines) {
          for (const [plat, plon] of line) {
            const d = distance(here, { lat: plat, lon: plon });
            if (!best || d < best.d) best = { name: routeTitle(r, rt), lat: plat, lon: plon, d, route: rt };
          }
        }
      }
      return { r, best };
    }).filter((x) => x.best).sort((a, b) => a.best.d - b.best.d);
    for (const { r, best } of rows) nearbyCards.targets.set(`r:${r.id}`, { icon: r.icon, color: r.color, kind: one(tn(r.name)), best, lines: best.route.lines });
    if (!rows.length) return nearbyCards.rc.set(`<p class="muted">${esc(t('near.no_routes'))}</p>`);
    nearbyCards.rc.set(`<ul class="nearby">${rows.map(({ r, best }, i) => nearRow(`r:${r.id}`, r.icon, one(tn(r.name)), best, r.color, i, t('near.show_aria', { name: one(tn(r.name)) }))).join('')}</ul>
      <p class="explain">${esc(t('routes.nearby_explain'))}</p>`);
  }
}
// ---------- pointing out one place from the Nearby list ----------
// Tapping a row puts a large labelled pin on that exact place, a dashed line from the spot to it,
// and, for places mapped as an area (a park, a playground, a station), its outline. The outline is
// asked from OpenStreetMap only for the one place tapped, and remembered for 30 days (data.js).
const hl = { key: '', seq: 0, layer: L.layerGroup().addTo(map) };
function markHighlightRows() {
  document.querySelectorAll('#st-nearby button[data-hl]').forEach((b) => {
    const on = b.dataset.hl === hl.key;
    b.setAttribute('aria-pressed', on);
    b.closest('li')?.classList.toggle('on', on);
  });
}
// The pointed-out place stays on the map when the sheet is lowered or closed, until the visitor
// takes it off (its chip in the map key, or Clear) or points out another one.
function clearHighlight() {
  const had = !!hl.key;
  hl.layer.clearLayers();
  hl.key = '';
  hl.item = null;
  hl.seq++;
  markHighlightRows();
  if (had) renderLegends();
}
// Fit bounds in the part of the map that no panel covers.
function fitClear(bounds) {
  const phone = isPhone();
  const core = document.body.classList.contains('has-core') ? $('#core') : null;
  const top = $('#top').getBoundingClientRect().bottom + 40;
  const right = core && !phone ? core.offsetWidth + 50 : 40;
  const bottom = core && phone && !document.body.classList.contains('core-min') ? core.offsetHeight + 30 : 60;
  map.flyToBounds(bounds, { paddingTopLeft: [40, top], paddingBottomRight: [right, bottom], maxZoom: 18, duration: 0.9 });
}

function highlight(key) {
  const t = nearbyCards.targets.get(key);
  if (!t) return;
  hl.layer.clearLayers();
  hl.key = key;
  hl.item = { icon: t.icon, kind: t.kind, color: t.color };
  const my = ++hl.seq;
  markHighlightRows();
  renderLegends();
  const { best, color } = t;
  const at = [best.lat, best.lon];
  const from = state.point && [state.point.lat, state.point.lon];
  const style = { color, interactive: false };
  // The way there is drawn once the map has flown to show it, then traces itself from the spot.
  const drawWay = () => {
    if (my !== hl.seq) return;
    const drawn = [];
    const add = (l) => { drawn.push(l.addTo(hl.layer)); };
    if (t.lines) {
      // The whole route, with a white edge so it stands out from the base map and other layers.
      add(L.polyline(t.lines, { ...style, color: '#fff', weight: 9, opacity: 0.9 }));
      add(L.polyline(t.lines, { ...style, weight: 5, opacity: 1 }));
    }
    // Along streets and paths when the street graph knows the way (js/everyday.js), else a straight dashed line.
    const path = t.path?.();
    if (path?.length > 1) {
      const line = from ? [from, ...path, at] : path;
      add(L.polyline(line, { ...style, color: '#fff', weight: 7, opacity: 0.85 }));
      add(L.polyline(line, { ...style, weight: 4, opacity: 0.95, lineCap: 'round' }));
    } else if (from) add(L.polyline([from, at], { ...style, weight: 3, opacity: 0.9, dashArray: '2 8', lineCap: 'round' }));
    trace(drawn);
  };
  const title = `${t.kind}${best.name ? ` · ${best.name}` : ''}`;
  const pin = L.marker(at, {
    zIndexOffset: 2000, keyboard: false,
    icon: L.divIcon({ className: 'poi hl-pin', html: `<i class="hl-ring" style="--c:${color}"></i><span style="--c:${color}"><b>${t.icon}</b></span>`, iconSize: [40, 40], iconAnchor: [20, 40] }),
    title,
  }).bindTooltip(`<b>${esc(title)}</b><small>${esc(t.lines ? `nearest point: ${travelLabel(best.d)}` : t.label || travelLabel(best.d))}</small>`,
    { permanent: true, direction: 'top', offset: [0, -42], className: 'hl-tip', interactive: false })
    .addTo(hl.layer);
  // Show the spot and the place together, close enough to tell which one it is.
  const pts = from ? [from, at] : [at];
  if (from && distance(state.point, best) > 1500) fitClear(L.latLngBounds([at]).pad(0.002)); // far away: go to the place
  else fitClear(L.latLngBounds(pts).pad(0.15));
  afterMove(map, drawWay);
  if (!t.osm || t.lines) return;
  loadShape(t.osm).then((shapes) => {
    if (my !== hl.seq || !shapes.length) return;
    const outline = L.featureGroup(shapes.map((s) => (s.closed
      ? L.polygon(s.pts, { ...style, weight: 3, fillColor: color, fillOpacity: 0.28 })
      : L.polyline(s.pts, { ...style, weight: 5, opacity: 0.9 }))));
    // A white halo underneath keeps the edge readable on aerial photos.
    L.featureGroup(shapes.map((s) => (s.closed ? L.polygon : L.polyline)(s.pts, { interactive: false, color: '#fff', weight: 7, opacity: 0.8, fill: false }))).addTo(hl.layer);
    outline.addTo(hl.layer);
    const b = outline.getBounds();
    if (!map.getBounds().contains(b)) fitClear(from && distance(state.point, best) <= 1500 ? b.extend(from) : b);
  }).catch(() => {});
}

$('#strata').addEventListener('click', (e) => {
  // The icon, or anywhere else on its row.
  const b = e.target.closest('button[data-hl]') || (!e.target.closest('a, button') && e.target.closest('ul.nearby li')?.querySelector('button[data-hl]'));
  if (!b) return;
  const key = b.dataset.hl;
  if (key === hl.key && !isPhone()) return clearHighlight(); // a second tap on the same row clears it
  if (isPhone()) document.body.classList.add('core-min');
  setTimeout(() => highlight(key), isPhone() ? 360 : 0);
});

export { nearbyCards, refreshNearby, nearestRows, hl, clearHighlight, fitClear, initNearby };
