// Catalonia, ES: open map services that cover all of Catalonia, from the Government of Catalonia and its mapping
// and geological institute (ICGC).
// A city in Catalonia takes all of it with REGIONS = [es, catalonia] (cities/<id>/city.js), after the pack for
// Spain, so that `geology` below replaces the national map. lib/city-parts.js says how a city changes, adds or
// leaves out something. Endpoints, layer names, licences and check dates: regions/es-catalonia.md.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'es-catalonia', name: 'Catalonia', country: 'ES',
  codes: ['ES-CT'], // ISO 3166-2, as Nominatim gives it for a place
};

// ---------- 2. Publishers ----------
// Licences read on the catalogue records and the publisher's legal notice, 2026-12-25 (see es-catalonia.md).
const RECORD = 'https://datos.gob.es/en/catalogo/e0dat0002-servicio-de-visualizacion-wms-inspire-de-';
export const SOURCES = {
  muc: {
    title: 'Urban planning map of Catalonia (MUC)', publisher: 'Generalitat de Catalunya, Direcció General d\'Ordenació del Territori, Urbanisme i Arquitectura',
    licence: 'CC BY 4.0', url: `${RECORD}uso-del-suelo-de-cataluna`, via: 'WMS (live)',
    note: 'The town plans of all municipalities, redrawn with one set of classes. A summary for reading, not the legal plan.',
  },
  icgc_cover: {
    title: 'Land cover map of Catalonia (2024)', publisher: 'Institut Cartogràfic i Geològic de Catalunya (ICGC)',
    licence: 'ICGC legal notice: free reuse with credit', url: 'https://www.icgc.cat/en/Help/Legal-notice', via: 'WMS (live)',
    note: 'What covers the ground in 2024, in 41 classes: kinds of town, forest, field and water.',
  },
  cat_nature: {
    title: 'Protected natural areas and Natura 2000 in Catalonia', publisher: 'Generalitat de Catalunya / ICGC',
    licence: 'CC BY 4.0', url: `${RECORD}lugares-protegidos-enpe-de-cataluna1`, via: 'WMS (live)',
    note: 'Natural parks, reserves and other specially protected areas, and the areas of the European Natura 2000 network.',
  },
  icgc_geology: {
    title: 'Geology and aquifers of Catalonia', publisher: 'Institut Cartogràfic i Geològic de Catalunya (ICGC)',
    licence: 'CC BY 4.0', url: `${RECORD}geologia-de-cataluna`, via: 'WMS (live)',
    note: 'The rock or loose ground at the surface, mapped at 1:250 000, and the aquifers that hold groundwater.',
  },
};

