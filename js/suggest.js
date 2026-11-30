// "Add a missing place": a visitor clicks a spot, presses ➕ and describes a place the map lacks.
// The suggestion is stored in Supabase as 'pending' (docs/supabase-places.sql, the same project
// as the mistake reports in js/report.js). The map keeper approves or rejects it on review.html;
// approved places show on the map in the "Added by visitors" layer, until the keeper adds them
// to OpenStreetMap by hand and ticks "in OSM". Nothing is ever sent to OpenStreetMap from here.
// Without Supabase, the form opens a pre-filled GitHub issue instead. Setup: docs/PLACES.md.
// Once the visitor picks a kind of place, the form offers nearby places of that kind that Overture
// Maps knows and OpenStreetMap does not ("Is it one of these?", js/found-core.js); picking one fills in the form.
//
// "Suggest an edit": the same form, opened from a place's popup (✏️) and filled in with what the
// map shows, plus "It has closed for good". It is stored in the same table as kind 'edit', with the
// place it is about (`target`) and what the map showed (`was`), so the reviewer sees what changed.
// Approved edits show in the place's popup (the `visitor_edits` view, withEdit below) until the keeper
// fixes the place at its source (OpenStreetMap, or the visitor's place) and ticks it off.
import { CITY, PLACES, BUSINESSES, BUSINESS_SECTIONS } from './config.js';
import { bizName, sectionName } from './biz-names.js';
import { politeFetch } from './net.js';
import { FOUND_KINDS, nearbyFound, foundNote, foundId, sameName, withoutFoundNote } from './found-core.js';
import { SB, sb, REPORT } from './report.js';
import { t, translate } from './i18n.js';
import { initHoursEditor, resetHours, setHours, hoursValue } from './hours-editor.js';
import { suggestCategories, buildSuggestion, categoryLook, osmLinks, metres, editChanges, placeTarget, LIMITS } from './suggest-core.js';

const L = window.L;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SUGGEST_LAYER = 'visitor_places';
export const CATEGORIES = suggestCategories(PLACES, BUSINESSES);
let ctx = null;   // {map, state, reportBtn, writeHash, showLegend, renderLegends}
let spot = null;  // {lat, lon, where}
let rows = null;
let layer = null;
let found = null;   // promise of data/overture/<city>/places.json ({release, data}), or of null when there is none
let picked = null;  // the Overture place the visitor picked in the form
let editing = null; // {target, was, lat, lon, where} when the form suggests an edit to a place the map shows
const edits = new Map(); // target -> approved edit not yet fixed at its source (visitor_edits)

// ---------- the form ----------
// The texts that differ between "add a missing place" and "suggest an edit".
const MODE_TEXT = { '#suggest .kicker': 'kicker', '#suggest-title': 'title', '#suggest-send-note': 'review_note', '#suggest-details-label': 'details' };
function setMode(edit) {
  for (const [sel, key] of Object.entries(MODE_TEXT)) {
    const el = $(sel);
    const attr = el.dataset.i18nHtml != null ? 'i18nHtml' : 'i18n';
    el.dataset[attr] = edit ? `suggest.edit.${key}` : `suggest.${key}`;
  }
  translate($('#suggest'));
  $('#suggest-spot-hint').hidden = edit;
  $('#suggest-closed-row').hidden = !edit;
}

function prepare(s) {
  spot = s;
  const f = $('#suggest-form');
  f.reset();
  f.hidden = false;
  $('#suggest-done').hidden = true;
  $('#suggest-err').textContent = '';
  $('#suggest-other-row').hidden = true;
  $('#suggest-found').hidden = true;
  resetHours();
  picked = null;
  $('#suggest-contact-row').hidden = !SB;
  $('#suggest-privacy').hidden = !SB;
  $('#suggest-send').textContent = SB ? t('suggest.send') : t('suggest.send_github');
  return f;
}

export function openSuggest(s) {
  editing = null;
  setMode(false);
  const f = prepare(s);
  $('#suggest-ctx').innerHTML = `<dt>${esc(t('suggest.at'))}</dt><dd>${esc(s.where || '')} <span class="muted">${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}</span></dd>`;
  $('#suggest').showModal();
  setTimeout(() => f.category.focus(), 50);
}

