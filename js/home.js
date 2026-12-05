// Buying, renting and safety: official figures only, at the level they are published.
//
// Sale prices are a provider's median prices per area (js/housing.js; today Statbel's quarterly
// medians per municipality), saved in the city's HOUSING.prices file with the area outlines in
// HOUSING.areas. Both files are served with the site, so this costs the publishers nothing at
// runtime. Nothing here is modelled or estimated: where the provider publishes no figure, neither
// do we. Everything local (areas to compare with, the rent and safety cards) is in the city file.
import { HOUSING } from './config.js';
import { housingProvider } from './housing.js';

const P = housingProvider(HOUSING);

let ready = null;
export function loadHousing() {
  ready ||= Promise.all([
    fetch(HOUSING.prices).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
    fetch(HOUSING.areas).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
  ]).then(([prices, areas]) => ({ prices, areas }));
  return ready;
}

const eur = (v) => `€\u00a0${Math.round(v / 1000).toLocaleString('en-GB')}k`;
const eurFull = (v) => `€\u00a0${v.toLocaleString('en-GB')}`;
const quarterLabel = (q) => q.replace(/^(\d{4})-Q(\d)$/, 'Q$2 $1');

// The most recent quarter, among the last four, for which the provider published a median.
export function latest(prices, typeId, area) {
  const vals = prices.types[typeId]?.values[area] || [];
  const qs = prices.quarters;
  for (let i = qs.length - 1; i >= Math.max(0, qs.length - 4); i--) if (vals[i] != null) return { v: vals[i], q: qs[i], i };
  return null;
}

// Ray casting over [lon, lat] rings; holes count because each crossing flips the result.
function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function municipalityAt(areas, lat, lon) {
  for (const f of areas.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    if (polys.some((rings) => rings.reduce((acc, r) => acc !== inRing(r, lon, lat), false))) return f.properties.name;
  }
  return null;
}

// ---------- the map layer: one choropleth per property type ----------
const layers = {};
export function priceLayer(L, data, typeId, esc) {
  if (layers[typeId]) return layers[typeId];
  const { prices, areas } = data;
  const t = prices.types[typeId];
  const shown = areas.features.map((f) => latest(prices, typeId, f.properties.name)).filter(Boolean).map((x) => x.v);
  const lo = Math.min(...shown); const hi = Math.max(...shown);
  const col = (v) => `color-mix(in srgb, ${HOUSING.colors[1]} ${Math.round(((v - lo) / Math.max(1, hi - lo)) * 100)}%, ${HOUSING.colors[0]})`;
  const g = L.geoJSON(areas, {
    style: (f) => {
      const x = latest(prices, typeId, f.properties.name);
      return x
        ? { color: '#7c2d12', weight: 1.2, opacity: 0.7, fillColor: col(x.v), fillOpacity: 0.5 }
        : { color: '#7c2d12', weight: 1, opacity: 0.5, fillColor: '#a8a29e', fillOpacity: 0.18, dashArray: '3 5' };
    },
    onEachFeature: (f, lyr) => {
      const name = f.properties.name;
      const x = latest(prices, typeId, name);
      lyr.bindTooltip(`<b>${esc(name)}</b><br>${x ? `${eur(x.v)} <small>(${quarterLabel(x.q)})</small>` : '<small>too few sales to publish</small>'}`, { sticky: true, className: 'price-tip' });
    },
  });
  g._legend = `<span class="ramp" style="--a:${HOUSING.colors[0]};--b:${HOUSING.colors[1]}"></span><span>${eur(lo)}</span><span>${eur(hi)}</span>`;
  g._label = `${t.name.split(' (')[0]}`;
  layers[typeId] = g;
  return g;
}

// ---------- the core sample cards ----------
// `card(stratum, key, title, source, check)` is main.js's card factory.
export function homeCards({ card, esc, lat, lon, alive }) {
  const types = Object.values(HOUSING.types);
  const priceCard = card('home', 'prices', 'What homes sell for here', P.source,
    types.map((t) => ({ text: `${P.table}: ${t.short}`, href: t.url })));
  loadHousing().then((data) => {
    if (!alive()) return;
    const { prices, areas } = data;
    const muni = municipalityAt(areas, lat, lon);
    if (!muni) return priceCard.set(`<p class="muted">${esc(HOUSING.outside || 'This spot is outside the areas this map has prices for.')}</p>`);
    const qs = prices.quarters;
    const rows = Object.entries(HOUSING.types).map(([id, t]) => {
      const vals = prices.types[id]?.values[muni] || [];
      const x = latest(prices, id, muni);
      const ref = (area) => { const v = x && prices.types[id].values[area]?.[x.i]; return v ? eur(v) : '–'; };
      // Bars run from 30% (cheapest quarter) to 100% (dearest), so changes are visible.
      const pub = vals.filter((v) => v != null);
      const lo = Math.min(...pub); const span = Math.max(1, Math.max(...pub) - lo);
      const bars = vals.map((v, i) => `<i class="${v == null ? 'gap' : ''}" style="height:${v == null ? 100 : 30 + ((v - lo) / span) * 70}%;--n:${i}" title="${quarterLabel(qs[i])}: ${v == null ? 'not published' : eurFull(v)}"></i>`).join('');
      return `<li><span class="emo" aria-hidden="true">${t.icon}</span><div>
        <p><b>${esc(t.short)}</b> ${x ? `<span class="price">${eur(x.v)}</span> <small>median, ${quarterLabel(x.q)}</small>` : '<small class="muted">too few sales in the last year to publish</small>'}</p>
        ${x && HOUSING.compare?.length ? `<p class="vs">${HOUSING.compare.map((c) => `${esc(c.label)} ${ref(c.area)}`).join(' · ')}</p>` : ''}
        <div class="pbars" aria-label="Median price per quarter, ${quarterLabel(qs[0])} to ${quarterLabel(qs[qs.length - 1])}">${bars}</div></div></li>`;
    }).join('');
    const merged = HOUSING.mergedAreas?.[muni];
    priceCard.set(`<p class="big">🏡 ${esc(muni)} <small>· whole ${esc(P.area)}</small></p>
      <ul class="prices">${rows}</ul>
      <div class="bars-axis"><span>${quarterLabel(qs[0])}</span><span>${quarterLabel(qs[qs.length - 1])}</span></div>
      <p class="explain">${P.explain({ shared: merged ? `${esc(merged)} all share one figure` : `the whole ${esc(P.area)} shares one figure`, fetched: esc(prices.fetched) })}</p>`);
  }).catch(() => alive() && priceCard.fail('The saved price table could not be loaded.', { href: types[0].url, text: `Open it on ${P.table}` }));

  textCard(card, 'rent', 'Renting', HOUSING.rent);
  textCard(card, 'safety', 'Safety', HOUSING.safety);
}

// A card of plain text the city writes itself (HOUSING.rent, HOUSING.safety): { source, links,
// text: [paragraphs, HTML], explain }. null or missing hides the card.
function textCard(card, key, title, c) {
  if (!c) return;
  const html = [...(c.text || []).map((p) => `<p>${p}</p>`), ...(c.explain ? [`<p class="explain">${c.explain}</p>`] : [])];
  card('home', key, title, c.source, c.links || []).set(html.join('\n    '));
}
