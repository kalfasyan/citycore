// Poland, PL: open map services of the national agencies that cover the whole country.
// A city in Poland takes all of it with REGIONS = [pl] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/pl.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'pl', name: 'Poland', country: 'PL',
  // Layers for the start map (js/start.js): looked at with all of Poland in view, 2026-12-26.
  overview: { country: ['geology'] },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  nid: {
    title: 'Register of immovable monuments', publisher: 'Narodowy Instytut Dziedzictwa (National Institute of Cultural Heritage)',
    licence: 'Free for any use', url: 'https://nid.pl/en/zasoby/',
    via: 'WMS (live)',
    note: 'Buildings, parks, streets and districts entered in the official register of monuments. The outlines are illustrative: the provincial heritage office decides in case of doubt.',
  },
  wody: {
    title: 'Flood hazard maps (MZP)', publisher: 'Państwowe Gospodarstwo Wodne Wody Polskie (Polish Waters)',
    licence: 'CC BY 4.0', url: 'https://dane.gov.pl/pl/dataset/2178,mapa-zagrozenia-powodziowego-mzp',
    via: 'WMS (live)',
    note: 'Land that studied rivers could flood, worked out with computer models under the EU Floods Directive.',
  },
  bdl: {
    title: 'Forest Data Bank (Bank Danych o Lasach)', publisher: 'Lasy Państwowe (State Forests)',
    licence: 'CC BY 4.0', url: 'https://dane.gov.pl/pl/dataset/629,bank-danych-o-lasach',
    via: 'WMS (live)',
    note: 'Forests of every owner, stand by stand, from the forest management plans. Read live from the service; each answer says which year it was surveyed.',
  },
  pig: {
    title: 'Geological Map of Poland, 1:500 000 (2006)', publisher: 'Państwowy Instytut Geologiczny – PIB (Polish Geological Institute)',
    licence: 'CC BY 4.0', url: 'https://metadane.pgi.gov.pl/geonetwork/inspire/api/records/5585aa0e-a146-4402-9883-52cc44da75e9',
    via: 'WMS (live)',
    note: 'What lies at the surface under the soil, mapped for the whole country. A coarse map: good for a district, not for a single plot.',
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

// All checked 2026-12-26; `minZoom` and `maxNativeZoom` follow each service's own scale limits.
export const OVERLAYS = [
  // No click: the service answers with a table inside a table, which the cards cannot read (regions/pl.md).
  { id: 'heritage', group: 'rules', name: 'Registered monuments', kind: 'wms', source: 'nid',
    url: 'https://usluga.zabytek.gov.pl/INSPIRE_IMD/service.svc/get', layer: 'Immovable_Monuments', opacity: 0.6, minZoom: 13, query: false,
    legend: {
      lead: 'Places in the official register of monuments.',
      items: [{ c: '#808080', label: 'registered building, park, street or district' }],
      note: 'To see what a place is called and when it was registered, look it up on zabytek.pl.',
    },
    explain: 'Buildings, parks, streets and whole districts protected by law as monuments. Changing one needs a permit from the provincial heritage office.' },
  { id: 'flood', group: 'water', name: 'River flood zones', kind: 'wms', source: 'wody',
    url: 'https://wody.isok.gov.pl/wss/INSPIRE/INSPIRE_NZ_HY_MZPMRP_WMS', layer: 'NZ.Fluvial', opacity: 0.9, minZoom: 14, query: true,
    infoFormat: 'text/plain', // JSON carries the whole outline: 14 MB for one click
    fields: ['loo_qualitativelikelihood'],
    none: 'No river flood zone mapped here. That does not mean no risk: only studied rivers are on this map, not cloudbursts or a broken flood bank.',
    legend: {
      lead: 'The edge of the land a river could flood.',
      items: [['#00b050', 'once in 10 years (10% chance a year)'], ['#ffa500', 'once in 100 years (1% a year)'], ['#ff0000', 'once in 500 years (0.2% a year)'], ['#8b0000', 'if a flood bank fails in a once-in-100-years flood']].map(([c, label]) => ({ c, label })),
      // In both languages: map keys are not translated, and this is a warning.
      note: 'No line does not mean no risk: cloudbursts and small streams are not on this map. / Brak linii nie oznacza braku zagrożenia: mapa nie obejmuje ulewnych deszczy ani małych cieków.',
    },
    explain: 'Land that a river could flood, and how often to expect it. The lines show the edge of each zone; tap a spot to see which zones it is in.' },
  { id: 'forest', group: 'outdoors', name: 'Forests by kind of tree', kind: 'wms', source: 'bdl',
    url: 'https://mapserver.bdl.lasy.gov.pl/arcgis/services/WMS_BDL_mapa_drzewostanow/MapServer/WMSServer', layer: '0,1', opacity: 0.8, minZoom: 13, query: true,
    infoFormat: 'application/geo+json', fields: ['species_cd', 'species_age', 'a_year'],
    none: 'No forest in the forest register here. City parks are not on this map.',
    legend: {
      lead: 'The main kind of tree. Darker is older; dots or an outline: no felling age is set, as in many city forests.',
      items: [['#d2843c', 'pine or larch'], ['#a89cff', 'spruce'], ['#1e90ff', 'fir'], ['#808080', 'oak, ash or sycamore'], ['#ffbf00', 'hornbeam or beech'], ['#00ff7f', 'alder'], ['#40e0d0', 'birch or black locust'], ['#ff7f7f', 'poplar or aspen']].map(([c, label]) => ({ c, label })),
    },
    explain: 'Which trees grow in each part of the forest, and how old they were in the year of the survey.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  // Draws only at 1:236 235 or wider: the pictures of zoom 11 are enlarged closer in. A click answers at any zoom.
  { id: 'geology', group: 'underground', name: 'What the ground is made of', kind: 'wms', source: 'pig',
    url: 'https://cbdgmapa.pgi.gov.pl/arcgis/services/kartografia/mgp500k/MapServer/WMSServer', layer: '0', opacity: 0.55, maxNativeZoom: 11, query: true,
    infoFormat: 'application/geo+json', fields: ['Lithology', 'Litologia', 'Stratigraphy_from', 'Stratigraphy_to'],
    explain: 'The sand, gravel, clay or rock just under the soil, and when it was left there. Much of it was brought by ice sheets and rivers. A coarse map of the whole country, so the edges are rough.' },
];

// ---------- 6. Glossary ----------
// Polish to English, for the names and values the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  'loo qualitativelikelihood': 'can flood',
  'scenariusz q 10% (raz na 10 lat)': 'about once in 10 years',
  'scenariusz q 1% (raz na 100 lat)': 'about once in 100 years',
  'scenariusz q 0,2% (raz na 500 lat)': 'about once in 500 years',
  'species cd': 'main tree', 'species age': 'age of the trees in the survey year', 'a year': 'survey year',
  so: 'pine', md: 'larch', 'św': 'spruce', jd: 'fir', db: 'oak', js: 'ash', jw: 'sycamore', gb: 'hornbeam', bk: 'beech',
  ol: 'alder', brz: 'birch', ak: 'black locust', tp: 'poplar', os: 'aspen',
  lithology: 'ground', litologia: 'in Polish', 'stratigraphy from': 'from the time of', 'stratigraphy to': 'until',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  nid: { text: 'zabytek.pl (monuments)', url: () => 'https://zabytek.pl/' },
  wody: { text: 'Hydroportal (flood maps)', url: () => 'https://wody.isok.gov.pl/imap_kzgw/?gpmap=gpMZP' },
  bdl: { text: 'Bank Danych o Lasach (forest map)', url: () => 'https://www.bdl.lasy.gov.pl/portal/' },
  pig: { text: 'CBDG GIS (geological maps)', url: () => 'https://gis.pgi.gov.pl/en' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  pl: {
    'Registered monuments': 'Zabytki w rejestrze',
    'River flood zones': 'Strefy zagrożenia powodzią od rzek',
    'Forests by kind of tree': 'Lasy według gatunku drzew',
    'Buildings by height': 'Budynki według wysokości',
    'What the ground is made of': 'Z czego zbudowane jest podłoże',
  },
};

// Everyday Polish for the layers in the search box.
export const SEARCH_WORDS = {
  heritage: ['zabytek', 'zabytki', 'rejestr zabytków'],
  flood: ['powódź', 'zagrożenie powodziowe', 'zalanie', 'strefa zalewowa'],
  forest: ['las', 'lasy', 'drzewa', 'drzewostan'],
  geology: ['geologia', 'podłoże', 'grunt', 'gleba'],
};
