// review.html: where the map keeper approves or rejects places that visitors suggested.
//
// The keeper signs in with a Supabase account whose email is in `place_reviewers`
// (docs/supabase-places.sql, setup in docs/PLACES.md). The database rules, not this page, decide
// who may read and change suggestions: the page only holds the signed-in keeper's token.
// Approving makes a place show on the map; nothing is ever sent to OpenStreetMap. Once the keeper
// has added a place to OpenStreetMap by hand, "On OSM now" takes our copy off the map.
// Edits to places the map already shows (kind 'edit') list what changed. Approving one shows it in the
// place's popup; for a place visitors added, approving also writes the change into that place.
// Once an OpenStreetMap place is fixed there by hand, "Fixed on OSM now" takes our copy off the map.
import { politeFetch } from './net.js';
import { SB } from './report.js';
import { CATEGORIES } from './suggest.js';
import { categoryLook, nearbySuggestions, osmLinks, editChanges, targetLinks, EDIT_FIELDS } from './suggest-core.js';
import { CITY, BASEMAPS } from './config.js';

const L = window.L;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STORE = 'citycore.review.session';

// ---------- signing in (Supabase Auth, email and password) ----------
let session = null; // {access_token, refresh_token, expires_at, email}
function saveSession(s) {
  session = s;
  try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE); } catch { /* storage blocked: stay signed in for this tab only */ }
}
function readSession() { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } }

async function auth(grant, body) {
  const r = await politeFetch(`${SB.url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST', cache: 'no-store', headers: { apikey: SB.anonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || `HTTP ${r.status}`);
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: j.user?.email || body.email || session?.email };
}
async function token() {
  if (session && session.expires_at - Date.now() < 60_000) {
    try { saveSession(await auth('refresh_token', { refresh_token: session.refresh_token })); } catch { saveSession(null); }
  }
  if (!session) throw new Error('signed out');
  return session.access_token;
}

async function api(path, opts = {}) {
  const r = await politeFetch(`${SB.url}/rest/v1/${path}`, {
    ...opts, cache: 'no-store',
    headers: { apikey: SB.anonKey, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...opts.headers },
  });
  if (r.status === 401) { saveSession(null); showSignin('Your sign-in ran out. Please sign in again.'); throw new Error('signed out'); }
  if (!r.ok) throw new Error((await r.text().catch(() => '')) || `HTTP ${r.status}`);
  return r.status === 204 ? null : r.json();
}

// ---------- state ----------
let rows = [];
let tab = 'pending';
let cityFilter = '';
let kindFilter = '';       // '', 'new' or 'edit'
let query = '';
let focus = null;          // id of the highlighted suggestion
const picked = new Set();  // ids ticked for a bulk action

const STATUS = [
  { id: 'pending', name: 'To review' },
  { id: 'approved', name: 'Approved' },
  { id: 'rejected', name: 'Rejected' },
  { id: 'all', name: 'All' },
];

function visible() {
  const q = query.toLowerCase();
  return rows.filter((r) => (tab === 'all' || r.status === tab) && inFilters(r)
    && (!q || `${r.name} ${r.was?.name || ''} ${r.details || ''} ${r.category_label || ''}`.toLowerCase().includes(q)));
}
const kindOf = (r) => (r.kind === 'edit' ? 'edit' : 'new');
const inFilters = (r) => (!cityFilter || r.city === cityFilter) && (!kindFilter || kindOf(r) === kindFilter);

// ---------- edits ----------
const FIELD_NAMES = { name: 'Name', category: 'Kind', opening_hours: 'Hours', website: 'Website' };
const visitorId = (target) => { const m = /^visitor:(\d+)$/.exec(target || ''); return m ? Number(m[1]) : null; };
// The tick that says the place is fixed at its source, so our copy of the edit comes off the map.
const fixedLabel = (r) => (r.kind !== 'edit' ? 'On OSM now' : /^osm:/.test(r.target) ? 'Fixed on OSM now' : visitorId(r.target) ? 'Written into the place' : 'Fixed at the source');

function changesHtml(r) {
  const ch = editChanges(r);
  const cell = (f, v) => (f === 'website' && /^https?:\/\//i.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener nofollow ugc">${esc(v)}</a>` : esc(v) || '<span class="muted">(none)</span>');
  const lines = ch.filter((c) => c.field !== 'closed').map((c) => `<tr><th>${FIELD_NAMES[c.field]}</th><td class="was">${cell(c.field, c.from)}</td><td class="now">${cell(c.field, c.to)}</td></tr>`);
  const same = EDIT_FIELDS.filter((f) => !ch.some((c) => c.field === f)).map((f) => FIELD_NAMES[f].toLowerCase());
  return `${r.closed ? '<p class="closed">🚫 Says it has closed for good</p>' : ''}${lines.length ? `<table class="diff"><thead><tr><th></th><th>On the map</th><th>Suggested</th></tr></thead><tbody>${lines.join('')}</tbody></table>` : ''}`
    + `${!ch.length ? '<p class="muted same">No field changed: see the note.</p>' : same.length ? `<p class="muted same">Unchanged: ${esc(same.join(', '))}</p>` : ''}`;
}

