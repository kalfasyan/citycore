// The sky chip: weather and air at a glance, in the header, without opening anything.
//
// On load it asks the same two Open-Meteo questions as the Sky cards (js/data.js) for the centre of
// the map and shows "☁️ 7° · 🙂" on a button. The button turns amber when rain is near and red when
// the air is poor. A tap opens a small popover (not the core sample): rain over the next 12 hours,
// the air quality with its main pollutants, and three shortcuts: the rain radar, an air quality map
// (a city overlay marked `air: true`) and "Drill this spot". `?sky` in the address opens the popover.
//
// The answer is kept per square of about 5 km (lib/sky.js skyKey), asked again when the map moves to
// another square or after REFRESH_MS, and never while the tab is hidden.

import { map } from './app.js';
import { OVERLAYS } from './config.js';
import { airQuality, weather } from './data.js';
import { $, esc } from './dom.js';
import { t, tn } from './i18n.js';
import { rate as rateAir, worst as worstAir } from './air.js';
import { hourOf, rainChart, rainHours, rainQuarters, skyKey, skySummary } from '../lib/sky.js';

const REFRESH_MS = 15 * 60e3;
const MOVE_WAIT_MS = 800;

/** `drill(lat, lon, opts)` opens the core sample; `showLayer(id)` switches a layer on in the drawer. */
export function initSkyChip({ drill, showLayer, isBooting }) {
  const nav = $('#top > nav');
  if (!nav || $('#btn-sky')) return;
  const btn = document.createElement('button');
  btn.id = 'btn-sky';
  btn.type = 'button';
  btn.className = 'pill pill-sky';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'sky-pop');
  btn.title = t('sky.title');
  btn.innerHTML = `<span class="sky-t" aria-hidden="true">🌡️ …</span><span class="sr-only">${esc(t('sky.title'))}</span>`;
  nav.prepend(btn);

  const pop = document.createElement('section');
  pop.id = 'sky-pop';
  pop.className = 'panel';
  pop.hidden = true;
  pop.setAttribute('aria-label', t('sky.title'));
  document.body.append(pop);

  const airLayer = OVERLAYS.find((o) => o.air);
  const radar = OVERLAYS.find((o) => o.id === 'radar');
  const cache = new Map(); // skyKey -> { at, w, a, lat, lon }
  let cur = null;
  let seq = 0;

  async function load(force = false) {
    if (document.hidden) return;
    const c = map.getCenter();
    const key = skyKey(c.lat, c.lng);
    const hit = cache.get(key);
    if (!force && hit && Date.now() - hit.at < REFRESH_MS) { cur = hit; return paint(); }
    const my = ++seq;
    const [w, a] = await Promise.all([weather(c.lat, c.lng).catch(() => null), airQuality(c.lat, c.lng).catch(() => null)]);
    if (my !== seq) return;
    if (!w && !a) { if (!cur) btn.querySelector('.sky-t').textContent = '🌡️ –'; return; }
    cur = { at: Date.now(), w, a, lat: c.lat, lon: c.lng };
    cache.set(key, cur);
    paint();
  }

  function paint() {
    const s = skySummary(cur.w, cur.a);
    const parts = [`${s.emoji} ${s.temp === null ? '–' : `${s.temp}°`}`];
    if (s.air) parts.push(s.air.face);
    btn.querySelector('.sky-t').textContent = parts.join(' · ');
    btn.dataset.alert = s.alert || '';
    const words = [s.temp === null ? '' : `${s.temp} °C`, rainWords(s.rain), s.air ? t('sky.air', { level: t(`air.level.${s.air.level}`) }) : ''].filter(Boolean).join(' · ');
    btn.title = `${t('sky.title')}: ${words}`;
    btn.querySelector('.sr-only').textContent = btn.title;
    if (!pop.hidden) pop.innerHTML = popHtml(s);
  }

  function rainWords(r) {
    if (!r) return '';
    if (r.state === 'raining') return r.at ? t('sky.rain.until', { time: hourOf(r.at) }) : t('sky.rain.now');
    if (r.state === 'soon' || r.state === 'later') return t('sky.rain.from', { time: hourOf(r.at) });
    return t('sky.rain.dry');
  }

  function popHtml(s) {
    const hours = cur.w ? rainHours(cur.w, 12) : [];
    const quarters = cur.w ? rainQuarters(cur.w, 16) : [];
    // Close up: the next 4 hours every 15 minutes; then the next 12 hours by the hour.
    const close = quarters.length ? `<p class="sky-chart-t">${esc(t('sky.chart.quarters'))}</p>${rainChart(quarters, { tickEvery: 4, nowLabel: t('sky.now'), floor: 0.5 })}` : '';
    const far = hours.length ? `<p class="sky-chart-t">${esc(t('sky.chart.hours'))}</p>${rainChart(hours, { tickEvery: 3, nowLabel: t('sky.now'), height: 32 })}` : '';
    const rain = cur.w ? `<div class="sky-sec"><p class="sky-big">${s.emoji} <b>${s.temp === null ? '–' : `${s.temp} °C`}</b></p>
      <p class="sky-rain" data-state="${esc(s.rain.state)}">${esc(rainWords(s.rain))}</p>
      ${close}${far}${radar ? `<p class="sky-chart-note muted">${esc(t('sky.chart.radar'))}</p>` : ''}</div>`
      : `<p class="muted">${esc(t('sky.weather.failed'))}</p>`;
    let air = `<p class="muted">${esc(t(cur.a ? 'air.none' : 'sky.air.failed'))}</p>`;
    if (s.air) {
      const rows = rateAir(s.air.values);
      const main = worstAir(rows);
      air = `<div class="sky-sec"><p class="sky-air" data-level="${esc(s.air.level)}">${s.air.face} <b>${esc(t(`air.level.${s.air.level}`))}</b> <small class="muted">· ${esc(t('air.index'))} ${s.air.value}</small></p>
        ${s.air.late ? `<p class="muted">${esc(t('air.late', { time: String(s.air.time).slice(11, 16) }))}</p>` : ''}
        <p class="sky-advice">${esc(t(`air.advice.${s.air.level}`))}${main && main.level > 0 ? ` ${esc(t('air.main', { name: t(`air.${main.key}.name`) }))}` : ''}</p>
        <ul class="sky-pol">${rows.map((r) => `<li data-level="${esc(r.levelId)}"><span>${esc(t(`air.${r.key}.name`))}</span><i style="--pos:${r.pos}%"></i><b>${Math.round(r.value)}</b></li>`).join('')}</ul></div>`;
    }
    const acts = [
      radar ? `<button type="button" class="pill" data-sky="radar">🌧️ <span>${esc(t('sky.radar.play'))}</span></button>` : '',
      airLayer ? `<button type="button" class="pill" data-sky="air">🫁 <span>${esc(t('sky.airmap'))}</span></button>` : '',
      `<button type="button" class="pill" data-sky="drill">⛏️ <span>${esc(t('sky.drill'))}</span></button>`,
    ].join('');
    return `<div class="sky-head"><h2>${esc(t('sky.title'))}</h2><button type="button" class="x" data-sky="close" aria-label="${esc(t('sky.close'))}">×</button></div>
      <p class="sky-where muted">${esc(t('sky.where'))}</p>${rain}${air}
      <div class="sky-acts">${acts}</div>
      <p class="sky-src muted">${esc(t('sky.source'))}${airLayer ? ` ${esc(t('sky.airmap.note', { layer: tn(airLayer.name) }))}` : ''}</p>`;
  }

  function open(on) {
    if (on && !cur) { load().then(() => cur && open(true)); return; }
    pop.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    document.body.classList.toggle('sky-open', on);
    if (on) { pop.innerHTML = popHtml(skySummary(cur.w, cur.a)); fit(); pop.querySelector('[data-sky="close"]')?.focus(); }
  }

  // Keep the whole popover on screen, just under the chip, so it can scroll to its last line.
  // Measured rather than guessed: on a phone the header can wrap and the browser's own bars
  // take part of 100vh.
  function fit() {
    if (pop.hidden) return;
    const gap = 8;
    const top = Math.round(btn.getBoundingClientRect().bottom + gap);
    const h = window.visualViewport?.height || window.innerHeight;
    pop.style.top = `${top}px`;
    pop.style.maxHeight = `${Math.max(160, h - top - gap)}px`;
  }
  window.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('resize', fit);

  btn.addEventListener('click', () => open(pop.hidden));
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sky]');
    if (!b) return;
    const what = b.dataset.sky;
    if (what === 'close') { open(false); btn.focus(); return; }
    open(false);
    if (what === 'radar') showLayer(radar.id);
    else if (what === 'air') showLayer(airLayer.id);
    else if (what === 'drill') { const c = map.getCenter(); drill(c.lat, c.lng, { pan: true }); }
  });
  // Escape and a tap elsewhere close it; in the capture phase, so Escape does not also close the core sample.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || pop.hidden) return;
    e.stopImmediatePropagation();
    open(false); btn.focus();
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) open(false);
  });

  let wait = null;
  map.on('moveend', () => { clearTimeout(wait); wait = setTimeout(() => { if (!isBooting()) load(); }, MOVE_WAIT_MS); });
  setInterval(() => load(), REFRESH_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cur && Date.now() - cur.at >= REFRESH_MS) load(); });

  const wantOpen = new URLSearchParams(location.search).has('sky');
  load().then(() => { if (wantOpen && cur) open(true); });
  return { open };
}
