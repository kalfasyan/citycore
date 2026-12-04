// The map key: a plain-English legend for every layer that is switched on, stacked in one panel
// so that two or more legends never overlap.
//
// The classes and colours below were read from each publisher's own legend on 2026-11-28
// (WMS GetLegendGraphic, the ArcGIS legend of Waterinfo, and DOV/Mercator WFS for which classes
// actually occur in Leuven). Dutch class names are translated; the Dutch original is kept in
// `nl` so people can match what they see in the official viewers. See docs/DATA.md.

import { CITY } from './config.js';

// kind: 'fill' (default), 'hatch' (diagonal lines over the fill), 'grid' (thin squares), 'dots', 'cross',
// 'line', 'dash' (dotted line), 'up' / 'down' / 'diamond' / 'dot' (point symbols), 'outline'.
export const LEGENDS = {
  radar: {
    lead: 'Where rain is falling right now, as seen by weather radar.',
    ramp: { colors: ['#9fe3f5', '#2fa8e0', '#1f5fb8', '#f6e31b', '#f79a12', '#e53517', '#c1067e'], ticks: ['drizzle', 'rain', 'heavy', 'downpour or hail'] },
    note: 'No colour means no rain. The frame is up to 10 minutes old.',
  },
  worldcover: {
    lead: 'What covers the ground, from satellite images (10 m squares).',
    items: [
      { c: '#006400', label: 'Trees' },
      { c: '#ffbb22', label: 'Shrubs' },
      { c: '#ffff4c', label: 'Grass' },
      { c: '#f096ff', label: 'Farmland (crops)' },
      { c: '#fa0000', label: 'Built-up: buildings, roads, paving' },
      { c: '#b4b4b4', label: 'Bare ground' },
      { c: '#0064c8', label: 'Open water' },
      { c: '#0096a0', label: 'Marsh and wet grassland' },
    ],
  },
  bbk: {
    lead: 'What covers the ground, square metre by square metre (2021).',
    items: [
      { c: '#af0000', label: 'Buildings', nl: 'Gebouwen' },
      { c: '#646464', label: 'Roads', nl: 'Autowegen' },
      { c: '#7d7d7d', label: 'Other paved surfaces (car parks, squares, yards)', nl: 'Overig afgedekt' },
      { c: '#969696', label: 'Railways', nl: 'Spoorwegen' },
      { c: '#00afff', label: 'Water', nl: 'Water' },
      { c: '#af9664', label: 'Bare soil, gravel or sand', nl: 'Overig onafgedekt' },
      { c: '#ffff7d', label: 'Farm fields', nl: 'Akker' },
      { c: '#96ff00', c2: '#c8ff00', label: 'Grass and shrubs', nl: 'Gras, struiken' },
      { c: '#00c800', c2: '#009600', label: 'Trees', nl: 'Bomen' },
    ],
    note: 'Lighter or darker shades of the same colour are the same kind of cover, mapped from a different register (for example farm parcels or road verges).',
  },
  dtm: {
    lead: 'How high the bare ground is above sea level, measured from a plane with a laser (1 m detail). Buildings and trees are left out.',
    // Colours sampled from the service's own rendering at known heights (GetMap + GetFeatureInfo).
    ramp: { colors: ['#c4f976', '#e0fd6b', '#edf159', '#f2d93d', '#f3bc21', '#dea515'], ticks: ['15 m', '25 m', '40 m', '60 m', '80 m', '100 m'] },
    note: 'Green: low ground, like the Dijle valley through the centre (about 20–30 m). Yellow and orange: the higher ground and hills around town (60–100 m). Click a spot for its exact height.',
  },
  buildings: {
    lead: 'The outline of every building, from the official Flemish base map.',
    items: [
      { c: '#FA7D69', s: '#bd3232', label: 'Main building (a house, shop or office)', nl: 'Hoofdgebouw' },
      { c: '#FA9B87', s: '#bd3232', label: 'Outbuilding (a shed, garage or annex)', nl: 'Bijgebouw' },
      { c: '#FAB9A5', s: '#bd3232', label: 'Building whose walls were partly estimated', nl: 'Gebouw afgezoomd met virtuele gevels' },
    ],
  },
  flood: {
    lead: 'How likely the land is to flood when rivers and streams overflow.',
    items: [
      { c: '#00458a', label: 'Medium chance: a flood about once every 100 years', nl: 'Middelgrote kans' },
      { c: '#2b76e3', label: 'Small chance: about once every 1,000 years', nl: 'Kleine kans' },
      { c: '#8abcf9', label: 'Small chance, but only in the climate expected by 2100', nl: 'Kleine kans onder klimaatverandering' },
    ],
    note: 'No colour means no flooding was modelled here. This is the map used when you apply for a building permit (the "water test").',
  },
  floodrain: {
    lead: 'How likely streets and fields are to flood from heavy rain itself, away from rivers.',
    items: [
      { c: '#00458a', label: 'Medium chance: a flood about once every 100 years', nl: 'Middelgrote kans' },
      { c: '#2b76e3', label: 'Small chance: about once every 1,000 years', nl: 'Kleine kans' },
      { c: '#8abcf9', label: 'Small chance, but only in the climate expected by 2100', nl: 'Kleine kans onder klimaatverandering' },
    ],
    note: 'No colour means no flooding was modelled here.',
  },
  gwlevel: {
    lead: 'Groundwater wells. The colour says how high the water stands compared with the same time of year in the past.',
    items: [
      { c: '#1374FF', label: 'Very high (among the highest 10%)', nl: 'Zeer hoog' },
      { c: '#CDD1FF', label: 'Higher than normal', nl: 'Hoger dan normaal' },
      { c: '#F2F2F2', label: 'Normal for the season', nl: 'Normaal' },
      { c: '#D09D6C', label: 'Lower than normal', nl: 'Lager dan normaal' },
      { c: '#6C3500', label: 'Very low (among the lowest 10%)', nl: 'Zeer laag' },
    ],
    shapes: [
      { kind: 'up', label: 'Rising since last month', nl: 'Gestegen' },
      { kind: 'diamond', label: 'Steady', nl: 'Stabiel' },
      { kind: 'down', label: 'Falling since last month', nl: 'Gedaald' },
    ],
    note: 'There are only a few wells, so zoom out to find the nearest one. Updated monthly.',
  },
  gwvuln: {
    lead: 'How easily pollution spilled on the ground could reach the groundwater below.',
    items: [
      { c: '#D43114', label: 'Extremely vulnerable', nl: 'Uiterst kwetsbaar' },
      { c: '#D46310', label: 'Very vulnerable', nl: 'Zeer kwetsbaar' },
      { c: '#F7F031', label: 'Vulnerable', nl: 'Kwetsbaar' },
      { c: '#789A4A', label: 'Moderately vulnerable', nl: 'Matig kwetsbaar' },
      { c: '#3E6E5A', label: 'Slightly vulnerable', nl: 'Weinig kwetsbaar' },
      { c: '#E1E1E1', label: 'No data', nl: 'Geen data' },
    ],
    note: 'Sandy soil and shallow groundwater make a place more vulnerable; a thick layer of clay or loam protects it.',
  },
  soil: {
    lead: 'What the soil is made of and how wet it usually is. Leuven sits mostly on loam, a fine, fertile soil.',
    items: [
      { c: '#F47A45', c2: '#FDD46B', label: 'Loam, dry', nl: 'Droge leem' },
      { c: '#E6733C', c2: '#E1B359', label: 'Loam, moist', nl: 'Vochtige leem' },
      { c: '#D6B344', c2: '#8F935A', label: 'Loam, wet', nl: 'Natte leem' },
      { c: '#F49044', c2: '#FBD99D', label: 'Sandy loam, dry', nl: 'Droge zandleem' },
      { c: '#E4802D', c2: '#C2932D', label: 'Sandy loam, moist', nl: 'Vochtig zandleem' },
      { c: '#AF852D', c2: '#DEA968', label: 'Sandy loam, wet', nl: 'Nat zandleem' },
      { c: '#FAA87D', c2: '#F6CD6A', label: 'Sand, dry', nl: 'Droog zand' },
      { c: '#7EAA40', c2: '#62A84F', label: 'Clay, in the river valleys (moist to wet)', nl: 'Vochtige / natte klei' },
      { c: '#645D37', label: 'Peat', nl: 'Veen' },
      { c: '#FFFFFF', c2: '#555555', kind: 'dots', label: 'Built-up area (the soil was not mapped)', nl: 'Bebouwde zone (OB)' },
      { c: '#F6DEAE', c2: '#000000', kind: 'cross', label: 'Ground dug up, filled in or raised by people', nl: 'Vergraven of opgehoogde grond (OT, OE, ON)' },
    ],
    note: 'Roughly: orange and yellow soils drain well; olive and green ones stay wet. Each soil has its own shade, so click a spot for the exact type.',
  },
  forests: {
    lead: 'Woods and nature areas run by the Flemish Agency for Nature and Forests (ANB). Most are open to walkers.',
    items: [
      { c: '#005500', label: 'Owned by the Flemish government', nl: 'Eigendom' },
      { c: '#EFA903', label: 'Owned by someone else, managed by the agency', nl: 'Technisch beheer' },
      { c: '#AAAA00', label: 'Army land, managed by the agency', nl: 'Protocol landsverdediging' },
    ],
  },
  playzones: {
    lead: 'Places in public woods where you may leave the paths.',
    items: [
      { c: '#FF0000', label: 'Play zone: children may play, climb and build huts, all year', nl: 'Permanente speelzone' },
      { c: '#FFD37F', label: 'Summer play zone (1 July to 31 August only)', nl: 'Zomerspeelzone' },
      { c: '#FFFF00', label: 'Free-roam zone: walk anywhere, off the paths', nl: 'Vrij toegankelijke zone' },
    ],
  },
  zoning: {
    lead: 'What the regional land-use plan from the 1970s allows here. It still applies wherever no newer local plan replaced it.',
    items: [
      { c: '#FF0000', label: 'Housing', nl: 'Woongebied' },
      { c: '#FF0000', c2: '#000000', kind: 'hatch', label: 'Housing in an area of cultural, historic or visual value (like the old centre)', nl: 'Woongebied met culturele, historische en/of esthetische waarde' },
      { c: '#FF0000', c2: '#D600FF', kind: 'hatch', label: 'Area for urban development', nl: 'Gebied voor stedelijke ontwikkeling' },
      { c: '#FFFFFF', c2: '#FF0000', kind: 'hatch', label: 'Housing, village character', nl: 'Woongebied met landelijk karakter' },
      { c: '#FFFFFF', c2: '#FF0000', kind: 'grid', label: 'Reserved for future housing', nl: 'Woonuitbreidingsgebied' },
      { c: '#A8FFA8', c2: '#FF0000', kind: 'hatch', label: 'Housing in a green, park-like setting', nl: 'Woonpark' },
      { c: '#A8EBFF', label: 'Public services and utilities (schools, hospitals, university)', nl: 'Gemeenschapsvoorzieningen' },
      { c: '#D600FF', label: 'Industry', nl: 'Industriegebied' },
      { c: '#EBA8FF', label: 'Small businesses and workshops', nl: "Ambachtelijke bedrijven en kmo's" },
      { c: '#FFA8D6', label: 'Offices, shops and services', nl: 'Dienstverleningsgebied' },
      { c: '#FAFAA8', label: 'Farmland', nl: 'Agrarisch gebied' },
      { c: '#FAFAA8', c2: '#000000', kind: 'hatch', label: 'Farmland with valuable landscape', nl: 'Landschappelijk waardevol agrarisch gebied' },
      { c: '#A8FFA8', label: 'Nature, parks and buffer zones', nl: 'Natuur-, park- en bufferzones' },
      { c: '#00FFA8', label: 'Forest', nl: 'Bosgebied' },
      { c: '#FFD600', label: 'Recreation (sports, leisure)', nl: 'Recreatiegebied' },
      { c: '#0073FF', label: 'Waterways', nl: 'Waterwegen' },
      { c: '#FFFFFF', label: 'Motorways and army land', nl: 'Autosnelwegen, militaire gebieden' },
    ],
    note: 'Nature, parks and buffer zones share one green on this plan. Click a spot to see which one applies.',
  },
  noise: {
    lead: 'Average road traffic noise over a whole day, with evening and night noise counted extra (2021).',
    items: [
      { c: '#FFF173', label: '55–60 dB: noticeable' },
      { c: '#FFBF00', label: '60–65 dB: loud' },
      { c: '#FF7700', label: '65–70 dB: very loud' },
      { c: '#E60000', label: '70–75 dB: next to a main road' },
      { c: '#A80000', label: '75 dB or more: right beside heavy traffic' },
    ],
    note: 'No colour: under 55 dB, or a road too small to be mapped. The World Health Organization advises keeping road noise under 53 dB on this measure.',
  },
  heritage: {
    lead: 'Buildings and sites protected by law because of their history or beauty.',
    items: [{ c: '#A80000', label: 'Protected monument', nl: 'Beschermd monument' }],
    note: 'Owners need permission before changing a protected monument.',
  },
};

