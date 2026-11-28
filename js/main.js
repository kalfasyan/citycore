import { LEUVEN, SOURCES, BASEMAPS, OVERLAYS, PLACES, ROUTES, STRATA, GLOSSARY, LINKS } from './config.js';
import { resolveLayer, featureInfo } from './wms.js';
import { loadPlaces, loadRoutes, loadBoundary, weather, airQuality, elevation, radarFrames, distance } from './data.js';

const L = window.L;
const $ = (s, el = document) => el.querySelector(s);
// 'Benches' -> 'Bench', 'Libraries' -> 'Library', 'Outdoor fitness' stays.
const one = (s) => s.replace(/(ch|sh)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- state in the URL: #p=lat,lon&b=base&l=a,b ----------
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const p = h.get('p')?.split(',').map(Number);
  return {
    point: p && p.length === 2 && p.every(Number.isFinite) ? { lat: p[0], lon: p[1] } : null,
    base: h.get('b') || 'light',
    layers: new Set((h.get('l') || '').split(',').filter(Boolean)),
  };
}
const state = readHash();
function writeHash() {
  const h = new URLSearchParams();
  if (state.point) h.set('p', `${state.point.lat.toFixed(5)},${state.point.lon.toFixed(5)}`);
  if (state.base !== 'light') h.set('b', state.base);
  if (state.layers.size) h.set('l', [...state.layers].join(','));
  history.replaceState(null, '', `#${String(h).replace(/%2C/g, ',')}`);
}

// ---------- map ----------
const map = L.map('map', { zoomControl: false, minZoom: 11, maxBounds: [[50.6, 4.2], [51.15, 5.2]] })
  .setView(LEUVEN.center, LEUVEN.zoom);
L.control.zoom({ position: 'bottomleft' }).addTo(map);
L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');

const baseLayers = {};
for (const b of BASEMAPS) {
  baseLayers[b.id] = L.tileLayer(b.url, {
    maxZoom: 21, maxNativeZoom: b.maxNativeZoom, className: b.className || '',
    attribution: `${esc(SOURCES[b.source].publisher)} (${esc(SOURCES[b.source].licence)})`,
  });
}
function setBase(id) {
  if (!baseLayers[id]) id = 'light';
  Object.values(baseLayers).forEach((l) => map.removeLayer(l));
  baseLayers[id].addTo(map).bringToBack();
  state.base = id;
  document.querySelectorAll('input[name=base]').forEach((i) => { i.checked = i.value === id; });
  writeHash();
}

