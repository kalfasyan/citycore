// Sweden, SE: open map services of the national agencies that cover the whole country.
// A city in Sweden takes all of it with REGIONS = [se] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/se.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'se', name: 'Sweden', country: 'SE',
  // Layers for the start map (js/start.js): looked at with all of Sweden in view, 2026-12-25.
  overview: { country: ['reserves'] },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  raa: {
    title: 'Ancient remains and protected buildings', publisher: 'Riksantikvarieämbetet (Swedish National Heritage Board)',
    licence: 'Public domain, credit asked',
    url: 'https://pub.raa.se/nedladdning/dokumentation/Fornl%c3%a4mningar_och_%c3%b6vriga_kulturhistoriska_l%c3%a4mningar_pb_v1.0.pdf',
    via: 'WMS (live)',
    note: 'The national registers of ancient remains and of buildings protected by the Historic Environment Act. Updated all the time.',
  },
  mcf: {
    title: 'Flood maps for lakes and rivers', publisher: 'Myndigheten för civilt försvar (MCF, formerly MSB)',
    licence: 'Open data, no conditions for use (INSPIRE record)',
    url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/19ea119f-bc3c-404a-b2ef-38badc7e44ea',
    via: 'WMS (live)',
    note: 'How far the water could reach along the lakes and rivers that have been studied. Not the sea, and not cloudbursts.',
  },
  nv: {
    title: 'Register of protected nature (Naturvårdsregistret)', publisher: 'Naturvårdsverket (Swedish Environmental Protection Agency)',
    licence: 'CC0 1.0, credit asked',
    url: 'https://geodata.naturvardsverket.se/nedladdning/naturvardsregistret/Naturvardsregistret_beskrivning_av_oppna_data.pdf',
    via: 'WMS (live)',
    note: 'Nature reserves, culture reserves and drinking water protection areas that are in force, decided by counties and municipalities.',
  },
  sgu: {
    title: 'Soil map 1:25 000 to 1:100 000 and bedrock map 1:50 000 to 1:250 000', publisher: 'Sveriges geologiska undersökning (SGU, Geological Survey of Sweden)',
    licence: 'CC0 1.0',
    url: 'https://www.sgu.se/en/products/geological-data/about-sgus-geological-data/license-terms-for-sgus-geological-data/',
    via: 'WMS (live)',
    note: 'The soil near the surface and the solid rock below it. How precise it is differs from place to place.',
  },
};

// ---------- 3. Map layers ----------
const FLOODS = 'https://inspire.msb.se/oversvamning/ows';
const NATURE = 'https://geodata.naturvardsverket.se/naturvardsregistret/wms';
// In both languages: map keys are not translated, and this is a warning.
const NOT_STUDIED = 'No colour does not mean no risk: only some lakes and rivers have been studied, and the sea and cloudbursts are not on this map. / '
  + 'Ingen färg betyder inte ingen risk: bara vissa sjöar och vattendrag är karterade, och havet och skyfall finns inte med.';
const NO_FLOOD = 'No flood water mapped at this spot. That does not mean no risk: only some lakes and rivers have been studied, and the sea and cloudbursts are not on this map.';
// Colours read from pictures of the service's own map and legend, 2026-12-25.
const floodKey = (label) => ({ lead: 'How far the water could reach.', items: [{ c: '#bfd8cf', label }], note: NOT_STUDIED });

