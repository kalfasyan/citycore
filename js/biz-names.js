// The names of the business kinds and sections on screen, in the visitor's language
// (locales/<lang>.json keys `biz.<id>` and `biz.section.<id>`; English from js/businesses.js otherwise),
// and the category search of the layers panel.
import { t } from './i18n.js';

const tr = (key, fallback) => { const s = t(key); return s === key ? fallback : s; };

/** A business kind's name in the visitor's language. */
export const bizName = (b) => tr(`biz.${b.id}`, b.name);
/** A section's name in the visitor's language. */
export const sectionName = (s) => tr(`biz.section.${s.id}`, s.name);

/** Lowercase, no accents, only letters and digits between single spaces. */
export const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Everything a kind can be found by: its name on screen, its English name and its search words (English and Dutch). */
export const searchText = (b, shown = bizName(b)) => fold([shown, b.name, ...(b.words || [])].join(' | '));

/**
 * Does a search match a kind's searchText? Every word typed must start a word of the text,
 * so "kap" finds "kapper", "foto" finds "fotograaf" and "lawy" finds "lawyers".
 */
export function matches(text, query) {
  const q = fold(query);
  if (!q) return true;
  const words = ` ${text}`;
  return q.split(' ').every((w) => words.includes(` ${w}`));
}
