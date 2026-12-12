// What the visitor is looking at, kept in the address so a link opens the same view:
//   #p=lat,lon & b=base map & l=layer,layer & t=profile.value & sc=max cloud % & w=score weights
// Pure functions (no browser globals): js/app.js reads location.hash and writes history.
import { TRAVEL, TRAVEL_MINUTES, TRAVEL_METRES, DEFAULT_MINUTES } from './config.js';

/** Cloud limits (%) offered for the satellite image; null means any. */
export const SAT_CLOUD = [5, 10, 20, 30, 50];

/** How far the visitor wants to look around a spot: a travel profile (config.js TRAVEL) and either
 *  minutes of travel or, for 'dist', metres. Unknown values fall back to the defaults. */
export function readReach(t) {
  const [id, v] = (t || '').split('.');
  const profile = TRAVEL.find((p) => p.id === id) || TRAVEL[0];
  const steps = profile.id === 'dist' ? TRAVEL_METRES : TRAVEL_MINUTES;
  return { profile, value: steps.includes(Number(v)) ? Number(v) : profile.id === 'dist' ? 1000 : DEFAULT_MINUTES };
}

/** The view state from a hash such as location.hash ('#p=50.8,4.7&l=flood'). */
export function parseHash(hash) {
  const h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const p = h.get('p')?.split(',').map(Number);
  return {
    point: p && p.length === 2 && p.every(Number.isFinite) ? { lat: p[0], lon: p[1] } : null,
    base: h.get('b') || 'light',
    layers: new Set((h.get('l') || '').split(',').filter(Boolean)),
    reach: readReach(h.get('t')),
    satCloud: SAT_CLOUD.includes(Number(h.get('sc'))) ? Number(h.get('sc')) : null,
    weights: h.get('w') || '',
  };
}

/** The hash for a view state, leaving out every value that is at its default. `weights` is the
 *  visitor's score weights as js/everyday.js encodes them ('' for none). */
export function formatHash(state, weights = '') {
  const h = new URLSearchParams();
  if (state.point) h.set('p', `${state.point.lat.toFixed(5)},${state.point.lon.toFixed(5)}`);
  if (state.base !== 'light') h.set('b', state.base);
  if (state.layers.size) h.set('l', [...state.layers].join(','));
  if (state.reach.profile.id !== 'walk' || state.reach.value !== DEFAULT_MINUTES) h.set('t', `${state.reach.profile.id}.${state.reach.value}`);
  if (state.satCloud != null) h.set('sc', String(state.satCloud));
  if (weights) h.set('w', weights);
  return `#${String(h).replace(/%2C/g, ',')}`;
}
