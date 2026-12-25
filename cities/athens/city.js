// Athens, GR: everything that makes the map about Athens. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- athens`.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'athens',
  name: 'Athens',
  aliases: ['athina', 'athenes', 'athene', 'atenas'], // Greek in Latin letters, French, Dutch, Spanish
  country: 'GR',
  region: 'the Municipality of Athens, Greece', // where the regional layers apply, for messages (e.g. the region or country)
  center: [37.976, 23.735], zoom: 13, // start view: [lat, lon] and Leaflet zoom
  bounds: [[37.94, 23.68], [38.04, 23.8]], // [[south, west], [north, east]] around the municipality
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  osmArea: { name: 'Δήμος Αθηναίων', adminLevel: 7, relation: 1370736 },
  timezone: 'Europe/Athens',
  // The Greek national grid (GGRS87 / ΕΓΣΑ87), the x/y that Greek plans, permits and the land register use.
  // The same definition as cities/thessaloniki/city.js, from https://epsg.io/2100.proj4.
  crs: [
    { id: 'ggrs87', epsg: 2100, aliases: ['egsa87'], def: '+proj=tmerc +lat_0=0 +lon_0=24 +k=0.9996 +x_0=500000 +y_0=0 +ellps=GRS80 +towgs84=-199.87,74.79,246.62,0,0,0,0 +units=m +no_defs +type=crs' },
  ],
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'gr', viewbox: [23.68, 38.04, 23.8, 37.94] }, // west, north, east, south
  languages: ['en', 'el'],
  tryHere: [ // coordinates from OpenStreetMap (Nominatim), see DATA.md
    { name: '🏛️ Parthenon (Acropolis)', lat: 37.9715, lon: 23.72662 },
    { name: '📍 Syntagma Square', lat: 37.97552, lon: 23.73495 },
    { name: '🌳 National Garden', lat: 37.97358, lon: 23.73779 },
    { name: '⛰️ Lycabettus Hill (top of the funicular)', lat: 37.98205, lon: 23.74357 },
    { name: '🏺 National Archaeological Museum', lat: 37.98901, lon: 23.73296 },
  ],
  welcomeLayers: ['landuse', 'maxheight', 'buildingratio', 'parkingzones'],
  surprise: '🎲 Somewhere in Athens…', // optional local joke for "Surprise me"
};

