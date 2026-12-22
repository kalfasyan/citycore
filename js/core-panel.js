// The core sample panel: drilling a spot (a card per reading, filled in as each service answers), the
// strata sections and their jump chips, the panel head that folds on scroll, and closing it.

import { latestAir, rate as rateAir, worst as worstAir } from './air.js';
import { isPhone, L, map, state, toast, ui, writeHash } from './app.js';
import { AQI, checkHtml, niceDate, plansBeyondDraft, propsHtml, WMO, wmoEmoji } from './card-format.js';
import { CITY, HOUSING, LOOKUP, lookupLink, OVERLAYS, SOURCES, STRATA, TRANSIT } from './config.js';
import { placesReady, routesReady } from './data-layers.js';
import { airQuality, API_URLS, elevation, weather } from './data.js';
import { $, esc } from './dom.js';
import { coffeeHtml, SITE } from './site.js';
import { setDrawer } from './drawer.js';
import { everydayCard, forgetCard } from './everyday.js';
import { homeCards } from './home.js';
import { t, tn } from './i18n.js';
import { forgetLoops, loopsCard } from './loops.js';
import { closeRoutePanels } from './myroutes.js';
import { clearHighlight, nearbyCards, refreshNearby } from './nearby.js';
import { politeFetch } from './net.js';
import { landCoverAt, loadAreas, satPanel, VRESTO_BTN } from './overlays.js';
import { closeReach, reachControlsHtml, updateReach } from './reach.js';
import { spotItem } from './report-ui.js';
import { countsReady, votesHtml } from './report.js';
import { showDepartures } from './transit-card.js';
import { featureInfo, featureInfoUrl, resolveLayer } from './wms.js';
import { VIEWER as WC_VIEWER } from './worldcover.js';
import { inPolygon } from '../lib/kml.js';

let renderLegends, trips;

function initCorePanel(ctx) {
  ({ renderLegends, trips } = ctx);
}

// "Something wrong here?", "Add a missing place" and the check-by-hand links end the scroll of the
// readings on every screen: pinned under them, they took a band of height the readings need.
function placeCoreLinks() {
  const links = $('#core-links');
  const strata = $('#strata');
  if (links && strata && links.parentElement !== strata) strata.appendChild(links);
}
// On a wide screen the head of the core sample folds to one line once you scroll into the readings,
// so they get the room; back at the top it unfolds. It folds only when there is plenty to scroll,
// so that the taller readings box cannot bounce it open and shut.
function foldCoreHead() {
  const box = $('#strata');
  const core = $('#core');
  if (isPhone()) { core.classList.remove('folded'); return; }
  if (box.scrollTop > 48 && box.scrollHeight - box.clientHeight > 260) core.classList.add('folded');
  else if (box.scrollTop < 4) core.classList.remove('folded');
}
matchMedia('(max-width: 760px)').addEventListener('change', foldCoreHead);
// Centre a point in the part of the map that no panel covers.
function focusPoint(lat, lon, zoom = map.getZoom(), { fly = true, onlyIfHidden = false } = {}) {
  const size = map.getSize();
  let dx = 0; let dy = 0;
  if (document.body.classList.contains('has-core')) {
    if (isPhone()) dy = ($('#core').offsetHeight - $('#top').getBoundingClientRect().bottom) / 2;
    else dx = ($('#core').offsetWidth + 12) / 2;
  }
  if (onlyIfHidden) {
    const p = map.latLngToContainerPoint([lat, lon]);
    const free = isPhone() ? p.y < size.y - $('#core').offsetHeight - 30 && p.y > $('#top').getBoundingClientRect().bottom + 50 : p.x < size.x - 2 * dx - 30;
    if (free) return;
  }
  const c = map.unproject(map.project([lat, lon], zoom).add([dx, dy]), zoom);
  if (fly) map.flyTo(c, zoom, { duration: 0.9 }); else map.setView(c, zoom);
}

// ---------- the core sample panel ----------
let marker = null;

let drillId = 0;
const readLines = L.layerGroup().addTo(map); // lines from the spot to what a reading names (areas with `points`)
let drillCount = 0;
// One row per pollutant: plain name, what it is, a coloured level and a bar over the EEA bands (js/air.js).
const aqRow = (r) => `<li class="aq-row" data-level="${r.levelId}">
    <div class="aq-head"><span class="aq-name">${esc(t(`air.${r.key}.name`))}</span><span class="aq-lvl">${esc(t(`air.level.${r.levelId}`))}</span></div>
    <div class="aq-bar" aria-hidden="true"><b style="left:${r.pos}%"></b></div>
    <p class="aq-foot"><span>${esc(t(`air.${r.key}.what`))}</span><span class="aq-raw">${r.value} µg/m³</span></p></li>`;
