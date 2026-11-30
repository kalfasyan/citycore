// Shops, food and services on the map (BUSINESSES in config.js). Each group is fetched from
// OpenStreetMap when switched on (data.js keeps it a day), so the list stays as current as the
// volunteers who map Leuven keep it, with nothing to maintain here. Pins of places that are closed
// right now, by their opening hours, are drawn faded; when the hours cannot be read they look normal.
import { BUSINESSES } from './config.js';
import { loadBusinesses } from './data.js';
import { openNow } from './hours.js';
import { withEdit, editNoteHtml, placeTarget } from './suggest.js';
import { toggleUnverified } from './unverified.js';
import { t } from './i18n.js';

const L = window.L;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const layers = {};
const data = {};
let ctx = null;

export const businessOn = (layerIds) => BUSINESSES.filter((b) => layerIds.has(b.id));

export function businessHtml() {
  return `<h3 style="--c:var(--nearby)"><span class="dot">🛍️</span>Shops, food and services</h3><div class="chips">` + BUSINESSES.map((b) => `
      <label class="chip" data-layer="${b.id}" style="--c:${b.color}">
        <input type="checkbox" value="${b.id}"><span class="emo">${b.icon}</span><span>${esc(b.name)}</span><em class="status"></em>
      </label>`).join('') + '</div>';
}

const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
function popupHtml(b, pt) {
  const t = pt.tags || {};
  // An approved visitor edit (js/suggest.js) wins over what OpenStreetMap still says.
  const target = placeTarget({ osm: pt.osm });
  const ed = withEdit(target, { name: pt.name, opening_hours: t.opening_hours || '', website: t.website || '' });
  const open = ed.closed ? null : openNow(ed.opening_hours);
  const rows = [];
  if (t.what) rows.push(`<small>${esc(t.what)}</small>`);
  if (t.address) rows.push(`<small>📍 ${esc(t.address)}</small>`);
  if (ed.opening_hours && !ed.closed) rows.push(`<small>🕒 ${open === true ? '<b class="open-now">Open now</b> · ' : open === false ? '<b class="closed-now">Closed now</b> · ' : ''}${esc(ed.opening_hours)}</small>`);
  if (t.vegan) rows.push('<small>🌱 vegan options</small>');
  else if (t.vegetarian) rows.push('<small>🌱 vegetarian options</small>');
  if (t.wheelchair) rows.push(`<small>♿ wheelchair: ${esc(t.wheelchair)}</small>`);
  const links = [];
  if (t.phone) links.push(`<a href="tel:${esc(t.phone.replace(/[^\d+]/g, ''))}">${esc(t.phone)}</a>`);
  if (ed.website) links.push(`<a href="${esc(safeUrl(ed.website))}" target="_blank" rel="noopener nofollow">Website ↗</a>`);
  if (links.length) rows.push(`<small>${links.join(' · ')}</small>`);
  return `<b>${esc(ed.name)}</b>${rows.map((r) => `<br>${r}`).join('')}${editNoteHtml(ed)}` + ctx.reportBtn({
    item: `${b.id}:${pt.osm}`, layer: b.name, source: 'OpenStreetMap', shown: `${b.icon} ${pt.name} here`, lat: pt.lat, lon: pt.lon, osm: true,
    check: [{ text: 'this place on OpenStreetMap', href: `https://www.openstreetmap.org/${pt.osm}` }],
    edit: target && { target, lat: pt.lat, lon: pt.lon, source: 'OpenStreetMap', was: { name: pt.name, category: b.id, opening_hours: t.opening_hours, website: t.website } },
  });
}

function layerFor(b) {
  if (layers[b.id]) return layers[b.id];
  const g = L.layerGroup();
  const now = new Date();
  for (const pt of data[b.id] || []) {
    const ed = withEdit(placeTarget({ osm: pt.osm }), { opening_hours: pt.tags?.opening_hours || '' });
    const closed = ed.closed || openNow(ed.opening_hours, now) === false;
    L.marker([pt.lat, pt.lon], {
      icon: L.divIcon({ className: `poi${closed ? ' poi-closed' : ''}`, html: `<span style="--c:${b.color}"><b>${b.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }),
      title: pt.name, opacity: closed ? 0.5 : 1,
    }).bindPopup(() => popupHtml(b, pt)).addTo(g);
  }
  layers[b.id] = g;
  return g;
}

// ctx: {map, state, reportBtn, writeHash, showLegend, renderLegends}
export function initBusiness(c) { ctx = c; }

export async function toggleBusiness(b, on) {
  const status = document.querySelector(`[data-layer="${b.id}"] .status`);
  if (on) {
    ctx.state.layers.add(b.id);
    ctx.writeHash();
    if (!data[b.id]) {
      if (status) status.textContent = 'loading…';
      try { data[b.id] = await loadBusinesses(b); } catch {
        if (status) status.textContent = 'OpenStreetMap did not answer';
        ctx.state.layers.delete(b.id);
        ctx.writeHash();
        const input = document.querySelector(`input[value="${b.id}"]`);
        if (input) input.checked = false;
        ctx.renderLegends();
        return;
      }
    }
    if (!ctx.state.layers.has(b.id)) return; // switched off while loading
    layerFor(b).addTo(ctx.map);
    if (status) status.textContent = `${data[b.id].length}`;
    ctx.showLegend('business');
    // Places Overture Maps knows and OpenStreetMap does not, marked unverified (js/unverified.js).
    const extra = await toggleUnverified(ctx.map, b, true, data[b.id]);
    if (!ctx.state.layers.has(b.id)) { toggleUnverified(ctx.map, b, false); return; } // switched off meanwhile
    if (extra && status) status.textContent = t('unverified.count', { n: data[b.id].length, extra });
    if (extra) ctx.renderLegends();
  } else {
    if (layers[b.id]) ctx.map.removeLayer(layers[b.id]);
    toggleUnverified(ctx.map, b, false);
    if (status) status.textContent = '';
    ctx.state.layers.delete(b.id);
    ctx.writeHash();
    ctx.renderLegends();
  }
}
