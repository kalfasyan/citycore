// "Report a mistake": a small form that collects what a visitor thinks is wrong, together with
// the spot, the layer and the value the map showed, so reports can be bundled for the city.
//
// Where reports go is set in REPORT below (setup steps: docs/REPORTS.md). The first one set wins:
// - supabase: {url, anonKey} of a free Supabase project set up with docs/supabase.sql. Reports,
//   "Me too" votes and comments are stored there and shown in the map; you manage them in
//   Supabase's table editor. The anon key is public by design: the database rules only let
//   visitors add reports and read counts and comments, never edit, delete or see emails.
// - formPrefill: the Google Form's "Get pre-filled link", made by typing each field's own name
//   (kind, layer, shown, details, where, link, contact, item) as its answer. The app reads the entry
//   ids from it. Reports are posted in the background and land in the form's Google Sheet.
//   No account is needed to report.
// - googleForm: the same thing spelled out, if you prefer: formResponse URL plus entry ids.
// - countsCsv: the "Counts" tab of that Sheet, published to the web as CSV (columns: item, reports).
//   With it, the map shows how many people flagged each thing and offers a one-tap "Me too".
// - github: fallback when no form is set. Opens a pre-filled GitHub issue in a new tab.
//
// Every report carries an `item` key naming the exact thing it is about (a bin, a route, one card
// at one spot), so several reports on the same thing add up like votes.
import { politeFetch } from './net.js';
import { CITY } from './config.js';

export const REPORT = {
  // The publishable key is meant to be public: the database rules (docs/supabase.sql) only let
  // visitors add reports and read counts and comments.
  supabase: { url: 'https://zppnrelgdkgloyugsici.supabase.co', anonKey: 'sb_publishable_ugwd6al6ARYq-sXw-bmPPA_0uD5GKzE' },
  formPrefill: null,
  googleForm: null,
  // googleForm: {
  //   action: 'https://docs.google.com/forms/d/e/FORM_ID/formResponse',
  //   fields: { kind: 'entry.1', layer: 'entry.2', shown: 'entry.3', details: 'entry.4', where: 'entry.5', link: 'entry.6', contact: 'entry.7', item: 'entry.8' },
  // },
  countsCsv: null,
  github: 'kalfasyan/citycore',
};

// Turn a pre-filled link (…/viewform?usp=pp_url&entry.123=kind&…) into {action, fields}.
function fromPrefill(link) {
  try {
    const u = new URL(link);
    const fields = {};
    for (const [k, v] of u.searchParams) if (k.startsWith('entry.')) fields[v.trim().toLowerCase()] = k;
    if (!fields.item && !fields.details) return null;
    return { action: `${u.origin}${u.pathname.replace(/\/viewform$/, '/formResponse')}`, fields };
  } catch { return null; }
}
if (!REPORT.googleForm && REPORT.formPrefill) REPORT.googleForm = fromPrefill(REPORT.formPrefill);
export const SB = REPORT.supabase;
const backend = SB ? 'supabase' : REPORT.googleForm ? 'form' : 'github';

// Supabase's REST API (PostgREST). Also used by js/suggest.js.
export function sb(path, opts = {}) {
  return politeFetch(`${SB.url}/rest/v1/${path}`, {
    ...opts, headers: { apikey: SB.anonKey, Authorization: `Bearer ${SB.anonKey}`, 'Content-Type': 'application/json', ...opts.headers },
  });
}

const KINDS = [
  { id: 'wrong', label: '❌ Wrong or outdated' },
  { id: 'missing', label: '🕳️ Something is missing' },
  { id: 'place', label: '📍 In the wrong place' },
  { id: 'other', label: '💬 Something else' },
];

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let ctx = null;

// ---------- votes: how many reports each item already has ----------
const counts = new Map();
const nComments = new Map();
const MINE = `${CITY.id}.reported.v1`; // per city, so two cities on one site keep their own
const mine = new Set((() => { try { return JSON.parse(localStorage.getItem(MINE)) || []; } catch { return []; } })());
function remember(item) {
  mine.add(item);
  try { localStorage.setItem(MINE, JSON.stringify([...mine].slice(-500))); } catch { /* storage blocked */ }
}