const ago = (t) => {
  const m = (Date.now() - Date.parse(t)) / 6e4;
  return m < 60 ? `${Math.max(1, Math.round(m))} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 86400 ? `${Math.round(m / 1440)} days ago` : new Date(t).toLocaleDateString();
};

// ---------- drawing ----------
function itemHtml(r) {
  const look = categoryLook(r, CATEGORIES);
  const dups = nearbySuggestions(r, rows);
  const links = osmLinks(r.lat, r.lon);
  const here = `./?city=${encodeURIComponent(r.city)}#p=${r.lat.toFixed(5)},${r.lon.toFixed(5)}`;
  const edit = r.kind === 'edit';
  const facts = [
    !edit && r.opening_hours && ['Hours', esc(r.opening_hours)],
    !edit && r.website && /^https?:\/\//i.test(r.website) && ['Website', `<a href="${esc(r.website)}" target="_blank" rel="noopener nofollow ugc">${esc(r.website)}</a>`],
    r.contact && ['From', `<a href="mailto:${esc(r.contact)}">${esc(r.contact)}</a>`],
    ['Sent', `${esc(ago(r.created_at))}${rows.some((x) => x.city !== r.city) ? ` · ${esc(r.city)}` : ''}`],
    r.reviewed_at && ['Reviewed', esc(ago(r.reviewed_at))],
  ].filter(Boolean);
  const acts = r.status === 'pending'
    ? '<button class="btn btn-go" type="button" data-set="approved">✓ Approve</button><button class="btn btn-no" type="button" data-set="rejected">✕ Reject</button>'
    : `<span class="badge ${r.status}">${r.status}</span><button class="btn" type="button" data-set="pending">↩ Back to review</button>${r.status === 'approved' ? `<label class="osm-tick"><input type="checkbox" data-osm ${r.in_osm ? 'checked' : ''}> ${fixedLabel(r)}</label>` : '<button class="btn btn-no" type="button" data-delete>Delete</button>'}`;
  const tl = edit ? targetLinks(r.target) : {};
  const vid = edit && visitorId(r.target);
  const placeLinks = edit
    ? `<a href="${esc(here)}" target="_blank" rel="noopener">On our map ↗</a>${tl.view ? `<a href="${esc(tl.view)}" target="_blank" rel="noopener">The place on OSM ↗</a>` : ''}${vid ? `<a href="#" data-goto="${vid}">The visitor's place</a>` : ''}${r.status === 'approved' && !r.in_osm && tl.edit ? `<a href="${esc(tl.edit)}" target="_blank" rel="noopener">Fix it on OSM yourself ↗</a>` : ''}`
    : `<a href="${esc(here)}" target="_blank" rel="noopener">On our map ↗</a><a href="${esc(links.view)}" target="_blank" rel="noopener">Is it on OSM? ↗</a>${r.status === 'approved' && !r.in_osm ? `<a href="${esc(links.edit)}" target="_blank" rel="noopener">Add it to OSM yourself ↗</a>` : ''}`;
  return `<li class="item${r.id === focus ? ' on' : ''}" data-id="${r.id}">
    <div class="item-head"><input type="checkbox" data-pick aria-label="Select" ${picked.has(r.id) ? 'checked' : ''}>
      <div class="grow"><input class="name" data-edit="name" value="${esc(r.name)}" maxlength="120" aria-label="Name">
      <div class="kind">${edit ? `<span class="badge edit">✏️ Edit</span> of <b>${esc(r.was?.name || '?')}</b> · ` : ''}${esc(look.icon)} ${esc(look.name)}</div></div></div>
    ${edit ? changesHtml(r) : ''}
    <textarea class="details" data-edit="details" rows="1" maxlength="1000" placeholder="${edit ? 'No note' : 'No details'}" aria-label="Details">${esc(r.details || '')}</textarea>
    <dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${dups.length ? `<p class="dup">⚠️ ${dups.length} other ${edit ? `edit${dups.length === 1 ? '' : 's'} to this place` : `suggestion${dups.length === 1 ? '' : 's'} within 40 m`}: ${dups.slice(0, 3).map((d) => `<a href="#" data-goto="${d.r.id}">${esc(d.r.name)}</a> (${edit ? '' : `${Math.round(d.d)} m, `}${esc(d.r.status)})`).join(', ')}</p>` : ''}
    <div class="links">${placeLinks}</div>
    <div class="acts">${acts}</div>
  </li>`;
}

