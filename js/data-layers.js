// The map layers that come from OpenStreetMap or from our own saved copies: everyday places, signposted
// routes (with their junction numbers) and the home price areas.

import { L, map, one, state, writeHash } from './app.js';
import { HOUSING, LINKS, ROUTES, SOURCES } from './config.js';
import { loadPlaces, loadRoutes } from './data.js';
import { $, esc } from './dom.js';
import { saveFile } from './files.js';
import { boardHtml } from './station-board.js';
import { loadHousing, priceLayer } from './home.js';
import { housingProvider } from './housing.js';
import { t, tn } from './i18n.js';
import { pinLayer } from './pins.js';
import { reportBtn } from './report-ui.js';
import { editNoteHtml, placeTarget, withEdit } from './suggest.js';
import { chipCount, toggleUnverified } from './unverified.js';
import { fileNameFor, toGpx } from '../lib/tracks.js';

let renderLegends, showLegend;

// Runs `load` the first time it is asked, and gives the same promise ever after. The places and routes of
// a city are its largest files, so the first screen (map, texts, buttons) does not wait behind them:
// js/main.js asks for them once the map is drawn, or whatever needs them first does.
const once = (load) => { let p = null; return () => (p ||= load()); };

function initDataLayers(ctx) {
  ({ renderLegends, showLegend } = ctx);
}

