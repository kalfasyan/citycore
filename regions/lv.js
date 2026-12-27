// Latvia, LV: open map services of the national environment agency (LVĢMC) that cover the whole country.
// A city in Latvia takes all of it with REGIONS = [lv] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/lv.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'lv', name: 'Latvia', country: 'LV' };

const LVGMC = 'Latvijas Vides, ģeoloģijas un meteoroloģijas centrs (LVĢMC, Latvian Environment, Geology and Meteorology Centre)';
const DATA = 'https://data.gov.lv/dati/lv/dataset';

// ---------- 2. Publishers ----------
export const SOURCES = {
  lvgmc_noise: {
    title: 'Strategic noise maps (Stratēģiskās trokšņu kartes)', publisher: LVGMC, licence: 'CC0 1.0', url: `${DATA}/stratisks-troku-kartes6`,
    via: 'WMS (live)', note: 'Noise from roads, railways, airports and industry together, worked out with computer models for the EU noise directive. Only for large cities.',
  },
  lvgmc_flood: {
    title: 'Flood risk maps, 3rd cycle (Plūdu riska kartes)', publisher: LVGMC, licence: 'CC0 1.0', url: `${DATA}/3-cikla-latvijas-pldu-postjumu-vietu-un-pldu-riska-kartes-wms`,
    via: 'WMS (live)', note: 'Land that could flood, for the plans of 2026 to 2031 under the EU Floods Directive. Worked out with computer models.',
  },
  lvgmc_geology: {
    title: 'Map of Quaternary deposits, 1:200 000 (Kvartāra nogulumu karte)', publisher: LVGMC, licence: 'CC0 1.0', url: `${DATA}/kvartra-q-karte`,
    via: 'WMS (live)', note: 'The loose ground above the bedrock, from the geological map of the late 1990s. Made for a scale of 1:200 000.',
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

// All checked 2026-12-27. The servers draw in EPSG:3857, although their GetCapabilities does not list it.
const WMS = (service) => `https://geodata.lvgmc.lv/server/services/${service}/MapServer/WMSServer`;
const flood = { group: 'water', kind: 'wms', source: 'lvgmc_flood', opacity: 0.6, query: true, infoFormat: 'text/html', fields: ['shape'] };
const NO_FLOOD = 'Not in this flood zone. That does not mean no risk: cloudbursts, small streams and blocked drains are not on this map.';
// In both languages: map keys are not translated, and this is a warning.
const FLOOD_NOTE = 'No colour does not mean no risk: cloudbursts and small streams are not on this map. / Neiekrāsota vieta nenozīmē, ka riska nav: lietusgāzes un mazas ūdensteces kartē nav iekļautas.';
export const OVERLAYS = [
  { id: 'noise', group: 'rules', name: 'Noise, day and night', kind: 'wms', source: 'lvgmc_noise',
    url: WMS('Atvertie_dati/noise_aglomeration_LKS'), layer: '9', opacity: 0.6, query: true, infoFormat: 'text/html', fields: ['category'],
    none: 'Less than 50 dB on average, or outside the area that was mapped (only large cities are).',
    legend: {
      lead: 'Average noise over day, evening and night. Evening and night count extra.',
      items: [['#ffebd6', '50 to 54 dB'], ['#f2c5a7', '55 to 59 dB'], ['#e69a7a', '60 to 64 dB'], ['#db6d51', '65 to 69 dB'], ['#cf3c2b', '70 to 74 dB'], ['#c40a0a', '75 dB or more']].map(([c, label]) => ({ c, label })),
      note: 'Worked out with a computer model, not measured on the spot.',
    },
    explain: 'How loud it is outside on average, from roads, railways, planes and industry together. From about 53 dB of road traffic, the World Health Organization sees harm to health.' },
  { ...flood, id: 'floodsea', name: 'Storm floods from the sea (once in 100 years)', url: WMS('Atvertie_dati/Juras_pludu_kartes_3_cikls'), layer: '1', none: NO_FLOOD,
    legend: { lead: 'Land and water a storm flood could cover.', items: [{ c: '#64fff2', label: 'flooded about once in 100 years (1% chance a year)' }], note: FLOOD_NOTE },
    explain: 'Where a storm can push the sea inland and up the rivers, in a flood that comes about once in 100 years. Rivers and lakes themselves are coloured too.' },
  { ...flood, id: 'floodspring', name: 'River floods in spring (once in 100 years)', url: WMS('Atvertie_dati/Pavasara_pludu_kartes_3_cikls'), layer: '1', none: NO_FLOOD,
    legend: { lead: 'Land and water a spring flood could cover.', items: [{ c: '#64fff2', label: 'flooded about once in 100 years (1% chance a year)' }], note: FLOOD_NOTE },
    explain: 'Where rivers can flood when the snow melts, in a flood that comes about once in 100 years. Rivers and lakes themselves are coloured too. Floods from ice jams are not on this map.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'geology', group: 'underground', name: 'What the ground is made of', kind: 'wms', source: 'lvgmc_geology',
    url: WMS('Public/KvartaraKarte'), layer: '0,1,2,3,4,5,6,7,8', opacity: 0.6, minZoom: 9, query: true, infoFormat: 'text/html',
    fields: ['Litoloģija', 'Sastāvs', 'Nodaļa'],
    none: 'Nothing on the geological map at this spot.',
    legend: { lead: 'Each colour is a different kind of loose ground. Drawn for a scale of 1:200 000.', items: [['#d2ff26', 'river sand, gravel and silt'], ['#8fc6dc', 'sand of the Baltic Ice Lake'], ['#bfbfa5', 'bog: peat'], ['#fff078', 'dunes: sand blown by the wind'], ['#ff9d86', 'clay with stones, left by the ice sheet'], ['#bee8ff', 'lake']].map(([c, label]) => ({ c, label })), note: 'Other colours: tap a spot to read what its colour means.' },
    explain: 'The loose ground above the bedrock, left by ice, rivers, lakes, the sea, wind and bogs. Drawn for a scale of 1:200 000, so borders can be a few streets off. Ground that people have raised or filled in is not shown.' },
];

// ---------- 6. Glossary ----------
// Latvian to English, for the names and values the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  category: 'average noise', lden5054: '50 to 54 dB', lden5559: '55 to 59 dB', lden6064: '60 to 64 dB', lden6569: '65 to 69 dB', lden7074: '70 to 74 dB', ldengreaterthan75: '75 dB or more',
  shape: 'inside this flood zone', polygon: 'yes',
  'litoloģija': 'laid down as', 'sastāvs': 'made of', 'nodaļa': 'age',
  'aluviālie nogulumi': 'river deposits', 'purvu nogulumi': 'bog', 'eolie nogulumi': 'sand blown by the wind (dunes)', 'baltijas ledus ezera nogulumi': 'bed of the Baltic Ice Lake', 'ezeru nogulumi': 'lake deposits',
  'litorīnas jūras nogulumi': 'bed of the Littorina Sea', 'glacigēnie nogulumi': 'left by the ice sheet',
  'smilts, grants, oļājs': 'sand, gravel and pebbles', 'smilts, grants, oļājs, aleirīts': 'sand, gravel, pebbles and silt', 'kūdra': 'peat', smilts: 'sand', 'smilts, sapropelis': 'sand and lake mud',
  'smilts aleirītiska, aleirīts smilšains': 'silty sand and sandy silt', 'morēnas mālsmilts un smilšmāls': 'boulder clay (sandy clay with stones)',
  'holocēns': 'the last 11 700 years', 'pleistocēns': 'the ice age',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  lvgmc_noise: { text: 'data.gov.lv (noise maps)', url: () => `${DATA}/vides-troksnis` },
  lvgmc_flood: { text: 'LVĢMC flood maps', url: () => 'https://videscentrs.lvgmc.lv/iebuvets/pludu-riska-un-pludu-draudu-kartes' },
  lvgmc_geology: { text: 'data.gov.lv (geological map)', url: () => `${DATA}/kvartra-q-karte` },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  lv: {
    'Noise, day and night': 'Troksnis dienā un naktī',
    'Storm floods from the sea (once in 100 years)': 'Jūras vējuzplūdi (reizi 100 gados)',
    'River floods in spring (once in 100 years)': 'Pavasara pali (reizi 100 gados)',
    'Buildings by height': 'Ēkas pēc augstuma',
    'What the ground is made of': 'No kā veidota zeme',
  },
};

// Everyday Latvian for the layers in the search box.
export const SEARCH_WORDS = {
  noise: ['troksnis', 'trokšņa karte', 'decibeli'],
  floodsea: ['plūdi', 'vējuzplūdi', 'applūšana'],
  floodspring: ['plūdi', 'pali', 'applūšana'],
  geology: ['ģeoloģija', 'augsne', 'grunts', 'nogulumi'],
};