function render() {
  const counts = Object.fromEntries(STATUS.map((s) => [s.id, rows.filter((r) => (s.id === 'all' || r.status === s.id) && inFilters(r)).length]));
  $('#tabs').innerHTML = STATUS.map((s) => `<button type="button" data-tab="${s.id}" aria-pressed="${tab === s.id}">${s.name} <b>${counts[s.id]}</b></button>`).join('');
  const list = visible();
  for (const id of picked) if (!list.some((r) => r.id === id)) picked.delete(id);
  $('#list').innerHTML = list.length ? list.map(itemHtml).join('') : `<li class="empty">${tab === 'pending' ? '🎉 Nothing to review.' : 'Nothing here.'}</li>`;
  $('#sel-count').textContent = picked.size ? `${picked.size} selected` : 'Select all';
  $('#all').checked = list.length > 0 && picked.size === list.length;
  $('#bulk').querySelectorAll('[data-bulk]').forEach((b) => { b.disabled = !picked.size; });
  drawPins(list);
}

// ---------- the map ----------
let map = null;
let pins = null;
function initMap() {
  map = L.map('map', { zoomControl: true }).setView(CITY.center, CITY.zoom || 13);
  const base = BASEMAPS.find((b) => b.id === 'osm') || BASEMAPS[0];
  L.tileLayer(base.url, { maxNativeZoom: base.maxNativeZoom || 19, maxZoom: 21, attribution: '© OpenStreetMap contributors' }).addTo(map);
  pins = L.layerGroup().addTo(map);
}
function drawPins(list) {
  pins.clearLayers();
  for (const r of list) {
    const look = categoryLook(r, CATEGORIES);
    const big = r.id === focus;
    L.marker([r.lat, r.lon], {
      icon: L.divIcon({ className: '', html: `<div class="pin${big ? ' big' : ''}" style="--c:${look.color}"></div>`, iconSize: big ? [22, 22] : [14, 14] }),
      title: r.name, zIndexOffset: big ? 1000 : 0,
    }).on('click', () => setFocus(r.id, { scroll: true })).addTo(pins);
  }
}

