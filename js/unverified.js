// Unverified places: the surest Overture Maps places that OpenStreetMap lacks, drawn next to the
// OpenStreetMap places of the same kind when that kind is switched on. Their pins are hollow with a
// dashed rim, and the popup says plainly that nobody has checked them yet and that they come without
// opening hours. Which places qualify: onMap() in js/found-core.js. The data is the monthly copy in
// data/overture/<city id>/places.json that the "Add a missing place" form also reads (docs/PLACES.md).
// Their popups offer ✏️ Suggest an edit like any other place (target overture:<id>).
// Before drawing, settleUnverified() (js/found-core.js) drops pins that a visitor's approved place or
// an OpenStreetMap place now covers, hides places an approved edit says closed for good, and moves a
// place to the kind an approved edit gave it.
import { CITY, SOURCES } from './config.js';
import { politeFetch } from './net.js';
import { onMap, settleUnverified, byKind } from './found-core.js';
import { osmLinks, placeTarget } from './suggest-core.js';
import { withEdit, editNoteHtml, editsReady, approvedEdits, visitorPlaces, visitorMarker } from './suggest.js';
import { t } from './i18n.js';

const L = window.L;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u || '') ? `https://${u}` : '');

let file = null;   // promise of {release, places}, or of null when the city has no copy
const layers = {};
const counts = {}; // kind id -> {visitor, unverified} drawn in its layer
let reportBtn = null;

/** Hand over the map's report button (main.js), so an unverified place can be flagged as wrong or closed. */
export function initUnverified(c) { reportBtn = c.reportBtn; }

// The copy, settled against visitors' approved places and edits (loaded at most once, in parallel).
const load = () => (file ||= Promise.all([
  politeFetch(new URL(`data/overture/${CITY.id}/places.json`, location.href).href, {}, 15000).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  visitorPlaces(), editsReady(),
]).then(([j, visitor]) => ({
  release: j?.release || '',
  byKind: j?.data ? byKind(settleUnverified(j.data.filter((p) => onMap(p)), { visitor, edits: approvedEdits() })) : {},
  // Approved visitors' places, by kind: they belong in that kind's layer too, not only in "Places added by visitors".
  visitor: byKind((visitor || []).map((r) => ({ ...r, cat: r.category }))),
})));

function popupHtml(kind, p, release) {
  // A visitor's approved edit (js/suggest.js) wins over what Overture says.
  const target = p.target || placeTarget({ overture: p.id });
  const ed = withEdit(target, { name: p.name, website: p.web || '' });
  const rows = [`<small class="unverified-tag">${esc(t('unverified.tag'))}</small>`];
  if (p.addr) rows.push(`<small>📍 ${esc(p.addr)}</small>`);
  const web = safeUrl(ed.website);
  if (web) rows.push(`<small><a href="${esc(web)}" target="_blank" rel="noopener nofollow">${esc(t('suggest.popup.website'))} ↗</a></small>`);
  rows.push(`<small class="muted">${esc(t('unverified.why', { release }))}</small>`);
  const html = `<b>${esc(ed.name)}</b>${rows.map((r) => `<br>${r}`).join('')}${editNoteHtml(ed)}`;
  const source = SOURCES.overture?.publisher || 'Overture Maps';
  return html + (reportBtn ? reportBtn({
    item: `overture:${p.id}`, layer: `${kind.name} (${t('unverified.short')})`, source,
    shown: `${kind.icon} ${p.name} here (${t('unverified.short')})`, lat: p.lat, lon: p.lon,
    check: [{ text: t('suggest.popup.osm'), href: osmLinks(p.lat, p.lon).view }],
    edit: target && { target, lat: p.lat, lon: p.lon, source: `Overture Maps (${t('unverified.short')})`, was: { name: p.name, category: kind.id, website: p.web || '' } },
  }) : '');
}

/**
 * Add or remove the extra places of one kind (an entry of PLACES or BUSINESSES): visitors' approved
 * places and the unverified Overture places. Returns {visitor, unverified}: how many of each are
 * drawn, so the layer's chip can say so (zeros when there are none).
 */
export async function toggleUnverified(map, kind, on, osm = []) {
  if (!on) {
    if (layers[kind.id]) map.removeLayer(layers[kind.id]);
    return { visitor: 0, unverified: 0 };
  }
  const f = await load();
  const mine = f.visitor[kind.id] || [];
  // OpenStreetMap is copied every week, Overture every month: drop what OSM has gained since.
  const list = settleUnverified(f.byKind[kind.id] || [], { osm });
  if (!layers[kind.id]) {
    const g = L.layerGroup();
    for (const row of mine) visitorMarker(row).addTo(g);
    for (const p of list) {
      L.marker([p.lat, p.lon], {
        icon: L.divIcon({ className: 'poi poi-unverified', html: `<span style="--c:${kind.color}"><b>${kind.icon}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }),
        title: `${p.name} (${t('unverified.short')})`, zIndexOffset: -500, // OpenStreetMap's own pins stay on top
      }).bindPopup(() => popupHtml(kind, p, f.release)).addTo(g);
    }
    layers[kind.id] = g;
    counts[kind.id] = { visitor: mine.length, unverified: list.length };
  }
  layers[kind.id].addTo(map);
  return counts[kind.id];
}

/** Are unverified places of any of these kinds drawn right now? (For the map key.) */
export const unverifiedShown = (map, ids) => ids.some((id) => counts[id]?.unverified && map.hasLayer(layers[id]));

/** The text of a layer's chip: "209", "209 + 2 by visitors", "209 + 2 by visitors + 39 unverified". */
export const chipCount = (n, c) => {
  const base = c?.visitor ? t('unverified.count_visitor', { n, visitor: c.visitor }) : `${n}`;
  return c?.unverified ? t('unverified.count', { n: base, extra: c.unverified }) : base;
};
