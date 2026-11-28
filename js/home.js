// Buying, renting and safety: official figures only, at the level they are published.
//
// Sale prices are Statbel's quarterly median prices per municipality (be.STAT), saved in
// data/housing.json by scripts/fetch-housing.mjs, with the municipality outlines in
// data/municipalities.geojson. Both files are served with the site, so this costs the
// publishers nothing at runtime. Nothing here is modelled or estimated: where Statbel
// publishes no figure, neither do we.
import { HOUSING } from './config.js';

let ready = null;
export function loadHousing() {
  ready ||= Promise.all([
    fetch('data/housing.json').then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
    fetch('data/municipalities.geojson').then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
  ]).then(([prices, areas]) => ({ prices, areas }));
  return ready;
}

const eur = (v) => `€\u00a0${Math.round(v / 1000).toLocaleString('en-GB')}k`;
const eurFull = (v) => `€\u00a0${v.toLocaleString('en-GB')}`;
const quarterLabel = (q) => q.replace(/^(\d{4})-Q(\d)$/, 'Q$2 $1');

// The most recent quarter, among the last four, for which Statbel published a median.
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
  const priceCard = card('home', 'prices', 'What homes sell for here', 'statbel',
    Object.values(HOUSING.types).map((t) => ({ text: `be.STAT: ${t.short}`, href: t.url })));
  loadHousing().then((data) => {
    if (!alive()) return;
    const { prices, areas } = data;
    const muni = municipalityAt(areas, lat, lon);
    if (!muni) return priceCard.set(`<p class="muted">This spot is outside the Leuven arrondissement, which is all this map has prices for.</p>`);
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
        ${x ? `<p class="vs">Arrondissement ${ref('Arrondissement Leuven')} · Flanders ${ref('Vlaams Gewest')}</p>` : ''}
        <div class="pbars" aria-label="Median price per quarter, ${quarterLabel(qs[0])} to ${quarterLabel(qs[qs.length - 1])}">${bars}</div></div></li>`;
    }).join('');
    priceCard.set(`<p class="big">🏡 ${esc(muni)} <small>· whole municipality</small></p>
      <ul class="prices">${rows}</ul>
      <div class="bars-axis"><span>${quarterLabel(qs[0])}</span><span>${quarterLabel(qs[qs.length - 1])}</span></div>
      <p class="explain">Median price in registered sales (notarial deeds), not asking prices. Statbel publishes these per municipality, so ${muni === 'Leuven' ? 'Heverlee, Kessel-Lo, Wilsele, Wijgmaal and the centre all share one figure' : 'the whole municipality shares one figure'}. Grey bars are quarters with too few sales for Statbel to publish a median. Half the homes sold for more, half for less; a single house can be far off. Saved from be.STAT on ${esc(prices.fetched)}.</p>`);
  }).catch(() => alive() && priceCard.fail('The saved price table could not be loaded.', { href: HOUSING.types.houses.url, text: 'Open it on be.STAT' }));

  const rent = card('home', 'rent', 'Renting', 'flanders', [{ text: 'Huurschatter', href: HOUSING.links.huurschatter }, { text: 'Rent rules (vlaanderen.be)', href: HOUSING.links.rentRules }]);
  rent.set(`<p>We found no official source that publishes typical rents for Leuven's neighbourhoods, or even for the city as a whole, so we show none rather than guess.</p>
    <p>For a specific home, try the <a href="${HOUSING.links.huurschatter}" target="_blank" rel="noopener">Huurschatter</a> rent estimator, which the Flemish government's <a href="${HOUSING.links.rentRules}" target="_blank" rel="noopener">page on rents</a> links to.</p>
    <p class="explain">Rent ads (Immoweb and others) show asking rents for new leases, which are often higher than what sitting tenants pay.</p>`);

  const safe = card('home', 'safety', 'Safety', 'police', [{ text: 'Police crime statistics', href: HOUSING.links.police }, { text: 'Stadsmonitor Leuven', href: HOUSING.links.stadsmonitor }]);
  safe.set(`<p>The Federal Police publish registered crime <b>per municipality</b>, not per street or neighbourhood, so this map cannot say whether one part of Leuven is safer than another.</p>
    <p>For Leuven as a whole, see the <a href="${HOUSING.links.police}" target="_blank" rel="noopener">police crime statistics</a> (by type of offence and year), and the city's <a href="${HOUSING.links.stadsmonitor}" target="_blank" rel="noopener">Stadsmonitor</a> resident survey, with results for 8 city districts, including how safe people feel in their neighbourhood.</p>
    <p class="explain">Registered crime counts reports, not risk: a city with a busy station, nightlife, many students and visitors records more offences than its residents alone would suggest.</p>`);
}
