// Thessaloniki, GR: everything that makes the map about Thessaloniki. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- thessaloniki`.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'thessaloniki',
  name: 'Thessaloniki',
  aliases: ['thessalonique', 'salonika'],
  country: 'GR',
  region: 'the Municipalities of Thessaloniki and Kalamaria, Greece', // where the regional layers apply, for messages (e.g. the region or country)
  center: [40.6264, 22.9483], zoom: 14, // start view: [lat, lon] and Leaflet zoom
  // [[south, west], [north, east]] around both municipalities. Kalamaria (with Nea Krini on its seafront)
  // runs 40.560-40.593 N, 22.935-22.976 E (Nominatim, relation 2348442, read 2026-12-15).
  bounds: [[40.55, 22.89], [40.66, 23]],
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  // `also`: Kalamaria, a separate municipality that locals count as part of the city; it holds Krini (Nea Krini).
  osmArea: {
    name: 'Δήμος Θεσσαλονίκης', adminLevel: 7, relation: 1770680,
    also: [
      // openstreetmap.org/relation/2348442: name Δήμος Καλαμαριάς, admin_level 7 (checked 2026-12-15).
      { name: 'Δήμος Καλαμαριάς', adminLevel: 7, relation: 2348442 },
    ],
  },
  timezone: 'Europe/Athens',
  // The Greek national grid (GGRS87 / ΕΓΣΑ87), the x/y that Greek plans, permits and the land register use.
  // Definition from https://epsg.io/2100.proj4 (read 2026-12-08).
  crs: [
    { id: 'ggrs87', epsg: 2100, aliases: ['egsa87'], def: '+proj=tmerc +lat_0=0 +lon_0=24 +k=0.9996 +x_0=500000 +y_0=0 +ellps=GRS80 +towgs84=-199.87,74.79,246.62,0,0,0,0 +units=m +no_defs +type=crs' },
  ],
  // Our own copy of ESA WorldCover for this area (scripts/clip-worldcover.py). Leave out to skip it.
  worldcover: { file: 'data/worldcover-thessaloniki.tif', bounds: [[40.48, 22.79], [40.76, 23.1]] },
  geocoder: { countrycodes: 'gr', viewbox: [22.89, 40.66, 23, 40.55] }, // west, north, east, south
  // Interface languages (locales/<code>.json); the first is the default. Greek first: most visitors are locals.
  languages: ['el', 'en'],
  // Layers the welcome card offers to switch on (ids from OVERLAYS below).
  welcomeLayers: ['monuments', 'zoning', 'bikelanes', 'parkingzones'],
  tryHere: [ // picked from OpenStreetMap; swap in better-known spots if you know them
    { name: '🗼 White Tower', lat: 40.62633, lon: 22.94838 },
    { name: '🏛️ Aristotelous Square', lat: 40.63234, lon: 22.94091 },
    { name: '⛪ Rotunda and Arch of Galerius', lat: 40.63331, lon: 22.95291 },
    { name: '🏰 Heptapyrgion (Ano Poli)', lat: 40.64422, lon: 22.96204 },
    { name: '🚇 Nea Krini metro, Kalamaria', lat: 40.57194, lon: 22.96141 },
  ],
  surprise: '🎲 Somewhere in Thessaloniki…', // optional local joke for "Surprise me"
};

// ---------- 2. Local and regional publishers (optional) ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
export const SOURCES = {
  thess_sdi: {
    title: 'Spatial data infrastructure of the Municipality of Thessaloniki (SDI)', publisher: 'Municipality of Thessaloniki (GIS department)',
    licence: 'CC BY 4.0',
    url: 'https://opendata.thessaloniki.gr/data.json',
    via: 'WMS (live)',
    note: 'The city\'s own map layers: zoning of the general town plan, listed buildings, protected historic sites, bike lanes and controlled parking. The licence is the one the open data portal gives each of these layers.',
  },
};

// ---------- 3. Regional map layers (optional) ----------
// WMS layers from your region's open map services. `group` is a stratum of the core sample:
// sky, surface, outdoors, rules, water, underground. Shape (see cities/leuven/city.js for 16 examples):
// { id, group, name, kind: 'wms', source, url, layer, opacity, query: true, fields: [...], explain }
// Optional `legend: { lead, items: [{ c: '#rrggbb', label }], note }` gives the layer a map key with
// the publisher's own classes (read them from its legend); without it the key shows `explain`.
const SDI = 'https://sdi.thessaloniki.gr/geoserver/ows';

