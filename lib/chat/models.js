// What helps a visitor choose a model: one row per model with its cost, speed, quality and size, a search
// and an order. Mistral's numbers come from its documentation (mistral-models.js); a model that is not
// there is listed without them, never with a guess. Local models show what their server says.

import { foldWords, foldText } from '../../js/text.js';
import { MISTRAL_MODELS } from './mistral-models.js';

/**
 * A usual question, in tokens: the rules, the tools and one looked-up answer, sent in two calls (about
 * 12 000 characters, measured), and a short reply. Models that reason at length write, and cost, more.
 */
export const USUAL_QUESTION = { input: 3500, output: 250 };
export const costPer1000 = (usd) => (usd ? (USUAL_QUESTION.input * usd[0] + USUAL_QUESTION.output * usd[1]) / 1000 : null);

export const SORTS = ['suggested', 'cost', 'speed', 'quality'];

/** What is known about a model, by any of its names. A "-latest" name moves, so a dated one counts first. */
function known(names, table) {
  const fixed = [...names].sort((a, b) => /-latest$/.test(a) - /-latest$/.test(b));
  for (const n of fixed) { const m = table.find((x) => x.ids.includes(n)); if (m) return m; }
  return null;
}

/**
 * One row per model; the several names of one model share a row.
 * @param models  from listModels(): [{ id, tools, names?, leaves?, size? }]
 * @param chosen  the model id in the settings: always in the list, under the name it was chosen by
 * @param start   the id to suggest first
 */
export function modelRows(provider, models, { chosen = '', start = '', table = MISTRAL_MODELS } = {}) {
  const rows = new Map();
  const all = chosen && !models.some((m) => m.id === chosen) ? [...models, { id: chosen, tools: null }] : models;
  for (const m of all) {
    const info = provider === 'mistral' ? known([m.id, ...(m.names || [])], table) : null;
    const key = info || m.id;
    const row = rows.get(key) || {
      ids: [], name: info?.name || m.id, tools: m.tools, leaves: null,
      cost: costPer1000(info?.usd), usd: info?.usd || null, speed: info?.speed ?? null, quality: info?.quality ?? null,
      size: info?.size ?? null, active: info?.active ?? null, sizeText: m.size || '', special: Boolean(info?.special),
    };
    row.ids.push(m.id);
    row.leaves ||= m.leaves || null;
    rows.set(key, row);
  }
  return [...rows.values()].map((r) => ({
    ...r,
    id: [chosen, start].find((id) => r.ids.includes(id)) || r.ids.find((id) => /-latest$/.test(id)) || r.ids[0],
    start: Boolean(start) && r.ids.includes(start),
  }));
}

/** The rows in order; whatever is not known goes last. */
export function sortRows(rows, by = 'suggested') {
  const up = (k) => (a, b) => (a[k] ?? Infinity) - (b[k] ?? Infinity) || 0;
  const down = (k) => (a, b) => (b[k] ?? -1) - (a[k] ?? -1);
  const rank = (r) => (r.start ? 0 : 1) + (r.special ? 2 : 0) + (r.leaves ? 4 : 0) + (r.tools === false ? 8 : 0);
  const name = (a, b) => a.name.localeCompare(b.name, 'en');
  // Infinity - Infinity is not a number: two unknown costs are equal.
  const cost = (a, b) => (a.cost === b.cost ? 0 : up('cost')(a, b));
  const order = { suggested: [(a, b) => rank(a) - rank(b), cost], cost: [cost], speed: [down('speed'), cost], quality: [down('quality'), cost] }[by] || [];
  return [...rows].sort((a, b) => { for (const f of [...order, name]) { const d = f(a, b); if (d) return d; } return 0; });
}

/** Does a row match what was typed? Every word must be somewhere in its names. */
export function matches(row, text) {
  const hay = foldText([row.name, ...row.ids].join(' '));
  return foldWords(text).every((w) => hay.includes(w));
}
