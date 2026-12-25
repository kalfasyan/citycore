// What Open-Meteo knows about a spot anywhere on Earth: weather, air quality, height above sea level.
// Loads no city, so the start map (js/start-spot.js) can use it too; js/data.js gives it the city's clock.
import { fetchWithTimeout } from './wms.js';

const r2 = (v) => Math.round(v * 1e4) / 1e4;
const AIR_VARS = 'european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,european_aqi_pm2_5,european_aqi_pm10,european_aqi_nitrogen_dioxide,european_aqi_ozone';

/** API_URLS (the exact calls behind the cards, so visitors can open the raw answer) and the calls themselves. */
export function spotData(timezone = 'auto') {
  const API_URLS = {
    weather: (lat, lon) => `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
      latitude: r2(lat), longitude: r2(lon), timezone: timezone, forecast_hours: '24',
      current: 'temperature_2m,precipitation,weather_code,wind_speed_10m,cloud_cover',
      hourly: 'precipitation_probability,precipitation,temperature_2m',
      // Rain every 15 minutes for the next 4 hours: the sky chip's close-up chart (lib/sky.js rainQuarters).
      minutely_15: 'precipitation', forecast_minutely_15: '16',
    })}`,
    air: (lat, lon) => `https://air-quality-api.open-meteo.com/v1/air-quality?${new URLSearchParams({
      latitude: r2(lat), longitude: r2(lon), timezone: timezone, current: AIR_VARS,
      // The last hours as well: when the model has no value for this hour yet, the latest one it has
      // is shown instead, with its time (js/air.js latestAir).
      hourly: AIR_VARS, past_hours: '6', forecast_hours: '1',
    })}`,
    elevation: (lat, lon) => `https://api.open-meteo.com/v1/elevation?latitude=${r2(lat)}&longitude=${r2(lon)}`,
  };
  const get = async (url) => {
    const r = await fetchWithTimeout(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  };
  return {
    API_URLS,
    weather: (lat, lon) => get(API_URLS.weather(lat, lon)),
    airQuality: (lat, lon) => get(API_URLS.air(lat, lon)),
    elevation: async (lat, lon) => (await get(API_URLS.elevation(lat, lon))).elevation?.[0],
  };
}
