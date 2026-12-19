// The map key: a plain-English legend for every layer that is switched on, stacked in one panel
// so that two or more legends never overlap.
//
// LEGENDS below holds the keys of the global layers (config.js). A city's own layers bring their
// key in the overlay config as `legend: { lead, ramp, items, shapes, note }` (cities/<id>/city.js),
// since only the city knows which classes its publishers draw. An item may keep the class name in
// the publisher's language in `nl`, so people can match what they see in the official viewers.

import { CITY } from './config.js';
import { t } from './i18n.js';
import { esc } from './dom.js';
import { strataColor } from '../lib/walkshed.js';
import { isDark } from './theme.js';
import { buildingsKey } from './buildings-key.js';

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

// Things the app itself draws on the map.
// `reach` describes the reach drawn around a picked spot: its title (such as "Within a 15-minute
// walk") and whether the street-following area has arrived (true), or the streets are coloured
// in layers of time from the saved graph ('streets').
export function mapSymbols(reach) {
  return [
    ...(reach ? [
      { kind: 'pin', label: t('key.spot') },
      ...(reach.area === 'streets' ? [{ kind: 'line', c: `linear-gradient(90deg,${[0, 1, 2, 3].map((i) => `${strataColor(i, 4, isDark(), reach.palette)} ${i * 25}% ${(i + 1) * 25}%`).join(',')})`, label: t('key.reach_streets', { reach: reach.title }) }] : []),
      ...(reach.area && reach.area !== 'streets' ? [{ kind: 'fill', c: '#8b5cf6', o: 0.25, s: '#8b5cf6', label: t('key.reach_area', { reach: reach.title }) }] : []),
      { kind: 'ring', c: '#8b5cf6', label: t('key.reach_ring', { reach: reach.title }) },
    ] : []),
    { kind: 'dash', c: '#6D4AFF', label: t('key.limits', { city: CITY.name }) },
  ];
}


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

function itemsHtml(items, opacity) {
  return `<ul class="lg-items">${items.map((it) => `<li>${swatch(it, opacity)}<span>${esc(it.label)}${it.nl ? ` <span class="nl" lang="nl">${esc(it.nl)}</span>` : ''}</span></li>`).join('')}</ul>`;
}

// One legend section's inner HTML. `cfg` is the overlay config (name, opacity, minZoom).
// A city layer can bring its own key as `cfg.legend` ({ lead, items, note }), for classes that
// only that city has. It takes precedence over a shared key with the same layer id.
export function legendBody(id, cfg = {}) {
  // The city's own key wins: its publisher's classes are the ones the layer actually draws.
  const lg = cfg.legend || (cfg.kind === 'buildings' ? buildingsKey() : LEGENDS[id]);
  if (!lg) return cfg.explain ? `<p class="lg-lead">${esc(cfg.explain)}</p>` : '';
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

// A plain list of symbols, such as the map's own marks or the pins of everyday places.
export function keyList(items) {
  return itemsHtml(items, 1);
}
