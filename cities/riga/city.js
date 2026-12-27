// Riga, LV: everything that makes the map about Riga. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- riga`.

import * as lv from '../../regions/lv.js';

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'riga',
  name: 'Riga',
  country: 'LV',
  region: 'Latvia', // where the regional layers apply, for messages
  center: [56.949, 24.105], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  bounds: [[56.85, 23.93], [57.09, 24.33]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Rīga', adminLevel: 5, relation: 13048688 },
  timezone: 'Europe/Riga',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'lv', viewbox: [23.93, 57.09, 24.33, 56.85] }, // west, north, east, south
  languages: ['en', 'lv'],
  // js/stopwords.js has no Latvian: the little words the search box ignores, and legal forms in names.
  stopWords: { lv: { search: 'kur ir es meklēju gribu atrast tuvākais tuvākā tuvākie tuvākās tuvumā pie uz no un vai te šeit netālu', name: 'un sia as ik biedrība' } },
  tryHere: [ // coordinates from OpenStreetMap, 2026-12-27
    { name: '⛪ Rīgas Doms', lat: 56.9491, lon: 24.10482 },
    { name: '🗽 Brīvības piemineklis', lat: 56.9515, lon: 24.11334 },
    { name: '🏘️ Trīs brāļi', lat: 56.95032, lon: 24.10427 },
    { name: '🏛️ Rīgas dome', lat: 56.94783, lon: 24.10638 },
    { name: '🚆 Rīgas Centrālā stacija', lat: 56.9464, lon: 24.12291 },
  ],
  surprise: '🎲 Somewhere along the Daugava…',
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [lv]; // Latvia: noise, floods from the sea and from rivers, the ground, buildings by height
export const WITHOUT = ['buildingheights']; // until data/buildings/riga/ is saved

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  riga_plan: {
    title: 'Riga spatial plan (Rīgas teritorijas plānojums)', publisher: 'Rīgas valstspilsētas pašvaldība (Riga City Council)',
    licence: 'CC BY 4.0', url: 'https://data.gov.lv/dati/lv/dataset/rigas-teritorijas-planojuma-funkcionalais-zonejums',
    via: 'GEO RĪGA map server, saved weekly in cities/riga/feeds/ by scripts/fetch-feeds.mjs',
    note: 'What each piece of land may be used for. In the historic centre and its protection zone, a separate plan applies, which this map shows there.',
  },
  dap: {
    title: 'Protected nature areas (Īpaši aizsargājamās dabas teritorijas)', publisher: 'Dabas aizsardzības pārvalde (Nature Conservation Agency)',
    licence: 'CC0 1.0', url: 'https://data.gov.lv/dati/lv/dataset/ipasi-aizsargajamas-dabas-teritorijas',
    via: 'The copy on the city\'s GEO RĪGA map server, saved weekly in cities/riga/feeds/ by scripts/fetch-feeds.mjs',
    note: 'Nature parks, nature reserves and natural monuments in and around the city. The city\'s copy can be older than the agency\'s own register.',
  },
};

// ---------- 3. Regional map layers (optional) ----------
// WMS layers from your region's open map services. `group` is a stratum of the core sample:
// sky, surface, outdoors, rules, water, underground. Shape (see cities/leuven/city.js for 16 examples):
// { id, group, name, kind: 'wms', source, url, layer, opacity, query: true, fields: [...], explain }
// Optional `legend: { lead, items: [{ c: '#rrggbb', label }], note }` gives the layer a map key with
// the publisher's own classes (read them from its legend); without it the key shows `explain`.
export const BASEMAPS = [];
// Request rules for these hosts, if the publisher states limits: { 'host': { concurrency, gap, ttl } }.
// Hosts without a rule get the mild default (2 at a time, 0.15 s apart, cached 10 minutes).
export const HOSTS = {};

// Zoning: the city's plan of 2030 (one saved file per group of zones) and, inside the historic centre and its protection
// zone, the plan made for that area. Codes, classes and colours: the publisher's own legend (GEO RĪGA, 2026-12-27).
const GEORIGA = 'https://georiga.lv/server/rest/services';
const ask = (layer, params) => `${GEORIGA}/${layer}/query?${new URLSearchParams({ where: '1=1', ...params, outSR: '4326', geometryPrecision: '6', f: 'geojson' })}`;
const PLAN = 'RTP_2030_funkcionalais_zonejums/MapServer/2';
const CENTRE = 'Planota_atlauta_izmantosana_22102019/MapServer/5';
const CENTRE_FIELDS = ['Izm_veids', 'Izm_v_izv', 'Unesco_zona', 'Unesco_buferzona', 'RVC_KP_zona1', 'RVC_KP_zona2'];
const PLAN_FILES = [ // the server gives at most 2000 areas at a time. Left out: streets, railways (TR) and water (Ū), to keep the map light
  ['zoning-houses', "Planotais_ LIKE 'DzS%'"],
  ['zoning-flats', "Planotais_ LIKE 'DzM%' OR Planotais_ LIKE 'DzD%'"],
  ['zoning-mixed', "Planotais_ LIKE 'JC%' AND Planotais_ <> 'JC8'"], // JC8, and DA4 below: see the plan of the historic centre
  ['zoning-green', "Planotais_ LIKE 'DA%' AND Planotais_ <> 'DA4'"],
  ['zoning-other', "Planotais_ = 'R' OR Planotais_ LIKE 'TA%'"],
];
const CENTRE_FILES = [['zoning-centre-1', '0'], ['zoning-centre-2', '2000']];
const feedFile = (id) => `cities/riga/feeds/${id}.json`;