// ---------- 3. Map layers ----------
const INSPIRE = 'https://geoserveis.ide.cat/servei/catalunya/inspire-';
const key = (rows) => rows.map(([c, label]) => ({ c, label }));
export const OVERLAYS = [
  { id: 'zoning', group: 'rules', name: 'Zoning (what the town plan allows)', kind: 'wms', source: 'muc',
    url: `${INSPIRE}us-sol/wms`, layer: 'LU.ZoningElement', opacity: 0.5, query: true, infoFormat: 'text/plain', minZoom: 12,
    fields: ['hilucslanduse', 'specificlanduse'],
    // Colours and classes from the service's own legend (GetLegendGraphic), read 2026-12-25.
    legend: {
      lead: 'What the town plan sets the land aside for.',
      items: key([['#f47763', 'homes'], ['#969696', 'public services, parks and squares, offices and shops'], ['#646464', 'industry'], ['#b377f1', 'streets, railways, utilities'], ['#8b78eb', 'ports'], ['#e7e56a', 'farming'], ['#c5ffc6', 'land kept free of building'], ['#dcdcdc', 'other uses']]),
      note: 'Parks and public buildings have the same grey: click to tell them apart.',
    },
    explain: 'What the town plan sets each piece of land aside for: homes, parks, schools and other services, industry or streets. It is a summary made for all of Catalonia, so ask the town hall before you build or buy.' },
  { id: 'landcover_cat', group: 'surface', name: 'Land cover (2024)', kind: 'wms', source: 'icgc_cover',
    url: 'https://geoserveis.icgc.cat/servei/catalunya/cobertes-sol/wms', layer: 'cobertes_2024', opacity: 0.6, query: true, infoFormat: 'text/plain',
    fields: ['class'],
    // The classes a town and its hills have most of; the publisher's legend has 41.
    legend: {
      lead: 'What covers the ground. The most common classes:',
      items: key([['#fe007c', 'old town'], ['#fd53cd', 'dense town blocks'], ['#ffa1e1', 'houses with space around them'], ['#7c0058', 'industry, shops and services'], ['#0f3703', 'parks and gardens'], ['#6600c2', 'sports and leisure'], ['#2ecf33', 'pine and other conifer forest'], ['#679018', 'holm oak and other evergreen forest'], ['#977d5c', 'shrubs'], ['#ffff00', 'field crops'], ['#f3e077', 'beach'], ['#afaac8', 'roads']]),
      note: 'There are 41 classes in all: click to read the one at a spot.',
    },
    explain: 'What covers the ground: old town, newer blocks, industry, parks, forest, fields or beach. Drawn by the Catalan mapping institute for 2024.' },
  { id: 'nature', group: 'outdoors', name: 'Protected natural areas', kind: 'wms', source: 'cat_nature',
    url: `${INSPIRE}espais-naturals-proteccio-especial/wms`, layer: 'PS.ProtectedSite', opacity: 0.55, query: true, infoFormat: 'text/plain',
    fields: ['name_text', 'enpe_figura', 'foundationdate'], none: 'This spot is not in a specially protected natural area.',
    explain: 'Natural parks, nature reserves and other places with the strongest nature protection in Catalonia. You can usually walk there, but there are rules to keep plants and animals safe.' },
  { id: 'natura2000', group: 'outdoors', name: 'Natura 2000 areas', kind: 'wms', source: 'cat_nature',
    url: `${INSPIRE}natura-2000/wms`, layer: 'PS.ProtectedSite', opacity: 0.55, query: true, infoFormat: 'text/plain',
    fields: ['name_text', 'nat2000_tipologia', 'designationvalue'], none: 'This spot is not in a Natura 2000 area.',
    explain: 'Areas that are part of Natura 2000, the European network that protects rare animals, plants and habitats.' },
  // The same id as the national layer, which draws nothing here: this one takes its place (minZoom and all).
  { id: 'geology', group: 'underground', name: 'Geology (rock and loose ground)', kind: 'wms', source: 'icgc_geology',
    url: `${INSPIRE}geologia/wms`, layer: 'GE.GeologicUnit', opacity: 0.6, minZoom: 9, query: true, infoFormat: 'text/plain',
    fields: ['geologicunit_originaldescription', 'material_principal', 'event_oldernamedage', 'event_youngernamedage'],
    explain: 'What the ground is made of at the surface: solid rock, or gravel, sand and clay left by rivers and the sea, and how old it is. Mapped at 1:250 000, so a border can be a few hundred metres off.' },
  { id: 'aquifers', group: 'underground', name: 'Aquifers (groundwater)', kind: 'wms', source: 'icgc_geology',
    url: `${INSPIRE}geologia/wms`, layer: 'GE.Aquifer', opacity: 0.8, query: true, infoFormat: 'text/plain',
    fields: ['name', 'description', 'aquifertype'], none: 'No aquifer mapped at this spot.',
    explain: 'Ground that holds water, like a sponge: sand, gravel or cracked rock full of groundwater. The lines are the edges of each aquifer: click inside one to read its name.' },
];

