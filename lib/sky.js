// The weather and air at a glance, for the sky chip in the header (js/sky-chip.js): what the chip
// shows, what its popover says about rain in the next hours, and whether anything needs a warning.
// Pure (no browser globals): it reads the answers of the same two Open-Meteo calls as the Sky cards
// (API_URLS.weather and API_URLS.air in js/data.js), so it is tested in Node (test/sky.test.js).

/** European Air Quality Index bands (EEA), as in js/card-format.js: [upper limit, level, face]. */
export const AQI_BANDS = [[20, 'good', '😊'], [40, 'fair', '🙂'], [60, 'moderate', '😐'], [80, 'poor', '😷'], [100, 'very_poor', '😫'], [Infinity, 'extremely_poor', '☠️']];

/** Levels from which the chip turns to a warning colour. */
const POOR_FROM = 3; // index of 'poor' in AQI_BANDS
const WET_MM = 0.1; // an hour with at least this much rain counts as rainy
const SOON_HOURS = 3; // rain within this many hours is worth a word on the chip

const WMO_EMOJI = (c) => (c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️');

/** The band of a European AQI value: { level, face, index } or null. */
export function aqiBand(v) {
  if (!Number.isFinite(v)) return null;
  const i = AQI_BANDS.findIndex(([max]) => v <= max);
  return { level: AQI_BANDS[i][1], face: AQI_BANDS[i][2], index: i };
}

/**
 * The next hours of rain from the weather answer's `hourly` block, from the current hour on:
 * [{ time (local 'YYYY-MM-DDTHH:MM'), mm, prob }]. `hours` caps the list.
 */
export function rainHours(w, hours = 12) {
  const h = w?.hourly;
  if (!h?.time?.length) return [];
  const now = w.current?.time || h.time[0];
  const from = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= now.slice(0, 13)));
  return h.time.slice(from, from + hours).map((time, i) => ({
    time,
    mm: Number(h.precipitation?.[from + i]) || 0,
    prob: Number.isFinite(h.precipitation_probability?.[from + i]) ? h.precipitation_probability[from + i] : null,
  }));
}

/**
 * When the rain starts, or stops: { state: 'raining' | 'soon' | 'later' | 'dry', at, hours }.
 * 'raining' (it rains now; `at` is when it stops within the list, or null), 'soon' (starts within
 * SOON_HOURS hours; `at` is that hour), 'later' (starts later in the list), 'dry' (no rain in the list).
 */
export function rainOutlook(w, hours = 12) {
  const list = rainHours(w, hours);
  const nowMm = Number(w?.current?.precipitation) || 0;
  const wet = (x) => x.mm >= WET_MM;
  if (nowMm >= WET_MM || (list[0] && wet(list[0]))) {
    const dry = list.findIndex((x, i) => i > 0 && !wet(x));
    return { state: 'raining', at: dry > 0 ? list[dry].time : null, hours: dry };
  }
  const first = list.findIndex(wet);
  if (first < 0) return { state: 'dry', at: null, hours: -1 };
  return { state: first <= SOON_HOURS ? 'soon' : 'later', at: list[first].time, hours: first };
}

/** The hour of a local 'YYYY-MM-DDTHH:MM' as 'HH:MM'. */
export const hourOf = (time) => (time ? time.slice(11, 16) : '');

/**
 * What the chip says: { temp, emoji, code, air: { level, face, value } | null, alert: 'air' | 'rain' | null }.
 * Either answer may be missing (a service did not answer); then its part is null.
 */
export function skySummary(w, a) {
  const c = w?.current || {};
  const temp = Number.isFinite(c.temperature_2m) ? Math.round(c.temperature_2m) : null;
  const code = Number.isFinite(c.weather_code) ? c.weather_code : null;
  const v = a?.current?.european_aqi;
  const band = aqiBand(v);
  const air = band ? { level: band.level, face: band.face, value: Math.round(v) } : null;
  const rain = w ? rainOutlook(w) : null;
  const alert = band && band.index >= POOR_FROM ? 'air' : rain && (rain.state === 'raining' || rain.state === 'soon') ? 'rain' : null;
  return { temp, code, emoji: code === null ? '🌡️' : WMO_EMOJI(code), air, rain, alert };
}

/** Where to ask: the map centre rounded to a grid of about 5 km, so small pans reuse the answer. */
export function skyKey(lat, lon) {
  const r = (v) => Math.round(v * 20) / 20;
  return `${r(lat).toFixed(2)},${r(lon).toFixed(2)}`;
}

/** A small bar chart of the rain hours as SVG (no text inside; the popover says it in words). */
export function rainBars(list, { width = 240, height = 36 } = {}) {
  if (!list.length) return '';
  const max = Math.max(2, ...list.map((x) => x.mm));
  const w = width / list.length;
  const bars = list.map((x, i) => {
    const h = x.mm > 0 ? Math.max(2, Math.round((x.mm / max) * (height - 4))) : 0;
    const p = x.prob === null ? '' : `<rect class="sky-prob" x="${(i * w + 1).toFixed(1)}" y="${(height - 2 - Math.round((x.prob / 100) * (height - 4))).toFixed(0)}" width="${(w - 2).toFixed(1)}" height="2"/>`;
    return `${h ? `<rect class="sky-bar" x="${(i * w + 1).toFixed(1)}" y="${height - h}" width="${(w - 2).toFixed(1)}" height="${h}" rx="1.5"/>` : ''}${p}`;
  }).join('');
  return `<svg class="sky-bars" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><line class="sky-base" x1="0" y1="${height - 0.5}" x2="${width}" y2="${height - 0.5}"/>${bars}</svg>`;
}
