// The personal score: how well a spot suits someone, from how far everyday services are and how
// much each matters to them. Plain functions, so the map, the tests and docs/SCORING.md agree.
//
//   s_c = 1 / (1 + (t_c / h_c)^k)          per category: t_c minutes away, h_c the half-score time
//         or, where choice matters, ½ s(nearest) + ¼ s(3rd nearest) + ¼ s(10th nearest)
//   S   = 100 * Σ W_c s_c / Σ W_c           over the categories that count (weight > 0, data present)
//   W_c = 2^(w_c - 1), 0 for w_c = 0         the importance level 0-6 doubles at every step:
//                                            a little 1, somewhat 2, matters 4, important 8,
//                                            very important 16, essential 32
//
// A category with nothing within the search limit scores 0 (a real absence). A category with no
// data at all for the city (`missing`) is left out of both sums and reported as "not counted".

/** Score from 0 to 1 for a trip of `minutes`; null or Infinity minutes score 0. */
export function proximity(minutes, half, steep = 3) {
  if (minutes == null || !Number.isFinite(minutes)) return 0;
  if (minutes <= 0) return 1;
  return 1 / (1 + (minutes / half) ** steep);
}

/** Minutes for `metres` at `kmh`. */
export const minutesFor = (metres, kmh) => (metres == null || metres < 0 || !Number.isFinite(metres) ? null : metres / (kmh * 1000 / 60));

/**
 * Choice: where having many within reach matters (cafés, shops, doctors), the share mixes the
 * nearest with the 3rd and the 10th nearest, so a street with ten cafés scores well above one
 * with a single café at the same distance.
 */
export const CHOICE = { ranks: [1, 3, 10], mix: [0.5, 0.25, 0.25] };
/** The share for one category: `minutes` is a number (nearest only) or [nearest, 3rd, 10th]. */
export function share(minutes, half, steep = 3) {
  if (!Array.isArray(minutes)) return proximity(minutes, half, steep);
  return CHOICE.mix.reduce((a, w, i) => a + w * proximity(minutes[i], half, steep), 0);
}

/**
 * The overall score.
 * `parts`: [{ id, weight, minutes (null: none within reach; or [nearest, 3rd, 10th] for choice), half,
 *   missing (no data in this city) }].
 * Returns { score (0-100, or null when nothing counts), coverage (0-1: share of the weight that
 * counted), parts: [{ id, s, share (points it adds to the score), counted }] }.
 */
/** How much an importance level (0-6) weighs: nothing at 0, then doubling at every step. */
export const LEVELS = 6;
export const levelWeight = (w) => (w > 0 ? 2 ** (Math.min(LEVELS, Math.round(w)) - 1) : 0);

export function overall(parts, steep = 3) {
  const W = levelWeight;
  const total = parts.reduce((a, p) => a + W(p.weight), 0);
  const counted = parts.filter((p) => p.weight > 0 && !p.missing);
  const used = counted.reduce((a, p) => a + W(p.weight), 0);
  const out = parts.map((p) => {
    const s = p.missing ? null : share(p.minutes, p.half, steep);
    return { id: p.id, s, counted: p.weight > 0 && !p.missing, share: 0, weight: p.weight };
  });
  if (!used) return { score: null, coverage: 0, parts: out };
  let sum = 0;
  for (const o of out) {
    if (!o.counted) continue;
    o.share = (100 * W(o.weight) * o.s) / used;
    sum += o.share;
  }
  return { score: sum, coverage: total ? used / total : 0, parts: out };
}

/** A word for a score, for the card and for sharing: a key under every.grade.* in the locales. */
export const GRADES = [[80, 'excellent'], [65, 'very_good'], [50, 'good'], [35, 'fair'], [0, 'limited']];
export const grade = (score) => (score == null ? null : GRADES.find(([min]) => score >= min)[1]);

/** A colour for a score from 0 to 100: a light-to-dark blue-green ramp that reads in colour blindness. */
export const RAMP = ['#f7fcf0', '#e0f3db', '#ccebc5', '#a8ddb5', '#7bccc4', '#4eb3d3', '#2b8cbe', '#0868ac', '#084081'];
export function scoreColor(score) {
  if (score == null) return null;
  const i = Math.max(0, Math.min(RAMP.length - 1, Math.floor((score / 100) * RAMP.length)));
  return RAMP[i];
}
