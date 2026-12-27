// Albania, AL: open map services of the national geoportal (ASIG) that cover the whole country.
// A city in Albania takes all of it with REGIONS = [al] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/al.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'al', name: 'Albania', country: 'AL', overview: { country: ['geology'] } };

// ---------- 2. Publishers ----------
// One geoportal, one licence; each agency looks after its own layers.
const PORTAL = { licence: 'CC BY 4.0', url: 'https://geoportal.asig.gov.al/map/', via: 'WMS (live), National Geoportal (ASIG)' };
export const SOURCES = {
  al_plans: { title: 'Land use in the general local plans', publisher: 'National Territorial Planning Agency (AKPT)', ...PORTAL,
    note: 'What each municipality\'s general plan wants every block to be used for.' },
  al_heritage: { title: 'Protected cultural heritage areas', publisher: 'National Institute of Cultural Heritage (IKTK)', ...PORTAL,
    note: 'Historic centres, archaeological areas and the protected zones around them, with the government decision for each.' },
  al_nature: { title: 'Protected natural areas', publisher: 'National Agency of Protected Areas (AKZM)', ...PORTAL,
    note: 'National parks, nature parks and other areas protected by law.' },
  al_geology: { title: 'Geological map 1:100 000', publisher: 'Albanian Geological Survey (SHGJSH)', ...PORTAL,
    note: 'The age and kind of the rock and sediment at the surface.' },
  al_soil: { title: 'Soil map of Albania (2001)', publisher: 'Agricultural Technology Transfer Centre (QTTB)', ...PORTAL,
    note: 'Soil types by their international (WRB) names. Built-up areas were not mapped.' },
};

// ---------- 3. Map layers ----------
const ASIG = 'https://geoportal.asig.gov.al/service';
export const BASEMAPS = [];
export const OVERLAYS = [
  // All asked as text/plain: the JSON answers carry whole outlines, thousands of points.
  { id: 'landuseplan', group: 'rules', name: 'Land use in the city plan', kind: 'wms', source: 'al_plans',
    url: `${ASIG}/akpt/wms`, layer: 'kategorite_propozuara_perdorimit_te_tokes', opacity: 0.6, query: true,
    infoFormat: 'text/plain', fields: ['label'],
    none: 'No planned use at this spot: often a street, or a place whose plan is not on the national map.',
    legend: { lead: 'What the municipality\'s general plan wants the land to be used for. Blocks with a mix of uses have colours of their own: tap one to read it.',
      items: [
        { c: '#c82f28', label: 'Housing' }, { c: '#e87a56', label: 'Housing and services' }, { c: '#f49cb3', label: 'Shops and services' },
        { c: '#77cbcc', label: 'Public institutions' }, { c: '#41b9ea', label: 'Education' }, { c: '#42baff', label: 'Health' },
        { c: '#65c08e', label: 'Social life and leisure' }, { c: '#8b3357', label: 'Industry and business' }, { c: '#cd6699', label: 'Business and services' },
        { c: '#783d3e', label: 'Monuments' }, { c: '#238944', label: 'Nature' }, { c: '#96c93d', label: 'Nature and leisure' },
        { c: '#fce08d', label: 'Farmland' }, { c: '#f59072', label: 'Farming and housing' }, { c: '#9cc8df', label: 'Water' },
        { c: '#cccccc', label: 'Transport' }, { c: '#9ebbd7', label: 'A mix of nearly everything' }, { c: '#3f3939', label: 'Cemetery' },
        { c: '#7d8263', label: 'Military area' },
      ],
      note: 'Plans get revised. The municipality has the version that counts.' },
    explain: 'What the general local plan wants each block to become or stay: homes, services, a school, a park. It is a plan, so what stands there today can differ. For building rules, ask the municipality.' },
  { id: 'heritage', group: 'rules', name: 'Protected heritage areas', kind: 'wms', source: 'al_heritage',
    url: `${ASIG}/iktk/wms`, layer: 'zonatembrojturatetrashegimisekulturore22_07_2026', opacity: 0.7, query: true,
    infoFormat: 'text/plain', fields: ['emertimi', 'emertimii', 'referencas'],
    none: 'Not in a protected heritage area. A single building here can still be a monument.',
    explain: 'Historic centres, archaeological sites and the protected zones around them. Building or changing something here needs extra permission. The card names the government decision that protects the area.' },
  { id: 'protectednature', group: 'outdoors', name: 'Protected nature', kind: 'wms', source: 'al_nature',
    url: `${ASIG}/akzm/wms`, layer: 'zonat_mbrojtura_081124', opacity: 0.6, query: true,
    infoFormat: 'text/plain', fields: ['emertimi_', 'klasifikim', 'referencas'],
    none: 'Not in a protected natural area.',
    explain: 'National parks and other nature protected by law. Inside a park, each zone has its own rules, from strictly protected to open for recreation.' },
  { id: 'geology', group: 'underground', name: 'Rock and sediment', kind: 'wms', source: 'al_geology',
    url: `${ASIG}/gjeologjia/wms`, layer: 'harta_gjeologjike_100k', opacity: 0.6, query: true,
    infoFormat: 'text/plain', fields: ['english', 'shqip'],
    explain: 'What the ground is made of below the soil, and how old it is: river sand and gravel, clay, sandstone, limestone. Drawn at 1:100 000, so the borders are rough at street level.' },
  { id: 'soil', group: 'underground', name: 'Soil types', kind: 'wms', source: 'al_soil',
    url: `${ASIG}/qttb/wms`, layer: 'pedologjia_23042024', opacity: 0.55, query: true,
    infoFormat: 'text/plain', fields: ['wrb'],
    explain: 'The kind of soil, by its international name, from a national map of 2001. Built-up areas were left out, so in town the card only says so.' },
];

