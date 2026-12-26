// Czechia, CZ: open map services of the national agencies that cover the whole country.
// A city in Czechia takes all of it with REGIONS = [cz] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/cz.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'cz', name: 'Czechia', country: 'CZ' };

// ---------- 2. Publishers ----------
export const SOURCES = {
  cuzk: {
    title: 'Aerial photos, topographic map and terrain model', publisher: 'ČÚZK (Czech Office for Surveying, Mapping and Cadastre)',
    licence: 'CC BY 4.0', url: 'https://www.cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-prostorovych-dat-CUZK.aspx',
    via: 'Map tiles and WMS (live)',
    note: 'The national aerial photo and topographic map, and the shape of the bare ground measured by laser from the air (DMR 5G).',
  },
  cgs: {
    title: 'Geological map 1:50 000 (GEOČR50)', publisher: 'Česká geologická služba (Czech Geological Survey)',
    licence: 'CC BY 4.0', url: 'https://cgs.gov.cz/en/copyright',
    via: 'WMS (live)',
    note: 'The rock or loose material at the surface, everywhere in the country. Too coarse for judging one single plot.',
  },
  cgs_radon: {
    title: 'Radon index map 1:50 000', publisher: 'Česká geologická služba (Czech Geological Survey)',
    licence: 'No conditions on access and use (INSPIRE record)', url: 'https://micka.geology.cz/en/record/full/51bf1543-92ac-467d-a60e-4a8c0a010817?dlang=cze',
    via: 'WMS (live)',
    note: 'How likely the rock is to give off radon. The publisher says it cannot replace a measurement on the plot before building.',
  },
  mzcr: {
    title: 'Strategic noise maps 2022', publisher: 'Ministerstvo zdravotnictví (Czech Ministry of Health)',
    licence: 'No conditions on access and use (stated by the service)', url: 'https://mzd.gov.cz/nova-mapova-aplikace-2022/',
    via: 'WMS (live)',
    note: 'Noise from roads, railways, airports and industry in the large urban areas, worked out by computer for the EU noise directive.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
const CUZK = 'https://ags.cuzk.gov.cz/arcgis1/rest/services';
export const BASEMAPS = [
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'cuzk', url: `${CUZK}/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 19 },
  { id: 'topo', name: 'Topographic map', source: 'cuzk', url: `${CUZK}/ZTM_WM/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 18 },
];

const CGS = 'https://mapy.geology.cz/arcgis/services';
// All checked 2026-12-26. `minZoom` and `maxNativeZoom` follow each service's own scale limits.
export const OVERLAYS = [
  { id: 'noise', group: 'rules', name: 'Noise, day and night', kind: 'wms', source: 'mzcr',
    url: 'https://geoportal.mzcr.cz/server/services/SHM2022/Aglomerace_Celek_Ldvn/ImageServer/WMSServer', layer: '0', opacity: 0.55, query: false,
    legend: {
      lead: 'Noise from roads, railways, airports and industry together, average over day, evening and night (Ldvn). Evening and night count extra.',
      // The publisher's own classes; colours read from the legend of the road noise map of the same series.
      items: [['#ffff72', '50 to 55 dB'], ['#ffc200', '55 to 60 dB'], ['#e50000', '60 to 65 dB'], ['#b50000', '65 to 70 dB'], ['#62146e', '70 to 75 dB'], ['#001f9c', 'more than 75 dB']].map(([c, label]) => ({ c, label })),
      note: 'No colour: less than 50 dB, or outside the mapped urban area.',
    },
    explain: 'How loud it is outside, on average over a day and night. Worked out by computer for 2022, not measured, so it cannot judge one single building. The World Health Organization advises less than 53 dB for road traffic.' },
  { id: 'relief', group: 'surface', name: 'Shape of the ground', kind: 'wms', source: 'cuzk',
    url: 'https://ags.cuzk.gov.cz/arcgis2/services/dmr5g/ImageServer/WMSServer', layer: 'dmr5g:GrayscaleHillshade', opacity: 0.6, query: false,
    explain: 'Light and shadow on the bare ground, without buildings and trees, measured by laser from the air. It shows slopes, old quarries, ramparts and river terraces.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'geology', group: 'underground', name: 'Rock and soil below', kind: 'wms', source: 'cgs',
    url: `${CGS}/Geologie/geologicka_mapa50/MapServer/WmsServer`, layer: '0', opacity: 0.55, maxNativeZoom: 17, query: true, infoFormat: 'application/geo+json',
    fields: ['Hornina', 'Geneze', 'Útvar', 'Oddělení'],
    explain: 'What lies at the surface under streets and gardens: solid rock, river sand and gravel, wind-blown loess, or ground filled in by people. From a map at 1:50 000, so the edges are not exact.' },
  { id: 'radon', group: 'underground', name: 'Radon from the ground', kind: 'wms', source: 'cgs_radon',
    url: `${CGS}/Geohazardy/radon50/MapServer/WMSServer`, layer: '1', opacity: 0.55, minZoom: 11, maxNativeZoom: 16, query: true, infoFormat: 'text/plain',
    classes: { field: 'Převažující radonový index', values: { 1: 'low', 2: 'medium', 3: 'high', 0: 'not determined' } },
    legend: {
      lead: 'How much radon the rock here usually gives off.',
      items: [['#ffffbe', 'low'], ['#ffd37f', 'medium'], ['#ffbebe', 'high']].map(([c, label]) => ({ c, label })),
      note: 'An estimate from the kind of rock. Only a measurement tells what is true for one plot or one home.',
    },
    explain: 'Radon is a natural radioactive gas that can seep from the ground into cellars and homes. You cannot see or smell it. This map shows where the rock tends to give off more; only a measurement at home tells for sure.' },
];

// ---------- 6. Glossary ----------
// Czech to English, for the names and values the services answer in.
export const GLOSSARY = {
  hornina: 'material', geneze: 'how it formed', 'útvar': 'geological period', 'oddělení': 'epoch',
  'převažující radonový index': 'radon index',
  'antropogenní': 'made by people', 'marinní': 'laid down in the sea', 'fluviální': 'laid down by a river', 'eolická': 'blown in by the wind',
  'navážka, halda, výsypka, odval': 'filled ground, spoil heap',
  'kvartér': 'Quaternary (last 2.6 million years)', 'křída': 'Cretaceous (145 to 66 million years ago)', 'ordovik': 'Ordovician (485 to 444 million years ago)',
  silur: 'Silurian (444 to 419 million years ago)', devon: 'Devonian (419 to 359 million years ago)',
  'holocén': 'Holocene (last 11,700 years)', 'pleistocén': 'Pleistocene (2.6 million to 11,700 years ago)', 'křída svrchní': 'Late Cretaceous',
  'písčité slínovce až jílovce spongilitické, místy silicifikované (opuky)': 'marlstone (opuka)',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  cgs: { text: 'Geological map viewer (Czech Geological Survey)', url: () => 'https://mapy.geology.cz/geocr50/' },
  cgs_radon: { text: 'Radon index map: the publisher\'s record', url: () => 'https://micka.geology.cz/en/record/basic/51bf1543-92ac-467d-a60e-4a8c0a010817' },
  mzcr: { text: 'Noise maps (Ministry of Health)', url: () => 'https://mzd.gov.cz/nova-mapova-aplikace-2022/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  cs: {
    'Aerial photo (latest)': 'Letecký snímek (nejnovější)',
    'Topographic map': 'Topografická mapa',
    'Noise, day and night': 'Hluk ve dne i v noci',
    'Shape of the ground': 'Tvar terénu',
    'Buildings by height': 'Budovy podle výšky',
    'Rock and soil below': 'Horniny a zeminy pod povrchem',
    'Radon from the ground': 'Radon z podloží',
  },
};

// Everyday Czech for the layers in the search box.
export const SEARCH_WORDS = {
  noise: ['hluk', 'hluková mapa', 'hlučnost'],
  relief: ['reliéf', 'terén', 'stínovaný reliéf', 'výškopis'],
  buildingheights: ['výška budov', 'patra'],
  geology: ['geologie', 'hornina', 'podloží', 'půda'],
  radon: ['radon', 'radonový index', 'radonové riziko'],
};
