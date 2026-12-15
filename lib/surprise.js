// "Surprise me": a random spot that a visitor could actually walk to. A point drawn anywhere in the
// city's box can land in the sea, a river, a dock or a field with no way in, so each draw is moved
// onto the nearest walking street or path of the street graph (lib/graph.js), and a draw with none
// nearby (open water, say) is thrown away and drawn again.

/** How far (metres) a draw may be from a walking street or path and still count. */
export const SURPRISE_REACH = 120;
/** Draws before giving up (each is cheap; with a street graph a few usually do). */
export const SURPRISE_TRIES = 60;

/**
 * A random walkable spot in `box` ([[south, west], [north, east]]) as { lat, lon }, or null.
 * `snap(lat, lon, maxMetres)` returns the nearest point on the walking network ({ lat, lon }) or null,
 * for instance `(la, lo, m) => graph.snap(la, lo, 'walk', m)`. Without one there is no way to tell
 * land from water, so the answer is null and the caller picks a known spot instead.
 */
export function surpriseSpot(box, { snap, random = Math.random, tries = SURPRISE_TRIES, reach = SURPRISE_REACH } = {}) {
  if (typeof snap !== 'function') return null;
  const [[s, w], [n, e]] = box;
  for (let i = 0; i < tries; i++) {
    const p = snap(s + random() * (n - s), w + random() * (e - w), reach);
    if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) return { lat: p.lat, lon: p.lon };
  }
  return null;
}

/** A spot from a list of known places ({ lat, lon }), e.g. CITY.tryHere: the fallback with no graph. */
export function knownSpot(list, random = Math.random) {
  const ok = (list || []).filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon));
  return ok.length ? ok[Math.floor(random() * ok.length)] : null;
}