// ---------- 6. Glossary ----------
// Field names and answers, looked up in lowercase. The letters in the plans: A homes, S services, IS institutions,
// AS education, AR leisure, IE industry and business, IN infrastructure, SH health, M monuments, B farmland.
export const GLOSSARY = {
  label: 'planned use',
  'a.banim': 'housing', 's.sherbime': 'shops and services', 'is.institucione': 'public institutions', 'as.arsim': 'education',
  'sh.shendetesi': 'health', 'sha.aktivitete shoqerore & argetimi': 'social life and leisure', 'ie.industri ekonomi': 'industry and business',
  'm.monumente': 'monuments', 'n.toke natyrore': 'nature', 'nar.natyre dhe argetim': 'nature and leisure', 'b.toke bujqesore': 'farmland',
  'ba.bujqesi + banim': 'farming and housing', 'eb.ekonomi bujqesore': 'farm businesses', 'ib.infrastrukture bujqesore': 'farm infrastructure, such as irrigation',
  'ien.infrastrukture energjitike': 'energy infrastructure', 'imb.infrastrukture menaxhimi mbetjesh': 'waste management',
  'int.infrastrukture transporti': 'transport', 'itk.infrastrukture telekomunikacioni': 'telecom infrastructure',
  'iuk.infrastrukture ujesjelles - kanalizime': 'water supply and sewers', 'u.ujera': 'water', 'v.varreza': 'cemetery', 'zu.zona ushtarake': 'military area',
  'a+s': 'housing and services', 'a+s+ar': 'housing, services and leisure', 'a+s+is': 'housing, services and institutions',
  'ar+m': 'leisure and monuments', 'as+ar': 'education and leisure', 'as+is': 'education and institutions', 'as+m': 'education and monuments',
  'b+ar': 'farmland and leisure', 'ie+s': 'business and services', 'in+s': 'infrastructure and services', 'is+m': 'institutions and monuments',
  'is+s': 'institutions and services', 'is+s+as': 'institutions, services and education', 's+a+ie': 'services, housing and business',
  's+a+is': 'services, housing and institutions', 's+a+is+ar': 'services, housing, institutions and leisure',
  's+a+is+ar+sh+as+in': 'a mix: services, housing, institutions, leisure, health, education and infrastructure',
  's+as+is': 'services, education and institutions', 's+ie+a': 'services, business and housing',
  's+is+ar+a': 'services, institutions, leisure and housing', 's+m': 'services and monuments',
  emertimi: 'name', emertimii: 'kind of area', referencas: 'government decision',
  'qendër historike': 'historic centre', 'zona e mbrojtur e qendrës historike': 'protected zone around the historic centre',
  klasifikim: 'kind of protection', 'park kombëtar': 'national park',
  english: 'in English', shqip: 'in Albanian',
  wrb: 'soil type', city: 'built-up area, soil not mapped',
  'gleyic fluvisol': 'river soil, wet below', 'calcaric gleysol': 'wet soil with lime', 'rhodic luvisol': 'red clay-rich soil',
  'luvic phaeozem': 'dark, fertile soil', 'vertic luvisol': 'clay soil that cracks when dry',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = { default: { text: 'National Geoportal (ASIG)', url: () => 'https://geoportal.asig.gov.al/map/' } };

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  sq: {
    'Land use in the city plan': 'Përdorimi i tokës në planin e qytetit',
    'Protected heritage areas': 'Zona të mbrojtura të trashëgimisë',
    'Protected nature': 'Natyrë e mbrojtur',
    'Rock and sediment': 'Shkëmbinj dhe sedimente',
    'Soil types': 'Llojet e tokës',
  },
};

// Everyday words for the layers in the search box, in English and Albanian.
export const SEARCH_WORDS = {
  landuseplan: ['zoning', 'land use', 'general plan', 'urban plan', 'plani i pergjithshem vendor', 'ppv', 'plani urbanistik', 'perdorimi i tokes'],
  heritage: ['heritage', 'historic centre', 'archaeology', 'trashegimi', 'qendra historike', 'arkeologji', 'monumente kulture'],
  protectednature: ['national park', 'nature reserve', 'park kombetar', 'zona te mbrojtura', 'natyre'],
  geology: ['geology', 'rock', 'gjeologji', 'shkembinj'],
  soil: ['soil', 'dhe', 'toka', 'pedologji'],
};