// Things the app itself draws on the map.
// `reach` describes the reach drawn around a picked spot: its title (such as "Within a 15-minute
// walk") and whether the street-following area has arrived.
export function mapSymbols(reach) {
  return [
    ...(reach ? [
      { kind: 'pin', label: 'The spot you picked' },
      ...(reach.area ? [{ kind: 'fill', c: '#8b5cf6', o: 0.25, s: '#8b5cf6', label: `${reach.title}, following the streets` }] : []),
      { kind: 'ring', c: '#8b5cf6', label: `${reach.title}, as the crow flies` },
    ] : []),
    { kind: 'dash', c: '#ea580c', label: `${CITY.name} city limits` },
  ];
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function swatch(it, opacity = 1) {
  const kind = it.kind || 'fill';
  const op = it.o ?? Math.max(0.65, opacity);
  if (['up', 'down', 'diamond', 'dot'].includes(kind)) return `<i class="sw sw-${kind}" aria-hidden="true"></i>`;
  if (kind === 'line' || kind === 'dash' || kind === 'ring') return `<i class="sw sw-${kind}" style="--c:${it.c}" aria-hidden="true"></i>`;
  if (kind === 'pin') return '<i class="sw sw-pin" aria-hidden="true">⛏️</i>';
  if (kind === 'icon') return `<i class="sw sw-icon" style="--c:${it.c}" aria-hidden="true">${it.icon}</i>`;
  const style = `--c:${it.c};--c2:${it.c2 || it.c};--s:${it.s || 'rgba(0,0,0,.25)'};--o:${op}`;
  return `<i class="sw sw-${kind}${it.c2 && kind === 'fill' ? ' sw-two' : ''}" style="${style}" aria-hidden="true"></i>`;
}

function itemsHtml(items, opacity) {
  return `<ul class="lg-items">${items.map((it) => `<li>${swatch(it, opacity)}<span>${esc(it.label)}${it.nl ? ` <span class="nl" lang="nl">${esc(it.nl)}</span>` : ''}</span></li>`).join('')}</ul>`;
}

// One legend section's inner HTML. `cfg` is the overlay config (name, opacity, minZoom).
// A city layer can bring its own key as `cfg.legend` ({ lead, items, note }), for classes that
// only that city has. It takes precedence over a shared key with the same layer id.
export function legendBody(id, cfg = {}) {
  // The city's own key wins: its publisher's classes are the ones the layer actually draws.
  const lg = cfg.legend || LEGENDS[id];
  if (!lg) return cfg.explain ? `<p class="lg-lead">${esc(cfg.explain)}</p>` : '';
  let html = lg.lead ? `<p class="lg-lead">${esc(lg.lead)}</p>` : '';
  if (lg.ramp) {
    html += `<div class="lg-ramp" style="--ramp:linear-gradient(90deg,${lg.ramp.colors.join(',')});--o:${Math.max(0.65, cfg.opacity || 1)}"><i></i>
      <div class="lg-ticks">${lg.ramp.ticks.map((t) => `<span>${esc(t)}</span>`).join('')}</div></div>`;
  }
  if (lg.items) html += itemsHtml(lg.items, cfg.opacity);
  if (lg.shapes) html += `<p class="lg-sub">Shape of the marker</p>` + itemsHtml(lg.shapes, 1);
  if (lg.note) html += `<p class="lg-note">${esc(lg.note)}</p>`;
  return html;
}

// A plain list of symbols, such as the map's own marks or the pins of everyday places.
export function keyList(items) {
  return itemsHtml(items, 1);
}