function section(s, i) {
  const u = ui(s.id);
  return `<section class="stratum s-${s.id}" id="st-${s.id}" style="--i:${i}">
    <span class="badge" aria-hidden="true">${u.emoji}</span>
    <header><span class="depth">${esc(u.depth)}</span><h2>${esc(t(`stratum.${s.id}`))}</h2><p>${esc(t(`stratum.${s.id}.tagline`))}</p></header>
    <div class="cards"></div>
  </section>`;
}
// Progress across all the readings of one drill.
const progress = { total: 0, done: 0, failed: 0 };
function updateProgress() {
  const { total, done, failed } = progress;
  $('#progress-fill').style.width = `${total ? (done / total) * 100 : 0}%`;
  const box = $('.progress');
  const finished = total && done >= total;
  box.classList.toggle('done', !!finished);
  $('#progress-text').textContent = finished
    ? `✓ ${t('progress.done', { ok: total - failed, total })}${failed ? ` · ${t('progress.unreachable', { n: failed })}` : ''}`
    : t('progress.drilling', { done, total });
}

function card(stratumId, key, title, sourceId, check = []) {
  const box = $(`#st-${stratumId} .cards`);
  const el = document.createElement('div');
  el.className = 'card loading';
  el.dataset.key = key;
  const src = SOURCES[sourceId];
  el.innerHTML = `<h4>${esc(title)}</h4><div class="body"><span class="dig"><i></i>digging…</span></div>
    <footer><span>${src ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.publisher)}</a> · ${esc(src.licence)}` : ''}</span><span class="foot-r"><span class="vote-slot"></span><button type="button" class="flag" data-report-card title="Report a mistake in this card">🚩 Report</button></span></footer>${checkHtml(check)}`;
  el._check = check;
  if (state.point) {
    const item = spotItem(key);
    countsReady.then(() => { if (el.isConnected) $('.vote-slot', el).innerHTML = votesHtml(item); });
  }
  el.dataset.title = title;
  el.dataset.source = src?.publisher || '';
  el.dataset.osm = sourceId === 'osm' ? '1' : '';
  box.appendChild(el);
  progress.total++;
  updateProgress();
  let settled = false;
  const settle = (failed) => {
    if (settled) return;
    settled = true;
    progress.done++;
    if (failed) progress.failed++;
    updateProgress();
  };
  return {
    el,
    set(html) { el.classList.remove('loading'); el.classList.add('landed'); $('.body', el).innerHTML = html; settle(false); },
    fail(msg, link) {
      el.classList.remove('loading'); el.classList.add('failed');
      $('.body', el).innerHTML = `<p class="muted shrug"><span>${esc(msg)}${link ? ` <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : ''}</span></p>`;
      settle(true);
    },
  };
}