// All checked 2026-12-25; answers are asked as text/plain where the JSON would carry the whole outline (up to 100,000 points).
export const OVERLAYS = [
  { id: 'monuments', group: 'rules', name: 'Protected buildings and churches', kind: 'wms', source: 'raa',
    url: 'https://pub.raa.se/visning/bebyggelse_kulturhistoriskt_inventerad_v1/wms', layer: 'byggnadsminne,statligt_byggnadsminne,kyrkligt_kulturminne',
    opacity: 0.7, minZoom: 11, query: true, infoFormat: 'text/plain', fields: ['namn', 'skyddstyp_namn', 'bebyggelsenummer'],
    explain: 'Buildings, parks and churches protected by law for their history. They may not be changed without permission.' },
  { id: 'remains', group: 'rules', name: 'Ancient remains', kind: 'wms', source: 'raa',
    url: 'https://pub.raa.se/visning/lamningar_v1/wms', layer: 'lamningar_v1:fornlamning',
    opacity: 0.7, minZoom: 11, query: true, infoFormat: 'text/plain', fields: ['lamningstyp', 'antikvarisk_bedomning', 'raa_nummer'],
    explain: 'Traces of people from before 1850, such as graves, rune stones and the ground under old town centres. They are protected by law: digging there needs permission.' },
  { id: 'flood100', group: 'water', name: 'River and lake floods (1 in 100 years)', kind: 'wms', source: 'mcf',
    url: FLOODS, layer: 'NZ_Oversvamning_100', opacity: 0.7, query: true, infoFormat: 'text/plain', none: NO_FLOOD, fields: ['likelihoodofoccurence', 'typeofhazard'],
    legend: floodKey('under water in a 100-year flood, in the climate at the end of this century'),
    explain: 'Land that rivers and lakes could flood about once every 100 years, in the climate expected at the end of this century. Only studied waters are on this map: a place without colour can still flood.' },
  { id: 'floodmax', group: 'water', name: 'River and lake floods (highest calculated)', kind: 'wms', source: 'mcf',
    url: FLOODS, layer: 'NZ_Oversvamning_BHF', opacity: 0.6, query: true, infoFormat: 'text/plain', none: NO_FLOOD, fields: ['likelihoodofoccurence', 'typeofhazard'],
    legend: floodKey('under water in the highest flood calculated'),
    explain: 'Land that could be under water if everything came at once: melting snow, heavy rain and soaked ground. Extremely rare, less than once in 10,000 years. Only studied waters are on this map.' },
  { id: 'waterprotection', group: 'water', name: 'Drinking water protection areas', kind: 'wms', source: 'nv',
    url: NATURE, layer: 'Vattenskyddsomrade', opacity: 0.6, query: true, infoFormat: 'application/geo+json', fields: ['NAMN', 'BESLUTSSTATUS', 'IKRAFTTRADANDEDATUM_FORESKRIFT'],
    explain: 'Areas with extra rules to keep a source of drinking water clean, for example about fuel, pesticides and building work.' },
  { id: 'reserves', group: 'outdoors', name: 'Nature and culture reserves', kind: 'wms', source: 'nv',
    url: NATURE, layer: 'Naturreservat,Kulturreservat', opacity: 0.7, query: true, infoFormat: 'application/geo+json', fields: ['NAMN', 'SKYDDSTYP', 'URSPR_BESLUTSDATUM', 'FORVALTARE'],
    explain: 'Nature and old farming landscapes protected for good (green lines: nature, purple: culture). You are welcome to visit; each reserve has its own rules.' },
  // The soil map draws from zoom 13 on, the bedrock map from 1:510 000.
  { id: 'soil', group: 'underground', name: 'Soil types', kind: 'wms', source: 'sgu',
    url: 'https://maps3.sgu.se/geoserver/jord/ows', layer: 'jord:SE.GOV.SGU.JORD.GRUNDLAGER.25K', opacity: 0.6, minZoom: 13,
    query: true, infoFormat: 'text/plain', fields: ['Jordart'],
    legend: {
      lead: 'What the ground is made of, at or near the surface.',
      items: [['#d73938', 'bedrock at the surface'], ['#e1ebf7', 'till (mixed soil left by the ice)'], ['#98bb43', 'sand and gravel from meltwater of the ice'], ['#fbd206', 'clay from the ice age'],
        ['#ffda68', 'younger clay'], ['#ff9f48', 'sand from after the ice age'], ['#dcc1a3', 'peat and mud']].map(([c, label]) => ({ c, label })),
      note: 'Grey stripes: filled ground.',
    },
    explain: 'What lies just below the surface: bare rock, clay, sand, gravel, peat, or ground filled in by people.' },
  { id: 'bedrock', group: 'underground', name: 'Bedrock', kind: 'wms', source: 'sgu',
    url: 'https://maps3.sgu.se/geoserver/berg/ows', layer: 'SE.GOV.SGU.BERG.GEOLOGISK_ENHET.YTA.50K', opacity: 0.5, minZoom: 11,
    query: true, infoFormat: 'text/plain', fields: ['bergart_tx', 'geo_enh_tx'],
    explain: 'The solid rock under the soil, and how old it is.' },
];

