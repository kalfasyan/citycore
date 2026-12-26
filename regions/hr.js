// Croatia, HR: open map services that cover the whole country. A city in Croatia takes all of it with
// REGIONS = [hr] (cities/<id>/city.js); lib/city-parts.js says how a city changes, adds or leaves out something.
// Written like sections 2 to 8 of a city file. Endpoints, layer names, terms and check dates, and the national
// services that could not be used (floods, geology, nature, aerial photos): regions/hr.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city
// (scripts/fetch-buildings.py): until a city has it, it lists the layer in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'hr', name: 'Croatia', country: 'HR',
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  hr_heritage: {
    title: 'Protected cultural heritage of Croatia', publisher: 'Ministry of Culture and Media of the Republic of Croatia',
    licence: 'No conditions for access or use (national metadata catalogue, NIPP)',
    url: 'https://geoportal.nipp.hr/geonetwork/srv/hrv/catalog.search#/metadata/23f75624-030f-4159-a9e7-e53f29f4d748', via: 'WMS (live)',
    note: 'The buildings, historic quarters, parks and archaeological sites in the national Register of Cultural Goods.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
export const OVERLAYS = [
  // text/plain: the JSON answer carries the whole outline. The long description is left out.
  { id: 'heritage', group: 'rules', name: 'Protected heritage', kind: 'wms', source: 'hr_heritage',
    url: 'https://geoportal.kulturnadobra.hr/servisi/grafika/ProtectedSites/wms', layer: 'PS.ProtectedSite', opacity: 0.45,
    query: true, infoFormat: 'text/plain', fields: ['naziv', 'vrsta', 'klasifikacija', 'datacija', 'status_zastite', 'registarski_broj'],
    none: 'Nothing on the national heritage register at this spot.',
    legend: { lead: 'Grey areas with a black edge are on the national register of cultural goods.', items: [{ c: '#808080', label: 'protected building, quarter, park or site' }],
      note: 'A single building can lie inside a protected quarter: tap to see both.' },
    explain: 'Buildings, historic quarters, parks and archaeological sites that the state protects. Work on them usually needs a permit from the heritage office.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
];

// ---------- 6. Glossary ----------
// Croatian to English, for the names and values the services answer in.
export const GLOSSARY = {
  naziv: 'name', vrsta: 'kind', klasifikacija: 'what it is', datacija: 'from', 'status zastite': 'protection', 'registarski broj': 'register number',
  'zaštićeno kulturno dobro': 'protected', 'preventivno zaštićeno dobro': 'protected for the time being',
  'kulturnopovijesne cjeline': 'historic quarters and ensembles', 'pojedinačna kulturna dobra': 'single buildings and monuments',
  'urbana cjelina': 'historic town', 'sakralni kompleksi': 'religious buildings', 'uređene zelene površine': 'parks and gardens',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  hr_heritage: { text: 'Register of Cultural Goods (registar.kulturnadobra.hr)', url: () => 'https://registar.kulturnadobra.hr/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  hr: { 'Protected heritage': 'Zaštićena kulturna dobra', 'Buildings by height': 'Zgrade po visini' },
};

// Everyday Croatian for the layers in the search box.
export const SEARCH_WORDS = {
  heritage: ['kulturno dobro', 'kulturna dobra', 'baština', 'spomenik', 'spomenici'],
  buildingheights: ['visina zgrada', 'katovi'],
};