export const countsReady = (async () => {
  if (SB) {
    try {
      const r = await sb('report_counts?select=item,reports,comments');
      if (r.ok) for (const row of await r.json()) { counts.set(row.item, row.reports); nComments.set(row.item, row.comments); }
    } catch { /* counts are a nice-to-have */ }
    return counts;
  }
  if (!REPORT.countsCsv) return counts;
  try {
    const r = await politeFetch(REPORT.countsCsv);
    if (!r.ok) return counts;
    for (const line of (await r.text()).split(/\r?\n/).slice(1)) {
      const m = line.match(/^"?(.*?)"?,\s*"?(\d+)"?\s*$/);
      if (m && m[1]) counts.set(m[1], Number(m[2]));
    }
  } catch { /* counts are a nice-to-have */ }
  return counts;
})();

export const reportCount = (item) => counts.get(item) || 0;
export const canVote = () => backend !== 'github';

// A small line for popups and cards: "🚩 3 reports · 👍 Me too". Empty when nobody reported yet.
export function votesHtml(item) {
  const n = reportCount(item);
  if (!n) return '';
  const done = mine.has(item);
  const c = nComments.get(item) || 0;
  return `<span class="votes" data-item="${esc(item)}">🚩 <b>${n}</b> report${n === 1 ? '' : 's'}${canVote() ? (done ? ' · <span class="voted">you too ✓</span>' : ' · <button type="button" class="metoo" data-metoo>👍 Me too</button>') : ''}${c ? ` · <button type="button" class="talk" data-comments aria-expanded="false">💬 ${c}</button>` : ''}</span>`;
}