/**
 * "Suggest an edit" for a place the map shows. e: {target, lat, lon, source, was: {name, category,
 * category_label, opening_hours, website}}, where `target` is placeTarget(...) and `category` one of
 * CATEGORIES' ids (anything else is shown as "something else" with category_label).
 */
export function openEdit(e) {
  if (!e?.target) return;
  const known = CATEGORIES.find((c) => c.id === e.was?.category && c.id !== 'other');
  const was = {
    name: e.was?.name || '', opening_hours: e.was?.opening_hours || '', website: e.was?.website || '',
    category: known ? known.id : 'other', category_label: known ? `${known.icon} ${known.name}` : (e.was?.category_label || ''),
  };
  editing = { ...e, was };
  setMode(true);
  const f = prepare({ lat: e.lat, lon: e.lon, where: '' });
  const look = categoryLook(was, CATEGORIES);
  $('#suggest-ctx').innerHTML = `<dt>${esc(t('suggest.edit.place'))}</dt><dd>${esc(look.icon)} <b>${esc(was.name)}</b>${e.source ? ` <span class="muted">· ${esc(e.source)}</span>` : ''}</dd>`;
  f.name.value = was.name;
  f.category.value = was.category;
  if (was.category === 'other') { f.other.value = (was.category_label || '').replace(/^\p{Extended_Pictographic}\s*/u, ''); $('#suggest-other-row').hidden = false; }
  f.website.value = was.website;
  setHours(was.opening_hours);
  $('#suggest').showModal();
  setTimeout(() => f.name.focus(), 50);
}

// ---------- "Is it one of these?" ----------
const loadFound = () => (found ||= politeFetch(new URL(`data/overture/${CITY.id}/places.json`, location.href).href, {}, 15000)
  .then((r) => (r.ok ? r.json() : null)).catch(() => null));

async function showFound(cat) {
  const box = $('#suggest-found');
  picked = null;
  if (editing || !FOUND_KINDS.has(cat) || !spot) { box.hidden = true; return; }
  const file = await loadFound();
  if ($('#suggest-category').value !== cat) return; // the visitor picked another kind meanwhile
  if (!file?.data) { box.hidden = true; return; }
  // Leave out what visitors already added and a reviewer approved.
  const approved = await visitorPlaces();
  const added = (p) => approved.some((r) => foundId(r.details) === p.id || (metres(r, p) <= 100 && sameName(r.name, p.name)));
  const list = nearbyFound(file.data, spot, cat).filter((p) => !added(p));
  const credit = `<p class="credit">${esc(t('suggest.found.credit', { release: file.release || '' }))}</p>`;
  if (!list.length) {
    box.innerHTML = `<p>${esc(t('suggest.found.none'))}</p>`;
  } else {
    box.innerHTML = `<p>${esc(t('suggest.found.lead'))}</p><ul>${list.map((p, i) => `<li><button type="button" data-found="${i}" aria-pressed="false"><span><b>${esc(p.name)}</b>${p.addr ? `<span class="addr">${esc(p.addr)}</span>` : ''}</span><small>${esc(t('suggest.found.metres', { m: p.d }))}</small></button></li>`).join('')}</ul>${credit}`;
    box.querySelectorAll('[data-found]').forEach((b) => b.addEventListener('click', () => pick(list[Number(b.dataset.found)], b, file.release)));
  }
  box.hidden = false;
}

