// "Through time" (js/past.js), the parts with no browser: which old maps show, and how strongly, for a place on the
// slider. The stops are the old maps from oldest to newest, then today's map: with n old maps the slider runs 0..n.

/** How close to a stop the slider jumps onto it. */
export const SNAP = 0.12;

/** A slider position kept inside 0..n, and pulled onto a stop when it is close to one. */
export function snap(pos, n) {
  const p = Math.max(0, Math.min(n, Number(pos) || 0));
  const near = Math.round(p);
  return Math.abs(p - near) <= SNAP ? near : p;
}

/**
 * The opacity of each old map, oldest first. Older maps lie on top of newer ones, so between two stops the older one
 * fades out over the newer one, and after the last old map only today's map is left.
 */
export function opacities(pos, n) {
  const i = Math.floor(pos);
  const f = pos - i;
  return Array.from({ length: n }, (_, k) => (k === i ? 1 - f : k === i + 1 && f > 0 ? 1 : 0));
}

/** The stops being shown: one index, or two while fading between them. */
export function shown(pos) {
  const i = Math.floor(pos);
  return pos === i ? [i] : [i, i + 1];
}
