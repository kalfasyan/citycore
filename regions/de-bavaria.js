// Bavaria, DE: open map services of the Bavarian state agencies that cover the whole state.
// A city in Bavaria takes all of it with REGIONS = [bavaria] (cities/<id>/city.js); lib/city-parts.js says how
// a city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/de-bavaria.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city
// (scripts/fetch-buildings.py): until a city has it, it lists the layer in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'de-bavaria', name: 'Bavaria', country: 'DE',
  codes: ['DE-BY'], // ISO 3166-2, as Nominatim gives it for a place
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
// The environment agency and the surveying administration state the licence in each service's own GetCapabilities, the
// heritage agency in the state's data catalogue (read 2026-12-25).
export const SOURCES = {
  lfu: {
    title: 'Floods, protected nature and geology of Bavaria', publisher: 'Bayerisches Landesamt für Umwelt (LfU, Bavarian Environment Agency)',
    licence: 'CC BY 4.0', url: 'https://www.lfu.bayern.de/umweltdaten/geodatendienste/index_wms.htm', via: 'WMS (live)',
    note: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de. The flood maps show rivers and larger streams that have been studied, not heavy rain or groundwater.',
  },
  ldbv: {
    title: 'Aerial photos and terrain of Bavaria', publisher: 'Bayerische Vermessungsverwaltung (Bavarian surveying administration)',
    licence: 'CC BY 4.0', url: 'https://geodaten.bayern.de/opengeodata/OpenDataDetail.html?pn=dop40', via: 'WMS and WMTS (live)',
    note: 'Bayerische Vermessungsverwaltung – www.geodaten.bayern.de. Photos taken from a plane, and the shape of the bare ground measured from the air.',
  },
  // CC BY-ND: show it as published. No saved copy, no recolouring, no translated values (regions/de-bavaria.md).
  blfd: {
    title: 'Bavarian list of monuments (Bayerische Denkmalliste)', publisher: 'Bayerisches Landesamt für Denkmalpflege (BLfD, Bavarian heritage agency)',
    licence: 'CC BY-ND 4.0 (reuse with credit, no changes)', url: 'https://creativecommons.org/licenses/by-nd/4.0/deed.de', via: 'WMS (live)',
    note: 'Creative Commons Namensnennung - Keine Bearbeitung (CC BY-ND 4.0), Quelle: © BLfD. Shown unchanged, straight from the agency. A place that is not on the list can still be protected.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [
  { id: 'dop', name: 'Aerial photo (latest)', source: 'ldbv', url: 'https://wmtsod1.bayernwolke.de/wmts/by_dop/smerc/{z}/{x}/{y}', maxNativeZoom: 19 },
];

const LFU = 'https://www.lfu.bayern.de/gdi/wms';
const FLOODS = `${LFU}/wasser/ueberschwemmungsgebiete`;
const NATURE = `${LFU}/natur/schutzgebiete`;
// Asked as GeoJSON: away from the rivers the flood service answers text/plain with an error, and GeoJSON with an empty list.
const FLOOD_JSON = 'application/geojson';
const NATURE_JSON = 'application/geo+json';
const HERITAGE = 'https://geoservices.bayern.de/od/wms/gdi/v1/denkmal';
const NO_FLOOD = 'No river flood mapped at this spot. That does not mean no risk: heavy rain, small streams and rising groundwater are not on this map.';

const NOT_LISTED = 'Not on the list at this spot. That is no proof: a place that is not listed can still be protected. The local heritage office knows.';

export const OVERLAYS = [
  // Full opacity and German values: the licence asks for no changes.
  { id: 'monuments', group: 'rules', name: 'Protected buildings', kind: 'wms', source: 'blfd',
    url: HERITAGE, layer: 'einzeldenkmalO', opacity: 1, query: true, infoFormat: 'text/plain', none: NOT_LISTED, fields: ['funktion', 'adresse', 'aktennummer'],
    explain: 'Buildings, parks and other works protected for their history. Changing them, or building close by, needs permission from the heritage office. A blue outline means the town has not been consulted yet.' },
  { id: 'ensembles', group: 'rules', name: 'Protected streets and quarters', kind: 'wms', source: 'blfd',
    url: HERITAGE, layer: 'bauensembleO', opacity: 1, query: true, infoFormat: 'text/plain', none: NOT_LISTED, fields: ['bezeichnung', 'aktennummer'],
    explain: 'Groups of buildings, squares or whole quarters protected together for how they look as one. Not every building in them is protected by itself.' },
  { id: 'relief', group: 'surface', name: 'Shape of the ground', kind: 'wms', source: 'ldbv',
    url: 'https://geoservices.bayern.de/od/wms/dgm/v1/relief', layer: 'by_relief_schraeglicht', opacity: 0.6, query: false,
    explain: 'The bare ground as if lit from the side, with buildings and trees taken away. Old river banks, railway cuttings and hills built by people stand out.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'reserves', group: 'outdoors', name: 'Nature reserves', kind: 'wms', source: 'lfu',
    url: NATURE, layer: 'naturschutzgebiet', opacity: 0.8, query: true, infoFormat: NATURE_JSON, fields: ['Name'],
    explain: 'The most strictly protected nature. You can usually visit, but stay on the paths and check the rules on the signs, for example for dogs.' },
  { id: 'landscape', group: 'outdoors', name: 'Protected landscapes', kind: 'wms', source: 'lfu',
    url: NATURE, layer: 'landschaftsschutzgebiet', opacity: 0.8, query: true, infoFormat: NATURE_JSON, fields: ['Name'],
    explain: 'Green areas kept open for nature and for people to enjoy. Building there needs special permission.' },
  { id: 'natura', group: 'outdoors', name: 'European nature areas (Natura 2000)', kind: 'wms', source: 'lfu',
    url: NATURE, layer: 'fauna_flora_habitat_gebiet,vogelschutzgebiet', opacity: 0.8, query: true, infoFormat: NATURE_JSON, fields: ['Name', 'ID-Code EU'],
    explain: 'Places protected under European law for rare animals, plants and birds.' },
  { id: 'flood100', group: 'water', name: 'River floods (1 in 100 years)', kind: 'wms', source: 'lfu',
    url: FLOODS, layer: 'hwgf_hq100', opacity: 0.7, query: true, infoFormat: FLOOD_JSON, none: NO_FLOOD, fields: ['Gewässername', 'Jährlichkeit', 'Ermittlungsdatum'],
    explain: 'Land under water in a flood so high that it comes about once in 100 years. Only rivers and streams that have been studied are on this map.' },
  { id: 'floodmax', group: 'water', name: 'River floods (extreme)', kind: 'wms', source: 'lfu',
    url: FLOODS, layer: 'hwgf_hqextrem', opacity: 0.6, query: true, infoFormat: FLOOD_JSON, none: NO_FLOOD, fields: ['Gewässername', 'Jährlichkeit', 'Ermittlungsdatum'],
    explain: 'Land that could be under water in an extreme flood, rarer and higher than the one that comes about once in 100 years. Only rivers and streams that have been studied are on this map.' },
  // Blank with a whole city on screen; draws from zoom 13 on.
  { id: 'geology', group: 'underground', name: 'Geology (what the ground is made of)', kind: 'wms', source: 'lfu',
    url: `${LFU}/geologie/dgk25`, layer: 'geoleinheit_dgk25', opacity: 0.6, minZoom: 13, query: true, infoFormat: NATURE_JSON,
    fields: ['Geologische Einheit', 'Gesteinsbeschreibung', 'Serie'],
    explain: 'The gravel, clay or rock at the surface, below the garden soil, and when it was left there.' },
];

// ---------- 6. Glossary ----------
// German to English, for the names and values the services answer in (seen live 2026-12-25).
const GRAVEL = 'gravel with some sand and stones, silty in places';
export const GLOSSARY = {
  'id-code eu': 'European number',
  funktion: 'what it is', adresse: 'address', bezeichnung: 'name', aktennummer: 'number on the list',
  'gewässername': 'river or stream', 'jährlichkeit': 'how rare', ermittlungsdatum: 'worked out on',
  'hq 100': 'a flood that comes about once in 100 years', 'hq extrem': 'an extreme flood, rarer than once in 100 years',
  'geologische einheit': 'layer', gesteinsbeschreibung: 'made of', serie: 'age',
  'holozän': 'since the last ice age', 'pleistozän': 'the ice ages',
  'schmelzwasserschotter, hochwürmzeitlich (niederterrasse)': 'gravel left by meltwater at the height of the last ice age',
  'schmelzwasserschotter, hochwürmzeitlich (niederterrasse 2)': 'gravel left by meltwater at the height of the last ice age',
  'schmelzwasserschotter, spätwürmzeitlich (spätglazialterrasse)': 'gravel left by meltwater late in the last ice age',
  'schmelzwasserschotter, spätwürmzeitlich (spätglazialterrasse 2)': 'gravel left by meltwater late in the last ice age',
  'jüngste auenablagerung, kies (jüngere postglazialterrasse 3)': 'gravel left by the river in recent times',
  'lößlehm, pleistozän': 'loess loam: fine dust blown in during the ice ages, weathered to loam',
  'kies, wechselnd sandig, steinig': 'gravel with some sand and stones',
  'kies, wechselnd sandig, steinig, z. t. schwach schluffig': GRAVEL,
  'kies, wechselnd sandig, steinig, z. t. schwach schluffig (von "mittlerer" jungendmoräne)': GRAVEL,
  'schluff, tonig, feinsandig, karbonatfrei, auch löß > 1 m verlehmt': 'silt with clay and fine sand, without lime',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  default: { text: 'BayernAtlas (state map viewer)', url: () => 'https://atlas.bayern.de/' },
  blfd: { text: 'Bayerischer Denkmal-Atlas (list of monuments)', url: () => 'https://geoportal.bayern.de/denkmalatlas/' },
  lfu: { text: 'UmweltAtlas Bayern (environment map viewer)', url: () => 'https://www.umweltatlas.bayern.de/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  de: {
    'Aerial photo (latest)': 'Luftbild (neuestes)',
    'Protected buildings': 'Baudenkmäler',
    'Protected streets and quarters': 'Denkmalgeschützte Ensembles',
    'Shape of the ground': 'Geländerelief',
    'Buildings by height': 'Gebäude nach Höhe',
    'Nature reserves': 'Naturschutzgebiete',
    'Protected landscapes': 'Landschaftsschutzgebiete',
    'European nature areas (Natura 2000)': 'Europäische Schutzgebiete (Natura 2000)',
    'River floods (1 in 100 years)': 'Hochwasser an Flüssen (100-jährlich)',
    'River floods (extreme)': 'Hochwasser an Flüssen (extrem)',
    'Geology (what the ground is made of)': 'Geologie (woraus der Untergrund besteht)',
  },
};

// Everyday German for the layers in the search box.
export const SEARCH_WORDS = {
  monuments: ['denkmal', 'baudenkmal', 'denkmalschutz', 'denkmalliste'],
  ensembles: ['ensemble', 'ensembleschutz', 'altstadt'],
  relief: ['geländerelief', 'gelände', 'höhenmodell'],
  buildingheights: ['gebäudehöhe', 'hochhaus', 'hochhäuser'],
  reserves: ['naturschutzgebiet', 'naturschutz'],
  landscape: ['landschaftsschutzgebiet', 'landschaftsschutz'],
  natura: ['natura 2000', 'ffh', 'ffh-gebiet', 'vogelschutzgebiet'],
  flood100: ['hochwasser', 'überschwemmung', 'überschwemmungsgebiet', 'hq100'],
  floodmax: ['extremhochwasser', 'hqextrem'],
  geology: ['geologie', 'untergrund', 'gestein', 'kies', 'boden'],
};
