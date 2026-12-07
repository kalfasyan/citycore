// How long a route takes, on foot or by bike, with or without its height profile.
// No network and no browser globals: js/myroutes.js and js/route-sheet.js show the result.
//
//   estimate({ metres, profile, mode, pace }) -> { seconds, model, pushedMetres }
//   splitDuration(seconds)                    -> { h, m }, rounded the way people say it
//   PACES                                     -> the speeds on flat ground behind each pace
//
// On foot (walk, hike): Tobler's hiking function, speed = 6 * exp(-3.5 * |gradient + 0.05|) km/h,
// which is 5 km/h on the flat, slower uphill and on steep descents, fastest on a gentle descent.
// It is scaled so the flat speed matches the chosen pace. Moving time only: no breaks.
//
// By bike: a rider who keeps a steady effort. The effort is set so that the chosen pace is the speed
// on flat ground, then speed on each stretch follows from rolling resistance, air drag and gravity:
//   power = v * m * g * (gradient + Crr) + 0.5 * rho * CdA * v^3
// A rider pushes a little harder uphill (CLIMB_EFFORT), walks the bike when the speed would drop
// below WALK_BIKE_KMH, and brakes on descents to stay under a cap that depends on the pace.
//
// Without a profile, both are the distance at the flat speed (model 'flat').

/** Flat-ground speed in km/h for each mode and pace. */
export const PACES = {
  walk: { relaxed: 4, normal: 5, brisk: 6 },
  hike: { relaxed: 3.5, normal: 4.5, brisk: 5.5 },
  bike: { relaxed: 14, normal: 18, brisk: 24 },
};
export const PACE_IDS = ['relaxed', 'normal', 'brisk'];

// The rider: person and bike together, an upright position, ordinary tyres on tarmac.
const MASS = 90; // kg
const G = 9.81;
const CRR = 0.007;
const CDA = 0.5; // m²
const RHO = 1.2; // kg/m³
export const CLIMB_EFFORT = 1.8; // times the flat effort, on climbs
export const WALK_BIKE_KMH = 4.5; // slower than this, people get off and push
const PUSH_KMH = 4;
const descentCap = (flat) => Math.min(45, flat * 1.7);

const toblerKmh = (s) => 6 * Math.exp(-3.5 * Math.abs(s + 0.05));
const TOBLER_FLAT = toblerKmh(0);

const power = (v, s) => v * MASS * G * (s + CRR) + 0.5 * RHO * CDA * v ** 3;
/** Speed in m/s at which the rider's power `p` holds on gradient `s` (bisection; power rises with v). */
function speedFor(p, s, cap) {
  if (power(cap, s) <= p) return cap;
  let lo = 0; let hi = cap;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (power(mid, s) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const paceOf = (mode, pace) => {
  const table = PACES[mode] || PACES.walk;
  return table[pace] || table.normal;
};

export function estimate({ metres, profile = null, mode = 'walk', pace = 'normal' }) {
  const flat = paceOf(mode, pace);
  const pts = Array.isArray(profile) ? profile.filter((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])) : [];
  const span = pts.length > 1 ? pts[pts.length - 1][0] - pts[0][0] : 0;
  if (!(metres > 0)) return { seconds: 0, model: 'flat', pushedMetres: 0 };
  if (span <= 0) return { seconds: Math.round((metres / 1000 / flat) * 3600), model: 'flat', pushedMetres: 0 };

  const bike = mode === 'bike';
  const vFlat = flat / 3.6;
  const pFlat = power(vFlat, 0);
  const cap = descentCap(flat) / 3.6;
  let seconds = 0; let pushed = 0;
  for (let i = 1; i < pts.length; i++) {
    const run = pts[i][0] - pts[i - 1][0];
    if (run <= 0) continue; // where two lines of a route meet
    const s = Math.max(-0.4, Math.min(0.4, (pts[i][1] - pts[i - 1][1]) / run));
    let v;
    if (bike) {
      v = speedFor(s > 0 ? pFlat * CLIMB_EFFORT : pFlat, s, cap);
      if (v * 3.6 < WALK_BIKE_KMH) { v = PUSH_KMH / 3.6; pushed += run; }
    } else {
      v = (toblerKmh(s) * (flat / TOBLER_FLAT)) / 3.6;
    }
    seconds += run / v;
  }
  // The profile is measured between sample points; scale it to the route's real length.
  const k = metres / span;
  return { seconds: Math.round(seconds * k), model: bike ? 'power' : 'tobler', pushedMetres: Math.round(pushed * k) };
}

/** Hours and minutes the way people say them: to the minute under an hour, to 5 minutes above. */
export function splitDuration(seconds) {
  const min = Math.max(1, Math.round(seconds / 60));
  if (min < 60) return { h: 0, m: min };
  const r = Math.round(min / 5) * 5;
  return { h: Math.floor(r / 60), m: r % 60 };
}