// The region packs this city uses: publishers, map layers and words shared by every city of a country or
// region, in regions/<id>.js. new-city adds the ones that cover the city. The sections below add to them, or
// change them: { id: 'flood', explain: 'Where the Thames can flood.' } in OVERLAYS changes only that field of
// the region's layer. `export const WITHOUT = ['<layer id>']` leaves a layer out. See lib/city-parts.js.
export const REGIONS = [];

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  athens_gis: {
    title: 'City of Athens open geodata', publisher: 'Municipality of Athens',
    licence: 'CC BY 3.0 GR',
    url: 'https://domisi.cityofathens.gr/', // its welcome text states the licence (council decision 302/2013)
    via: 'WFS, saved every week',
    note: 'What the town plan allows on each block, building ratios, maximum building heights, controlled parking zones and the historic centre. Drawn by the city from paper plans, for information only: it does not replace a certificate from the city\'s building department.',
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
// The areas below come from the city's own maps, saved in cities/athens/feeds/ (FEEDS, section 4). Their labels are
// in English with the city's own Greek words, so they can be checked against the plan. The words the functions look
// for were read in the saved files on 2026-12-25; a new one falls in the last, neutral group.
const legalText = (s) => { const x = String(s || '').replace(/^[-\s]+/, '').trim(); return x ? `The city's note on the legal text: ${x}` : ''; };

const LANDUSE = [ // the first that fits
  ['archaeology', 'Archaeological site', '#b45309', /ΑΡΧΑΙΟΛΟΓΙΚ|ΑΡΧ\/ΚΟΣ/],
  ['green', 'Green, squares and open space', '#16a34a', /^(ΑΣΤΙΚΟ ΠΡΑΣΙΝΟ|ΚΟΙΝΟΧΡΗΣΤΟ|ΧΩΡΟΣ ΠΡΑΣΙΝΟΥ|ΠΡΑΣΙΝΟ|ΠΡΑΣΙΑ|ΕΛΕΥΘΕΡΟΙ ΧΩΡΟΙ|ΠΑΙΔΙΚΗ ΧΑΡΑ|ΠΛΑΤΕΙΑ|ΒΟΤΑΝΙΚΟΣ|Κ\.Χ)/],
  ['street', 'Pedestrian street', '#a3a3a3', /^ΠΕΖΟΔΡΟΜΟΣ/],
  ['public', 'Public services: schools, health, sport, worship', '#2563eb', /ΕΚΠΑΙΔΕΥΣΗ|ΠΕΡΙΘΑΛΨΗ|ΘΡΗΣΚΕΥΤΙΚ|ΚΟΙΝΩΦΕΛ|ΚΟΙΝΩΝΙΚΕΣ|ΑΘΛΗΤΙΣΜΟΣ|ΠΟΛΙΤΙΣΤΙΚ|ΠΡΟΝΟΙΑ|ΑΣΤΥΝΟΜΙΑ|ΒΡΕΦΟΝΗΠΙΑΚΟΣ|ΠΑΙΔΙΚΟΣ ΣΤΑΘΜΟΣ|^ΝΑΟΣ|ΤΕΜΕΝΟΣ|ΓΗΠΕΔ|ΚΕΝΤΡΟ ΝΕΟΤΗΤΑΣ|ΑΠΕΞΑΡΤΗΣΗΣ|^ΚΑΠΗ|ΠΑΟ$/],
  ['transport', 'Transport and parking', '#475569', /ΜΕΤΑΦΟΡΩΝ|ΣΤΑΘΜΕΥΣΗΣ|ΑΥΤΟΚΙΝΗΤΩΝ|^ΟΣΕ|^Μ\.Μ\.Μ|^ΗΛΠΑΠ/],
  ['work', 'Workshops and light industry', '#7c3aed', /^ΒΙΟΠΑ|^ΒΙΠΑ|^ΒΙΟΤΕΧΝ/],
  ['purehomes', 'Housing only, with few other uses', '#fde047', /^ΑΜΙΓΗΣ ΚΑΤΟΙΚΙΑ/],
  ['homes', 'General housing: homes, with shops and offices', '#f59e0b', /^ΓΕΝΙΚΗ ΚΑΤΟΙΚΙΑ|^ΓΚ|^ΚΑΤΟΙΚΙΑ/],
  ['local', 'Neighbourhood centre', '#fb7185', /^ΤΟΠΙΚΟ ΚΕΝΤΡΟ/],
  ['centre', 'City centre uses: shops, offices, leisure', '#dc2626', /^(ΥΠΕΡΤΟΠΙΚΟ |ΠΟΛΕΟΔΟΜΙΚΟ |ΠΟΛ\.|ΣΥΝ\.|ΕΜΠΟΡΙΚΟ )?ΚΕΝΤΡΟ|^ΕΜΠΟΡΙΚΟ ΤΡΙΓΩΝΟ/],
  ['special', 'Zone with its own rules', '#0d9488', /./],
];
/** What the general town plan (ΓΠΣ) allows on a block: `ypomnima` is the city's class, `xriseis` its fuller wording. */
export function athensLandUse({ data = {}, polygons }) {
  const own = String(data.ypomnima || '').trim();
  const [key, label, color] = LANDUSE.find(([, , , re]) => re.test(own || '?'));
  const more = String(data.xriseis || '').trim();
  return { key, label: own ? `${label} (${own})` : label, color, polygons,
    info: [more && more !== own ? more : '', legalText(data.xriseis_fe)].filter(Boolean).join('. ') };
}

const RATIO = [[0, '#94a3b8', '0'], [1, '#fef08a', 'up to 1'], [2, '#fdba74', '1 to 2'], [3, '#f97316', '2 to 3'], [4, '#dc2626', '3 to 4'], [Infinity, '#7f1d1d', 'more than 4']];
const OTHER = '#64748b';
/** The building ratio (συντελεστής δόμησης): `sd` the number, `label` the number with its gazette. */
export function athensBuildingRatio({ data = {}, polygons }) {
  const own = String(data.label || '').trim();
  const sd = /^\d+([.,]\d+)?$/.test(data.sd || '') && !/ΩΣ ΕΧΕΙ/.test(own) ? /* "as is": no number holds */ Number(data.sd.replace(',', '.')) : null;
  const inTheData = own ? `In the city's data: ${own}` : '';
  if (/ΑΡΧΑΙΟΛΟΓΙΚΟΣ/.test(own)) return { key: 'site', label: 'Archaeological site', color: '#b45309', polygons, info: inTheData };
  if (sd == null) return { key: 'other', label: /ΕΚΤΟΣ ΣΧΕΔΙΟΥ/.test(`${data.sd} ${own}`) ? 'Outside the town plan' : 'No single ratio given: see the legal text', color: OTHER, polygons, info: inTheData };
  const [, color] = RATIO.find(([max]) => sd <= max);
  const m2 = Math.round(sd * 100);
  return { key: 'ratio', label: `Building ratio ${sd}`, color, polygons,
    info: [sd ? `On a plot of 100 m², roughly ${m2} m² of floors in all.` : '', inTheData].filter(Boolean).join(' ') };
}

const HEIGHT = [[8.5, '#fef9c3', 'up to 8.5 m'], [11, '#fde047', 'to 11 m'], [15, '#fb923c', 'to 15 m'], [18.5, '#ef4444', 'to 18.5 m'], [Infinity, '#991b1b', 'more than 18.5 m']];
/** The highest a building may be, not how high buildings are: `label_1` is the rule with its gazette. */
export function athensMaxHeight({ data = {}, polygons }) {
  const own = String(data.label_1 || data.plaka_labe || '').trim();
  const info = own && own !== 'ΛΕΥΚΟ' ? `In the city's data: ${own}` : '';
  const area = (key, label, color = OTHER) => ({ key, label, color, polygons, info });
  if (/ΑΡΧΑΙΟΛΟΓΙΚΟΣ/.test(own)) return area('site', 'Archaeological site', '#b45309');
  if (/ΕΚΤΟΣ ΣΧΕΔΙΟΥ/.test(own)) return area('other', 'Outside the town plan');
  if (/^Ν\.Ο\.Κ/.test(own)) return area('nok', 'No fixed height: the national building code (ΝΟΚ) sets it, from the building ratio', '#93c5fd');
  // "Υ=5 x 3.30 + c": floors of 3.30 m, plus 1 m for homes or 2 m above an open ground floor (pilotis).
  const floors = /[ΥY]\s*=\s*(\d)\s*[xΧ]\s*3[.,]30/.exec(own);
  // "Υ=11.00m", "Ε.Υ.=16.50m", "Υ=ΤΟΜΕΑΣ Δ2 - 15.50m", or the bare "16.50m" of some areas in Plaka.
  const fixed = /(?:[ΥY]\.?\s*=\s*(?:Η<|ΤΟΜΕΑΣ [^-]+- )?\s*|^)(\d+(?:[.,]\d+)?)\s*m/.exec(own);
  const m = floors ? Number(floors[1]) * 3.3 + 1 : fixed ? Number(fixed[1].replace(',', '.')) : null;
  if (m == null) return area('other', own && own !== 'ΛΕΥΚΟ' ? 'A special height rule: see the legal text' : 'No height given');
  const n = Math.round(m * 10) / 10;
  return area('height', floors ? `At most ${floors[1]} floors, about ${n} to ${Math.round((m + 1) * 10) / 10} m` : `At most ${n} m high`, HEIGHT.find(([max]) => m <= max)[1]);
}

const ZONE_COLORS = ['#2563eb', '#db2777', '#16a34a', '#d97706', '#0891b2', '#9333ea', '#65a30d'];
/** The controlled parking zones: `zone_descr` is "5η" (the 5th), or "Α ΝΕΚΡΟΤ" (by the First Cemetery). */
export function athensParkingZone({ data = {}, polygons }) {
  const own = String(data.zone_descr || '').trim();
  const n = parseInt(own, 10);
  return { key: 'zone', label: Number.isFinite(n) ? `Controlled parking, zone ${n}` : /ΝΕΚΡΟΤ/.test(own) ? 'Controlled parking, by the First Cemetery' : 'Controlled parking', color: ZONE_COLORS[(Number.isFinite(n) ? n : 0) % ZONE_COLORS.length], polygons,
    info: 'Street parking here has rules on who may park and for how long. Look at the signs.' };
}
export const athensHistoricCentre = ({ polygons }) => ({ key: 'centre', label: 'The historic centre of Athens', color: '#9333ea', polygons, info: '' });

const saved = (id, toArea) => ({ kind: 'areas', source: 'athens_gis', query: true, areasUrl: `cities/athens/feeds/${id}.json`, toAreas: (f) => (f.areas || []).map(toArea) });
const FOR_INFORMATION = 'The city\'s map is for information only. For a building permit, ask the city\'s building department for a certificate.';
export const OVERLAYS = [
  { id: 'landuse', group: 'rules', name: 'Land use (general town plan)', ...saved('landuse', athensLandUse), opacity: 0.4,
    none: 'No land use on the city\'s map at this spot: usually a street.',
    legend: { lead: 'What the town plan allows on each block, not what is there now.', items: LANDUSE.map(([, label, c]) => ({ c, label })), note: FOR_INFORMATION },
    explain: 'What the general town plan of 1988, with its later changes, allows on each block. In brackets: the plan\'s own words. ΦΕΚ is the government gazette.' },
  { id: 'buildingratio', group: 'rules', name: 'Building ratio (how much may be built)', ...saved('buildingratio', athensBuildingRatio), opacity: 0.4,
    none: 'No building ratio on the city\'s map at this spot.',
    legend: { lead: 'How many square metres of floors may be built for each square metre of plot.', items: [...RATIO.map(([, c, label]) => ({ c, label })), { c: '#b45309', label: 'Archaeological site' }, { c: OTHER, label: 'No single ratio' }], note: FOR_INFORMATION },
    explain: 'The building ratio (συντελεστής δόμησης, ΣΔ): the floors of a building added up, divided by the size of its plot.' },
  { id: 'maxheight', group: 'rules', name: 'Maximum building height', ...saved('maxheight', athensMaxHeight), opacity: 0.4,
    none: 'No height rule on the city\'s map at this spot.',
    legend: { lead: 'How high a building may be, not how high the buildings there are.', items: [...HEIGHT.map(([, c, label]) => ({ c, label })), { c: '#93c5fd', label: 'No fixed height: set by the national building code (ΝΟΚ)' }, { c: '#b45309', label: 'Archaeological site' }, { c: OTHER, label: 'Special rule, or none given' }], note: FOR_INFORMATION },
    explain: 'The highest a new building may be. Some rules allow a little more for the roof or a top floor set back: see the city\'s own words, where Υ is the height and ΟΡ the number of floors.' },
  { id: 'parkingzones', group: 'rules', name: 'Controlled parking zones', ...saved('parkingzones', athensParkingZone), opacity: 0.25,
    none: 'Not in a controlled parking zone on the city\'s map. Signs on the street always win.',
    legend: { lead: 'Zones where street parking has rules. Each zone has its own colour; some share one.', items: [{ c: ZONE_COLORS[0], label: 'A controlled parking zone' }], note: 'The signs on the street always win.' },
    explain: 'The zones of controlled street parking, as mapped by the city. Signs on the street always win.' },
  { id: 'historiccentre', group: 'rules', name: 'Historic centre', ...saved('historiccentre', athensHistoricCentre), opacity: 0.15,
    none: 'Outside the historic centre on the city\'s map.',
    legend: { lead: 'The area the city maps as its historic centre.', items: [{ c: '#9333ea', label: 'Historic centre' }] },
    explain: 'The area the city maps as its historic centre.' },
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
// The city's map server answers over http only, which a web page may not read: a copy is saved every week instead.
const wfs = (layer) => `http://gis.cityofathens.gr/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typename=geonode:${layer}&outputFormat=json&srsName=EPSG:4326`;
const feed = (id, layer, fields) => ({ id, kind: 'geojson-areas', url: wfs(layer), file: `cities/athens/feeds/${id}.json`, fields, tolerance: 1 });
export const FEEDS = [
  feed('landuse', 'xriseis', ['ypomnima', 'xriseis', 'xriseis_fe']),
  feed('buildingratio', 'synt_domisis', ['sd', 'label']),
  feed('maxheight', 'ypsos', ['label_1', 'plaka_labe']),
  feed('parkingzones', 'zones_stathmeusis', ['zone_descr']),
  feed('historiccentre', 'istoriko_kentro_poly', []),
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
  // The city's own planning map: land use, building rules, listed buildings. It takes no coordinates in its address.
  default: { text: 'City of Athens planning map (in Greek)', url: () => 'https://domisi.cityofathens.gr/' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names of the layers, base maps and place kinds
// you add here, keyed by the exact English name. The names every city shares (Parks, Pharmacies, ...) come
// from lib/global-names.js, a region's from its pack. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  el: {
    'Land use (general town plan)': 'Χρήσεις γης (Γενικό Πολεοδομικό Σχέδιο)',
    'Building ratio (how much may be built)': 'Συντελεστής δόμησης',
    'Maximum building height': 'Μέγιστο ύψος κτιρίων',
    'Controlled parking zones': 'Ζώνες ελεγχόμενης στάθμευσης',
    'Historic centre': 'Ιστορικό κέντρο',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  landuse: ['χρήσεις γης', 'γενικό πολεοδομικό σχέδιο', 'ΓΠΣ', 'πολεοδομία', 'zoning', 'town plan'],
  buildingratio: ['συντελεστής δόμησης', 'δόμηση', 'όροι δόμησης', 'floor area ratio'],
  maxheight: ['ύψος κτιρίων', 'μέγιστο ύψος', 'όροι δόμησης', 'height limit'],
  parkingzones: ['ελεγχόμενη στάθμευση', 'ζώνες στάθμευσης', 'πάρκινγκ', 'paid parking'],
  historiccentre: ['ιστορικό κέντρο', 'old town'],
};
