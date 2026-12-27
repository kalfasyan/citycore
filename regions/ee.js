// Estonia, EE: open map services of the national agencies that cover the whole country.
// A city in Estonia takes all of it with REGIONS = [ee] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/ee.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'ee', name: 'Estonia', country: 'EE' };

// ---------- 2. Publishers ----------
const BOARD = 'Maa- ja Ruumiamet (Land and Spatial Development Board)';
const OPEN = 'Maa- ja Ruumiamet open data licence (equivalent to CC BY 4.0)';
const OPEN_URL = 'https://geoportaal.maaruum.ee/docs/Avaandmed/ETAK_open_data_licence.pdf';
export const SOURCES = {
  maru: {
    title: 'Aerial photo and map of Estonia', publisher: BOARD, licence: OPEN, url: OPEN_URL,
    via: 'WMTS tiles (live)', note: 'The newest aerial photo, and the national map, which is redrawn every month.',
  },
  plans: {
    title: 'Detailed plans (detailplaneeringud)', publisher: `${BOARD}, from the municipalities`, licence: OPEN, url: 'https://metadata.geoportaal.ee/geonetwork/srv/api/records/72ac2070-90b6-421f-b52d-31e7d964f53d',
    via: 'WMS (live)', note: 'Building plans for single plots and blocks, as the municipalities sent them in. For information only: the municipality has the official plan.',
  },
  heritage: {
    title: 'Register of cultural monuments', publisher: 'Muinsuskaitseamet (National Heritage Board), served by Maa- ja Ruumiamet',
    licence: OPEN, url: 'https://metadata.geoportaal.ee/geonetwork/srv/api/records/0315d899-05e5-4635-bb2b-26f7fe6e03d1',
    via: 'WMS (live)', note: 'Monuments, their protection zones and heritage conservation areas.',
  },
  noise: {
    title: 'Strategic noise maps 2022', publisher: 'Kliimaministeerium (Ministry of Climate), served by Maa- ja Ruumiamet',
    licence: 'No conditions apply (stated by the publisher)', url: 'https://metadata.geoportaal.ee/geonetwork/srv/api/records/057efc0c-ac89-440a-9701-fb9399745155',
    via: 'WMS (live)', note: 'Computed noise from traffic and industry in the cities with more than 100 000 people, from data of 2020 and 2021.',
  },
  floods: {
    title: 'Flood hazard maps', publisher: 'Kliimaministeerium and Keskkonnaagentuur (Ministry of Climate, Environment Agency)',
    licence: 'No conditions apply (stated by the publisher)', url: 'https://metadata.geoportaal.ee/geonetwork/srv/api/records/e2d8796a-5f13-4856-aa0e-c368e7767f8d',
    via: 'WMS (live)', note: 'Land that high sea or river water could cover, made for the EU Floods Directive and for the rest of the coast.',
  },
  eelis: {
    title: 'Nature information system (EELIS)', publisher: 'Keskkonnaagentuur (Estonian Environment Agency)',
    licence: 'CC BY 4.0', url: 'https://keskkonnaportaal.ee/et/avaandmed/geoserver',
    via: 'WMS (live)', note: 'Nature reserves, landscape reserves, national parks and old parks protected by law.',
  },
  geology: {
    title: 'Geological base map, 1:50 000', publisher: 'Eesti Geoloogiateenistus (Geological Survey of Estonia) and Maa- ja Ruumiamet',
    licence: OPEN, url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/f258273a-377e-4cb7-8987-de06fde25b0a',
    via: 'WMS (live)', note: 'What lies under the soil: loose deposits, bedrock, and how well they shield the groundwater. Made for a scale of 1:50 000.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
const TILES = 'https://tiles.maaamet.ee/tm/wmts/1.0.0';
export const BASEMAPS = [
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'maru', url: `${TILES}/foto/default/GMC/{z}/{y}/{x}.jpg`, maxNativeZoom: 18 },
  { id: 'topo', name: 'National map', source: 'maru', url: `${TILES}/kaart/default/GMC/{z}/{y}/{x}.png`, maxNativeZoom: 18 },
];
// The board watches the load and may block an address that disturbs others (clause 13 of
// https://geoportaal.maaruum.ee/est/Teenused/WMS-teenused/Maa-ameti-kaarditeenuste-kasutustingimused-p24.html).
const MILD = { concurrency: 2, gap: 200, ttl: 60 * 60e3 };
export const HOSTS = { 'teenus.maaamet.ee': MILD, 'gsavalik.envir.ee': MILD, 'inspire.geoportaal.ee': MILD };

const OWS = 'https://teenus.maaamet.ee/ows';
const key = (rows) => rows.map(([c, label]) => ({ c, label }));
// All checked 2026-12-27; `minZoom` follows each service's own scale limits. The noise, flood and geology services say
// "found" on a click but not what they found, so those layers have a map key and no `query`.
export const OVERLAYS = [
  { id: 'plans', group: 'rules', name: 'Detailed building plans', kind: 'wms', source: 'plans',
    url: 'https://gsavalik.envir.ee/geoserver/planeeringud/wms', layer: 'detail_plan_ala', opacity: 0.8, minZoom: 13, query: true, infoFormat: 'text/plain',
    fields: ['plannim', 'planeesm', 'kehtestkp'],
    legend: { lead: 'Blue outlines: areas with a detailed plan.', items: key([['#0000ff', 'edge of a detailed plan']]), note: 'Tap inside one for its name, its purpose and the day it was approved.' },
    none: 'No detailed plan on the national map here. The municipality\'s general plan still applies.',
    explain: 'Areas with a detailed plan (detailplaneering), which says what may be built there: how big, how high and for what use. Some are decades old, and the newest may be missing. Ask the municipality before you count on one.' },
  { id: 'heritage', group: 'rules', name: 'Protected heritage', kind: 'wms', source: 'heritage',
    url: 'https://inspire.geoportaal.ee/geoserver/PS_malestised/wms', layer: 'PS.ProtectedSite_malestised', opacity: 0.45, minZoom: 14, query: true, infoFormat: 'text/plain',
    fields: ['sitename_geographicalname_spelling_spellingofname_text', 'siteprotectionclassification', 'sitedesignation_designationtype_designationscheme_xlink_title', 'gml_name'],
    legend: { lead: 'Grey areas and dots are protected.', items: key([['#808080', 'monument, protection zone or heritage area']]), note: 'Tap one for its name and its number in the register.' },
    none: 'No monument or heritage area in the register at this spot.',
    explain: 'Old buildings, archaeological sites, monuments and whole historic districts protected by law. Before you build, dig or renovate inside one you may need a permit from the National Heritage Board or the city.' },
  { id: 'noise', group: 'rules', name: 'Noise, day and night (2022)', kind: 'wms', source: 'noise',
    url: `${OWS}/myrakaart`, layer: 'myra22_strat_sum_oopaev', opacity: 0.65, minZoom: 11,
    legend: {
      lead: 'Average noise over a whole year, with evenings and nights counted heavier (Lden).',
      items: key([['#9bc5a1', '40 to 44 dB'], ['#c2d4aa', '45 to 49 dB'], ['#e0e1b9', '50 to 54 dB'], ['#e3c68e', '55 to 59 dB'], ['#e0a67e', '60 to 64 dB'], ['#dd6763', '65 to 69 dB'], ['#b76571', '70 to 74 dB'], ['#976280', '75 to 79 dB'], ['#6f628e', '80 dB or more']]),
      note: 'Mapped only in the cities with more than 100 000 people. No colour elsewhere does not mean quiet.',
    },
    explain: 'Noise from cars, trams, trains, planes and industry together, worked out with a computer model, not measured on the spot. 10 dB more sounds about twice as loud.' },
  { id: 'flood', group: 'water', name: 'Flood zones (1 in 100 years)', kind: 'wms', source: 'floods',
    url: `${OWS}/yleujutusalad`, layer: 'aasta_100_prob,aasta_100_prob_dir', opacity: 0.6, minZoom: 12,
    legend: {
      lead: 'Land that could flood with a chance of 1% in any year.',
      items: key([['#8c8cdf', 'towns with a known flood risk'], ['#5fd3d6', 'the rest of the coast']]),
      note: 'The label on a zone gives the water level in metres above sea level.',
    },
    explain: 'Where the sea or a river could come over the land in a very high flood, such as in a winter storm. No colour does not mean no risk: only the coast and some rivers were studied, and cloudbursts are not on this map.' },
  { id: 'groundwater', group: 'water', name: 'How well groundwater is protected', kind: 'wms', source: 'geology',
    url: `${OWS}/wms-geoloogia`, layer: 'geol_hydrogeoloogia_pohjaveekaitstus_pvkhinnang', opacity: 0.55, minZoom: 11,
    legend: {
      lead: 'How well the ground keeps dirt out of the uppermost groundwater in the bedrock.',
      items: key([['#e7a4c5', 'not protected'], ['#e7b7cd', 'weakly protected'], ['#e6e6a8', 'moderately protected'], ['#b7e7b5', 'fairly well protected'], ['#a4e7a4', 'protected']]),
    },
    explain: 'Clay above the groundwater keeps pollution out; thin soil on cracked limestone lets it straight through. In pink areas, spilled oil or chemicals can quickly reach the water that wells use.' },
  { id: 'nature', group: 'outdoors', name: 'Nature reserves and protected parks', kind: 'wms', source: 'eelis',
    url: 'https://gsavalik.envir.ee/geoserver/eelis/wms', layer: 'kr_kaitseala', opacity: 0.8, minZoom: 9, query: true, infoFormat: 'text/html',
    fields: ['nimi', 'valitseja'],
    legend: { lead: 'Dark red outlines: nature protected by law.', items: key([['#b9a5a5', 'reserve or protected park']]) },
    none: 'Not inside a nature reserve or protected park.',
    explain: 'Nature reserves, landscape reserves, national parks and old parks protected by law. You can usually walk there; for a fire, a tent or an event, check the rules of the reserve first.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'deposits', group: 'underground', name: 'Loose ground on top of the rock', kind: 'wms', source: 'geology',
    url: `${OWS}/wms-geoloogia`, layer: 'geol_pinnakate_pinnakatteeh_stratgen', opacity: 0.6, minZoom: 10,
    legend: {
      lead: 'What the ice, the sea, the wind and people left on top of the bedrock.',
      items: key([['#e88fd1', 'almost none: rock less than 1 m down'], ['#c7ebe9', 'sand and gravel of the young Baltic Sea'], ['#c7d7e4', 'sand of the older Littorina Sea'], ['#c4ddc7', 'sand and silt of the ancient Ancylus Lake'], ['#e4c6e8', 'clay and silt of a lake at the edge of the ice'],
        ['#bfa58e', 'till: clay, sand and stones left by the ice'], ['#b6dc62', 'sand and gravel of rivers of melting ice'], ['#e9ec6b', 'wind-blown sand'], ['#e0eaa5', 'river deposits'], ['#95ebea', 'lake deposits'], ['#cacaca', 'peat of bogs and fens'], ['#907737', 'ground made by people']]),
      note: 'Drawn for a scale of 1:50 000, so borders can be a street off. Lakes are left blank.',
    },
    explain: 'The sand, clay, peat or stony till that lies on the bedrock, and which most houses stand on. Peat and soft clay sink under weight; thin cover means rock almost at the surface.' },
  { id: 'bedrock', group: 'underground', name: 'Bedrock', kind: 'wms', source: 'geology',
    url: `${OWS}/wms-geoloogia`, layer: 'geol_aluspohi_aluspohjaehitus_avamus', opacity: 0.6, minZoom: 9,
    legend: {
      lead: 'The solid rock under the loose ground. The letters on the map name each layer; these are some along the north coast.',
      items: key([['#d7cdaa', 'O₃vv: clayey limestone with thin layers of oil shale'], ['#99c4b3', 'O₂vä: limestone, used as building stone'], ['#b7e0e4', 'Cm₂ts: light, fine sandstone'], ['#aad5db', 'Cm₂lk: clayey siltstone and sandstone'], ['#a7ccd5', 'Cm₁ln: greenish-grey clay with thin sandstone (Lontova)'], ['#e6c0e7', 'E: sandstone, siltstone and clay (Ediacaran)']]),
      note: 'Cm: Cambrian, about 500 million years old and more. O: Ordovician, younger, mostly limestone. D and S, further south: Devonian and Silurian.',
    },
    explain: 'The old sea floor turned to stone: clay and sandstone at the bottom, limestone on top. Where the limestone ends you find the cliffs of the north coast.' },
];

// ---------- 6. Glossary ----------
// Estonian (and field names) to English, for what the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  plannim: 'plan', planeesm: 'purpose', kehtestkp: 'approved on', nimi: 'name', valitseja: 'looked after by',
  'sitename geographicalname spelling spellingofname text': 'name', siteprotectionclassification: 'kind', 'sitedesignation designationtype designationscheme xlink title': 'list', 'gml name': 'number in the register',
  keskkonnaamet: 'Environmental Board',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  plans: { text: 'Plans of Estonia (planeerimine.ee)', url: () => 'https://planeerimine.ee/juhendid-ja-uuringud/planeeringute-andmekogu-planis-juhendid/' },
  heritage: { text: 'Register of cultural monuments', url: () => 'https://register.muinas.ee/' },
  noise: { text: 'Noise map viewer (Maa- ja Ruumiamet)', url: () => 'https://xgis.maaamet.ee/xgis2/page/app/myrakaart' },
  floods: { text: 'Flood map viewer (Maa- ja Ruumiamet)', url: () => 'https://xgis.maaamet.ee/xgis2/page/app/yua' },
  eelis: { text: 'Environment portal', url: () => 'https://keskkonnaportaal.ee/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  et: {
    'Aerial photo (latest)': 'Ortofoto (uusim)',
    'National map': 'Eesti kaart',
    'Detailed building plans': 'Detailplaneeringud',
    'Protected heritage': 'Kultuurimälestised ja muinsuskaitsealad',
    'Noise, day and night (2022)': 'Müra ööpäevas (2022)',
    'Flood zones (1 in 100 years)': 'Üleujutusalad (kord 100 aasta jooksul)',
    'How well groundwater is protected': 'Põhjavee kaitstus',
    'Nature reserves and protected parks': 'Kaitsealad ja kaitsealused pargid',
    'Buildings by height': 'Hooned kõrguse järgi',
    'Loose ground on top of the rock': 'Pinnakate',
    'Bedrock': 'Aluspõhi',
  },
};

// Everyday Estonian for the layers in the search box.
export const SEARCH_WORDS = {
  plans: ['detailplaneering', 'planeering', 'ehitusõigus'],
  heritage: ['muinsuskaitse', 'mälestis', 'kultuurimälestis'],
  noise: ['müra', 'mürakaart', 'liiklusmüra'],
  flood: ['üleujutus', 'üleujutusala', 'kõrgvesi'],
  groundwater: ['põhjavesi', 'põhjavee kaitstus'],
  nature: ['looduskaitse', 'kaitseala', 'looduskaitseala'],
  deposits: ['pinnakate', 'pinnas', 'setted'],
  bedrock: ['aluspõhi', 'geoloogia', 'paekivi', 'sinisavi'],
};
