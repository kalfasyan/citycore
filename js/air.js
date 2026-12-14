// Air quality bands: turns a raw concentration (µg/m³) into a level a citizen can read at a glance.
//
// Bands are the European Air Quality Index of the European Environment Agency (EEA), as used by
// Open-Meteo's `european_aqi` (https://open-meteo.com/en/docs/air-quality-api, "European AQI";
// https://airindex.eea.europa.eu/). Each list holds the upper limit of good, fair, moderate, poor and
// very poor; anything above the last is extremely poor. The overall index is the worst of these.
//
// Open-Meteo also returns each pollutant's own index (`european_aqi_pm2_5`, ...), computed the same way
// as the overall index (PM2.5 and PM10 on a 24-hour mean). When it is there we use it, so the rows always
// agree with the headline; the concentration bands below are the fallback when it is missing.

export const LEVELS = ['good', 'fair', 'moderate', 'poor', 'very_poor', 'extremely_poor'];

// Upper limit of each level on the index scale (0..100+), the same for every pollutant.
const INDEX_LIMITS = [20, 40, 60, 80, 100];

export const POLLUTANTS = [
  { key: 'pm2_5', limits: [10, 20, 25, 50, 75] },
  { key: 'pm10', limits: [20, 40, 50, 100, 150] },
  { key: 'nitrogen_dioxide', limits: [40, 90, 120, 230, 340] },
  { key: 'ozone', limits: [50, 100, 130, 240, 380] },
];

// Level index (0 = good ... 5 = extremely poor) for a value against a pollutant's limits.
export function levelOf(value, limits) {
  const i = limits.findIndex((max) => value <= max);
  return i === -1 ? limits.length : i;
}

// Where a value sits on a bar of 5 equal segments (good ... very poor), in percent 0..100.
// Inside a band the position is linear; extremely poor pins to the right end.
export function barPosition(value, limits) {
  const v = Math.max(0, value);
  const i = levelOf(v, limits);
  if (i >= limits.length) return 100;
  const lo = i ? limits[i - 1] : 0;
  const hi = limits[i];
  return Math.round(((i + (v - lo) / (hi - lo)) / limits.length) * 1000) / 10;
}

// One row per pollutant present in the Open-Meteo `current` object, in the order of POLLUTANTS.
export function rate(current) {
  return POLLUTANTS.filter((p) => Number.isFinite(current?.[p.key]) && current[p.key] >= 0).map((p) => {
    const value = current[p.key];
    const index = current[`european_aqi_${p.key}`];
    const [x, limits] = Number.isFinite(index) ? [index, INDEX_LIMITS] : [value, p.limits];
    const level = levelOf(x, limits);
    return { key: p.key, value, level, levelId: LEVELS[level], pos: barPosition(x, limits) };
  });
}

// The pollutant that sets the overall level (the worst one), or null when none is known.
export function worst(rows) {
  return rows.reduce((w, r) => (!w || r.level > w.level || (r.level === w.level && r.pos > w.pos) ? r : w), null);
}

// Open-Meteo sends `null` when the model has no value for an hour, and an index of 0 is not a real
// reading either (it would mean no dust and no gas at all). Shown as is, both read as "Good · index 0".
const real = (v) => Number.isFinite(v) && v > 0;

/**
 * The air reading to show, from an Open-Meteo air-quality answer: `current` when it holds a real index,
 * else the latest past hour in `hourly` that does. Returns { values, time, late } where `values` is
 * shaped like `current` (european_aqi, pm2_5, ...), `time` is that hour (ISO, local), and `late` is true
 * when it is an earlier hour than now. Null when there is no real index at all.
 */
export function latestAir(j) {
  const c = j?.current;
  if (real(c?.european_aqi)) return { values: c, time: c.time ?? null, late: false };
  const h = j?.hourly;
  const times = h?.time || [];
  const now = c?.time;
  for (let i = times.length - 1; i >= 0; i--) {
    if (now && times[i] > now) continue; // the next hour is a forecast, not a reading
    if (!real(h.european_aqi?.[i])) continue;
    const values = Object.fromEntries(Object.keys(h).filter((k) => k !== 'time').map((k) => [k, h[k][i]]));
    return { values, time: times[i], late: true };
  }
  return null;
}