function setFocus(id, { scroll = false, pan = true } = {}) {
  focus = id;
  const r = rows.find((x) => x.id === id);
  render();
  if (!r) return;
  if (pan) map.setView([r.lat, r.lon], Math.max(map.getZoom(), 17));
  if (scroll) document.querySelector(`.item[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- changes ----------
const msg = (t) => { $('#msg').textContent = t; };

async function update(ids, patch) {
  const changed = await api(`place_suggestions?id=in.(${ids.join(',')})`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
  for (const c of changed || []) {
    const i = rows.findIndex((r) => r.id === c.id);
    if (i >= 0) rows[i] = c;
  }
  return changed || [];
}

async function setStatus(ids, status) {
  // Keep the visitor's text as the keeper last edited it.
  const edits = ids.map((id) => {
    const el = document.querySelector(`.item[data-id="${id}"]`);
    const r = rows.find((x) => x.id === id);
    return { id, name: el?.querySelector('[data-edit="name"]').value.trim() || r.name, details: el?.querySelector('[data-edit="details"]').value.trim() || null, r };
  });
  try {
    for (const e of edits.filter((x) => x.name !== x.r.name || x.details !== (x.r.details || null))) await update([e.id], { name: e.name, details: e.details });
    const done = await update(ids, { status });
    if (status === 'approved') for (const r of done) if (r.kind === 'edit' && visitorId(r.target) && !r.in_osm) await applyToVisitorPlace(r);
    // Move on to the next one still to review.
    const next = visible().find((r) => r.status === 'pending' && !ids.includes(r.id));
    for (const id of ids) picked.delete(id);
    msg(`${done.length} ${done.length === 1 ? 'place' : 'places'} ${status === 'pending' ? 'back to review' : status}.`);
    if (next) setFocus(next.id, { scroll: true }); else render();
  } catch (x) {
    msg(`That did not work: ${x.message}`);
  }
}

// An approved edit to a place visitors added: write the change into that place, and tick the edit off.
async function applyToVisitorPlace(r) {
  const patch = {};
  for (const c of editChanges(r)) {
    if (c.field === 'closed') Object.assign(patch, { status: 'rejected', review_note: `Closed for good (edit #${r.id})` });
    else if (c.field === 'category') Object.assign(patch, { category: r.category, category_label: r.category_label });
    else patch[c.field] = r[c.field] || null;
  }
  if (Object.keys(patch).length) await update([visitorId(r.target)], patch);
  await update([r.id], { in_osm: true });
}

async function saveEdit(id, field, value) {
  const r = rows.find((x) => x.id === id);
  const v = field === 'name' ? value.trim() : value.trim() || null;
  if (!r || v === (r[field] ?? null) || (field === 'name' && v.length < 2)) return;
  try { await update([id], { [field]: v }); msg('Saved.'); } catch (x) { msg(`Not saved: ${x.message}`); }
}

// ---------- loading ----------
async function load() {
  msg('Loading…');
  try {
    rows = await api('place_suggestions?select=*&order=created_at.desc&limit=1000');
  } catch (x) {
    if (x.message !== 'signed out') msg(`Could not load suggestions: ${x.message}`);
    return;
  }
  const cities = [...new Set(rows.map((r) => r.city))].sort();
  if (!cityFilter && cities.includes(CITY.id) && cities.length > 1) cityFilter = CITY.id;
  $('#city').innerHTML = `<option value="">All cities</option>${cities.map((c) => `<option value="${esc(c)}" ${c === cityFilter ? 'selected' : ''}>${esc(c)}</option>`).join('')}`;
  $('#city').hidden = cities.length < 2;
  msg(rows.length >= 1000 ? 'Showing the newest 1000. Approve or reject some to see older ones.' : '');
  const first = visible()[0];
  focus = first?.id ?? null;
  render();
  if (first) setFocus(first.id);
}

async function start() {
  $('#signin').hidden = true;
  $('#app').hidden = false;
  $('#who').innerHTML = `${esc(session.email || '')} <button class="btn" type="button" id="signout">Sign out</button>`;
  if (!map) initMap(); else map.invalidateSize();
  try {
    const ok = await api('rpc/is_place_reviewer', { method: 'POST', body: '{}' });
    if (!ok) { msg(`${session.email} is signed in but is not a reviewer yet. Add it to place_reviewers (docs/PLACES.md).`); return; }
  } catch (x) {
    if (x.message !== 'signed out') msg(`Could not check your account: ${x.message}. Did you run docs/supabase-places.sql?`);
    return;
  }
  load();
}

function showSignin(note = '') {
  $('#app').hidden = true;
  $('#signin').hidden = false;
  $('#who').textContent = '';
  $('#signin-err').textContent = note;
}

// ---------- wiring ----------
$('#signin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const btn = f.querySelector('button');
  btn.disabled = true;
  $('#signin-err').textContent = '';
  try {
    saveSession(await auth('password', { email: f.email.value.trim(), password: f.password.value }));
    f.password.value = '';
    start();
  } catch (x) {
    $('#signin-err').textContent = /invalid/i.test(x.message) ? 'Wrong email or password.' : `Could not sign in: ${x.message}`;
  } finally {
    btn.disabled = false;
  }
});
$('#who').addEventListener('click', (e) => {
  if (!e.target.closest('#signout')) return;
  saveSession(null);
  rows = [];
  showSignin();
});
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  picked.clear();
  const first = visible()[0];
  if (first) setFocus(first.id); else { focus = null; render(); }
});
$('#q').addEventListener('input', (e) => { query = e.target.value; render(); });
$('#city').addEventListener('change', (e) => { cityFilter = e.target.value; picked.clear(); render(); });
$('#kind').addEventListener('change', (e) => { kindFilter = e.target.value; picked.clear(); render(); });
$('#reload').addEventListener('click', load);
$('#all').addEventListener('change', (e) => {
  picked.clear();
  if (e.target.checked) for (const r of visible()) picked.add(r.id);
  render();
});
$('#bulk').addEventListener('click', (e) => {
  const b = e.target.closest('[data-bulk]');
  if (b && picked.size) setStatus([...picked], b.dataset.bulk);
});
$('#list').addEventListener('click', async (e) => {
  const item = e.target.closest('.item');
  if (!item) return;
  const id = Number(item.dataset.id);
  const go = e.target.closest('[data-goto]');
  if (go) { e.preventDefault(); const r = rows.find((x) => x.id === Number(go.dataset.goto)); if (r && !visible().includes(r)) { tab = 'all'; kindFilter = ''; $('#kind').value = ''; } return setFocus(Number(go.dataset.goto), { scroll: true }); }
  if (e.target.closest('[data-set]')) return setStatus([id], e.target.closest('[data-set]').dataset.set);
  if (e.target.closest('[data-delete]')) {
    try { await api(`place_suggestions?id=eq.${id}`, { method: 'DELETE' }); rows = rows.filter((r) => r.id !== id); msg('Deleted.'); render(); } catch (x) { msg(`Not deleted: ${x.message}`); }
    return;
  }
  if (e.target.matches('[data-pick], [data-osm], input, textarea, a, label, label *')) return;
  if (id !== focus) setFocus(id);
});
$('#list').addEventListener('change', async (e) => {
  const item = e.target.closest('.item');
  if (!item) return;
  const id = Number(item.dataset.id);
  if (e.target.matches('[data-pick]')) { e.target.checked ? picked.add(id) : picked.delete(id); render(); return; }
  if (e.target.matches('[data-osm]')) {
    try { await update([id], { in_osm: e.target.checked }); msg(e.target.checked ? 'Ticked off: our copy is off the map now.' : 'Back on our map.'); } catch (x) { msg(`Not saved: ${x.message}`); e.target.checked = !e.target.checked; }
    return;
  }
  if (e.target.matches('[data-edit]')) saveEdit(id, e.target.dataset.edit, e.target.value);
});
$('#list').addEventListener('focusin', (e) => {
  const item = e.target.closest('.item');
  if (item && Number(item.dataset.id) !== focus) { focus = Number(item.dataset.id); document.querySelectorAll('.item.on').forEach((x) => x.classList.remove('on')); item.classList.add('on'); }
});
document.addEventListener('keydown', (e) => {
  if ($('#app').hidden || e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input:not([type="checkbox"]), textarea, select')) return;
  const list = visible();
  const i = list.findIndex((r) => r.id === focus);
  const cur = list[i];
  if (e.key === 'j' || e.key === 'ArrowDown') { const n = list[Math.min(list.length - 1, i + 1)]; if (n) { e.preventDefault(); setFocus(n.id, { scroll: true }); } }
  else if (e.key === 'k' || e.key === 'ArrowUp') { const n = list[Math.max(0, i - 1)]; if (n) { e.preventDefault(); setFocus(n.id, { scroll: true }); } }
  else if (e.key === 'a' && cur) setStatus([cur.id], 'approved');
  else if (e.key === 'r' && cur) setStatus([cur.id], 'rejected');
  else if (e.key === 'x' && cur) { picked.has(cur.id) ? picked.delete(cur.id) : picked.add(cur.id); render(); }
});

if (!SB) {
  document.body.insertAdjacentHTML('beforeend', '<p class="empty">This map has no Supabase project set up, so there is nothing to review here. See docs/PLACES.md.</p>');
} else {
  session = readSession();
  if (session) start(); else showSignin();
}
