// How the core sample cards show what the services answer: weather codes, land cover classes,
// air quality bands, and the fields of a map service's feature info as a short list.
// Pure functions (no browser globals), so they are tested in Node (test/card-format.test.js).
import { GLOSSARY } from './config.js';
import { esc } from './dom.js';
import { BORING_FIELDS as BORING } from './wms.js';
import { WORLDCOVER } from './worldcover.js';

export const WMO = {
  0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain',
  66: 'freezing rain', 67: 'heavy freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light showers', 81: 'showers', 82: 'violent showers', 85: 'snow showers', 86: 'heavy snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};
export const wmoEmoji = (c) => (c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️');
export const WORLDCOVER_EMOJI = { 10: '🌳', 20: '🌿', 30: '🌾', 40: '🚜', 50: '🏘️', 60: '🏜️', 70: '❄️', 80: '🌊', 90: '🪷', 95: '🌴', 100: '🍄' };
export const AQI = [[20, 'good', '😊'], [40, 'fair', '🙂'], [60, 'moderate', '😐'], [80, 'poor', '😷'], [100, 'very_poor', '😫'], [Infinity, 'extremely_poor', '☠️']];
export function translate(s) {
  const k = String(s).trim().toLowerCase();
  return GLOSSARY[k] ? `${GLOSSARY[k]} <span class="nl">(${esc(s)})</span>` : esc(s);
}
// Field names: plain English only, upper-cased first letter; the Dutch original is in the tooltip.
export function fieldName(s) {
  const k = String(s).replace(/_/g, ' ').trim();
  const en = GLOSSARY[k.toLowerCase()];
  return en ? `<span title="${esc(k)}">${esc(en[0].toUpperCase() + en.slice(1))}</span>` : esc(k);
}

// Some values read better formatted: areas, dates, decibel classes.
export const FIELD_FMT = {
  OPPERVL: (v) => `${Math.round(Number(v))} m²`,
  categorie: (v) => { const m = String(v).match(/^Lden(\d\d)(\d\d)?$/i); return m ? (m[2] ? `${m[1]}–${+m[2] + 1} dB` : `${m[1]} dB or more`) : v; },
};
export const isDate = (v) => /^\d{4}-\d{2}-\d{2}/.test(String(v));
export const niceDate = (v) => new Date(String(v).slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function propsHtml(feats, cfg) {
  if (cfg.id === 'dtm') {
    const h = Number(feats[0]?.['Pixel Value'] ?? feats[0]?.['Stretched value']);
    if (Number.isFinite(h)) return `<p class="big">⛰️ ${h.toFixed(1)} m <small>above sea level</small></p>`;
  }
  if (cfg.id === 'worldcover') {
    const v = Object.values(feats[0] || {}).map(Number).find((n) => WORLDCOVER[n]);
    if (v) return `<p class="big">${WORLDCOVER_EMOJI[v] || ''} ${WORLDCOVER[v]}</p>`;
  }
  if (cfg.classes) {
    // Coded values with a legend in config: show the class, worst first.
    const codes = feats.map((f) => Number(f[cfg.classes.field])).filter((n) => cfg.classes.values[n]);
    if (codes.length) return `<p class="big">${esc(cfg.classes.values[Math.max(...codes)])}</p>`;
  }
  if (cfg.fields) feats = feats.map((f) => Object.fromEntries(cfg.fields.filter((k) => f[k] != null && f[k] !== '').map((k) => [k, f[k]])));
  return feats.slice(0, 3).map((f) => {
    const rows = Object.entries(f).filter(([k, v]) => v !== null && v !== '' && (cfg.fields || !BORING.test(k)) && String(v).length < 200).slice(0, 6);
    if (!rows.length) return '<p class="muted">Mapped here (no details returned).</p>';
    const val = (k, v) => (FIELD_FMT[k] ? esc(FIELD_FMT[k](v)) : isDate(v) ? esc(niceDate(v)) : translate(v));
    return `<dl>${rows.map(([k, v]) => `<dt>${fieldName(k)}</dt><dd>${val(k, v)}</dd>`).join('')}</dl>`;
  }).join('');
}

// Links that let anyone double-check a card against the publisher: the raw answer and a viewer.
export const checkHtml = (links) => (links?.length ? `<p class="check">🔍 Check the source: ${links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)} ↗</a>`).join(' · ')}</p>` : '');

/** A distance for people: '340 m', '1.2 km', '3 km'. */
export const metres = (d) => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(/\.0$/, '')} km`);
