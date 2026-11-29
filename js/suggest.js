// "Add a missing place": a visitor clicks a spot, presses ➕ and describes a place the map lacks.
// The suggestion is stored in Supabase as 'pending' (docs/supabase-places.sql, the same project
// as the mistake reports in js/report.js). The map keeper approves or rejects it on review.html;
// approved places show on the map in the "Added by visitors" layer, until the keeper adds them
// to OpenStreetMap by hand and ticks "in OSM". Nothing is ever sent to OpenStreetMap from here.
// Without Supabase, the form opens a pre-filled GitHub issue instead. Setup: docs/PLACES.md.
import { CITY, PLACES, BUSINESSES } from './config.js';
import { SB, sb, REPORT } from './report.js';
import { t } from './i18n.js';
import { suggestCategories, buildSuggestion, categoryLook, osmLinks } from './suggest-core.js';

const L = window.L;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SUGGEST_LAYER = 'visitor_places';
export const CATEGORIES = suggestCategories(PLACES, BUSINESSES);
let ctx = null;   // {map, state, reportBtn, writeHash, showLegend, renderLegends}
let spot = null;  // {lat, lon, where}
let rows = null;
let layer = null;

// ---------- the form ----------
export function openSuggest(s) {
  spot = s;
  const dlg = $('#suggest');
  const f = $('#suggest-form');
  f.reset();
  f.hidden = false;
  $('#suggest-done').hidden = true;
  $('#suggest-err').textContent = '';
  $('#suggest-other-row').hidden = true;
  $('#suggest-contact-row').hidden = !SB;
  $('#suggest-ctx').innerHTML = `<dt>${esc(t('suggest.at'))}</dt><dd>${esc(s.where || '')} <span class="muted">${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}</span></dd>`;
  $('#suggest-send').textContent = SB ? t('suggest.send') : t('suggest.send_github');
  dlg.showModal();
  setTimeout(() => f.name.focus(), 50);
}

function categoryOptions() {
  const group = (g, label) => `<optgroup label="${esc(label)}">${CATEGORIES.filter((c) => c.group === g).map((c) => `<option value="${esc(c.id)}">${esc(`${c.icon} ${c.name}`)}</option>`).join('')}</optgroup>`;
  return `<option value="">${esc(t('suggest.pick'))}</option>${group('places', t('suggest.group.places'))}${group('business', t('suggest.group.business'))}${group('other', t('suggest.group.other'))}`;
}

