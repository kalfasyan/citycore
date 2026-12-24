// The map key as HTML: the keys of the global layers and how a key is drawn. Apart from js/legend.js, which
// knows the city, so that the start map (js/start.js) can show a key without loading one.
import { esc } from './dom.js';

// kind: 'fill' (default), 'hatch' (diagonal lines over the fill), 'grid' (thin squares), 'dots', 'cross',
// 'line', 'dash' (dotted line), 'up' / 'down' / 'diamond' / 'dot' (point symbols), 'outline'.
export const LEGENDS = {
  vehicles: {
    lead: 'Buses, trams and trains in view, moving along their routes. Each badge shows the line; the small arrow points where it is heading.',
    items: [
      { c: '#16a34a', label: 'Green dot: live times from the operator' },
      { c: '#94a3b8', label: 'No dot: timetable only' },
    ],
    note: 'Positions are worked out from the stop times, not GPS, so they can be a little off. Far out you see only trains; zoom in for buses and trams.',
  },
  radar: {
    lead: 'Where rain is falling right now, as seen by weather radar.',
    ramp: { colors: ['#9fe3f5', '#2fa8e0', '#1f5fb8', '#f6e31b', '#f79a12', '#e53517', '#c1067e'], ticks: ['drizzle', 'rain', 'heavy', 'downpour or hail'] },
    note: 'No colour means no rain. The frame is up to 10 minutes old.',
  },
  worldcover: {
    lead: 'What covers the ground, from satellite images (10 m squares).',
    items: [
      { c: '#006400', label: 'Trees' },
      { c: '#ffbb22', label: 'Shrubs' },
      { c: '#ffff4c', label: 'Grass' },
      { c: '#f096ff', label: 'Farmland (crops)' },
      { c: '#fa0000', label: 'Built-up: buildings, roads, paving' },
      { c: '#b4b4b4', label: 'Bare ground' },
      { c: '#0064c8', label: 'Open water' },
      { c: '#0096a0', label: 'Marsh and wet grassland' },
    ],
  },
};

function swatch(it, opacity = 1) {
  const kind = it.kind || 'fill';
  const op = it.o ?? Math.max(0.65, opacity);
  if (['up', 'down', 'diamond', 'dot'].includes(kind)) return `<i class="sw sw-${kind}" aria-hidden="true"></i>`;
  if (kind === 'line' || kind === 'dash' || kind === 'ring') return `<i class="sw sw-${kind}" style="--c:${it.c}" aria-hidden="true"></i>`;
  if (kind === 'pin') return '<i class="sw sw-pin" aria-hidden="true">⛏️</i>';
  if (kind === 'icon') return `<i class="sw sw-icon" style="--c:${it.c}" aria-hidden="true">${it.icon}</i>`;
  const style = `--c:${it.c};--c2:${it.c2 || it.c};--s:${it.s || 'rgba(0,0,0,.25)'};--o:${op}`;
  return `<i class="sw sw-${kind}${it.c2 && kind === 'fill' ? ' sw-two' : ''}" style="${style}" aria-hidden="true"></i>`;
}

export function itemsHtml(items, opacity) {
  return `<ul class="lg-items">${items.map((it) => `<li>${swatch(it, opacity)}<span>${esc(it.label)}${it.nl ? ` <span class="nl" lang="nl">${esc(it.nl)}</span>` : ''}</span></li>`).join('')}</ul>`;
}

/** One key ({ lead, ramp, image, items, shapes, note, action }) as HTML; `cfg` is its overlay (opacity). */
export function legendHtml(lg, cfg = {}) {
  let html = lg.lead ? `<p class="lg-lead">${esc(lg.lead)}</p>` : '';
  if (lg.ramp) {
    html += `<div class="lg-ramp" style="--ramp:linear-gradient(90deg,${lg.ramp.colors.join(',')});--o:${Math.max(0.65, cfg.opacity || 1)}"><i></i>
      <div class="lg-ticks">${lg.ramp.ticks.map((t) => `<span>${esc(t)}</span>`).join('')}</div></div>`;
  }
  if (lg.image) html += `<img class="lg-img" src="${esc(lg.image)}" alt="${esc(lg.imageAlt || '')}" loading="lazy" decoding="async">`;
  if (lg.items) html += itemsHtml(lg.items, cfg.opacity);
  if (lg.shapes) html += `<p class="lg-sub">Shape of the marker</p>` + itemsHtml(lg.shapes, 1);
  if (lg.note) html += `<p class="lg-note">${esc(lg.note)}</p>`;
  // A button line (the buttons themselves are wired where their feature is: data-map3d in the 3D view's entry).
  if (lg.action) html += `<p class="lg-action" ${esc(lg.action.attr)}-line><button type="button" ${esc(lg.action.attr)}>${esc(lg.action.label)}</button></p>`;
  return html;
}
