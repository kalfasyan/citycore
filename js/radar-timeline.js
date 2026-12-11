// The rain radar's time slider: the last two hours of RainViewer frames (one every 10 minutes), to
// drag through or play, so the rain can be seen moving. Shown at the bottom of the map while the rain
// radar layer is on (js/overlays.js, kind 'rainviewer').
//
// Only the latest frame loads at first (it is also the one js/overlays.js reads to say "no rain").
// The earlier frames load when the visitor first touches the slider or presses play, as tile layers at
// opacity 0, so moving through them only changes which one shows. The frame list is asked again every
// 10 minutes while the layer is on, and taken up when the slider stands at the latest frame.
// RainViewer's public API offers no forecast frames (checked 2026-12-11: `nowcast` is empty), so the
// slider ends at the latest radar picture; the "Weather and air now" chart gives the forecast.

import { esc } from './dom.js';
import { t } from './i18n.js';

const STEP_MS = 700; // per frame while playing
const HOLD_MS = 1800; // at the latest frame before playing again from the start
const REFRESH_MS = 10 * 60e3;

/** "15:40" and how long ago, for a frame time (seconds) in the city's time zone. Pure. */
export function frameLabel(time, now, timeZone) {
  const clock = new Date(time * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone });
  const ago = Math.max(0, Math.round((now - time * 1000) / 60e3));
  return { clock, ago };
}

/**
 * A layer group for the radar with its slider. `frames` from RainViewer's weather-maps.json (radar.past),
 * `tileUrl(frame)` its tile address, `opts` the tile layer options. `latest` is the latest frame's
 * layer, already made (js/overlays.js watches it). `load()` asks for the frame list again.
 */
export function radarTimeline({ L, map, cfg, frames, tileUrl, opts, latest, load, timeZone }) {
  const group = L.layerGroup([latest]);
  let list = frames.slice();
  let layers = list.map((f, i) => (i === list.length - 1 ? latest : null));
  let at = list.length - 1;
  let timer = null;
  let refresh = null;
  let loadedAll = false;

  const box = document.createElement('div');
  box.className = 'radar-tl panel';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', t('radar.tl.aria'));
  const render = () => {
    box.innerHTML = `<button type="button" class="radar-play" aria-label="${esc(t('radar.tl.play'))}">▶</button>
      <input type="range" min="0" max="${list.length - 1}" step="1" value="${at}" aria-label="${esc(t('radar.tl.slider'))}">
      <output class="radar-when" aria-live="off"></output>
      <div class="radar-ticks" aria-hidden="true">${list.map((f, i) => (i % 3 === 0 || i === list.length - 1 ? `<span style="left:${(i / Math.max(1, list.length - 1)) * 100}%">${esc(frameLabel(f.time, Date.now(), timeZone).clock)}</span>` : '')).join('')}</div>`;
    label();
  };
  const label = () => {
    const f = list[at];
    if (!f) return;
    const { clock, ago } = frameLabel(f.time, Date.now(), timeZone);
    const out = box.querySelector('.radar-when');
    out.textContent = at === list.length - 1 ? t('radar.tl.latest', { time: clock, n: ago }) : t('radar.tl.ago', { time: clock, n: ago });
    box.querySelector('input').setAttribute('aria-valuetext', out.textContent);
  };

  // Every frame as a layer at opacity 0, so moving through them is instant once loaded.
  function loadAll() {
    if (loadedAll) return;
    loadedAll = true;
    layers = list.map((f, i) => layers[i] || L.tileLayer(tileUrl(f), { ...opts, opacity: 0 }));
    for (const l of layers) if (!group.hasLayer(l)) group.addLayer(l);
  }
  function show(i) {
    at = Math.max(0, Math.min(list.length - 1, i));
    if (at !== list.length - 1) loadAll();
    layers.forEach((l, k) => l?.setOpacity(k === at ? cfg.opacity : 0));
    box.querySelector('input').value = String(at);
    label();
  }
  function play(on) {
    clearTimeout(timer);
    timer = null;
    const b = box.querySelector('.radar-play');
    b.textContent = on ? '⏸' : '▶';
    b.setAttribute('aria-label', t(on ? 'radar.tl.pause' : 'radar.tl.play'));
    box.classList.toggle('playing', on);
    if (!on) return;
    loadAll();
    const step = () => {
      const last = at === list.length - 1;
      show(last ? 0 : at + 1);
      timer = setTimeout(step, at === list.length - 1 ? HOLD_MS : STEP_MS);
    };
    timer = setTimeout(step, at === list.length - 1 ? 200 : STEP_MS);
  }

  box.addEventListener('input', (e) => { if (e.target.matches('input')) { play(false); show(+e.target.value); } });
  box.addEventListener('click', (e) => { if (e.target.closest('.radar-play')) play(!timer); });
  box.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target.matches('input')) { e.preventDefault(); play(!timer); } });
  // Taps and drags on the slider are not taps on the map.
  for (const ev of ['click', 'dblclick', 'pointerdown', 'touchstart', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());

  async function renew() {
    if (document.hidden || timer || at !== list.length - 1) return; // not while playing or looking back
    try {
      const fresh = await load();
      if (!fresh.length || fresh[fresh.length - 1].time === list[list.length - 1].time) return;
      for (const l of layers) if (l && l !== latest) group.removeLayer(l);
      list = fresh;
      latest.setUrl(tileUrl(list[list.length - 1]));
      latest._label = frameLabel(list[list.length - 1].time, Date.now(), timeZone).clock;
      group._label = latest._label;
      layers = list.map((f, i) => (i === list.length - 1 ? latest : null));
      loadedAll = false;
      at = list.length - 1;
      render();
    } catch { /* keep the frames we have */ }
  }

  group.on('add', () => {
    render();
    show(list.length - 1);
    map.getContainer().parentElement.append(box);
    document.body.classList.add('radar-on');
    refresh = setInterval(renew, REFRESH_MS);
  });
  group.on('remove', () => {
    play(false);
    clearInterval(refresh);
    box.remove();
    document.body.classList.remove('radar-on');
    layers.forEach((l, k) => { if (l && l !== latest) group.removeLayer(l); layers[k] = l === latest ? l : null; });
    loadedAll = false;
    latest.setOpacity(cfg.opacity);
  });
  group._label = latest._label;
  return group;
}