// What others wrote about an item (newest first). Only with Supabase.
async function loadComments(item) {
  const r = await sb(`report_comments?select=created_at,kind,details&item=eq.${encodeURIComponent(item)}&order=created_at.desc&limit=20`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
const ago = (t) => {
  const d = (Date.now() - Date.parse(t)) / 864e5;
  return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 60 ? `${Math.round(d)} days ago` : new Date(t).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};
export async function toggleComments(btn) {
  const box = btn.closest('.votes');
  const item = box.dataset.item;
  let list = box.nextElementSibling?.classList.contains('comments') ? box.nextElementSibling : null;
  if (list) { list.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
  list = document.createElement('ul');
  list.className = 'comments';
  list.innerHTML = '<li class="muted">Loading…</li>';
  box.after(list);
  btn.setAttribute('aria-expanded', 'true');
  try {
    const rows = await loadComments(item);
    list.innerHTML = rows.length ? rows.map((c) => `<li><span class="muted">${esc(c.kind)} · ${ago(c.created_at)}</span>${esc(c.details)}</li>`).join('') : '<li class="muted">No comments yet.</li>';
  } catch {
    list.innerHTML = '<li class="muted">Comments could not be loaded.</li>';
  }
}

// One tap: send a report with the same item key and the kind "Me too".
export async function meToo(c, btn) {
  if (mine.has(c.item) || !canVote()) return;
  btn.disabled = true;
  try {
    ctx = c;
    await send({ ...payload(null), kind: 'Me too' });
    remember(c.item);
    counts.set(c.item, reportCount(c.item) + 1);
    const box = btn.closest('.votes');
    if (box) box.outerHTML = votesHtml(c.item);
  } catch {
    btn.disabled = false;
  }
}

// ctx: {item, layer, source, shown, lat, lon, where, osm}
export function openReport(c) {
  ctx = c;
  const dlg = $('#report');
  const f = $('#report-form');
  f.reset();
  f.hidden = false;
  $('#report-done').hidden = true;
  $('#report-err').textContent = '';
  $('#report-ctx').innerHTML = `
    <dt>Layer</dt><dd>${esc(c.layer)}${c.source ? ` <span class="muted">· ${esc(c.source)}</span>` : ''}</dd>
    <dt>Spot</dt><dd>${esc(c.where || '')} <span class="muted">${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}</span></dd>
    ${c.shown ? `<dt>Map says</dt><dd>${esc(c.shown)}</dd>` : ''}`;
  $('#report-check').hidden = !c.check?.length;
  $('#report-check span').innerHTML = (c.check || []).map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)} ↗</a>`).join(' · ');
  $('#report-contact-row').hidden = backend === 'github';
  $('#report-privacy').hidden = backend === 'github'; // the GitHub way asks no email; privacy.html covers it
  $('#report-public').hidden = backend !== 'supabase';
  $('#report-osm').hidden = !c.osm;
  $('#report-osm a').href = `https://www.openstreetmap.org/note/new#map=19/${c.lat}/${c.lon}`;
  $('#report-send').textContent = backend === 'github' ? 'Continue on GitHub' : 'Send report';
  dlg.showModal();
  setTimeout(() => $('#report-details').focus(), 50);
}

function payload(form) {
  const kind = form ? KINDS.find((k) => k.id === form.kind.value)?.label.replace(/^\S+\s/, '') || '' : '';
  return {
    item: ctx.item || '',
    kind,
    layer: ctx.layer + (ctx.source ? ` (${ctx.source})` : ''),
    shown: ctx.shown || '',
    details: form ? form.details.value.trim() : '',
    where: `${ctx.where ? `${ctx.where}, ` : ''}${ctx.lat.toFixed(5)}, ${ctx.lon.toFixed(5)}`,
    link: `${location.origin}${location.pathname}#p=${ctx.lat.toFixed(5)},${ctx.lon.toFixed(5)}`,
    contact: form ? form.contact.value.trim() : '',
  };
}

async function send(p) {
  if (SB) {
    const r = await sb('reports', {
      method: 'POST', cache: 'no-store', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ item: p.item, kind: p.kind, layer: p.layer, shown: p.shown || null, details: p.details || null, lat: ctx.lat, lon: ctx.lon, link: p.link, contact: p.contact || null }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return 'sent';
  }
  const g = REPORT.googleForm;
  if (g) {
    const body = new URLSearchParams();
    for (const [k, id] of Object.entries(g.fields)) if (p[k]) body.set(id, p[k]);
    // Google Forms sends no CORS headers: the post goes through but the answer is opaque.
    await politeFetch(g.action, { method: 'POST', mode: 'no-cors', body });
    return 'sent';
  }
  const title = `Map mistake: ${p.kind} · ${p.layer}`.slice(0, 120);
  const body = [`**What's wrong:** ${p.kind}`, `**Layer:** ${p.layer}`, p.shown && `**The map says:** ${p.shown}`,
    `**Where:** ${p.where}`, `**Link:** ${p.link}`, `**Item:** \`${p.item}\``, '', p.details].filter((x) => x !== '' && x != null).join('\n');
  window.open(`https://github.com/${REPORT.github}/issues/new?labels=map-report&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`, '_blank', 'noopener');
  return 'github';
}

export function initReport() {
  $('#report-kinds').innerHTML = KINDS.map((k, i) => `<label class="kind"><input type="radio" name="kind" value="${k.id}" ${i ? '' : 'checked'}><span>${esc(k.label)}</span></label>`).join('');
  $('#report-close').addEventListener('click', () => $('#report').close());
  $('#report-done button').addEventListener('click', () => $('#report').close());
  $('#report').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#report-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const p = payload(f);
    if (!p.details && p.kind !== 'Something is missing') { $('#report-err').textContent = 'Tell us in a few words what is wrong.'; $('#report-details').focus(); return; }
    const btn = $('#report-send');
    btn.disabled = true;
    try {
      const how = await send(p);
      if (how === 'sent' && ctx.item) {
        remember(ctx.item);
        counts.set(ctx.item, reportCount(ctx.item) + 1);
        if (p.details) nComments.set(ctx.item, (nComments.get(ctx.item) || 0) + 1);
        document.querySelectorAll(`.votes[data-item="${CSS.escape(ctx.item)}"]`).forEach((v) => { v.outerHTML = votesHtml(ctx.item); });
      }
      f.hidden = true;
      $('#report-done').hidden = false;
      $('#report-done p').textContent = how === 'sent'
        ? 'Thanks! Your report is in. Reports with the most votes are passed on to the people who keep the data.'
        : 'Thanks! Finish your report in the GitHub tab that just opened.';
    } catch {
      $('#report-err').textContent = 'That did not go through. Check your connection and try again.';
    } finally {
      btn.disabled = false;
    }
  });
}