export const BASEMAPS = [];
// Request rules for these hosts, if the publisher states limits: { 'host': { concurrency, gap, ttl } }.
// Hosts without a rule get the mild default (2 at a time, 0.15 s apart, cached 10 minutes).
export const HOSTS = {};
export const OVERLAYS = [
  { id: 'zoning', group: 'rules', name: 'Zoning (general town plan)', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'saloniki:gps_pol_chriseis_gis', opacity: 0.5, query: true, fields: ['legend', 'lekt', 'fek'],
    explain: 'What the general town plan allows on each block: housing, city-centre uses, green space, public facilities. The gazette (ΦΕΚ) link is the legal text.' },
  { id: 'monuments', group: 'rules', name: 'Listed buildings (Ministry of Culture)', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'saloniki:clt_poi_diatiritea_ypourgeiou_politismou', opacity: 0.9, query: true, minZoom: 15,
    fields: ['namegrk', 'address', 'protection', 'newcat', 'fek'],
    explain: 'Buildings and monuments protected by the Ministry of Culture. Changing them needs the ministry\'s approval.' },
  { id: 'listed', group: 'rules', name: 'Listed buildings (Ministry of Macedonia and Thrace)', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'saloniki:clt_poi_diatiritea_ymath', opacity: 0.9, query: true, minZoom: 15,
    fields: ['namegrk', 'address', 'prostasia', 'kathgoria', 'fek'],
    explain: 'Buildings listed for their architecture or history by the Ministry of Macedonia and Thrace.' },
  { id: 'historicsites', group: 'rules', name: 'Historic and archaeological sites', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'saloniki:clt_pol_ist_topoi_arc_ch_prost', opacity: 0.45, query: true,
    fields: ['namegrk', 'kathgoria', 'prostasia', 'foreas', 'fek'],
    explain: 'Areas protected as historic places or archaeological sites. Building and digging there follow extra rules.' },
  { id: 'bikelanes', group: 'rules', name: 'Bike lanes', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'saloniki:ugs_lin_podilatodromoi', opacity: 0.9,
    explain: 'Bike lanes in the municipality, as mapped by the city.' },
  { id: 'parkingzones', group: 'rules', name: 'Controlled parking streets', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'KOSE:V_ELEGXOMENH_PARKING', opacity: 0.8, minZoom: 15,
    explain: 'Streets where parking is paid or for residents only.' },
  { id: 'parkingspots', group: 'rules', name: 'Parking places on the street', kind: 'wms', source: 'thess_sdi',
    url: SDI, layer: 'KOSE:V_ELEGXOMENH_PARKING_ON_ROAD', opacity: 0.9, query: true, minZoom: 16,
    fields: ['NAMEGRK', 'ADDRESS', 'CATEGORY', 'SUBCATEGORY', 'PARK_PL'],
    explain: 'Marked parking places in the controlled parking area, with what they are for and how many cars fit.' },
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
export const FEEDS = [];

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
export const GLOSSARY = {
  // field names of the municipal SDI (Greek written in Latin letters)
  namegrk: 'name', address: 'address', prostasia: 'protection', protection: 'protection', kathgoria: 'category',
  newcat: 'category', foreas: 'responsible body', fek: 'gazette (ΦΕΚ)', legend: 'zone', lekt: 'what is allowed',
  'park pl': 'parking places', category: 'category', subcategory: 'kind',
  // values seen in the answers
  'πολεοδομικό κέντρο κεντρικές λειτουργίες πόλης': 'town-planning centre: city-wide central functions',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'Municipal map portal', url: () => 'https://maps.thessaloniki.gr' },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names your layers, base maps and place
// kinds use, so visitors switching language do not see an English map. Keyed by the exact English
// name; anything left out falls back to English. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
export const TRANSLATIONS = {
  el: {
    // The city's own layers (section 3)
    'Zoning (general town plan)': 'Χρήσεις γης (Γενικό Πολεοδομικό Σχέδιο)',
    'Listed buildings (Ministry of Culture)': 'Διατηρητέα κτίρια (Υπουργείο Πολιτισμού)',
    'Listed buildings (Ministry of Macedonia and Thrace)': 'Διατηρητέα κτίρια (Υπουργείο Μακεδονίας-Θράκης)',
    'Historic and archaeological sites': 'Ιστορικοί και αρχαιολογικοί χώροι',
    'Bike lanes': 'Ποδηλατόδρομοι',
    'Controlled parking streets': 'Δρόμοι ελεγχόμενης στάθμευσης',
    'Parking places on the street': 'Θέσεις στάθμευσης στον δρόμο',
    // The global layers every city gets
    'Rain radar (last 2 hours)': 'Ραντάρ βροχής (τελευταίες 2 ώρες)',
    'Land cover (satellite, 10 m)': 'Κάλυψη γης (δορυφόρος, 10 μ.)',
    'Latest satellite image': 'Πιο πρόσφατη δορυφορική εικόνα',
    'Buses and trains, moving': 'Λεωφορεία και τρένα, σε κίνηση',
    // Base maps (js/config.js)
    'Light': 'Ανοιχτόχρωμος',
    // Everyday places (the global kinds in js/config.js)
    'Dog parks': 'Πάρκα σκύλων',
    'Playgrounds': 'Παιδικές χαρές',
    'Parks': 'Πάρκα',
    'Drinking fountains': 'Βρύσες πόσιμου νερού',
    'Public toilets': 'Δημόσιες τουαλέτες',
    'Litter bins': 'Κάδοι απορριμμάτων',
    'Glass bottle banks': 'Κάδοι ανακύκλωσης γυαλιού',
    'Clothes and shoe containers': 'Κάδοι ρούχων και παπουτσιών',
    'All recycling points': 'Όλα τα σημεία ανακύκλωσης',
    'Benches': 'Παγκάκια',
    'Picnic tables': 'Τραπέζια πικνίκ',
    'Outdoor fitness': 'Υπαίθρια γυμναστήρια',
    'Viewpoints': 'Σημεία θέας',
    'Bike repair stations': 'Σταθμοί επισκευής ποδηλάτων',
    'Bike parking': 'Στάθμευση ποδηλάτων',
    'Shared bikes': 'Κοινόχρηστα ποδήλατα',
    'EV charging points': 'Σημεία φόρτισης ηλεκτρικών οχημάτων',
    'Shared cars': 'Κοινόχρηστα αυτοκίνητα',
    'Bus stops': 'Στάσεις λεωφορείων',
    'Train stations': 'Σιδηροδρομικοί σταθμοί',
    'Metro stations': 'Σταθμοί μετρό',
    'Libraries': 'Βιβλιοθήκες',
    'Free book and give-away boxes': 'Ανταλλακτικές βιβλιοθήκες και κουτιά χαρίσματος',
    'Second-hand shops and repair cafés': 'Μεταχειρισμένα και repair café',
    'Neighbourhood and community centres': 'Κέντρα γειτονιάς και πολιτιστικά κέντρα',
    'Pharmacies': 'Φαρμακεία',
    'Supermarkets': 'Σούπερ μάρκετ',
    'Hospitals': 'Νοσοκομεία',
    'Schools': 'Σχολεία',
    'Nurseries and childcare': 'Παιδικοί σταθμοί',
    'Sports centres, pools and pitches': 'Αθλητικά κέντρα, πισίνες και γήπεδα',
    'Post offices and parcel points': 'Ταχυδρομεία και σημεία παραλαβής δεμάτων',
    'Town hall and service centres': 'Δημαρχείο και ΚΕΠ',
    'Police stations': 'Αστυνομικά τμήματα',
    'Fire stations': 'Πυροσβεστικοί σταθμοί',
    'Defibrillators (AED)': 'Απινιδωτές (AED)',
    // Routes and trails (js/config.js)
    'Signposted walks': 'Σηματοδοτημένες πεζοπορικές διαδρομές',
    'Signposted cycle routes': 'Σηματοδοτημένες ποδηλατικές διαδρομές',
    'Mountain bike trails': 'Διαδρομές ορεινής ποδηλασίας',
    'Cycle junction network': 'Δίκτυο ποδηλατικών κόμβων',
    'Walking junction network': 'Δίκτυο πεζοπορικών κόμβων',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {
  // The city's own layers (section 3), in the Greek people search with; asking for one turns it on.
  zoning: ['χρήσεις γης', 'γενικό πολεοδομικό σχέδιο', 'ΓΠΣ', 'πολεοδομία'],
  monuments: ['διατηρητέα', 'διατηρητέο', 'διατηρητέο κτίριο', 'μνημείο', 'μνημεία', 'listed building'],
  listed: ['διατηρητέα ΥΜΑΘ', 'Υπουργείο Μακεδονίας Θράκης'],
  historicsites: ['αρχαιολογικός χώρος', 'αρχαιολογικοί χώροι', 'ιστορικός τόπος', 'αρχαία', 'archaeological site'],
  bikelanes: ['ποδηλατόδρομος', 'ποδηλατόδρομοι', 'ποδηλατολωρίδα', 'bike lane', 'cycle lane'],
  parkingzones: ['ελεγχόμενη στάθμευση', 'στάθμευση', 'πάρκινγκ', 'θέσεις στάθμευσης', 'paid parking'],
  parkingspots: ['θέση στάθμευσης', 'θέσεις στάθμευσης στον δρόμο', 'θέσεις ΑΜΕΑ', 'parking space'],
};
