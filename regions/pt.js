// Portugal, PT: open map services of the national government that cover the whole mainland.
// A city in Portugal takes all of it with REGIONS = [pt] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/pt.md. The Azores and Madeira publish their own
// maps: these layers show nothing there.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'pt', name: 'Portugal', country: 'PT' };

// ---------- 2. Publishers ----------
const DGT = 'Direção-Geral do Território (DGT)';
export const SOURCES = {
  dgt_ortos: {
    title: 'Aerial photos 2025 (Ortofotos 25 cm)', publisher: DGT, licence: 'CC BY 4.0',
    url: 'https://snig.dgterritorio.gov.pt/rndg/srv/api/records/96d83932-f957-40d6-a2ea-3a25751c4b2d', via: 'WMS (live)',
    note: 'Mainland Portugal photographed from a plane between March and July 2025, 25 cm sharp. Fonte: Direção-Geral do Território (DGT).',
  },
  dgt_cos: {
    title: 'Land use map 2025 (COS2025)', publisher: DGT, licence: 'CC BY 4.0',
    url: 'https://dados.gov.pt/en/datasets/carta-de-uso-e-ocupacao-do-solo-cos-serie-2-2018v4-2025v1', via: 'WMS (live)',
    note: 'What each piece of land of half a hectare or more is used for, in mainland Portugal. Fonte: Direção-Geral do Território (DGT).',
  },
  apa_floods: {
    title: 'Flood maps (Carta de zonas inundáveis, 2nd cycle)', publisher: 'Agência Portuguesa do Ambiente (APA)',
    licence: 'No restrictions on access or use ("Sem restrições")',
    url: 'https://dados.gov.pt/en/datasets/carta-de-zonas-inundaveis-portugal-continental-profundidade-da-inundacao-1', via: 'WMS (live)',
    note: 'How deep the water could get in the stretches of river and coast studied for the EU Floods Directive. Other places have not been studied.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [];
export const OVERLAYS = [
  // The service has no tiles in the {z}/{x}/{y} form a base map needs, so it is a layer.
  { id: 'aerial', group: 'surface', name: 'Aerial photo (2025)', kind: 'wms', source: 'dgt_ortos',
    url: 'https://geo.dgterritorio.gov.pt/wms/ortos2025', layer: 'Ortos2025-RGB', opacity: 1,
    explain: 'The land seen from a plane, photographed between March and July 2025. Sharp enough to pick out cars and single trees.' },
  // Took more than 50 seconds with the whole country in view, so it starts at zoom 11.
  { id: 'landuse', group: 'surface', name: 'Land use (2025)', kind: 'wms', source: 'dgt_cos',
    url: 'https://geo2.dgterritorio.gov.pt/geoserver/COS-S2/wms', layer: 'cos2025v1-s2', opacity: 0.55, minZoom: 11,
    query: true, infoFormat: 'text/plain', fields: ['cos25v1_n4_l'],
    explain: 'What the land is used for: housing, shops, schools, parks, roads, farmland, forest and so on. Click a spot to read its use. Plots smaller than half a hectare are counted with their neighbours.' },
  // Layer 6 is "Profundidade (m)". It draws from about zoom 12 and stops closer than 1:4 725, so past zoom 16 its
  // last tiles are enlarged. The three scenarios are drawn on top of each other; a click answers each of them.
  { id: 'flood', group: 'water', name: 'Floods: how deep the water could get', kind: 'wms', source: 'apa_floods',
    url: 'https://sniambgeoogc.apambiente.pt/getogc/services/SNIAmb/Diretiva200760CE_2c/MapServer/WMSServer', layer: '6', opacity: 0.65,
    minZoom: 12, maxNativeZoom: 16, query: true, infoFormat: 'text/html', fields: ['pretorno', 'Profundidade'],
    none: 'No flood water mapped at this spot. That does not mean no risk: only some rivers and stretches of coast have been studied, and floods from heavy rain on streets are not on this map.',
    // The service's own legend (GetLegendGraphic), read 2026-12-25; colours read off its picture.
    legend: {
      lead: 'How deep the water could get.',
      items: [['#b4f0f0', 'up to 0.5 m'], ['#96cdf0', '0.5 to 1 m'], ['#78b4f0', '1 to 1.5 m'], ['#5aa0eb', '1.5 to 2 m'], ['#3c8ce6', '2 to 3 m'], ['#2378dc', '3 to 4 m'], ['#1e5ac8', '4 to 6 m'], ['#193cb4', '6 to 8 m'], ['#0f1ea0', '8 to 10 m'], ['#000082', 'more than 10 m']]
        .map(([c, label]) => ({ c, label })),
      // In both languages: map keys are not translated, and this is a warning.
      note: 'No colour does not mean no risk: only some rivers and stretches of coast have been studied. / Sem cor não significa sem risco: só alguns rios e troços de costa foram estudados. '
        + 'This map loads slowly and pieces can stay blank: zoom in or out to load them again. / Este mapa é lento e pode ficar com partes em branco: aproxime ou afaste para as voltar a carregar.',
    },
    explain: 'Where rivers and the sea could flood the land, and how deep, in a flood that comes about once in 20, 100 or 1,000 years. The river bed itself is coloured too. Only studied stretches are on this map: a place without colour can still flood, for example after heavy rain.' },
];

// ---------- 6. Glossary ----------
// Portuguese to English, for the names and values the services answer in. Land use classes: the COS specification,
// https://geo2.dgterritorio.gov.pt/cos/ET/COS-Serie2-EspecificacoesTecnicas.pdf (mixed farmland classes are not translated).
export const GLOSSARY = {
  // Field names are looked up with their underscores read as spaces.
  'cos25v1 n4 l': 'land use', pretorno: 'how often', profundidade: 'depth in metres',
  t0020: 'about once in 20 years', t0100: 'about once in 100 years', t1000: 'about once in 1,000 years',
  'áreas edificadas residenciais contínuas predominantemente verticais': 'dense housing, mostly apartment blocks',
  'áreas edificadas residenciais contínuas predominantemente horizontais': 'dense housing, mostly low houses',
  'áreas edificadas residenciais descontínuas': 'housing with open space in between',
  'áreas edificadas residenciais descontínuas esparsas': 'scattered housing',
  'indústria e logística': 'industry and warehouses',
  'comércio e serviços': 'shops, offices and services',
  'áreas edificadas turísticas': 'hotels and tourist resorts',
  'parques de campismo e de caravanismo': 'camp sites and caravan parks',
  'instalações agrícolas e pecuárias': 'farm buildings',
  'instalações aquícolas': 'fish farm buildings',
  'equipamentos de educação': 'schools and universities',
  'equipamentos de saúde': 'hospitals and health care',
  'equipamentos culturais': 'cultural buildings',
  'sítios arqueológicos': 'archaeological sites',
  'equipamentos desportivos': 'sports grounds',
  'equipamentos de lazer': 'leisure grounds',
  'campos de golfe': 'golf courses',
  'cemitérios': 'cemeteries',
  'outros equipamentos': 'other public facilities',
  'infraestruturas de produção de energia hídrica': 'hydropower',
  'infraestruturas de produção de energia solar': 'solar power',
  'infraestruturas de produção de energia eólica': 'wind power',
  'outras infraestruturas de produção de energia renovável': 'other renewable power',
  'infraestruturas de produção de energia de fonte fóssil': 'power from fossil fuel',
  'subestações e postos de transformação de energia': 'electricity substations',
  'infraestruturas de captação e tratamento de águas para consumo': 'drinking water works',
  'infraestruturas de drenagem e tratamento de águas residuais': 'sewage works',
  'aterros': 'landfills',
  'outras infraestruturas de resíduos': 'other waste facilities',
  'infraestruturas militares': 'military land',
  'outras infraestruturas': 'other infrastructure',
  'rede rodoviária': 'roads',
  'rede ferroviária': 'railways',
  'terminais portuários de mar e de rio': 'sea and river port terminals',
  'estaleiros navais e docas secas': 'shipyards and dry docks',
  'marinas e docas pesca': 'marinas and fishing docks',
  'aeroportos': 'airports',
  'aeródromos': 'airfields',
  'áreas de estacionamento': 'car parks',
  'minas a céu aberto': 'open-cast mines',
  'pedreiras': 'quarries',
  'vazios sem construção': 'vacant land',
  'áreas em construção': 'building sites',
  'espaços verdes': 'parks and gardens',
  'hortas comunitárias': 'community vegetable gardens',
  'culturas temporárias de sequeiro e regadio': 'arable crops',
  'arrozais': 'rice fields',
  'vinhas': 'vineyards',
  'agricultura e viveiros protegidos': 'greenhouses and nurseries',
  'pastagens melhoradas': 'sown pasture',
  'pastagens espontâneas': 'natural grassland',
  'florestas de sobreiro': 'cork oak forest',
  'florestas de azinheira': 'holm oak forest',
  'florestas de outros carvalhos': 'forest of other oaks',
  'florestas de castanheiro': 'chestnut forest',
  'florestas de alfarrobeira': 'carob forest',
  'florestas de eucalipto': 'eucalyptus forest',
  'florestas de acácias': 'acacia forest',
  'florestas de outras folhosas': 'forest of other broad-leaved trees',
  'florestas de pinheiro bravo': 'maritime pine forest',
  'florestas de pinheiro manso': 'stone pine forest',
  'florestas de outras resinosas': 'forest of other conifers',
  'matos': 'shrubland',
  'praias, dunas e areais interiores': 'inland beaches and sand',
  'praias, dunas e areais costeiros': 'coastal beaches, dunes and sand',
  'espaços rochosos': 'bare rock',
  'vegetação esparsa': 'sparse vegetation',
  'pauis e turfeiras': 'marshes and bogs',
  'sapais': 'salt marshes',
  'cursos de água naturais': 'natural rivers and streams',
  'cursos de água modificados ou artificializados': 'altered or man-made watercourses',
  'lagos e lagoas interiores artificiais': 'man-made lakes',
  'lagos e lagoas interiores naturais': 'natural lakes',
  'albufeiras de barragens': 'reservoirs behind dams',
  'albufeiras de represas ou de açudes': 'water behind weirs',
  'charcas': 'ponds',
  'aquicultura': 'fish farms',
  'salinas': 'salt pans',
  'lagoas costeiras': 'coastal lagoons',
  'desembocaduras fluviais': 'river mouths and estuaries',
  'oceano': 'ocean',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  dgt_cos: { text: 'DGT land use viewer (viSMOS)', url: () => 'https://smos.dgterritorio.gov.pt/vi-smos' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  pt: {
    'Aerial photo (2025)': 'Fotografia aérea (2025)',
    'Land use (2025)': 'Uso do solo (2025)',
    'Floods: how deep the water could get': 'Inundações: até onde pode subir a água',
  },
};

// Everyday Portuguese for the layers in the search box.
export const SEARCH_WORDS = {
  aerial: ['fotografia aérea', 'foto aérea', 'ortofoto', 'vista de cima'],
  landuse: ['uso do solo', 'ocupação do solo', 'cos'],
  flood: ['inundação', 'inundações', 'cheia', 'cheias', 'zona inundável'],
};