// ---------- 6. Glossary ----------
// To English, for the names and values the services answer in (field names: underscores read as spaces).
export const GLOSSARY = {
  hilucslanduse: 'land set aside for', specificlanduse: 'class in the plan',
  '1_primaryproduction': 'farming, forestry and other work on the land', '1_1_agriculture': 'farming', '2_secondaryproduction': 'industry',
  '3_tertiaryproduction': 'offices and shops', '3_3_communityservices': 'public services (schools, health, culture...)',
  '3_4_4_openairrecreationalareas': 'parks and open-air leisure', '4_1_1_roadtransport': 'streets and roads', '4_1_2_railwaytransport': 'railways',
  '4_1_3_airtransport': 'airport', '4_1_4_watertransport': 'port', '4_2_logisticalandstorageservices': 'logistics and storage', '4_3_utilities': 'utilities (water, energy...)',
  '5_residentialuse': 'homes', '5_1_permanentresidentialuse': 'homes', '5_2_residentialusewithothercompatibleuses': 'homes mixed with other uses',
  '6_otheruses': 'other uses', '6_3_1_landareasnotinothereconomicuse': 'land kept free of building', '6_3_2_waterareasnotinothereconomicuse': 'water',
  residencialnucliantic: 'old town', residencialurbatradicional: 'traditional town blocks', residencialordenaciooberta: 'separate blocks with open space',
  sistemesequipaments: 'public facilities', sistemesespaislliurespublics: 'public parks and open spaces', sistemesviarialtreviariensolurba: 'city streets',
  altresreformaurbana: 'area to be renewed',
  class: 'class',
  '341. (21) casc urbà': 'old town', '342. (22) eixample': 'dense town blocks', '343. (23) zones urbanes laxes': 'houses with space around them',
  '346. (26) zones verdes': 'parks and gardens', '347. (27) zones industrials, comercials i/o de serveis': 'industry, shops and services',
  '348. (28) zones esportives i de lleure': 'sports and leisure', '350. (30) zones en transformació': 'land being changed', '351. (31) xarxa viària': 'roads',
  '352. (32) sòl nu urbà': 'bare ground in town', '354. (34) xarxa ferroviària': 'railway', '355. (35) zones portuàries': 'port',
  "221. (7) boscos densos d'aciculifolis": 'dense conifer forest', "223. (9) boscos densos d'esclerofil·les i laurifolis": 'dense evergreen forest, such as holm oak',
  '224. (10) matollar': 'shrubs', '228. (14) prats i herbassars': 'grassland', '229. (15) bosc de ribera': 'riverside forest', '233. (19) platges': 'beach', '466. (41) mar': 'sea',
  'name text': 'name', 'enpe figura': 'kind of protection', foundationdate: 'protected since', 'nat2000 tipologia': 'kind of landscape', designationvalue: 'protection',
  'parc natural': 'natural park', specialareaofconservation: 'special area of conservation', 'espais de muntanya litoral': 'coastal hills',
  'geologicunit originaldescription': 'ground or rock', 'material principal': 'mostly', 'event oldernamedage': 'oldest age', 'event youngernamedage': 'youngest age',
  'graves (terrasses i glacis)': 'gravel (river terraces and gentle slopes)', genericmudstone: 'mudstone',
  middlepleistocene: 'Middle Pleistocene (770,000 to 129,000 years ago)', upperpleistocene: 'Late Pleistocene (129,000 to 11,700 years ago)',
  cambrian: 'Cambrian (about 539 to 487 million years ago)', ordovician: 'Ordovician (about 487 to 443 million years ago)',
  description: 'description', aquifertype: 'kind', unconfined: 'open to rain from above (unconfined)', confined: 'closed off by a layer above (confined)',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  muc: { text: 'Urban planning map viewer (MUC)', url: () => 'https://dtes.gencat.cat/muc-visor/AppJava/home.do' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  ca: {
    // The names of the national pack (regions/es.js) as well: Catalan is spoken here.
    'Aerial photo (latest)': 'Foto aèria (la més recent)',
    'River floods: high chance (1 in 10 years)': 'Inundacions de rius: probabilitat alta (1 cada 10 anys)',
    'Floods: medium chance (1 in 100 years)': 'Inundacions: probabilitat mitjana (1 cada 100 anys)',
    'Floods: low chance (1 in 500 years)': 'Inundacions: probabilitat baixa (1 cada 500 anys)',
    'Recorded earthquakes': 'Terratrèmols registrats',
    'Zoning (what the town plan allows)': 'Qualificació urbanística (què permet el pla)',
    'Land cover (2024)': 'Cobertes del sòl (2024)',
    'Protected natural areas': 'Espais naturals protegits',
    'Natura 2000 areas': 'Espais Natura 2000',
    'Geology (rock and loose ground)': 'Geologia (roques i sòls solts)',
    'Aquifers (groundwater)': 'Aqüífers (aigua subterrània)',
  },
  es: {
    'Zoning (what the town plan allows)': 'Calificación urbanística (qué permite el plan)',
    'Land cover (2024)': 'Cubiertas del suelo (2024)',
    'Protected natural areas': 'Espacios naturales protegidos',
    'Natura 2000 areas': 'Espacios Natura 2000',
    'Aquifers (groundwater)': 'Acuíferos (agua subterránea)',
  },
};

// Everyday Catalan and Spanish for the layers in the search box.
export const SEARCH_WORDS = {
  zoning: ['urbanisme', 'planejament', 'qualificació urbanística', 'pla general', 'urbanismo', 'calificación urbanística'],
  landcover_cat: ['cobertes del sòl', 'usos del sòl', 'cubiertas del suelo'],
  nature: ['parc natural', 'espai protegit', 'parque natural', 'reserva natural'],
  geology: ['geologia', 'mapa geològic', 'roca', 'geología', 'mapa geológico', 'tipo de suelo'],
  aquifers: ['aqüífer', 'aigua subterrània', 'acuífero', 'agua subterránea'],
  flood100: ['inundació', 'inundacions', 'zona inundable', 'riuada', 'inundación', 'inundaciones', 'zonas inundables', 'riada', 'gota fría', 'dana'],
  earthquakes: ['terratrèmol', 'terratrèmols', 'sisme', 'terremoto', 'terremotos', 'sismo', 'sismos', 'seísmo'],
};