// ---------- 6. Glossary ----------
// Swedish to English, for the names and values the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  namn: 'name', 'skyddstyp namn': 'protection', bebyggelsenummer: 'register number',
  byggnadsminne: 'listed building', 'statligt byggnadsminne': 'listed building owned by the state', 'kyrkligt kulturminne': 'protected church or churchyard',
  lamningstyp: 'kind', 'antikvarisk bedomning': 'status', 'raa nummer': 'register number',
  'fornlämning': 'ancient remain, protected by law', stadslager: 'remains of the old town under the ground', 'stensättning': 'stone-set grave', 'gravfält': 'burial ground',
  runristning: 'runic inscription', 'hög': 'burial mound', 'röse': 'burial cairn', 'fornborg': 'hillfort', 'boplats': 'settlement site',
  'fartygs-/båtlämning': 'shipwreck',
  likelihoodofoccurence: 'happens about once in', typeofhazard: 'hazard',
  beslutsstatus: 'status', 'gällande': 'in force', 'ikrafttradandedatum foreskrift': 'rules in force since',
  skyddstyp: 'protection', naturreservat: 'nature reserve', kulturreservat: 'culture reserve', 'urspr beslutsdatum': 'decided on', forvaltare: 'looked after by',
  jordart: 'soil', fyllning: 'filled ground', berg: 'bedrock', urberg: 'old crystalline bedrock', 'morän': 'till, mixed soil left by the ice', 'sandig morän': 'sandy till',
  'lerig morän': 'clayey till', 'grusig morän': 'gravelly till', 'sandig-siltig morän': 'sandy and silty till',
  'isälvssediment': 'sand and gravel from meltwater of the ice', 'glacial lera': 'clay from the ice age', 'postglacial lera': 'clay from after the ice age',
  'postglacial finlera': 'fine clay from after the ice age', 'postglacial sand': 'sand from after the ice age', 'postglacial finsand': 'fine sand from after the ice age',
  'svallsediment, grus': 'gravel washed out by waves', 'gyttjelera eller lergyttja': 'clay with mud from old lake or sea beds', gyttja: 'mud from old lake beds',
  torv: 'peat', 'kärrtorv': 'fen peat', mossetorv: 'bog peat', vatten: 'water', lera: 'clay', silt: 'silt', sand: 'sand',
  'bergart tx': 'rock', 'geo enh tx': 'group and age', vacka: 'greywacke, sandstone turned hard by heat and pressure', granit: 'granite', granodiorit: 'granodiorite',
  tonalit: 'tonalite', gnejs: 'gneiss', gabbro: 'gabbro', diorit: 'diorite', pegmatit: 'pegmatite', kalksten: 'limestone', sandsten: 'sandstone', marmor: 'marble',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  raa: { text: 'Fornsök (heritage register)', url: () => 'https://app.raa.se/open/fornsok/' },
  mcf: { text: 'Översvämningsportalen (flood maps)', url: () => 'https://kartor.mcf.se/oversvamningsportal/' },
  nv: { text: 'Skyddad natur (map of protected nature)', url: () => 'https://skyddadnatur.naturvardsverket.se/' },
  sgu: { text: 'SGU map viewers', url: () => 'https://www.sgu.se/en/products/geological-data/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  sv: {
    'Protected buildings and churches': 'Byggnadsminnen och kyrkor',
    'Ancient remains': 'Fornlämningar',
    'River and lake floods (1 in 100 years)': 'Översvämning från sjöar och vattendrag (100-årsflöde)',
    'River and lake floods (highest calculated)': 'Översvämning från sjöar och vattendrag (beräknat högsta flöde)',
    'Drinking water protection areas': 'Vattenskyddsområden',
    'Nature and culture reserves': 'Natur- och kulturreservat',
    'Soil types': 'Jordarter',
    'Bedrock': 'Berggrund',
  },
};

// Everyday Swedish for the layers in the search box.
export const SEARCH_WORDS = {
  monuments: ['byggnadsminne', 'kulturmärkt', 'k-märkt', 'kulturarv'],
  remains: ['fornlämning', 'fornminne', 'runsten', 'gravfält'],
  flood100: ['översvämning', 'översvämningsrisk', '100-årsflöde'],
  waterprotection: ['vattenskydd', 'vattenskyddsområde', 'dricksvatten skydd'],
  reserves: ['naturreservat', 'kulturreservat', 'naturskydd'],
  soil: ['jordart', 'jordarter', 'jordartskarta', 'lera'],
  bedrock: ['berggrund', 'bergart', 'geologi'],
};