// Street name for the clicked spot, from OpenStreetMap Nominatim (one request per drill).
// Nominatim allows one request per second: wait until the visitor settles on a spot, round the
// point (about 10 m) so nearby clicks share the cached answer, and let politeFetch pace the rest.
async function placeName(lat, lon, stillWanted) {
  await new Promise((r) => setTimeout(r, 700));
  if (!stillWanted()) throw new Error('stale');
  const r = await politeFetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const a = (await r.json()).address || {};
  const street = a.road || a.pedestrian || a.footway || a.path || a.square || a.park || a.neighbourhood;
  const area = a.suburb || a.village || a.city_district || a.town || a.city;
  return { title: street ? `${street}${a.house_number ? ` ${a.house_number}` : ''}` : (area || ''), area: street ? area : '' };
}
async function drill(lat, lon, { pan = false } = {}) {
  const id = ++drillId;
  readLines.clearLayers();
  drillCount++;
  clearHighlight();
  trips.clear();
  nearbyCards.targets.clear();
  state.point = { lat, lon };
  writeHash();
  if (marker) map.removeLayer(marker);
  marker = L.marker([lat, lon], {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: 'drill', html: '<span class="ring"></span><span class="pin"><span><b>⛏️</b></span></span>', iconSize: [0, 0] }),
  }).addTo(map);

  const panel = $('#core');
  closeRoutePanels(); // the route panels and the core sample share the same place
  panel.hidden = false;
  document.body.classList.add('has-core');
  document.body.classList.remove('core-min', 'core-full');
  if (isPhone()) setDrawer(false);
  focusPoint(lat, lon, pan ? Math.max(map.getZoom(), 16) : map.getZoom(), { onlyIfHidden: !pan });

  $('#core-no').textContent = `#${drillCount}`;
  $('#core-place').textContent = 'This spot';
  $('#core-where').textContent = `${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
  placeName(lat, lon, () => id === drillId).then((n) => {
    if (id !== drillId || !n.title) return;
    $('#core-place').textContent = n.title;
    $('#core-where').textContent = `${n.area ? `${n.area} · ` : ''}${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
  }).catch(() => {});
  $('#core-links').innerHTML = `<button type="button" class="flag" data-report-card>🚩 Something wrong here?</button><button type="button" class="flag flag-add" data-suggest>${esc(t('suggest.button'))}</button> <span class="core-lookup">🔎 Check by hand: ${[...new Map(Object.values(LOOKUP).map((l) => [l.text, l])).values()].map((l) => `<a target="_blank" rel="noopener" href="${esc(l.url(lat, lon))}">${esc(l.text)}</a>`).join(' · ')}</span>${SITE.donate ? `<span class="core-coffee">${coffeeHtml(t, esc)}</span>` : ''}`;
  $('#core-nav').innerHTML = STRATA.map((s) => `<button type="button" data-go="${s.id}" style="--c:var(--${s.id})">${ui(s.id).emoji} ${esc(t(s.id === 'nearby' ? 'stratum.nearby.tab' : `stratum.${s.id}`))}</button>`).join('');
  $('#strata').after($('#core-links')); // out of the way before the readings are replaced
  $('#strata').innerHTML = STRATA.map(section).join('');
  placeCoreLinks();
  $('#core').classList.remove('folded');
  $('#st-sky .cards')?.insertAdjacentHTML('afterend', VRESTO_BTN);
  $('#st-surface .cards')?.insertAdjacentHTML('afterend', '<p class="sat-ask"><button type="button" class="pill" data-sat>🛰️ Show the latest satellite image here</button></p>');
  $('#strata').scrollTop = 0;
  markNav();
  renderLegends();
  progress.total = 0; progress.done = 0; progress.failed = 0;
  const alive = () => id === drillId;

  // Sky
  const w = card('sky', 'weather', 'Weather now and rain in the next 24 hours', 'openmeteo', [{ text: 'raw forecast', href: API_URLS.weather(lat, lon) }, ...(CITY.weatherFallback ? [CITY.weatherFallback] : [])]);
  weather(lat, lon).then((j) => {
    if (!alive()) return;
    const c = j.current;
    const probs = j.hourly.precipitation_probability || [];
    const mm = j.hourly.precipitation || [];
    const times = j.hourly.time || [];
    const maxP = Math.max(0, ...probs);
    const next3 = mm.slice(0, 3).reduce((a, b) => a + (b || 0), 0);
    const firstWet = probs.findIndex((p) => p >= 50);
    const bars = probs.map((p, i) => `<i style="height:${Math.max(4, p)}%;--p:${p};--n:${i}" title="${times[i]?.slice(11, 16)} · ${p}% · ${mm[i]} mm"></i>`).join('');
    const verdict = firstWet === -1 ? `☂️ Leave the umbrella: rain is unlikely in the next 24 hours (highest chance ${maxP}%).`
      : firstWet === 0 ? `☔ Rain is likely right now (${probs[0]}%).`
      : `☔ Rain becomes likely around <b>${times[firstWet].slice(11, 16)}</b> (${probs[firstWet]}%).`;
    w.set(`<div class="wx"><span class="emo" aria-hidden="true">${wmoEmoji(c.weather_code)}</span>
        <div><p class="big">${Math.round(c.temperature_2m)} °C</p><p>${esc(WMO[c.weather_code] || 'weather code ' + c.weather_code)} · wind ${Math.round(c.wind_speed_10m)} km/h</p></div></div>
      <p>${verdict}${next3 > 0 ? ` About ${next3.toFixed(1)} mm expected in the next 3 hours.` : ''}</p>
      <div class="bars" aria-label="Chance of rain per hour">${bars}</div>
      <div class="bars-axis"><span>now</span><span>+12 h</span><span>+24 h</span></div>`);
  }).catch(() => alive() && w.fail('The forecast service did not answer.', CITY.weatherFallback));

  const aq = card('sky', 'air', 'Air quality', 'openmeteo', [{ text: 'raw model values', href: API_URLS.air(lat, lon) }, { text: 'IRCEL measurements', href: 'https://www.irceline.be/en' }]);
  airQuality(lat, lon).then((j) => {
    if (!alive()) return;
    const got = latestAir(j);
    if (!got) { aq.fail(t('air.none'), { href: 'https://www.irceline.be/en', text: 'IRCEL-CELINE' }); return; }
    const c = got.values;
    const [, level, face] = AQI.find(([max]) => c.european_aqi <= max) || [];
    const pos = Math.min(100, Math.max(0, c.european_aqi));
    const rows = rateAir(c);
    const main = worstAir(rows);
    aq.set(`<p class="big">${face} ${esc(t(`air.level.${level}`))} <small>· ${esc(t('air.index'))} ${Math.round(c.european_aqi)}</small></p>
      ${got.late ? `<p class="muted">${esc(t('air.late', { time: String(got.time).slice(11, 16) }))}</p>` : ''}
      <div class="gauge" aria-hidden="true"><b style="left:${pos}%"></b><span style="left:0">${esc(t('air.level.good'))}</span><span style="right:0">${esc(t('air.level.very_poor'))}</span></div>
      <p class="aq-sum">${esc(t(`air.advice.${level}`))}${main && main.level > 0 ? ` ${esc(t('air.main', { name: t(`air.${main.key}.name`) }))}` : ''}</p>
      <ul class="aq-list">${rows.map(aqRow).join('')}</ul>
      <p class="explain">${esc(t('air.explain'))}</p>`);
  }).catch(() => alive() && aq.fail('The air quality service did not answer.', { href: 'https://www.irceline.be/en', text: 'IRCEL-CELINE' }));

  // Surface: elevation, shown as a stack of 3 m storeys.
  const el = card('surface', 'elev', 'Height above sea level', 'openmeteo', [{ text: 'raw value', href: API_URLS.elevation(lat, lon) }, lookupLink('dv', lat, lon)]);
  elevation(lat, lon).then((h) => {
    if (!alive()) return;
    const floors = Math.max(0, Math.round(h / 3));
    const stack = Array.from({ length: Math.min(floors, 14) }, (_, i) => `<i style="--n:${i}"></i>`).join('');
    el.set(`<div class="elev"><div class="stack" aria-hidden="true">${stack}</div><div>
        <p class="big">⛰️ ${Math.round(h)} m</p>
        <p>${floors ? `About ${floors} storeys above sea level.` : 'Practically at sea level.'}</p></div></div>
      <p class="explain">Copernicus DEM, 90 m resolution. For 1 m detail turn on the terrain height layer.</p>`);
  }).catch(() => alive() && el.fail('The elevation service did not answer.'));

  // WMS strata. `found` holds each layer's answer, so a card can say when a newer layer covers
  // the spot too (a layer's `supersededBy`, like the 1970s zoning plan and the newer plans).
  const found = {};
  for (const cfg of OVERLAYS.filter((o) => o.query)) {
    const lyr = cfg.layer || cfg.fallback;
    const c = card(cfg.group, cfg.id, tn(cfg.name), cfg.source, [
      ...(lyr && cfg.kind !== 'worldcover' ? [{ text: 'raw answer', href: featureInfoUrl(cfg.url, lyr, lat, lon, cfg.radius || 15) }] : []),
      lookupLink(cfg.source, lat, lon)]);
    found[cfg.id] = (async () => {
      if (cfg.kind === 'areas') {
        try { await loadAreas(cfg); } catch {
          if (!alive()) return;
          // Areas asked live (cfg.loadAreas) fail when the publisher's service is down; a saved file
          // (cfg.areasUrl) fails when it has not been written yet. Say which, in plain words.
          const publisher = SOURCES[cfg.source]?.publisher || SOURCES[cfg.source]?.title || '';
          const why = cfg.loadAreas ? t('areas.down', { publisher }) : t('areas.unsaved');
          // A simpler answer from another of the publisher's services, when the city gives one (cfg.fallbackInfo).
          if (cfg.fallbackInfo) {
            const res = await featureInfo(cfg.fallbackInfo.url, cfg.fallbackInfo.layer, lat, lon, 15, ['text/html']).catch(() => null);
            if (!alive()) return;
            const f = res?.features?.[0];
            if (f) return c.set(`${cfg.fallbackInfo.render(f, { t, esc })}<p class="muted">${esc(t('areas.down.partial', { publisher }))}</p>${cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''}`);
          }
          c.fail(why, lookupLink(cfg.source, lat, lon));
          return;
        }
        if (!alive()) return;
        const here = (cfg.areas || []).filter((a) => a.polygons.some((p) => inPolygon(lat, lon, p)));
        const body = here.length
          ? here.map((a) => `<p><i class="sw sw-fill" style="--c:${esc(a.color)};--c2:${esc(a.color)};--s:rgba(0,0,0,.25);--o:0.6" aria-hidden="true"></i> <b>${esc(a.label)}</b>${a.info ? `<br>${esc(a.info)}` : ''}</p>${cfg.reading ? cfg.reading(a, [lat, lon], { t, esc, fmt: (n, d) => n.toLocaleString(document.documentElement.lang || 'en', { minimumFractionDigits: d, maximumFractionDigits: d }) }) : ''}`).join('')
          : `<p class="muted">${esc((cfg.noneKey && t(cfg.noneKey)) || cfg.none || 'Nothing mapped at this spot.')}</p>`;
        if (cfg.reading && state.layers.has(cfg.id)) {
          // A thin dashed line from the spot to each point the reading names (for sewage: the treatment
          // plant), taken off with the spot. Only drawn when the person has that layer switched on: on an
          // ordinary drill a line to the sewage plant is noise, and the card already names the plant.
          // The point is drawn and named at the line's end; the line says what it is on hover.
          for (const a of here) for (const p of a.points || []) {
            const name = cfg.pointName ? cfg.pointName(p, t) : p.name || '';
            const tip = `<b>${esc(name)}</b><br><small>${esc(t('reading.line', { layer: tn(cfg.name), area: a.label }))}</small>`;
            L.polyline([[lat, lon], [p.lat, p.lon]], { color: a.stroke || a.color, weight: 2, opacity: 0.9, dashArray: '4 6' }).bindTooltip(tip, { sticky: true }).addTo(readLines);
            L.polyline([[lat, lon], [p.lat, p.lon]], { color: '#000', weight: 12, opacity: 0 }).bindTooltip(tip, { sticky: true }).addTo(readLines); // easier to hover
            L.marker([p.lat, p.lon], {
              keyboard: false, zIndexOffset: 400,
              icon: L.divIcon({ className: 'ta-plant ta-read', html: `${cfg.pointIcon || '📍'}<span>${esc(name)}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
            }).bindTooltip(tip).addTo(readLines);
          }
        }
        return c.set(body + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''));
      }
      if (cfg.kind === 'worldcover') {
        let code = null;
        try { code = await landCoverAt(lat, lon); } catch { if (alive()) c.fail('The land cover map could not be read. Try reloading the page.', { href: WC_VIEWER, text: 'Look it up in the Terrascope viewer' }); return; }
        if (!alive()) return;
        if (!code) return c.set(`<p class="muted">This spot is outside the land cover map we keep for the ${esc(CITY.name)} area.</p>`);
        return c.set(propsHtml([{ class_code: code }], cfg) + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''));
      }
      const res = await resolveLayer(cfg);
      if (!alive()) return;
      if (!res.name) return c.fail('This layer could not be found on the service today.', lookupLink(cfg.source, lat, lon));
      const info = await featureInfo(cfg.url, res.name, lat, lon, cfg.radius || 15, cfg.infoFormat ? [].concat(cfg.infoFormat) : undefined);
      if (!alive()) return;
      if (info.error) return c.fail(`Live lookup ${info.error}.`, { ...lookupLink(cfg.source, lat, lon), text: 'Look it up by hand' });
      if (!info.features.length) { c.set(`<p class="muted">${cfg.radius && !cfg.radiusForScale ? `Nothing within about ${cfg.radius} m.` : 'Nothing mapped at this spot.'}</p>`); return info; }
      const body = propsHtml(info.features, cfg) + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : '');
      c.set(body);
      const newer = cfg.supersededBy && OVERLAYS.find((o) => o.id === cfg.supersededBy);
      if (newer) {
        found[newer.id]?.then((n) => {
          // Drafts do not replace anything yet: only plans past drafting count, when the layer knows phases.
          const count = newer.plan ? plansBeyondDraft(n?.features || [], newer.plan).length : n?.features?.length;
          if (alive() && count) c.set(`<p class="warn">⚠️ ${esc(t('zoning.superseded', { layer: tn(newer.name) }))}</p>${body}`);
        });
      }
      return info;
    })().catch(() => { if (alive()) c.fail('Lookup failed.'); return null; });
  }

  // Home: buying, renting, safety
  if (HOUSING) homeCards({ card, esc, lat, lon, alive });

  // Nearby
  nearbyCards.lat = lat; nearbyCards.lon = lon; nearbyCards.nb = null; nearbyCards.rc = null;
  $('#st-nearby .cards').insertAdjacentHTML('beforebegin', reachControlsHtml());
  forgetCard();
  nearbyCards.all = false;
  // What is near comes first: it is why most people drill. The cityScore sums it up below.
  const nb = card('nearby', 'nearby', t('near.title'), 'osm', [lookupLink('osm', lat, lon)]);
  placesReady().then((p) => {
    if (!alive()) return;
    if (!p || p.failed) return nb.fail(t('near.failed'));
    nearbyCards.nb = nb;
    refreshNearby();
  });
  const ev = card('nearby', 'services', t('every.title'), 'osm', [lookupLink('osm', lat, lon)]);
  everydayCard(ev, lat, lon, alive, nearbyCards.targets);

  const rc = card('nearby', 'routes', t('near.routes'), 'osm', [{ text: 'route map', href: `https://hiking.waymarkedtrails.org/#?map=15/${lat}/${lon}` }, lookupLink('osm', lat, lon)]);
  routesReady().then((rs) => {
    if (!alive()) return;
    if (!rs) return rc.fail(t('near.failed'));
    nearbyCards.rc = rc;
    refreshNearby();
  });
  loopsCard(card('nearby', 'loops', t('loops.title'), 'osm', [lookupLink('osm', lat, lon)]), lat, lon);
  if (TRANSIT.providers.length) transitCard(lat, lon, alive);
  updateReach();
}
// ---------- public transport: next departures (js/transit-card.js) ----------
function transitCard(lat, lon, alive) { showDepartures({ card, lat, lon, alive, trips }); }
function markNav() {
  const box = $('#strata');
  let cur = STRATA[0]?.id;
  for (const s of box.querySelectorAll('.stratum')) if (s.offsetTop - box.offsetTop <= box.scrollTop + 40) cur = s.id.slice(3);
  if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) cur = box.querySelector('.stratum:last-of-type')?.id.slice(3) || cur;
  const nav = $('#core-nav');
  const was = nav.querySelector('button.on')?.dataset.go;
  nav.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.go === cur));
  // When the chips sit on one row that scrolls sideways, keep the open one in sight.
  const on = nav.querySelector('button.on');
  if (on && cur !== was && nav.scrollWidth > nav.clientWidth) {
    nav.scrollTo({ left: on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }
}
$('#strata').addEventListener('scroll', () => { markNav(); foldCoreHead(); }, { passive: true });
// A mouse wheel over the one-row chips scrolls them sideways.
$('#core-nav').addEventListener('wheel', (e) => {
  const nav = e.currentTarget;
  if (nav.scrollWidth <= nav.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  nav.scrollLeft += e.deltaY;
  e.preventDefault();
}, { passive: false });
$('#core-nav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-go]');
  if (!b) return;
  const s = $(`#st-${b.dataset.go}`);
  $('#strata').scrollTo({ top: s.offsetTop - $('#strata').offsetTop });
  document.body.classList.remove('core-min');
});

$('#strata').addEventListener('click', (e) => {
  if (!e.target.closest('button[data-sat]')) return;
  const input = document.querySelector('#layers-body input[value="satellite"]');
  if (input.checked) {
    const s = satPanel.scene();
    toast(s ? `🛰️ Already showing the Sentinel-2 image of ${niceDate(s.date)}. Set a cloud limit under Layers for a clearer one.` : '🛰️ Fetching the image…', 4500);
    return;
  }
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  toast('🛰️ Fetching the newest Sentinel-2 image of this spot…');
});

function closeCore() {
  $('#core').hidden = true;
  document.body.classList.remove('has-core', 'core-min', 'core-full');
  if (marker) { map.removeLayer(marker); marker = null; }
  closeReach();
  forgetCard();
  forgetLoops();
  state.point = null;
  drillId++;
  readLines.clearLayers();
  writeHash();
  renderLegends();
}
$('#core-close').addEventListener('click', closeCore);

export { drill, closeCore, focusPoint, initCorePanel };