function pick(p, btn, release) {
  const f = $('#suggest-form');
  const again = picked?.id === p.id;
  $('#suggest-found').querySelectorAll('[data-found]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  if (again) { picked = null; return; }
  picked = { ...p, release };
  btn.setAttribute('aria-pressed', 'true');
  f.name.value = p.name;
  if (p.web && !f.website.value) f.website.value = p.web;
  $('#suggest-err').textContent = '';
}

function categoryOptions() {
  const opts = (list) => list.map((c) => `<option value="${esc(c.id)}">${esc(`${c.icon} ${c.group === 'business' ? bizName(c) : c.name}`)}</option>`).join('');
  const group = (label, list) => (list.length ? `<optgroup label="${esc(label)}">${opts(list)}</optgroup>` : '');
  // Shops, food and services come in the same sections as on the layers panel.
  const business = BUSINESS_SECTIONS.map((s) => group(sectionName(s), CATEGORIES.filter((c) => c.group === 'business' && c.section === s.id))).join('');
  return `<option value="">${esc(t('suggest.pick'))}</option>${group(t('suggest.group.places'), CATEGORIES.filter((c) => c.group === 'places'))}${business}${group(t('suggest.group.other'), CATEGORIES.filter((c) => c.group === 'other'))}`;
}

async function send(row) {
  if (SB) {
    const r = await sb('place_suggestions', { method: 'POST', cache: 'no-store', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    if (!r.ok) {
      const msg = await r.text().catch(() => '');
      throw new Error(/Too many/.test(msg) ? 'too_many' : /temporary/i.test(msg) ? 'contact_temp' : /email/i.test(msg) ? 'contact' : `HTTP ${r.status}`);
    }
    return 'sent';
  }
  if (row.kind === 'edit') {
    const lines = editChanges(row).map((c) => (c.field === 'closed' ? '- **Closed for good**' : `- **${c.field.replace('_', ' ')}:** ${c.from || '(none)'} → ${c.to || '(none)'}`));
    const body = [`**Place:** ${row.was?.name || row.name} (\`${row.target}\`)`, `**Where:** ${row.lat}, ${row.lon} (${row.link})`, '', ...lines, '', row.details || ''].join('\n');
    window.open(`https://github.com/${REPORT.github}/issues/new?labels=place-edit&title=${encodeURIComponent(`Edit place: ${row.was?.name || row.name}`.slice(0, 120))}&body=${encodeURIComponent(body)}`, '_blank', 'noopener');
    return 'github';
  }
  const body = [`**Name:** ${row.name}`, `**Kind:** ${row.category_label} (\`${row.category}\`)`, `**Where:** ${row.lat}, ${row.lon} (${row.link})`,
    row.opening_hours && `**Opening hours:** ${row.opening_hours}`, row.website && `**Website:** ${row.website}`, '', row.details || ''].filter((x) => x != null && x !== false).join('\n');
  window.open(`https://github.com/${REPORT.github}/issues/new?labels=new-place&title=${encodeURIComponent(`New place: ${row.name}`.slice(0, 120))}&body=${encodeURIComponent(body)}`, '_blank', 'noopener');
  return 'github';
}

export function initSuggest(c) {
  ctx = c;
  loadEdits();
  $('#suggest-category').innerHTML = categoryOptions();
  $('#suggest-category').addEventListener('change', (e) => {
    $('#suggest-other-row').hidden = e.target.value !== 'other';
    showFound(e.target.value);
  });
  $('#suggest-close').addEventListener('click', () => $('#suggest').close());
  $('#suggest-done button').addEventListener('click', () => $('#suggest').close());
  $('#suggest').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#suggest-form').addEventListener('input', () => { $('#suggest-err').textContent = ''; });
  initHoursEditor($('#suggest-hours'), (msg = '') => { $('#suggest-err').textContent = msg; });
  $('#suggest-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const err = $('#suggest-err');
    if (f.hp.value) { f.hidden = true; $('#suggest-done').hidden = false; return; } // a bot filled the hidden field
    // Tell the reviewer where a picked place came from, unless the visitor renamed it to something else.
    const hours = hoursValue();
    if (hours.error) {
      err.textContent = t(`suggest.err.hours_${hours.error}`, hours.vars);
      hours.focus?.focus();
      return;
    }
    const from = picked && sameName(picked.name, f.name.value) ? foundNote(picked, picked.release) : '';
    const out = buildSuggestion({
      name: f.name.value, category: f.category.value, other: f.other.value,
      details: [f.details.value.trim().slice(0, LIMITS.details - from.length - 2), from].filter(Boolean).join('\n\n'), hours: hours.value,
      website: f.website.value, contact: SB ? f.contact.value : '', lat: spot.lat, lon: spot.lon, closed: f.closed.checked,
      link: `${location.origin}${location.pathname}${location.search}#p=${spot.lat.toFixed(5)},${spot.lon.toFixed(5)}`,
    }, { cityId: CITY.id, bounds: CITY.bounds, categories: CATEGORIES, needContact: !!SB, edit: editing && { target: editing.target, was: editing.was } });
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
      $('#suggest-done p').textContent = how === 'sent' ? t(editing ? 'suggest.edit.thanks' : 'suggest.thanks') : t('suggest.thanks_github');
    } catch (x) {
      err.textContent = x.message === 'too_many' ? t('suggest.err.too_many') : /^contact/.test(x.message) ? t(`suggest.err.${x.message}`) : t('suggest.err.send');
      if (/^contact/.test(x.message)) f.contact.focus();
    } finally {
      btn.disabled = false;
    }
  });
}

// ---------- approved edits, shown in the places' popups ----------
let editsLoad = null;
const EDIT_COLS = 'id,target,name,category,category_label,opening_hours,website,closed,was,reviewed_at';
/** Loads the approved edits once; resolves when they are in (or could not be loaded). */
export const editsReady = () => (editsLoad ||= (async () => {
  if (!SB) return;
  try {
    const q = (cols) => sb(`visitor_edits?select=${cols}&city=eq.${encodeURIComponent(CITY.id)}&order=reviewed_at.asc&limit=5000`);
    // lat, lon let an edit find its Overture place after Overture renamed its id; older views lack them.
    let r = await q(`${EDIT_COLS},lat,lon`);
    if (!r.ok) r = await q(EDIT_COLS);
    if (!r.ok) return; // no view yet (docs/supabase-places.sql not run again): popups show the map's own values
    for (const e of await r.json()) edits.set(e.target, { ...e, kind: 'edit' }); // the newest approved edit wins
  } catch { /* offline: popups show the map's own values */ }
})());
const loadEdits = editsReady;
/** The approved edits, once editsReady() has resolved. */
export const approvedEdits = () => [...edits.values()];

/** The approved visitors' places, loaded once and shared ([] without Supabase or when it fails). */
let rowsLoad = null;
export const visitorPlaces = () => (rowsLoad ||= (SB ? loadRows().then((r) => (rows = r)).catch(() => { rowsLoad = null; return []; }) : Promise.resolve([])));

/**
 * What a popup shows for a place, with an approved edit applied: {name, opening_hours, website,
 * closed, edited}. `shown` is what the map itself has ({name, opening_hours, website}).
 */
export function withEdit(target, shown) {
  const e = target && edits.get(target);
  if (!e) return { ...shown, closed: false, edited: false };
  const out = { ...shown, closed: !!e.closed, edited: true };
  for (const c of editChanges(e)) if (c.field in shown) out[c.field] = e[c.field] || '';
  return out;
}

/** The lines a popup adds for an approved edit. */
export function editNoteHtml(ed) {
  if (!ed?.edited) return '';
  return `${ed.closed ? `<br><small><b class="closed-now">${esc(t('suggest.edit.popup_closed'))}</b></small>` : ''}<br><small class="muted">✏️ ${esc(t('suggest.edit.popup_by'))}</small>`;
}
export { placeTarget };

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
  const details = withoutFoundNote(row.details);
  if (details) lines.push(`<small>${esc(details)}</small>`);
  if (row.opening_hours) lines.push(`<small>🕒 ${esc(row.opening_hours)}</small>`);
  if (safeUrl(row.website)) lines.push(`<small><a href="${esc(row.website)}" target="_blank" rel="noopener nofollow ugc">${esc(t('suggest.popup.website'))} ↗</a></small>`);
  lines.push(`<small class="muted">🙋 ${esc(t('suggest.popup.by'))}</small>`);
  return `<b>${esc(row.name)}</b>${lines.map((l) => `<br>${l}`).join('')}` + ctx.reportBtn({
    item: `visitor:${row.id}`, layer: t('suggest.layer.name'), source: t('suggest.popup.source'), shown: `${look.icon} ${row.name} here`,
    lat: row.lat, lon: row.lon, check: [{ text: t('suggest.popup.osm'), href: osmLinks(row.lat, row.lon).view }],
    edit: { target: placeTarget({ visitor: row.id }), lat: row.lat, lon: row.lon, source: t('suggest.popup.source'), was: row },
  });
}

/** The pin of an approved visitor's place: filled, with a dashed rim. Also drawn in its kind's layer (js/unverified.js). */
export function visitorMarker(row) {
  const look = categoryLook(row, CATEGORIES);
  return L.marker([row.lat, row.lon], {
    icon: L.divIcon({ className: 'poi poi-visitor', html: `<span style="--c:${look.color}"><b>${look.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }),
    title: row.name,
  }).bindPopup(() => popupHtml(row));
}

function buildLayer() {
  const g = L.layerGroup();
  for (const row of rows) visitorMarker(row).addTo(g);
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
    rows = await visitorPlaces();
    if (!rowsLoad) { // the load failed
      rows = null;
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
