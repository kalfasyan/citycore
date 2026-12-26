// Slovenia, SI: open map services of the national agencies that cover the whole country.
// A city in Slovenia takes all of it with REGIONS = [si] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/si.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'si', name: 'Slovenia', country: 'SI' };

// ---------- 2. Publishers ----------
export const SOURCES = {
  mnvp: {
    title: 'Land-use plans (Prostorski informacijski sistem)', publisher: 'Ministrstvo za naravne vire in prostor (Ministry of Natural Resources and Spatial Planning)',
    licence: 'CC BY 4.0', url: 'https://podatki.gov.si/dataset/namenska-raba-prostora',
    via: 'WMS (live)', note: 'What each piece of land is meant for, taken from the municipal spatial plans.',
  },
  mk: {
    title: 'Heritage protection areas (eVRD)', publisher: 'Ministrstvo za kulturo (Ministry of Culture)',
    licence: 'No restrictions on use (stated by the publisher)', url: 'https://eprostor.gov.si/imps/srv/api/records/61334f60-5737-4616-b812-07b48bf359c8',
    via: 'WMS (live)', note: 'Buildings, town centres, parks and archaeological sites with rules that protect them.',
  },
  drsv: {
    title: 'Drinking water protection areas', publisher: 'Direkcija Republike Slovenije za vode (Slovenian Water Agency)',
    licence: 'CC BY 4.0', url: 'https://podatki.gov.si/dataset/vodovarstvena-obmocja/resource/8a6ff4c4-704e-43ad-9fd9-65dc98245e69',
    via: 'WMS (live)', note: 'Land around the wells and springs that supply drinking water.',
  },
  geozs: {
    title: 'Basic geological map, 1:100 000', publisher: 'Geološki zavod Slovenije (Geological Survey of Slovenia)',
    licence: 'CC BY 4.0', url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/2d6837af-90a4-46c4-bed7-87a2ebf41d0e?language=eng',
    via: 'WMS (live)', note: 'Rocks and loose deposits, from the printed geological map sheets of Yugoslavia. Made for a scale of 1:100 000.',
  },
  gurs: {
    title: 'Aerial photo (ortofoto)', publisher: 'Geodetska uprava Republike Slovenije (Surveying and Mapping Authority)',
    licence: 'CC BY 4.0', url: 'https://www.e-prostor.gov.si/fileadmin/struktura/Preberi_me.docx',
    via: 'WMS (live)', note: 'The national aerial photo with details of 25 cm. Different parts of the country are photographed in different years.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [];

const IPI = 'https://ipi.eprostor.gov.si';
// All checked 2026-12-26. The geological survey's server sends no CORS header: its card links to the viewer instead.
// The national INSPIRE server (wms-si-gurs-ins) draws its layers but finds nothing on a
// click, so heritage and drinking water have no `query`.
export const OVERLAYS = [
  { id: 'zoning', group: 'rules', name: 'Land-use plan (zoning)', kind: 'wms', source: 'mnvp',
    url: `${IPI}/wms-si-mnvp-pa/wms`, layer: 'SI.MNVP.PA:NRP_OPN', opacity: 0.6, minZoom: 14, query: true, infoFormat: 'text/plain',
    fields: ['NRP_OPIS', 'NRP_OZN', 'EUP_OZN', 'NAZIV_PA'],
    legend: {
      lead: 'What the municipal plan says the land is for.',
      items: [['#ffffaa', 'homes'], ['#ffbeb8', 'centres: shops, offices, services'], ['#e6c8ff', 'industry and business'], ['#ffcc66', 'special areas, such as large shops, sport or tourism'], ['#c5e366', 'parks, sport and other green areas'],
        ['#acd39e', 'forest'], ['#d9ffd9', 'farmland'], ['#bee8f2', 'rivers and lakes'], ['#e0e0e0', 'energy, waste and other utilities']].map(([c, label]) => ({ c, label })),
      note: 'White with a dark line: roads, railways and squares. Municipalities with an older plan can have slightly different colours.',
    },
    none: 'No land-use plan found at this spot on the national map.',
    explain: 'What the municipality\'s plan says each piece of land is for: homes, shops and offices, parks, roads, farming or forest. For building rules, ask the municipality for the official plan information (lokacijska informacija).' },
  { id: 'heritage', group: 'rules', name: 'Protected heritage', kind: 'wms', source: 'mk',
    url: `${IPI}/wms-si-gurs-ins/SI.MK.eVRD/wms`, layer: 'PS.ProtectedSitesCultural', opacity: 0.45, minZoom: 13,
    legend: { lead: 'Grey areas have rules that protect heritage.', items: [{ c: '#808080', label: 'protected heritage area' }], note: 'The map does not say which kind of protection applies. Ask the heritage institute (ZVKDS) before you build or renovate.' },
    explain: 'Buildings, old town centres, parks and archaeological sites with rules that protect them. Before you change a building inside a grey area you may need the heritage institute\'s consent.' },
  { id: 'waterprotection', group: 'water', name: 'Drinking water protection areas', kind: 'wms', source: 'drsv',
    url: `${IPI}/wms-si-gurs-ins/SI.DRSV.VVO/wms`, layer: 'AM.DrinkingWaterProtectionArea', opacity: 0.4, minZoom: 11,
    legend: { lead: 'Grey areas protect the groundwater that becomes tap water. Lines separate the zones.', items: [{ c: '#808080', label: 'drinking water protection area' }], note: 'The rules are strictest close to the wells. The map does not say which zone is which.' },
    explain: 'Land where rain sinks down to the wells that supply drinking water. Here there are extra rules for building, heating oil, farming and anything else that could pollute the water.' },
  { id: 'aerial', group: 'surface', name: 'Aerial photo', kind: 'wms', source: 'gurs',
    url: `${IPI}/wms-si-gurs-dts/wms`, layer: 'SI.GURS.ZPDZ:DOF025_3857', opacity: 1, minZoom: 15,
    explain: 'The national aerial photo, sharp enough to see single trees and cars. Zoom in to see it. The service is slow at times: some squares can take a while or stay empty.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'geology', group: 'underground', name: 'Geological map', kind: 'wms', source: 'geozs',
    url: 'https://mapserver.geo-zs.si/cgi-bin/ogk100', layer: 'OGK_slopoly', opacity: 0.6, minZoom: 11, query: true, infoFormat: 'text/html',
    fields: ['Opis'],
    legend: { lead: 'Each colour is a different kind of ground. The map is drawn for a scale of 1:100 000.', items: [{ c: '#869370', label: 'sandstone, shale and conglomerate' }], note: 'White: river gravel and sand, or marsh deposits. For the other colours, look the spot up in the survey\'s own viewer.' },
    explain: 'What the ground is made of: river gravel, clay and peat of old lakes and marshes, or solid rock such as limestone, dolomite and sandstone. Drawn for a scale of 1:100 000, so borders can be a street or more off. Some river deposits are drawn in white.' },
];

// ---------- 6. Glossary ----------
// Slovene to English, for the names and values the services answer in (a field's underscores are read as spaces).
// The geological map writes č, š, ž without their marks.
export const GLOSSARY = {
  'nrp opis': 'meant for', 'nrp ozn': 'code in the plan', 'eup ozn': 'planning unit', 'naziv pa': 'plan', opis: 'ground',
  'stanovanjske površine': 'homes', 'površine družbenih dejavnosti': 'public services: culture, schools, care', 'površine za parke': 'parks', 'gozdna zemljišča': 'forest',
  'ostale prometne površine': 'other traffic areas (squares, parking, paths)', 'površine drugih območij': 'other built areas (such as large shops and events)',
  'trajno varovana kmetijska zemljišča': 'farmland, protected for good', 'najboljša kmetijska zemljišča': 'best farmland', 'druga kmetijska zemljišča': 'other farmland',
  'osrednja območja centralnih dejavnosti': 'town centre: shops, offices, services and homes', 'druga območja centralnih dejavnosti': 'local centre: services such as schools, care or worship',
  'industrijske cone': 'industry', 'gospodarske cone': 'business and industry', 'površine cest': 'roads', 'površine železnic': 'railways', 'pokopališča': 'cemetery',
  'površine za oddih, rekreacijo in šport': 'leisure, recreation and sport', 'druge urejene zelene površine': 'other green areas', 'površine za vrtičkarstvo': 'allotment gardens', 'celinske vode': 'rivers and lakes',
  'nanosi rek in potokov': 'gravel, sand and silt left by rivers and streams', 'jezerski in barski sedimenti (holocen)': 'clay, silt and peat of an old lake and marsh (last 12 000 years)',
  'pescenjak, meljevec, skrilavec in konglomerat': 'sandstone, siltstone, shale and conglomerate', 'neplastovit dolomit (aniz, ladin)': 'dolomite without layers (Middle Triassic)',
  'glinast skrilavec, alevrolit, pescenjak in konglomerat (permokarbon)': 'shale, siltstone, sandstone and conglomerate (about 300 million years old)',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  mnvp: { text: 'Prostorski informacijski sistem (plans)', url: () => 'https://pis.eprostor.gov.si/pis' },
  mk: { text: 'Heritage register (Ministry of Culture)', url: () => 'https://gov.si/teme/register-kulturne-dediscine/' },
  geozs: { text: 'Geological map viewer (GeoZS)', url: () => 'https://ogk100.geo-zs.si/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  sl: {
    'Land-use plan (zoning)': 'Namenska raba prostora',
    'Protected heritage': 'Varovana kulturna dediščina',
    'Drinking water protection areas': 'Vodovarstvena območja',
    'Aerial photo': 'Letalski posnetek (ortofoto)',
    'Buildings by height': 'Stavbe po višini',
    'Geological map': 'Geološka karta',
  },
};

// Everyday Slovene for the layers in the search box.
export const SEARCH_WORDS = {
  zoning: ['namenska raba', 'prostorski načrt', 'opn', 'zazidljivost'],
  heritage: ['kulturna dediščina', 'spomenik', 'varstvo dediščine'],
  waterprotection: ['vodovarstveno območje', 'pitna voda', 'vodarna'],
  aerial: ['ortofoto', 'letalski posnetek', 'dof'],
  geology: ['geologija', 'kamnine', 'tla'],
};