const ZONES = [ // code, colour, name; the first that fits
  [/^DzS/, '#fff591', 'Detached houses'],
  [/^DzM/, '#ffd77d', 'Low-rise homes'],
  [/^DzD/, '#d7a087', 'High-rise homes'],
  [/^JC/, '#ff7f7f', 'Mixed centre: homes, shops, offices, services'],
  [/^R$/, '#b46fd6', 'Industry'],
  [/^TA/, '#a3a3a3', 'Utilities, depots and other technical uses'],
  [/^DA/, '#38a800', 'Nature and greenery'],
  [/./, '#64748b', 'Another zone'],
];
// What the plan says about height, in English; other wordings show in Latvian.
const HEIGHTS = {
  '3 stāvi, dārza mājām 1 stāvs': 'up to 3 floors, garden houses 1 floor',
  '6 stāvi, savrupmājām un rindu mājām 3 stāvi': 'up to 6 floors, detached and terraced houses 3',
  '6, rindu mājām 3 stāvi': 'up to 6 floors, terraced houses 3',
  '12 stāvi , transporta apkalpojošajai infrastruktūrai 6 stāvi': 'up to 12 floors, transport services 6',
  'Mežaparkos un dabas parkā “Piejūra” – 2 stāvi, parkos, skvēros u.c. labiekārtotās teritorijās – 6 m': '2 floors in forest parks and the Piejūra nature park, 6 m in city parks and squares',
};
function heightText(own) {
  if (HEIGHTS[own]) return `Height in the plan: ${HEIGHTS[own]}.`;
  const floors = /^(\d+) stāv[is]$/.exec(own);
  if (floors) return floors[1] === '0' ? 'Height in the plan: 0 floors.' : `Height in the plan: up to ${floors[1]} floors.`;
  const m = /^līdz (\d+) m$/.exec(own);
  if (m) return `Height in the plan: up to ${m[1]} m.`;
  if (/^Nosaka ievērojot/.test(own)) return 'Height: no single number, the plan has special rules for it here.';
  return own ? `Height in the plan: ${own}` : '';
}
/** A zone of the city's plan: `Planotais_` is its code, `Stāvi` what the plan says about height. */
export function rigaZone({ data = {}, polygons }) {
  const code = String(data.Planotais_ || '?').trim();
  const [, color, name] = ZONES.find(([re]) => re.test(code));
  const height = String(data['Stāvi'] || '').trim();
  return { key: code, label: `${name} (${code})`, color, polygons, info: heightText(height) };
}

