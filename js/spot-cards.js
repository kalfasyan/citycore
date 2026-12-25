// What the cards of a core sample say: weather, air, height, and any map service asked about one spot.
// Shared by the city map (js/core-panel.js) and the start map (js/start-spot.js), so it loads no city.
import { latestAir, rate as rateAir, worst as worstAir } from './air.js';
import { AQI, plansBeyondDraft, propsHtml, WMO, wmoEmoji } from './card-format.js';
import { esc } from './dom.js';
import { t } from './i18n.js';
import { politeFetch } from './net.js';
import { featureInfo, resolveLayer } from './wms.js';

/** The weather now and the rain of the next 24 hours, from Open-Meteo's answer. */
export function weatherHtml(j) {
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
  return (`<div class="wx"><span class="emo" aria-hidden="true">${wmoEmoji(c.weather_code)}</span>
      <div><p class="big">${Math.round(c.temperature_2m)} °C</p><p>${esc(WMO[c.weather_code] || 'weather code ' + c.weather_code)} · wind ${Math.round(c.wind_speed_10m)} km/h</p></div></div>
    <p>${verdict}${next3 > 0 ? ` About ${next3.toFixed(1)} mm expected in the next 3 hours.` : ''}</p>
    <div class="bars" aria-label="Chance of rain per hour">${bars}</div>
    <div class="bars-axis"><span>now</span><span>+12 h</span><span>+24 h</span></div>`);
}

// One row per pollutant: plain name, what it is, a coloured level and a bar over the EEA bands (js/air.js).
const aqRow = (r) => `<li class="aq-row" data-level="${r.levelId}">
    <div class="aq-head"><span class="aq-name">${esc(t(`air.${r.key}.name`))}</span><span class="aq-lvl">${esc(t(`air.level.${r.levelId}`))}</span></div>
    <div class="aq-bar" aria-hidden="true"><b style="left:${r.pos}%"></b></div>
    <p class="aq-foot"><span>${esc(t(`air.${r.key}.what`))}</span><span class="aq-raw">${r.value} µg/m³</span></p></li>`;
/** The air now, from Open-Meteo's answer, or null when the model has no reading for this hour yet. */
export function airHtml(j) {
  const got = latestAir(j);
  if (!got) return null;
  const c = got.values;
  const [, level, face] = AQI.find(([max]) => c.european_aqi <= max) || [];
  const pos = Math.min(100, Math.max(0, c.european_aqi));
  const rows = rateAir(c);
  const main = worstAir(rows);
  return (`<p class="big">${face} ${esc(t(`air.level.${level}`))} <small>· ${esc(t('air.index'))} ${Math.round(c.european_aqi)}</small></p>
    ${got.late ? `<p class="muted">${esc(t('air.late', { time: String(got.time).slice(11, 16) }))}</p>` : ''}
    <div class="gauge" aria-hidden="true"><b style="left:${pos}%"></b><span style="left:0">${esc(t('air.level.good'))}</span><span style="right:0">${esc(t('air.level.very_poor'))}</span></div>
    <p class="aq-sum">${esc(t(`air.advice.${level}`))}${main && main.level > 0 ? ` ${esc(t('air.main', { name: t(`air.${main.key}.name`) }))}` : ''}</p>
    <ul class="aq-list">${rows.map(aqRow).join('')}</ul>
    <p class="explain">${esc(t('air.explain'))}</p>`);
}

/** Height above sea level, shown as a stack of 3 m storeys. `more`: a sentence after the source. */
export function elevationHtml(h, more = '') {
  const floors = Math.max(0, Math.round(h / 3));
  const stack = Array.from({ length: Math.min(floors, 14) }, (_, i) => `<i style="--n:${i}"></i>`).join('');
  return (`<div class="elev"><div class="stack" aria-hidden="true">${stack}</div><div>
      <p class="big">⛰️ ${Math.round(h)} m</p>
      <p>${floors ? `About ${floors} storeys above sea level.` : 'Practically at sea level.'}</p></div></div>
    <p class="explain">Copernicus DEM, 90 m resolution.${esc(more)}</p>`);
}

/**
 * One map service asked about one spot. { html, features } for the card, or { fail: why, byHand } when it
 * could not be read (byHand: the publisher's own viewer may still know).
 */
export async function readLayer(cfg, lat, lon) {
  const res = await resolveLayer(cfg);
  if (!res.name) return { fail: 'This layer could not be found on the service today.' };
  const info = await featureInfo(cfg.url, res.name, lat, lon, cfg.radius || 15, cfg.infoFormat ? [].concat(cfg.infoFormat) : undefined);
  if (info.error) return { fail: `Live lookup ${info.error}.`, byHand: true };
  if (!info.features.length) return { features: [], html: `<p class="muted">${esc(cfg.none || (cfg.radius && !cfg.radiusForScale ? `Nothing within about ${cfg.radius} m.` : 'Nothing mapped at this spot.'))}</p>` };
  return { features: info.features, html: propsHtml(info.features, cfg) + (cfg.explain ? `<p class="explain">${esc(cfg.explain)}</p>` : '') };
}

/** The warning on a card when a newer layer covers the spot too (cfg.supersededBy), or ''. Drafts do not replace
 *  anything yet: only plans past drafting count, when the newer layer knows phases. */
export function supersededHtml(newer, name, features = []) {
  const n = newer.plan ? plansBeyondDraft(features, newer.plan).length : features.length;
  return n ? `<p class="warn">⚠️ ${esc(t('zoning.superseded', { layer: name }))}</p>` : '';
}

/** What OpenStreetMap calls a spot: { title, area }, and the country and regions (ISO 3166-2) it is in. */
export async function placeAt(lat, lon) {
  const r = await politeFetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const a = (await r.json()).address || {};
  const street = a.road || a.pedestrian || a.footway || a.path || a.square || a.park || a.neighbourhood;
  const area = a.suburb || a.village || a.city_district || a.town || a.city || a.municipality;
  return {
    title: street ? `${street}${a.house_number ? ` ${a.house_number}` : ''}` : (area || ''), area: street ? area || '' : '',
    country: (a.country_code || '').toUpperCase() || null, iso: Object.entries(a).filter(([k]) => k.startsWith('ISO3166-2')).map(([, v]) => v),
  };
}
