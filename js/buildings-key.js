// The map key of the "Buildings by height" layer: five height steps and "not known". The colours
// are lib/buildings.js's, for the light or the dark look (js/theme.js).

import { heightColour } from '../lib/buildings.js';
import { t } from './i18n.js';
import { isDark } from './theme.js';

/** The classes in order, as { cls, label } with the plain words of the key. */
export const classLabels = () => [0, 1, 2, 3, 4, 5].map((cls) => ({ cls, label: t(`bld.class${cls}`) }));

/** The key as js/legend.js draws it: { lead, items, note, action }. */
export function buildingsKey() {
  const dark = isDark();
  return {
    lead: t('bld.legend_lead'),
    items: classLabels().map(({ cls, label }) => ({ c: heightColour(cls, dark), s: dark ? 'rgba(255,255,255,.35)' : 'rgba(40,30,20,.45)', label })),
    note: t('bld.legend_note'),
    // A line with a button; it shows only when the 3D map is on (html[data-map3d], css/style.css).
    action: { label: t('bld.tilt'), attr: 'data-map3d' },
  };
}