// ---------- everyday places ----------
let places = null;
const placeLayers = {};
const placesReady = once(() => loadPlaces().then((p) => { places = p; return p; }).catch(() => null));
// The lines under a place's name in its popup: its details, the kind's note and any links.
function placeFacts(p, pt) {
  const rows = Object.entries(pt.tags || {}).map(([k, v]) => `<br><small><b>${esc(k.replace(/_/g, ' '))}:</b> ${esc(v)}</small>`);
  if (p.note) rows.push(`<br><small class="muted">${esc(p.note)}</small>`);
  for (const l of [pt.link, p.link].filter(Boolean)) rows.push(`<br><small><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)} ↗</a></small>`);
  return rows.join('');
}
// A place's popup, with an approved visitor edit applied (js/suggest.js) and ✏️ Suggest an edit.
function placePopup(p, pt) {
  const target = placeTarget({ osm: pt.osm, kind: p.id, lat: pt.lat, lon: pt.lon });
  const tags = pt.tags || {};
  const name = pt.name || one(tn(p.name));
  const ed = withEdit(target, { name, opening_hours: tags.opening_hours || '', website: tags.website || '' });
  const shownTags = { ...tags };
  for (const k of ['opening_hours', 'website']) { if (ed[k]) shownTags[k] = ed[k]; else delete shownTags[k]; }
  const source = p.source ? SOURCES[p.source].publisher : 'OpenStreetMap';
  // Train and metro stations and bus stops carry their next departures and arrivals (js/station-board.js).
  const board = ['station', 'metro', 'bus_stop'].includes(p.id) ? boardHtml({ lat: pt.lat, lon: pt.lon, name, rail: p.id === 'station' }) : '';
  return `<b>${esc(ed.name)}</b>${placeFacts(p, { ...pt, tags: shownTags })}${board}${editNoteHtml(ed)}${reportBtn({
    item: pt.osm ? `${p.id}:${pt.osm}` : `${p.id}@${pt.lat.toFixed(5)},${pt.lon.toFixed(5)}`, layer: p.name, source, shown: `${p.icon} ${name} here`, lat: pt.lat, lon: pt.lon, ...placeCheck(p, pt),
    edit: target && { target, lat: pt.lat, lon: pt.lon, source, was: { name, category: p.id, opening_hours: tags.opening_hours, website: tags.website } },
  })}`;
}
function placeLayer(p) {
  if (placeLayers[p.id]) return placeLayers[p.id];
  const g = pinLayer(L, places?.[p.id] || [], (pt) => L.marker([pt.lat, pt.lon], {
    icon: L.divIcon({ className: 'poi', html: `<span style="--c:${p.color}"><b>${p.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }),
    title: pt.name || tn(p.name),
  }).bindPopup(() => placePopup(p, pt)));
  placeLayers[p.id] = g;
  return g;
}
async function togglePlace(p, on) {
  const row = document.querySelector(`[data-layer="${p.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    await placesReady();
    if (row && !row.querySelector('input').checked) { if (status) status.textContent = ''; return; } // turned off while loading
    if (!places || (places.failed && !p.points)) { if (status) status.textContent = 'OpenStreetMap did not answer'; return; }
    placeLayer(p).addTo(map);
    if (status) status.textContent = `${places[p.id].length}`;
    state.layers.add(p.id);
    showLegend('places');
    // Places Overture Maps knows and OpenStreetMap does not, marked unverified (js/unverified.js).
    const extra = await toggleUnverified(map, p, true, places[p.id]);
    if (row && !row.querySelector('input').checked) toggleUnverified(map, p, false); // turned off meanwhile
    else {
      if (status) status.textContent = chipCount(places[p.id].length, extra);
      if (extra.unverified) renderLegends();
    }
  } else {
    if (placeLayers[p.id]) map.removeLayer(placeLayers[p.id]);
    toggleUnverified(map, p, false);
    if (status) status.textContent = '';
    state.layers.delete(p.id);
    renderLegends();
  }
  writeHash();
}
// ---------- signposted routes (lines) ----------
// Named routes become one clickable line each, with their length and a GPX download. Junction
// networks (ROUTES with `network`) are drawn thinner, one leg per line, with the junction numbers
// as small labels from zoom JUNCTION_ZOOM.
let routes = null;
const routeLayers = {};
const junctionLayers = {};
const JUNCTION_ZOOM = 15;
const routesReady = once(() => loadRoutes().then((r) => { routes = r; return r; }).catch(() => null));
const WAYMARKED = { hiking: 'hiking', foot: 'hiking', walking: 'hiking', bicycle: 'cycling', mtb: 'mtb' };
const routeRegistry = new Map();
let routeSeq = 0;
function routeTitle(r, rt) {
  if (r.network) return rt.from && rt.to ? t('routes.leg', { from: rt.from, to: rt.to }) : (rt.ref || one(r.name));
  return rt.name || rt.ref || one(r.name);
}
function routePopup(r, rt, l) {
  const at = l.getPopup()?.getLatLng() || l.getCenter();
  const id = String(++routeSeq);
  routeRegistry.set(id, { name: routeTitle(r, rt), lines: rt.lines, desc: `${r.name}, from OpenStreetMap (${rt.osm}). © OpenStreetMap contributors, ODbL.` });
  const relId = rt.osm?.split('/')[1];
  const wmt = relId && `https://${WAYMARKED[r.route[0]] || 'hiking'}.waymarkedtrails.org/#route?id=${relId}`;
  const facts = [
    rt.km ? esc(t('routes.km', { km: String(rt.km).replace('.', t('routes.decimal')) })) : '',
    rt.round ? `🔁 ${esc(t('routes.round'))}` : '',
    !r.network && rt.ref && rt.ref !== rt.name ? `ref ${esc(rt.ref)}` : '',
    rt.network && !r.network ? esc(rt.network) : '',
  ].filter(Boolean).join(' · ');
  return `<b>${esc(routeTitle(r, rt))}</b><br><small class="muted">${esc(r.name)}</small>${facts ? `<br><small>${facts}</small>` : ''}
    <p class="route-acts"><button type="button" class="chipbtn" data-gpx="${id}">⬇️ ${esc(t('routes.gpx'))}</button>${wmt ? ` <a class="chipbtn" href="${esc(wmt)}" target="_blank" rel="noopener">${esc(t('routes.whole'))} ↗</a>` : ''}</p>
    <small class="muted">${esc(t('routes.clipped'))}</small>
    ${reportBtn({ item: rt.osm ? `${r.id}:${rt.osm}` : `${r.id}:${rt.ref || rt.name || 'unnamed'}`, layer: r.name, source: 'OpenStreetMap', shown: routeTitle(r, rt), lat: at.lat, lon: at.lng, osm: true, check: [{ text: 'this route on OpenStreetMap', href: rt.osm ? `https://www.openstreetmap.org/${rt.osm}` : LINKS.osm(at.lat, at.lng) }] })}`;
}
function routeLayer(r) {
  if (routeLayers[r.id]) return routeLayers[r.id];
  const g = L.layerGroup();
  for (const rt of routes?.[r.id] || []) {
    const style = r.network ? { color: r.color, weight: 2.5, opacity: 0.85, dashArray: '6 4' } : { color: r.color, weight: 3.5, opacity: 0.8 };
    const line = L.polyline(rt.lines, style).bindPopup((l) => routePopup(r, rt, l));
    // A wider see-through line underneath makes thin lines easy to tap on a phone.
    L.polyline(rt.lines, { color: r.color, weight: 14, opacity: 0, interactive: true }).bindPopup((l) => routePopup(r, rt, l)).addTo(g);
    line.addTo(g);
  }
  routeLayers[r.id] = g;
  return g;
}
// The junction numbers of a network, as small round labels, only when zoomed in enough to read them.
function junctionLayer(r) {
  if (junctionLayers[r.id]) return junctionLayers[r.id];
  const g = L.layerGroup();
  const seen = new Set();
  for (const j of routes?.junctions?.[r.id] || []) {
    const key = `${j.ref}@${j.lat.toFixed(4)},${j.lon.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    L.marker([j.lat, j.lon], {
      keyboard: false, interactive: false,
      icon: L.divIcon({ className: 'junction', html: `<span style="--c:${r.color}">${esc(j.ref)}</span>`, iconSize: [26, 20], iconAnchor: [13, 10] }),
    }).addTo(g);
  }
  junctionLayers[r.id] = g;
  return g;
}
function syncJunctions() {
  for (const r of ROUTES.filter((x) => x.junction)) {
    const want = state.layers.has(r.id) && routes && map.getZoom() >= JUNCTION_ZOOM;
    const g = want ? junctionLayer(r) : junctionLayers[r.id];
    if (!g) continue;
    if (want && !map.hasLayer(g)) g.addTo(map);
    if (!want && map.hasLayer(g)) map.removeLayer(g);
  }
}
map.on('zoomend', syncJunctions);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gpx]');
  if (!b) return;
  const rt = routeRegistry.get(b.dataset.gpx);
  if (rt) saveFile(fileNameFor(rt.name, 'gpx'), toGpx(rt), 'application/gpx+xml');
});
async function toggleRoute(r, on) {
  const row = document.querySelector(`[data-layer="${r.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    await routesReady();
    if (row && !row.querySelector('input').checked) { if (status) status.textContent = ''; return; } // turned off while loading
    if (!routes) { if (status) status.textContent = 'OpenStreetMap did not answer'; return; }
    routeLayer(r).addTo(map);
    if (status) status.textContent = `${routes[r.id].length}`;
    state.layers.add(r.id);
    syncJunctions();
    showLegend('routes');
  } else {
    if (routeLayers[r.id]) map.removeLayer(routeLayers[r.id]);
    if (status) status.textContent = '';
    state.layers.delete(r.id);
    syncJunctions();
    renderLegends();
  }
  writeHash();
}

// ---------- home prices by municipality (choropleth) ----------
const priceLayers = {};
async function togglePrice(typeId, on) {
  const id = `price_${typeId}`;
  const status = document.querySelector(`[data-layer="${id}"] .status`);
  const legend = $('#price-legend');
  if (on) {
    if (status) status.textContent = 'loading…';
    try {
      const data = await loadHousing();
      if (!document.querySelector(`input[value="${id}"]`)?.checked) { if (status) status.textContent = ''; return; } // turned off while loading
      // One price layer at a time: they cover the same areas and share the legend.
      for (const other of Object.keys(priceLayers)) {
        if (other === typeId) continue;
        const box = document.querySelector(`input[value="price_${other}"]`);
        if (box?.checked) { box.checked = false; togglePrice(other, false); }
      }
      const g = priceLayer(L, data, typeId, esc);
      priceLayers[typeId] = g;
      g.addTo(map);
      if (status) status.textContent = `latest quarter`;
      legend.innerHTML = g._legend + `<small>${esc(housingProvider(HOUSING).layerNote)}</small>`;
      // The price legend lives in the map key with the other legends (the drawer copy stays hidden).
      state.layers.add(id);
      showLegend('price');
    } catch {
      if (status) status.textContent = 'not available right now';
      const box = document.querySelector(`input[value="${id}"]`);
      if (box) box.checked = false;
      state.layers.delete(id);
      renderLegends();
    }
  } else {
    if (priceLayers[typeId]) map.removeLayer(priceLayers[typeId]);
    if (status) status.textContent = '';
    state.layers.delete(id);
    renderLegends();
  }
  writeHash();
}

const osmLink = (pt) => (pt.osm ? `https://www.openstreetmap.org/${pt.osm}` : LINKS.osm(pt.lat, pt.lon));
// Where to check a place by hand: its OpenStreetMap feature, or for a kind the city keeps itself
// (a `source` and no OpenStreetMap id) the publisher's page, with no "fix it on OpenStreetMap" hint.
const placeCheck = (p, pt) => (p.source && !pt.osm && SOURCES[p.source]?.url
  ? { osm: false, check: [{ text: SOURCES[p.source].title, href: SOURCES[p.source].url }] }
  : { osm: true, check: [{ text: 'this item on OpenStreetMap', href: osmLink(pt) }] });

export { places, routes, placesReady, routesReady, routeTitle, togglePlace, toggleRoute, togglePrice, initDataLayers };
