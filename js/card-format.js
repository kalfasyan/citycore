// How the core sample cards show what the services answer: weather codes, land cover classes,
// air quality bands, and the fields of a map service's feature info as a short list.
// Pure functions (no browser globals), so they are tested in Node (test/card-format.test.js).
import { esc } from './dom.js';
import { BORING_FIELDS as BORING } from './wms.js';
import { WORLDCOVER } from '../lib/worldcover-classes.js';

// What local services answer, in plain English: the city's words (js/core-panel.js sets them), or those of the
// region packs on the start map (js/start-spot.js).
let GLOSSARY = {};
export const setGlossary = (g) => { GLOSSARY = g || {}; };

export const WMO = {
  0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain',
  66: 'freezing rain', 67: 'heavy freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light showers', 81: 'showers', 82: 'violent showers', 85: 'snow showers', 86: 'heavy snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};
export const wmoEmoji = (c) => (c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️');
const WORLDCOVER_EMOJI = { 10: '🌳', 20: '🌿', 30: '🌾', 40: '🚜', 50: '🏘️', 60: '🏜️', 70: '❄️', 80: '🌊', 90: '🪷', 95: '🌴', 100: '🍄' };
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

/**
 * Zoning plans, when a layer describes its fields as `plan`: { name, kind, phase, article, id, rule,
 * kinds: { code: label }, phases: { code: [label, state] } } with state 'draft', 'adopted' or 'approved'.
 * One line per plan and rule, approved and adopted plans first, drafts last and marked as such.
 */
export function planList(feats, p) {
  const seen = new Set();
  const out = [];
  for (const f of feats) {
    const key = `${f[p.id] ?? f[p.name]}|${f[p.article] ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const code = String(f[p.phase] ?? '').trim();
    const [phase, state] = p.phases?.[code.toUpperCase()] || [code ? `phase ${code}` : 'phase not given', 'unknown'];
    const kindCode = String(f[p.kind] ?? '').trim();
    // No article field: the rule's id may hold it after the plan's id ("<plan id>_Art. 7.3_BG").
    let article = f[p.article] || '';
    if (!article && p.rule && f[p.rule] && f[p.id]) {
      const rest = String(f[p.rule]).replace(`${f[p.id]}_`, '').replace(/_[A-Z]{2,3}$/, '');
      if (rest !== String(f[p.rule]) && /[a-z]/i.test(rest)) article = rest;
    }
    out.push({ name: f[p.name] || f[p.id] || 'Unnamed plan', kind: p.kinds?.[kindCode.toLowerCase()] || kindCode, code, phase, state, article });
  }
  const order = { approved: 0, adopted: 1, unknown: 2, draft: 3 };
  return out.sort((a, b) => order[a.state] - order[b.state]);
}
/** Plans at a spot that are past the drafting stage (approved or adopted), for a superseded layer's warning. */
export const plansBeyondDraft = (feats, p) => planList(feats, p).filter((x) => x.state === 'approved' || x.state === 'adopted');

export function propsHtml(feats, cfg) {
  if (cfg.plan) {
    const plans = planList(feats, cfg.plan);
    if (plans.length) {
      return plans.slice(0, 6).map((x) => `<div class="plan plan-${x.state}">
        <p class="plan-name"><b>${esc(x.name)}</b>${x.kind ? ` <span class="plan-kind">${esc(x.kind)}</span>` : ''}</p>
        <p class="plan-phase">${x.state === 'draft' ? '✏️' : x.state === 'unknown' ? '❔' : '✅'} ${esc(x.phase)}${x.code ? ` <span class="nl">(${esc(x.code)})</span>` : ''}</p>
        ${x.article ? `<p class="plan-art muted">Rule at this spot: ${esc(x.article)}</p>` : ''}</div>`).join('');
    }
  }
  if (cfg.id === 'dtm') {
    const h = Number(feats[0]?.['Pixel Value'] ?? feats[0]?.['Stretched value']);
    if (Number.isFinite(h)) return `<p class="big">⛰️ ${h.toFixed(1)} m <small>above sea level</small></p>`;
  }
  if (cfg.id === 'worldcover') {
    const v = Object.values(feats[0] || {}).map(Number).find((n) => WORLDCOVER[n]);
    if (v) return `<p class="big">${WORLDCOVER_EMOJI[v] || ''} ${WORLDCOVER[v]}</p>`;
  }
  // One number per spot (a raster layer's pixel): `value` = { field, unit, digits, of } words it,
  // e.g. "26.4 µg/m³", or "4 on a scale of 1 to 10" with `of`.
  if (cfg.value) {
    // `valid` = [lowest, highest]: a service that writes "nothing here" as a number (-3, or 3.4e38) means nothing
    // with anything outside it. Several layers asked at once answer several numbers: the highest counts.
    const { valid } = cfg.value;
    if (valid && feats.length) {
      const real = feats.map((f) => f[cfg.value.field]).filter((v) => v !== null && v !== '' && Number(v) >= valid[0] && Number(v) <= valid[1]).map(Number);
      if (!real.length) return `<p class="muted">${esc(cfg.none || 'Nothing mapped at this spot.')}</p>`;
      feats = [{ [cfg.value.field]: Math.max(...real) }];
    }
    // An empty pixel (null or '') is "no data here", not zero.
    const raw = feats[0]?.[cfg.value.field];
    if (feats.length && (raw === null || raw === '')) return '<p class="muted">Nothing mapped at this spot.</p>';
    const v = Number(raw);
    if (Number.isFinite(v)) {
      const n = v.toLocaleString(globalThis.document?.documentElement?.lang || 'en', { maximumFractionDigits: cfg.value.digits ?? 1 });
      return `<p class="big">${esc(n)}${cfg.value.unit ? ` <small>${esc(cfg.value.unit)}</small>` : ''}</p>${cfg.value.of ? `<p class="muted">${esc(cfg.value.of)}</p>` : ''}`;
    }
  }
  if (cfg.classes) {
    // Coded values with a legend in config: show the class, worst first.
    const codes = feats.map((f) => Number(f[cfg.classes.field])).filter((n) => cfg.classes.values[n]);
    if (codes.length) return `<p class="big">${esc(cfg.classes.values[Math.max(...codes)])}</p>`;
  }
  if (cfg.fields) {
    feats = feats.map((f) => Object.fromEntries(cfg.fields.filter((k) => f[k] != null && f[k] !== '').map((k) => [k, f[k]])));
    // Two layers asked at once, one for each zoom range, answer the same thing twice.
    const seen = new Set();
    feats = feats.filter((f) => { const k = JSON.stringify(f); return !seen.has(k) && seen.add(k); });
  }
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