async function send(row) {
  if (SB) {
    const r = await sb('place_suggestions', { method: 'POST', cache: 'no-store', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    if (!r.ok) {
      const msg = await r.text().catch(() => '');
      throw new Error(/Too many/.test(msg) ? 'too_many' : `HTTP ${r.status}`);
    }
    return 'sent';
  }
  const body = [`**Name:** ${row.name}`, `**Kind:** ${row.category_label} (\`${row.category}\`)`, `**Where:** ${row.lat}, ${row.lon} (${row.link})`,
    row.opening_hours && `**Opening hours:** ${row.opening_hours}`, row.website && `**Website:** ${row.website}`, '', row.details || ''].filter((x) => x != null && x !== false).join('\n');
  window.open(`https://github.com/${REPORT.github}/issues/new?labels=new-place&title=${encodeURIComponent(`New place: ${row.name}`.slice(0, 120))}&body=${encodeURIComponent(body)}`, '_blank', 'noopener');
  return 'github';
}

export function initSuggest(c) {
  ctx = c;
  $('#suggest-category').innerHTML = categoryOptions();
  $('#suggest-category').addEventListener('change', (e) => { $('#suggest-other-row').hidden = e.target.value !== 'other'; });
  $('#suggest-close').addEventListener('click', () => $('#suggest').close());
  $('#suggest-done button').addEventListener('click', () => $('#suggest').close());
  $('#suggest').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#suggest-form').addEventListener('input', () => { $('#suggest-err').textContent = ''; });
  $('#suggest-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const err = $('#suggest-err');
    if (f.hp.value) { f.hidden = true; $('#suggest-done').hidden = false; return; } // a bot filled the hidden field
    const out = buildSuggestion({
      name: f.name.value, category: f.category.value, other: f.other.value, details: f.details.value, hours: f.hours.value,
      website: f.website.value, contact: SB ? f.contact.value : '', lat: spot.lat, lon: spot.lon,
      link: `${location.origin}${location.pathname}${location.search}#p=${spot.lat.toFixed(5)},${spot.lon.toFixed(5)}`,
    }, { cityId: CITY.id, bounds: CITY.bounds, categories: CATEGORIES });
    if (out.error) {
      err.textContent = t(`suggest.err.${out.error}`);
      if (out.field) f[out.field]?.focus();
      return;
    }
    const btn = $('#suggest-send');
    btn.disabled = true;
    err.textContent = '';
    try {
      const how = await send(out.row);
      f.hidden = true;
      $('#suggest-done').hidden = false;
      $('#suggest-done p').textContent = how === 'sent' ? t('suggest.thanks') : t('suggest.thanks_github');
    } catch (x) {
      err.textContent = x.message === 'too_many' ? t('suggest.err.too_many') : t('suggest.err.send');
    } finally {
      btn.disabled = false;
    }
  });
}

// ---------- approved places on the map ----------
export const suggestOn = () => !!SB;

export function suggestLayerHtml() {
  if (!SB) return '';
  return `<h3 style="--c:var(--nearby)"><span class="dot">➕</span>${esc(t('suggest.layer.group'))}</h3><div class="chips">
      <label class="chip" data-layer="${SUGGEST_LAYER}" style="--c:#0f766e">
        <input type="checkbox" value="${SUGGEST_LAYER}"><span class="emo">🙋</span><span>${esc(t('suggest.layer.name'))}</span><em class="status"></em>
      </label></div><p class="drawer-hint">${esc(t('suggest.layer.hint'))}</p>`;
}

async function loadRows() {
  const r = await sb(`visitor_places?select=id,name,category,category_label,details,opening_hours,website,lat,lon,reviewed_at&city=eq.${encodeURIComponent(CITY.id)}&order=reviewed_at.desc.nullslast&limit=5000`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '');
function popupHtml(row) {
  const look = categoryLook(row, CATEGORIES);
  const lines = [`<small>${esc(look.icon)} ${esc(look.name)}</small>`];
  if (row.details) lines.push(`<small>${esc(row.details)}</small>`);
  if (row.opening_hours) lines.push(`<small>🕒 ${esc(row.opening_hours)}</small>`);
  if (safeUrl(row.website)) lines.push(`<small><a href="${esc(row.website)}" target="_blank" rel="noopener nofollow ugc">${esc(t('suggest.popup.website'))} ↗</a></small>`);
  lines.push(`<small class="muted">🙋 ${esc(t('suggest.popup.by'))}</small>`);
  return `<b>${esc(row.name)}</b>${lines.map((l) => `<br>${l}`).join('')}` + ctx.reportBtn({
    item: `visitor:${row.id}`, layer: t('suggest.layer.name'), source: t('suggest.popup.source'), shown: `${look.icon} ${row.name} here`,
    lat: row.lat, lon: row.lon, check: [{ text: t('suggest.popup.osm'), href: osmLinks(row.lat, row.lon).view }],
  });
}

function buildLayer() {
  const g = L.layerGroup();
  for (const row of rows) {
    const look = categoryLook(row, CATEGORIES);
    L.marker([row.lat, row.lon], {
      icon: L.divIcon({ className: 'poi poi-visitor', html: `<span style="--c:${look.color}"><b>${look.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }),
      title: row.name,
    }).bindPopup(() => popupHtml(row)).addTo(g);
  }
  return g;
}

export async function toggleSuggestLayer(on) {
  const status = document.querySelector(`[data-layer="${SUGGEST_LAYER}"] .status`);
  if (!on) {
    if (layer) ctx.map.removeLayer(layer);
    if (status) status.textContent = '';
    ctx.state.layers.delete(SUGGEST_LAYER);
    ctx.writeHash();
    ctx.renderLegends();
    return;
  }
  ctx.state.layers.add(SUGGEST_LAYER);
  ctx.writeHash();
  if (!rows) {
    if (status) status.textContent = t('suggest.layer.loading');
    try { rows = await loadRows(); } catch {
      if (status) status.textContent = t('suggest.layer.failed');
      ctx.state.layers.delete(SUGGEST_LAYER);
      ctx.writeHash();
      const input = document.querySelector(`input[value="${SUGGEST_LAYER}"]`);
      if (input) input.checked = false;
      ctx.renderLegends();
      return;
    }
  }
  if (!ctx.state.layers.has(SUGGEST_LAYER)) return; // switched off while loading
  layer ||= buildLayer();
  layer.addTo(ctx.map);
  if (status) status.textContent = `${rows.length}`;
  ctx.showLegend('visitor');
}
