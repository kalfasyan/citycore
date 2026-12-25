// Lazio, IT: open map services of the region that cover all of Lazio.
// A city in Lazio takes all of it with REGIONS = [lazio] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/it-lazio.md.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'it-lazio', name: 'Lazio', country: 'IT',
  codes: ['IT-62'], // ISO 3166-2, as Nominatim gives it for a place
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
// One licence for all of it, read on https://geoportale.regione.lazio.it/about/ on 2026-12-25: everything the
// region publishes on its geoportal is CC BY 4.0, with credit to the region.
const LICENCE = { licence: 'CC BY 4.0', url: 'https://geoportale.regione.lazio.it/about/', via: 'WMS (live)' };
export const SOURCES = {
  lazio_ptpr: {
    ...LICENCE, title: 'Regional landscape plan (PTPR)', publisher: 'Regione Lazio',
    note: 'The plan that protects landscapes, old town centres and archaeological areas in Lazio, approved in 2021. For information only: the official plan documents decide.',
  },
  lazio_nature: {
    ...LICENCE, title: 'Protected areas, Natura 2000, forests and monumental trees', publisher: 'Regione Lazio',
    note: 'Parks and reserves, European nature sites, kinds of woodland, and trees listed for their age, size or rarity.',
  },
  lazio_geology: {
    ...LICENCE, title: 'Geological map of Lazio, 1:25 000', publisher: 'Regione Lazio',
    note: 'The rock or loose ground at the surface.',
  },
  lazio_soil: {
    ...LICENCE, title: 'Soil map of Lazio, 1:250 000 (2019)', publisher: 'ARSIAL / Regione Lazio',
    note: 'The main kinds of soil. A broad map: it does not show differences within a neighbourhood.',
  },
  lazio_1954: {
    ...LICENCE, title: 'Aerial photos of 1954 (GAI flight)', publisher: 'Regione Lazio (from ARSIAL, source IGM)',
    note: 'Black-and-white photos taken from a plane in 1954, joined into one picture.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Regional map layers ----------
// Layer names from the geoportal's catalogue, pictures and clicks checked 2026-12-25 (it-lazio.md).
const LAZIO = 'https://geoportale.regione.lazio.it/geoserver/ows';
const wms = { kind: 'wms', url: LAZIO };
const click = { query: true, infoFormat: 'application/json' };
export const OVERLAYS = [
  { id: 'landscape', group: 'rules', name: 'Landscape plan (what is protected)', ...wms, source: 'lazio_ptpr',
    layer: 'geonode:verificato_paesaggi_dgr_228', opacity: 0.55, ...click, fields: ['paesaggi'],
    none: 'No landscape type mapped at this spot. Some areas, such as large archaeological parks, have a plan of their own.',
    // Colours from the service's own legend (GetLegendGraphic, application/json), read 2026-12-25.
    legend: {
      lead: 'The kind of landscape the regional plan sees here. Each has its own rules for building and changing things.',
      items: [
        ['#ff0000', 'Historic town centre', 'Paesaggio dei Centri e Nuclei Storici'],
        ['#007300', 'Historic parks, villas and gardens', 'Parchi, ville e giardini storici'],
        ['#f2a3ff', 'Scattered historic settlement', "Paesaggio dell'Insediamento Storico Diffuso"],
        ['#9c9c9c', 'Built-up city', 'Paesaggio degli Insediamenti Urbani'],
        ['#c2faff', 'City still growing', 'Paesaggio degli Insediamenti in Evoluzione'],
        ['#dbdbdb', 'Roads, railways and services', 'Reti, Infrastrutture e Servizi'],
        ['#67a74d', 'Natural landscape', 'Paesaggio Naturale'],
        ['#91e042', 'Natural landscape, linking areas', 'Paesaggio Naturale di Continuità'],
        ['#c2fec2', 'Natural farmland', 'Paesaggio Naturale Agrario'],
        ['#ffcc00', 'Farmland of great value', 'Paesaggio Agrario di Rilevante Valore'],
        ['#ffff4c', 'Farmland of value', 'Paesaggio Agrario di Valore'],
        ['#fff5d1', 'Farmland, linking areas', 'Paesaggio Agrario di Continuità'],
        ['#edf9ff', 'Water', 'Acqua'],
      ].map(([c, label, nl]) => ({ c, label, nl })),
    },
    explain: 'The regional plan that protects the landscape. It says what kind of landscape a place is, and that decides how strict the rules are for building there.' },
  { id: 'historic_centres', group: 'rules', name: 'Historic town centres', ...wms, source: 'lazio_ptpr',
    layer: 'geonode:centri_storici', opacity: 0.9, ...click, fields: ['TOPONIMO_M', 'COMUNE'],
    none: 'Not inside a historic centre on the regional plan.',
    explain: 'The old town centres the regional landscape plan protects, outlined in red.' },
  { id: 'archaeology', group: 'rules', name: 'Protected archaeological areas', ...wms, source: 'lazio_ptpr',
    layer: 'geonode:aree_archeologiche', opacity: 0.9, ...click, fields: ['NOME', 'VINCOLO'],
    none: 'No protected archaeological area here on this map. Ancient remains can still turn up when you dig.',
    explain: 'Places protected because of ancient remains, and the strips of land around them, outlined in purple. Not every find is on this map.' },
  { id: 'protected_areas', group: 'outdoors', name: 'Parks and nature reserves', ...wms, source: 'lazio_nature',
    layer: 'geonode:aree_naturali_protette1', opacity: 0.8, ...click, fields: ['nome', 'vincolo', 'categoria', 'ente_gest', 'anno_istit'],
    none: 'Not inside a protected park or reserve.',
    explain: 'Parks, nature reserves and natural monuments protected by law, hatched in green.' },
  { id: 'natura2000', group: 'outdoors', name: 'European nature sites (Natura 2000)', ...wms, source: 'lazio_nature',
    layer: 'geonode:rete_natura200000', opacity: 0.8, ...click, fields: ['denominazi', 'type', 'codice'],
    none: 'Not inside a Natura 2000 site.',
    legend: {
      lead: 'Nature sites protected across Europe, by what they protect.',
      items: [['#2323c2', 'Birds (ZPS)'], ['#ff7f00', 'Habitats, plants and animals (ZSC)'], ['#b1952e', 'Both']].map(([c, label]) => ({ c, label })),
    },
    explain: 'Nature sites protected by European law, for wild birds or for rare habitats, plants and animals.' },
  { id: 'forests', group: 'outdoors', name: 'Woodland by kind of tree', ...wms, source: 'lazio_nature',
    layer: 'geonode:tipi_forestali2', opacity: 0.6, ...click, fields: ['tipologia', 'categoria'],
    none: 'No woodland mapped here.',
    explain: 'Woods and tree plantations, coloured by the main trees that grow there. Click one to see which. Street trees and small groups are not on it.' },
  { id: 'monumental_trees', group: 'outdoors', name: 'Monumental trees', ...wms, source: 'lazio_nature',
    layer: 'geonode:alberi_monumentali', opacity: 1, ...click, radius: 40, fields: ['nome_volga', 'SPECIE', 'altezza_st', 'CIRCONFE_2', 'localita_s'],
    explain: 'Trees officially listed because they are very old, large, rare or part of history. Click close to a dot to read about the tree.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'aerial1954', group: 'surface', name: 'Aerial photo of 1954', ...wms, source: 'lazio_1954',
    layer: 'geonode:1954_VOLO_GAI_COG', opacity: 1,
    explain: 'What the area looked like from the air in 1954, before many of today\'s neighbourhoods were built.' },
  { id: 'geology', group: 'underground', name: 'Geology (rock and loose ground)', ...wms, source: 'lazio_geology',
    layer: 'geonode:carta_geologica_wgs84', opacity: 0.55, ...click, fields: ['litologia', 'descriz_1'],
    explain: 'What the ground is made of at the surface: ash and lava from old volcanoes, sand, gravel and clay left by rivers and the sea, or solid rock.' },
  { id: 'soil', group: 'underground', name: 'Soil type', ...wms, source: 'lazio_soil',
    layer: 'geonode:arsial_ssp_250K_suoli_lazio', opacity: 0.55, ...click, fields: ['SS_Descr'],
    explain: 'The main kinds of soil, on a broad map. Grey is ground changed by people: streets, buildings, quarries and city parks.' },
];

// ---------- 6. Glossary ----------
// Italian to English, for the names and values the services answer in.
export const GLOSSARY = {
  // Field names
  paesaggi: 'kind of landscape', 'toponimo m': 'place', comune: 'municipality', nome: 'name', vincolo: 'protection',
  categoria: 'category', 'ente gest': 'looked after by', 'anno istit': 'protected since', denominazi: 'name', type: 'kind of site', codice: 'site code',
  tipologia: 'kind of woodland', 'nome volga': 'tree', specie: 'species', 'altezza st': 'estimated height (m)', 'circonfe 2': 'trunk, all the way round (cm)', 'localita s': 'where',
  litologia: 'ground or rock', 'descriz 1': 'on the map as', 'ss descr': 'where this soil is found',
  // Landscape plan
  'paesaggio dei centri e nuclei storici': 'historic town centre',
  'parchi, ville e giardini storici': 'historic parks, villas and gardens',
  "paesaggio dell'insediamento storico diffuso": 'scattered historic settlement',
  'paesaggio degli insediamenti urbani': 'built-up city',
  'paesaggio degli insediamenti in evoluzione': 'city still growing',
  'reti, infrastrutture e servizi': 'roads, railways and services',
  'paesaggio naturale': 'natural landscape', 'paesaggio naturale di continuità': 'natural landscape, linking areas',
  'paesaggio naturale agrario': 'natural farmland',
  'paesaggio agrario di rilevante valore': 'farmland of great value', 'paesaggio agrario di valore': 'farmland of value',
  'paesaggio agrario di continuità': 'farmland, linking areas', acqua: 'water',
  // Nature
  'parco naturale regionale': 'regional nature park', 'parco regionale suburbano': 'regional park at the edge of the city',
  zps: 'protected for birds', zsc: 'protected for habitats, plants and animals', 'zps/zsc': 'protected for birds, habitats, plants and animals',
  'pineta termofila': 'warm-climate pine wood', 'pineta di pino domestico': 'stone pine wood',
  'piantagione di arboricoltura da legno': 'tree plantation for timber',
  'cedro del libano': 'cedar of Lebanon', "pino d'aleppo": 'Aleppo pine', "cedro dell'himalaya": 'Himalayan cedar', podocarpo: 'yellowwood (Podocarpus)',
  // Ground
  'territori modellati artificialmente: zone residenziali, zone industriali, commerciali e reti comunicazione. aree estrattive, discariche e cantieri. aree verdi artificiali non agricole':
    'ground changed by people: homes, industry, shops, roads, quarries, building sites and city parks',
  pozzolana: 'pozzolana, loose volcanic ash', 'ghiaia/sabbia/argilla': 'gravel, sand and clay',
};

// ---------- 7. Where to look things up by hand ----------
const VIEWER = { text: 'Lazio geoportal', url: () => 'https://geoportale.regione.lazio.it/' };
export const LOOKUP = {
  lazio_ptpr: VIEWER, lazio_nature: VIEWER, lazio_geology: VIEWER, lazio_soil: VIEWER, lazio_1954: VIEWER,
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  it: {
    'Landscape plan (what is protected)': 'Piano paesaggistico (cosa è tutelato)',
    'Historic town centres': 'Centri storici',
    'Protected archaeological areas': 'Aree archeologiche tutelate',
    'Parks and nature reserves': 'Parchi e riserve naturali',
    'European nature sites (Natura 2000)': 'Siti naturali europei (Natura 2000)',
    'Woodland by kind of tree': 'Boschi per tipo di albero',
    'Monumental trees': 'Alberi monumentali',
    'Buildings by height': 'Edifici per altezza',
    'Aerial photo of 1954': 'Foto aerea del 1954',
    'Geology (rock and loose ground)': 'Geologia (rocce e terreni sciolti)',
    'Soil type': 'Tipo di suolo',
  },
};

// Everyday Italian for the layers in the search box.
export const SEARCH_WORDS = {
  landscape: ['ptpr', 'piano paesaggistico', 'paesaggio', 'vincolo paesaggistico', 'vincoli'],
  historic_centres: ['centro storico', 'centri storici'],
  archaeology: ['archeologia', 'area archeologica', 'vincolo archeologico', 'rovine', 'scavi'],
  protected_areas: ['area protetta', 'aree protette', 'riserva naturale', 'parco naturale'],
  natura2000: ['natura 2000', 'zps', 'zsc'],
  forests: ['bosco', 'boschi', 'foresta', 'pineta'],
  monumental_trees: ['albero monumentale', 'alberi monumentali', 'alberi secolari'],
  buildingheights: ['altezza edifici', 'palazzi', 'grattacieli'],
  aerial1954: ['foto aerea', 'foto storica', 'volo gai', '1954'],
  geology: ['geologia', 'carta geologica', 'roccia', 'tufo', 'pozzolana'],
  soil: ['suolo', 'terreno', 'carta dei suoli'],
};