const CENTRE_USES = [ // the start of the class in the plan of the historic centre, colour, name; the first that fits
  ['Savrupmāju apbūves', '#ffd37f', 'Detached houses'],
  ['Dzīvojamās apbūves', '#a87000', 'Homes'],
  ['Jauktas apbūves', '#ffbebe', 'Mixed uses'],
  ['Centru apbūves', '#cd2e31', 'Centre: homes, shops, offices, services'],
  ['Publiskās apbūves teritorija ar apstādījumiem', '#aaff00', 'Public buildings in greenery'],
  ['Publiskās apbūves', '#ffff00', 'Public buildings'],
  ['Tehniskās apbūves', '#a3a3a3', 'Railway and other technical uses'],
  ['Ielu teritorij', '#e1e1e1', 'Streets and squares'],
  ['Apstādījumu', '#3fa35f', 'Greenery'],
  ['Kapsētu', '#00734c', 'Cemetery'],
  ['Detālplānojumā noteiktā jahtu ostas', '#6677cd', 'Yacht harbour'],
  ['Ūdens', '#bee8ff', 'Water'],
  ['Spēkā esoša lokālplānojuma', '#73004c', 'A local plan with its own rules applies here'],
  ['', '#64748b', 'Another use'],
];
// The finer class, for the words the plan uses there.
const CENTRE_DETAILS = [
  [/\(P2 /, 'a culture centre with several uses'], [/\(P1 /, 'a market'], [/\(P3 /, 'a bus station'], [/\(P4 /, 'a railway station'], [/\(P5 /, 'a transport hub'],
  [/\(Pp /, 'national or city government'], [/\(Pr /, 'a place of worship'], [/\(Po /, 'the port'], [/\(Pa /, 'health or social care'], [/\(Ps /, 'sport'],
  [/\(Pk /, 'culture'], [/\(Pv /, 'an embassy or international organisation'], [/\(Pi /, 'education'], [/\(P /, 'a public institution'],
  [/\(JC1\)/, 'more than 20% homes'], [/\(JC2\)/, 'more than 40% homes'], [/\(JC3\)/, 'more than 60% homes'], [/\(JC4\)/, 'more than 80% homes'],
  [/\(JC5\)/, 'a car park building for up to 1000 vehicles is allowed too'], [/\(JC6\)/, 'only a car park building for up to 1000 vehicles is allowed'],
  [/Gājēju iela/, 'a pedestrian street'], [/prioritāti gājējiem/, 'a street where pedestrians have priority'], [/laukums/, 'a square'], [/Ielu un laukumu apstādījumi/, 'street greenery'],
];
/** An area of the plan for the historic centre: `Izm_veids` is its class; the other fields say which heritage areas it is in. */
export function rigaCentreUse({ data = {}, polygons }) {
  const own = String(data.Izm_veids || '').trim();
  const [, color, name] = CENTRE_USES.find(([start]) => own.startsWith(start));
  const detail = CENTRE_DETAILS.find(([re]) => re.test(data.Izm_v_izv || ''))?.[1];
  const inside = (k) => data[k] === 'Atrodas';
  const partly = data.Unesco_zona === 'Atrodas/Neatrodas';
  return { key: own, label: own ? `${name} (${own})` : name, color, polygons, info: [
    detail ? `In the plan: ${detail}.` : '',
    /papildus prasības/.test(own) ? 'Extra requirements apply.' : '',
    inside('Unesco_zona') ? 'Inside the UNESCO World Heritage Site "Historic Centre of Riga".' : '',
    inside('Unesco_buferzona') ? 'Inside the buffer zone of the UNESCO World Heritage Site.' : '',
    partly ? 'On the edge of the UNESCO World Heritage Site.' : '',
    inside('RVC_KP_zona1') ? 'Part of a national monument: the historic centre of Riga (no. 7442).' : '',
    inside('RVC_KP_zona2') ? 'Part of a national monument: the historic buildings of Ķīpsala (no. 8327).' : '',
  ].filter(Boolean).join(' ') };
}

const NATURE = { DP: ['Nature park', '#15803d'], DL: ['Nature reserve', '#b45309'], 'DPie:ĢĢ': ['Natural monument (geology)', '#7c3aed'] };
/** A protected nature area: `name`, and `category` in the agency's own short code. */
export function rigaNature({ data = {}, polygons }) {
  const [kind, color] = NATURE[data.category] || ['Protected nature area', '#0f766e'];
  return { key: data.category || '?', label: `${data.name || ''} (${kind.toLowerCase()})`.trim(), color, polygons, info: '' };
}
const saved = async (getJson, files, toArea) => (await Promise.all(files.map(([id]) => getJson(feedFile(id))))).flatMap((f) => (f.areas || []).map(toArea));

export const OVERLAYS = [
  { id: 'zoning', group: 'rules', name: 'Zoning (spatial plan)', kind: 'areas', source: 'riga_plan', query: true, opacity: 0.45,
    loadAreas: async ({ getJson }) => [...await saved(getJson, PLAN_FILES, rigaZone), ...await saved(getJson, CENTRE_FILES, rigaCentreUse)],
    none: 'No zone on this map at this spot. Outside the historic centre, streets, railways and water are left out.',
    legend: {
      lead: 'What the plan allows on the land, not always what is there now.',
      items: [['#fff591', 'detached houses'], ['#ffd77d', 'low-rise homes'], ['#d7a087', 'high-rise homes'], ['#ff7f7f', 'mixed centre: homes, shops, offices'], ['#b46fd6', 'industry'],
        ['#a3a3a3', 'utilities and other technical uses'], ['#38a800', 'nature and greenery'],
        ['#cd2e31', 'historic centre: centre uses'], ['#ffbebe', 'historic centre: mixed uses'], ['#ffff00', 'historic centre: public buildings'], ['#3fa35f', 'historic centre: greenery'], ['#e1e1e1', 'historic centre: streets and squares']].map(([c, label]) => ({ c, label })),
      note: 'For information only: ask the city before you build or buy.',
    },
    explain: 'What the city\'s plan allows on each piece of land. In the historic centre a separate plan applies, and the card also says if the spot is in the UNESCO World Heritage Site. In brackets: the plan\'s own code or words.' },
  { id: 'nature', group: 'outdoors', name: 'Protected nature areas', kind: 'areas', source: 'dap', query: true, opacity: 0.4,
    areasUrl: feedFile('nature'), toAreas: (f) => (f.areas || []).map(rigaNature),
    none: 'No protected nature area at this spot.',
    legend: { lead: 'Land where nature is protected by law.', items: Object.values(NATURE).map(([label, c]) => ({ c, label })) },
    explain: 'Nature parks, reserves and natural monuments, such as the dunes and floodplain meadows around the city. Here there are rules on building, dogs, fires and leaving the paths: look at the signs.' },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' },
  },
};

// Point maps your city publishes itself (optional), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file: 'cities/<id>/feeds/<name>.js' }. Import
// the saved file here and give a kind `points` and a `source` (see cities/leuven/city.js, EV charging).
// Before the first run, create the file as `export default { fetched: '', url: '', placemarks: [] };`.
// An area map (zones drawn as shapes) uses kind: 'kml-areas', starts as `{ fetched: '', url: '', areas: [] }`,
// and feeds an overlay of kind 'areas' (see cities/leuven/city.js, parking zones).
// A GeoJSON file of areas, http:// too, uses kind: 'geojson-areas' and a .json file (see cities/athens/city.js).
const area = (id, url, fields) => ({ id, kind: 'geojson-areas', url, file: feedFile(id), fields, tolerance: 1 });
export const FEEDS = [
  ...PLAN_FILES.map(([id, where]) => area(id, ask(PLAN, { where, outFields: 'Planotais_,Stāvi' }), ['Planotais_', 'Stāvi'])),
  ...CENTRE_FILES.map(([id, resultOffset]) => area(id, ask(CENTRE, { outFields: CENTRE_FIELDS.join(), orderByFields: 'OBJECTID', resultOffset, resultRecordCount: '2000' }), CENTRE_FIELDS)),
  area('nature', ask('Aizsargajamas_teritorijas/MapServer/3', { outFields: 'name,category' }), ['name', 'category']),
];

// ---------- 4b. Public transport (optional) ----------
// Next departures from the stops near a spot. Providers are tried in order (js/transit.js):
// 'transitous' works in every country Transitous covers (check yours at transitous.org/sources),
// 'irail' is Belgian trains. [] hides the card. radius in metres.
export const TRANSIT = { providers: ['transitous'], radius: 400 };

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. To show prices, the country needs a provider in js/housing.js
// (today: statbel for BE). Then, as in cities/leuven/city.js:
// { provider, prices: 'data/housing/<id>.json', areas: 'data/housing/<id>-areas.geojson',
//   types: { <id>: { short, name, icon, url } }, colors: [cheap, dear], outside: 'text',
//   compare: [{ label, area }], mergedAreas: { <area>: 'places that share its figure' },
//   rent: { source, links, text: [paragraphs], explain } or null, safety: (same) or null,
//   <provider>: { the provider's settings for this city, read by its script } }
export const HOUSING = null;
// When homes were built, per neighbourhood (Belgium only, from the land register): { file }, saved by
// scripts/fetch-building-age.mjs. See cities/leuven/city.js. null for every other country.
export const BUILDING_AGE = null;
// ✏️ optional: the country's own LiDAR terrain model (bare ground, a DTM) for the climb of My routes,
// when it answers WMS GetFeatureInfo with one value per point:
//   { kind: 'wms-point', url, layer, source: '<id in SOURCES>', service: 'who gets the points', bounds: [[s, w], [n, e]] }
// Check one point live and add its answer to test/route-heights.test.js. See cities/leuven/city.js.
// null: the climb uses FOSSGIS Valhalla's worldwide model (cells of about 30 m, reads high near
// buildings and trees).
export const ROUTE_HEIGHTS = null;

// ---------- 6. Glossary (optional) ----------
// Translates words that your region's map services answer in the local language:
// { 'woongebied': 'residential area' }. Keys are lowercase.
export const GLOSSARY = {};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  riga_plan: { text: 'GEO RĪGA (the city\'s maps)', url: () => 'https://georiga.lv/' },
  dap: { text: 'Ozols (the nature register)', url: () => 'https://ozols.gov.lv/pub' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  lv: { 'Zoning (spatial plan)': 'Funkcionālais zonējums (teritorijas plānojums)', 'Protected nature areas': 'Aizsargājamās dabas teritorijas' },
}; // { nl: { 'Flood-prone areas': 'Overstromingsgevoelige gebieden' } }

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  zoning: ['zonējums', 'teritorijas plānojums', 'apbūve', 'vecrīga', 'unesco'],
  nature: ['dabas parks', 'dabas liegums', 'aizsargājamā teritorija'],
}; // { hospital: ['wilhelmina'], university: ['uu'] }
