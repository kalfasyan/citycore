// The map key: a plain-English legend for every layer that is switched on, stacked in one panel
// so that two or more legends never overlap.
//
// LEGENDS (js/legend-html.js) holds the keys of the global layers (config.js). A city's own layers bring their
// key in the overlay config as `legend: { lead, ramp, items, shapes, note }` (cities/<id>/city.js),
// since only the city knows which classes its publishers draw. An item may keep the class name in
// the publisher's language in `nl`, so people can match what they see in the official viewers.

import { CITY } from './config.js';
import { itemsHtml, legendHtml, LEGENDS } from './legend-html.js';
import { t } from './i18n.js';
import { esc } from './dom.js';
import { strataColor } from '../lib/walkshed.js';
import { isDark } from './theme.js';
import { buildingsKey } from './buildings-key.js';

export { LEGENDS };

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

// One legend section's inner HTML. `cfg` is the overlay config (name, opacity, minZoom).
// A city layer can bring its own key as `cfg.legend` ({ lead, items, note }), for classes that
// only that city has. It takes precedence over a shared key with the same layer id.
export function legendBody(id, cfg = {}) {
  // The city's own key wins: its publisher's classes are the ones the layer actually draws.
  const lg = cfg.legend || (cfg.kind === 'buildings' ? buildingsKey() : LEGENDS[id]);
  if (!lg) return cfg.explain ? `<p class="lg-lead">${esc(cfg.explain)}</p>` : '';
  return legendHtml(lg, cfg);
}

// A plain list of symbols, such as the map's own marks or the pins of everyday places.
export function keyList(items) {
  return itemsHtml(items, 1);
}