// ---------- overlay layers ----------
const overlayLayers = {};
async function overlayLayer(cfg) {
  if (overlayLayers[cfg.id]) return overlayLayers[cfg.id];
  let layer = null;
  if (cfg.kind === 'rainviewer') {
    try {
      const { host, frames } = await radarFrames();
      const f = frames[frames.length - 1];
      if (f) {
        layer = L.tileLayer(`${host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, {
          opacity: cfg.opacity, maxNativeZoom: 7, maxZoom: 21, attribution: 'Radar: RainViewer',
        });
        layer._label = new Date(f.time * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' });
      }
    } catch { /* handled below */ }
  } else {
    const res = await resolveLayer(cfg);
    if (res.name) {
      layer = L.tileLayer.wms(cfg.url, {
        layers: res.name, format: 'image/png', transparent: true, version: '1.3.0', opacity: cfg.opacity,
        maxZoom: 21, minZoom: cfg.minZoom || 0, attribution: esc(SOURCES[cfg.source].publisher),
      });
    }
  }
  overlayLayers[cfg.id] = layer;
  return layer;
}

async function toggleOverlay(cfg, on) {
  const row = document.querySelector(`[data-layer="${cfg.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    const layer = await overlayLayer(cfg);
    if (!layer) {
      if (status) status.textContent = 'not available right now';
      row?.querySelector('input')?.removeAttribute('checked');
      if (row) row.querySelector('input').checked = false;
      state.layers.delete(cfg.id);
      writeHash();
      return;
    }
    layer.addTo(map);
    if (status) status.textContent = layer._label ? `frame ${layer._label}` : (cfg.minZoom && map.getZoom() < cfg.minZoom ? 'zoom in to see' : '');
    state.layers.add(cfg.id);
  } else {
    if (overlayLayers[cfg.id]) map.removeLayer(overlayLayers[cfg.id]);
    if (status) status.textContent = '';
    state.layers.delete(cfg.id);
  }
  writeHash();
}

// Layers that a server draws only when zoomed in: keep their 'zoom in to see' hint current.
map.on('zoomend', () => {
  for (const cfg of OVERLAYS.filter((o) => o.minZoom && state.layers.has(o.id))) {
    const status = document.querySelector(`[data-layer="${cfg.id}"] .status`);
    if (status) status.textContent = map.getZoom() < cfg.minZoom ? 'zoom in to see' : '';
  }
});

// ---------- everyday places ----------
let places = null;
const placeLayers = {};
const placesReady = loadPlaces().then((p) => { places = p; return p; }).catch(() => null);

function placeLayer(p) {
  if (placeLayers[p.id]) return placeLayers[p.id];
  const g = L.layerGroup();
  for (const pt of places?.[p.id] || []) {
    L.marker([pt.lat, pt.lon], {
      icon: L.divIcon({ className: 'poi', html: `<span style="--c:${p.color}">${p.icon}</span>`, iconSize: [24, 24], iconAnchor: [12, 12] }),
      title: pt.name || p.name,
    }).bindPopup(`<b>${esc(pt.name || one(p.name))}</b>${Object.entries(pt.tags).map(([k, v]) => `<br><small>${esc(k.replace(/_/g, ' '))}: ${esc(v)}</small>`).join('')}`)
      .addTo(g);
  }
  placeLayers[p.id] = g;
  return g;
}

async function togglePlace(p, on) {
  const row = document.querySelector(`[data-layer="${p.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    await placesReady;
    if (!places) { if (status) status.textContent = 'OpenStreetMap did not answer'; return; }
    placeLayer(p).addTo(map);
    if (status) status.textContent = `${places[p.id].length}`;
    state.layers.add(p.id);
  } else {
    if (placeLayers[p.id]) map.removeLayer(placeLayers[p.id]);
    if (status) status.textContent = '';
    state.layers.delete(p.id);
  }
  writeHash();
}

// ---------- signposted routes (lines) ----------
let routes = null;
const routeLayers = {};
const routesReady = loadRoutes().then((r) => { routes = r; return r; }).catch(() => null);

function routeLayer(r) {
  if (routeLayers[r.id]) return routeLayers[r.id];
  const g = L.layerGroup();
  for (const rt of routes?.[r.id] || []) {
    L.polyline(rt.lines, { color: r.color, weight: 3, opacity: 0.75 })
      .bindPopup(`<b>${esc(rt.name || one(r.name))}</b>${rt.ref && rt.ref !== rt.name ? `<br><small>ref ${esc(rt.ref)}</small>` : ''}`)
      .addTo(g);
  }
  routeLayers[r.id] = g;
  return g;
}

async function toggleRoute(r, on) {
  const row = document.querySelector(`[data-layer="${r.id}"]`);
  const status = row?.querySelector('.status');
  if (on) {
    if (status) status.textContent = 'loading…';
    await routesReady;
    if (!routes) { if (status) status.textContent = 'OpenStreetMap did not answer'; return; }
    routeLayer(r).addTo(map);
    if (status) status.textContent = `${routes[r.id].length}`;
    state.layers.add(r.id);
  } else {
    if (routeLayers[r.id]) map.removeLayer(routeLayers[r.id]);
    if (status) status.textContent = '';
    state.layers.delete(r.id);
  }
  writeHash();
}

// ---------- layer drawer ----------
function buildDrawer() {
  const el = $('#layers-body');
  const baseHtml = BASEMAPS.map((b) => `
    <label class="row"><input type="radio" name="base" value="${b.id}"> <span>${esc(b.name)}</span></label>`).join('');
  const groups = STRATA.filter((s) => s.id !== 'nearby').map((s) => {
    const items = OVERLAYS.filter((o) => o.group === s.id);
    if (!items.length) return '';
    return `<h3 class="g-${s.id}">${esc(s.name)}</h3>` + items.map((o) => `
      <label class="row" data-layer="${o.id}" title="${esc(o.explain || '')}">
        <input type="checkbox" value="${o.id}"> <span>${esc(o.name)}</span> <em class="status"></em>
      </label>`).join('');
  }).join('');
  const placeHtml = `<h3 class="g-nearby">Everyday places</h3>` + PLACES.map((p) => `
      <label class="row" data-layer="${p.id}">
        <input type="checkbox" value="${p.id}"> <span>${p.icon} ${esc(p.name)}</span> <em class="status"></em>
      </label>`).join('');
  const routeHtml = `<h3 class="g-nearby">Routes and trails</h3>` + ROUTES.map((r) => `
      <label class="row" data-layer="${r.id}">
        <input type="checkbox" value="${r.id}"> <span>${r.icon} ${esc(r.name)}</span> <em class="status"></em>
      </label>`).join('');
  el.innerHTML = `<h3>Base map</h3>${baseHtml}${groups}${placeHtml}${routeHtml}`;

  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'base') return setBase(t.value);
    const o = OVERLAYS.find((x) => x.id === t.value);
    if (o) return toggleOverlay(o, t.checked);
    const p = PLACES.find((x) => x.id === t.value);
    if (p) return togglePlace(p, t.checked);
    const r = ROUTES.find((x) => x.id === t.value);
    if (r) return toggleRoute(r, t.checked);
  });
}

// ---------- the core sample panel ----------
let marker = null;
let drillId = 0;

const WMO = {
  0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain',
  66: 'freezing rain', 67: 'heavy freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light showers', 81: 'showers', 82: 'violent showers', 85: 'snow showers', 86: 'heavy snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};
const WORLDCOVER = { 10: 'Trees', 20: 'Shrubland', 30: 'Grassland', 40: 'Cropland', 50: 'Built-up', 60: 'Bare or sparse vegetation', 70: 'Snow and ice', 80: 'Open water', 90: 'Herbaceous wetland', 95: 'Mangroves', 100: 'Moss and lichen' };
const AQI = [[20, 'good'], [40, 'fair'], [60, 'moderate'], [80, 'poor'], [100, 'very poor'], [Infinity, 'extremely poor']];

function translate(s) {
  const k = String(s).trim().toLowerCase();
  return GLOSSARY[k] ? `${GLOSSARY[k]} <span class="nl">(${esc(s)})</span>` : esc(s);
}
const BORING = /^(fid|gid|id|objectid|oidn|uidn|shape.*|geom.*|the_geom|bbox|ogc_fid|lengte|oppervl|area|perimeter|versie.*|datum.*|lbl.*|grbref|grb.*ref|uri|url|link|kleur|color|style.*)$/i;

function propsHtml(feats, cfg) {
  if (cfg.id === 'worldcover') {
    const v = Object.values(feats[0] || {}).map(Number).find((n) => WORLDCOVER[n]);
    if (v) return `<p class="big">${WORLDCOVER[v]}</p>`;
  }
  if (cfg.classes) {
    // Coded values with a legend in config: show the class, worst first.
    const codes = feats.map((f) => Number(f[cfg.classes.field])).filter((n) => cfg.classes.values[n]);
    if (codes.length) return `<p class="big">${esc(cfg.classes.values[Math.max(...codes)])}</p>`;
  }
  if (cfg.fields) feats = feats.map((f) => Object.fromEntries(cfg.fields.filter((k) => f[k] != null && f[k] !== '').map((k) => [k, f[k]])));
  return feats.slice(0, 3).map((f) => {
    const rows = Object.entries(f).filter(([k, v]) => v !== null && v !== '' && !BORING.test(k) && String(v).length < 200).slice(0, 6);
    if (!rows.length) return '<p class="muted">Mapped here (no details returned).</p>';
    return `<dl>${rows.map(([k, v]) => `<dt>${translate(k.replace(/_/g, ' '))}</dt><dd>${translate(v)}</dd>`).join('')}</dl>`;
  }).join('');
}

function section(s) {
  return `<section class="stratum s-${s.id}" id="st-${s.id}">
    <header><h2>${esc(s.name)}</h2><p>${esc(s.tagline)}</p></header>
    <div class="cards"></div>
  </section>`;
}

function card(stratumId, key, title, sourceId) {
  const box = $(`#st-${stratumId} .cards`);
  const el = document.createElement('div');
  el.className = 'card loading';
  el.dataset.key = key;
  const src = SOURCES[sourceId];
  el.innerHTML = `<h4>${esc(title)}</h4><div class="body"><span class="spinner"></span></div>
    <footer>${src ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.publisher)}</a> · ${esc(src.licence)}` : ''}</footer>`;
  box.appendChild(el);
  return {
    set(html) { el.classList.remove('loading'); $('.body', el).innerHTML = html; },
    fail(msg, link) {
      el.classList.remove('loading'); el.classList.add('failed');
      $('.body', el).innerHTML = `<p class="muted">${esc(msg)}${link ? ` <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : ''}</p>`;
    },
  };
}

async function drill(lat, lon, { pan = false } = {}) {
  const id = ++drillId;
  state.point = { lat, lon };
  writeHash();
  if (marker) marker.setLatLng([lat, lon]); else marker = L.marker([lat, lon], { icon: L.divIcon({ className: 'drill', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(map);
  if (pan) map.setView([lat, lon], Math.max(map.getZoom(), 16));

  const panel = $('#core');
  panel.hidden = false;
  document.body.classList.add('has-core');
  map.invalidateSize();
  $('#core-where').textContent = `${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
  $('#core-links').innerHTML = `Check by hand: <a target="_blank" rel="noopener" href="${LINKS.geopunt(lat, lon)}">Geopunt</a> · <a target="_blank" rel="noopener" href="${LINKS.dov(lat, lon)}">DOV underground</a> · <a target="_blank" rel="noopener" href="${LINKS.erfgoed(lat, lon)}">Heritage</a> · <a target="_blank" rel="noopener" href="${LINKS.osm(lat, lon)}">OSM</a>`;
  $('#strata').innerHTML = STRATA.map(section).join('');
  $('#strata').scrollTop = 0;
  const alive = () => id === drillId;

  // Sky
  const w = card('sky', 'weather', 'Weather now and rain in the next 24 hours', 'openmeteo');
  weather(lat, lon).then((j) => {
    if (!alive()) return;
    const c = j.current;
    const probs = j.hourly.precipitation_probability || [];
    const mm = j.hourly.precipitation || [];
    const times = j.hourly.time || [];
    const maxP = Math.max(0, ...probs);
    const next3 = mm.slice(0, 3).reduce((a, b) => a + (b || 0), 0);
    const firstWet = probs.findIndex((p) => p >= 50);
    const bars = probs.map((p, i) => `<i style="height:${Math.max(2, p)}%" title="${times[i]?.slice(11, 16)} · ${p}% · ${mm[i]} mm"></i>`).join('');
    w.set(`<p class="big">${Math.round(c.temperature_2m)} °C, ${esc(WMO[c.weather_code] || 'weather code ' + c.weather_code)}</p>
      <p>${firstWet === -1 ? `Rain is unlikely in the next 24 hours (highest chance ${maxP}%).` : firstWet === 0 ? `Rain is likely right now (${probs[0]}%).` : `Rain becomes likely around <b>${times[firstWet].slice(11, 16)}</b> (${probs[firstWet]}%).`}
      ${next3 > 0 ? ` About ${next3.toFixed(1)} mm expected in the next 3 hours.` : ''} Wind ${Math.round(c.wind_speed_10m)} km/h.</p>
      <div class="bars" aria-label="Chance of rain per hour">${bars}</div>
      <div class="bars-axis"><span>now</span><span>+12 h</span><span>+24 h</span></div>`);
  }).catch(() => alive() && w.fail('The forecast service did not answer.', { href: 'https://www.meteo.be/en/leuven', text: 'KMI forecast for Leuven' }));

  const aq = card('sky', 'air', 'Air quality', 'openmeteo');
  airQuality(lat, lon).then((j) => {
    if (!alive()) return;
    const c = j.current;
    const label = AQI.find(([max]) => c.european_aqi <= max)?.[1];
    aq.set(`<p class="big">European AQI ${Math.round(c.european_aqi)}: ${label}</p>
      <dl><dt>PM2.5</dt><dd>${c.pm2_5} µg/m³</dd><dt>NO₂</dt><dd>${c.nitrogen_dioxide} µg/m³</dd><dt>Ozone</dt><dd>${c.ozone} µg/m³</dd></dl>
      <p class="muted">Model estimate (Copernicus CAMS, about 10 km grid), not a street-level measurement.</p>`);
  }).catch(() => alive() && aq.fail('The air quality service did not answer.', { href: 'https://www.irceline.be/en', text: 'IRCEL-CELINE' }));

  // Surface: elevation
  const el = card('surface', 'elev', 'Height above sea level', 'openmeteo');
  elevation(lat, lon).then((h) => alive() && el.set(`<p class="big">${Math.round(h)} m</p><p class="muted">Copernicus DEM, 90 m resolution. For 1 m detail turn on the terrain height layer.</p>`))
    .catch(() => alive() && el.fail('The elevation service did not answer.'));

  // WMS strata
  for (const cfg of OVERLAYS.filter((o) => o.query)) {
    const c = card(cfg.group, cfg.id, cfg.name, cfg.source);
    (async () => {
      const res = await resolveLayer(cfg);
      if (!alive()) return;
      if (!res.name) return c.fail('This layer could not be found on the service today.', { href: LINKS.geopunt(lat, lon), text: 'Look it up on Geopunt' });
      const info = await featureInfo(cfg.url, res.name, lat, lon, cfg.radius || 15, cfg.infoFormat ? [cfg.infoFormat] : undefined);
      if (!alive()) return;
      if (info.error) return c.fail(`Live lookup ${info.error}.`, { href: cfg.source === 'dov' ? LINKS.dov(lat, lon) : LINKS.geopunt(lat, lon), text: 'Look it up by hand' });
      if (!info.features.length) return c.set(`<p class="muted">${cfg.radius ? `Nothing within about ${cfg.radius} m.` : 'Nothing mapped at this spot.'}</p>`);
      c.set(propsHtml(info.features, cfg) + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : ''));
    })().catch(() => alive() && c.fail('Lookup failed.'));
  }

  // Nearby
  const nb = card('nearby', 'nearby', 'Closest of each', 'osm');
  placesReady.then((p) => {
    if (!alive()) return;
    if (!p) return nb.fail('OpenStreetMap (Overpass) did not answer.');
    const here = { lat, lon };
    const rows = PLACES.map((pl) => {
      let best = null;
      for (const pt of p[pl.id]) { const d = distance(here, pt); if (!best || d < best.d) best = { ...pt, d }; }
      return { pl, best };
    }).filter((r) => r.best).sort((a, b) => a.best.d - b.best.d);
    nb.set(`<ul class="nearby">${rows.map(({ pl, best }) => {
      const mins = Math.max(1, Math.round(best.d / 80));
      const far = best.d > 1200;
      return `<li class="${far ? 'far' : ''}"><button data-lat="${best.lat}" data-lon="${best.lon}" title="Show on map">${pl.icon}</button>
        <span><b>${esc(one(pl.name))}</b>${best.name ? ` · ${esc(best.name)}` : ''}</span>
        <em>${best.d < 1000 ? `${Math.round(best.d / 10) * 10} m` : `${(best.d / 1000).toFixed(1)} km`} · ${mins} min walk</em></li>`;
    }).join('')}</ul><p class="muted">Straight-line distance; walking time at 4.8 km/h. Only places inside the city of Leuven are counted.</p>`);
  });

  const rc = card('nearby', 'routes', 'Closest signposted routes', 'osm');
  routesReady.then((rs) => {
    if (!alive()) return;
    if (!rs) return rc.fail('OpenStreetMap (Overpass) did not answer.');
    const here = { lat, lon };
    const rows = ROUTES.map((r) => {
      let best = null;
      for (const rt of rs[r.id]) {
        for (const line of rt.lines) {
          for (const [plat, plon] of line) {
            const d = distance(here, { lat: plat, lon: plon });
            if (!best || d < best.d) best = { name: rt.name, lat: plat, lon: plon, d };
          }
        }
      }
      return { r, best };
    }).filter((x) => x.best).sort((a, b) => a.best.d - b.best.d);
    if (!rows.length) return rc.set('<p class="muted">No signposted routes mapped near here.</p>');
    rc.set(`<ul class="nearby">${rows.map(({ r, best }) => `<li class="${best.d > 1200 ? 'far' : ''}"><button data-lat="${best.lat}" data-lon="${best.lon}" title="Show on map">${r.icon}</button>
        <span><b>${esc(one(r.name))}</b>${best.name ? ` · ${esc(best.name)}` : ''}</span>
        <em>${best.d < 1000 ? `${Math.round(best.d / 10) * 10} m` : `${(best.d / 1000).toFixed(1)} km`}</em></li>`).join('')}</ul>
      <p class="muted">Distance to the nearest point of each kind of route, from OpenStreetMap route relations.</p>`);
  });
}

$('#strata').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-lat]');
  if (b) map.setView([+b.dataset.lat, +b.dataset.lon], 18);
});
$('#core-close').addEventListener('click', () => {
  $('#core').hidden = true;
  document.body.classList.remove('has-core');
  if (marker) { map.removeLayer(marker); marker = null; }
  state.point = null;
  drillId++;
  writeHash();
});
map.on('click', (e) => drill(e.latlng.lat, e.latlng.lng));

// ---------- search (OpenStreetMap Nominatim, limited to Leuven) ----------
$('#search').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('#q').value.trim();
  if (!q) return;
  const out = $('#search-msg');
  out.textContent = 'searching…';
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=be&viewbox=4.62,50.93,4.79,50.83&bounded=1&q=${encodeURIComponent(q)}`);
    const j = await r.json();
    if (!j.length) { out.textContent = 'not found in Leuven'; return; }
    out.textContent = '';
    drill(+j[0].lat, +j[0].lon, { pan: true });
  } catch { out.textContent = 'search unavailable'; }
});

// ---------- Almanac ----------
function buildAlmanac() {
  $('#almanac-body').innerHTML = Object.values(SOURCES).map((s) => `
    <article><h3><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></h3>
      <p>${esc(s.note)}</p>
      <p class="muted">${esc(s.publisher)} · ${esc(s.licence)} · ${esc(s.via)}</p></article>`).join('') +
    `<p class="muted">Everything is fetched live from the publishers when you open the page or click the map; nothing is stored on a server of ours. See <a href="https://github.com/kalfasyan/leuven/blob/main/docs/DATA.md" target="_blank" rel="noopener">docs/DATA.md</a> for the full dataset plan.</p>`;
}
$('#btn-almanac').addEventListener('click', () => $('#almanac').showModal());
$('#almanac-close').addEventListener('click', () => $('#almanac').close());
$('#btn-layers').addEventListener('click', () => {
  document.body.classList.toggle(matchMedia('(max-width: 760px)').matches ? 'drawer-open' : 'drawer-closed');
  setTimeout(() => map.invalidateSize(), 250);
});

// ---------- boot ----------
buildDrawer();
buildAlmanac();
setBase(state.base);
loadBoundary().then((lines) => {
  L.polyline(lines, { color: '#1f2937', weight: 2, opacity: 0.6, dashArray: '6 5', interactive: false }).addTo(map);
}).catch(() => {});
for (const id of state.layers) {
  const input = document.querySelector(`input[value="${id}"]`);
  if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
}
if (state.point) drill(state.point.lat, state.point.lon, { pan: true });
