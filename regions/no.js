// Norway, NO: open map services of the national agencies that cover the whole country.
// A city in Norway takes all of it with REGIONS = [no] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/no.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'no', name: 'Norway', country: 'NO',
  // Layers for the start map (js/start.js): looked at with all of mainland Norway in view, 2026-12-25.
  overview: { country: ['reserves'] },
};

// ---------- 2. Publishers ----------
const NLOD = 'NLOD (Norwegian Licence for Open Government Data)';
export const SOURCES = {
  vegvesen: {
    title: 'Strategic noise maps for roads', publisher: 'Statens vegvesen (Norwegian Public Roads Administration)',
    licence: NLOD, url: 'https://data.norge.no/en/datasets/4e1e1b4a-de2a-4c32-9566-4ad2a367574a/stoyvarselkart-og-strategiske-stoykart',
    via: 'WMS (live)',
    note: 'Road noise worked out by computer for 2021, around busy roads and in the largest urban areas.',
  },
  ra: {
    title: 'Register of cultural heritage (Askeladden)', publisher: 'Riksantikvaren (Norwegian Directorate for Cultural Heritage)',
    licence: NLOD, url: 'https://api.ra.no/LokaliteterEnkeltminnerOgSikringssoner/collections/lokaliteter',
    via: 'WMS (live)',
    note: 'Heritage sites in the official register, protected or not. Updated all the time. A few sites are kept out of public view.',
  },
  nve: {
    title: 'Quick clay zones and flood zones', publisher: 'NVE (Norwegian Water Resources and Energy Directorate)',
    licence: NLOD, url: 'https://register.geonorge.no/data/documents/Produktark_Flomsoner_v4_produktark-flomsone_.pdf',
    via: 'WMS (live)',
    note: 'Zones where a quick clay slide could happen or reach, and land that studied rivers could flood. Only places that have been studied.',
  },
  kartverket: {
    title: 'Storm surge and sea level, topographic map', publisher: 'Kartverket (Norwegian Mapping Authority)',
    licence: 'CC BY 4.0', url: 'https://data.norge.no/nb/data-services/f214f9f7-3f97-33b6-bc79-2393ecb9f2cc/stormflo-og-havniva-wms',
    via: 'WMS and map tiles (live)',
    note: 'How far the sea could reach in a storm surge, today and in 2100, and the national topographic map.',
  },
  miljodir: {
    title: 'Protected areas (Naturbase)', publisher: 'Miljødirektoratet (Norwegian Environment Agency)',
    licence: NLOD, url: 'https://kartkatalog.miljodirektoratet.no/MapService/Details/vern?lang=en-us',
    via: 'WMS (live)',
    note: 'National parks, nature reserves and other areas protected under nature law.',
  },
  ngu: {
    title: 'Soil map and bedrock map, 1:50 000', publisher: 'NGU (Geological Survey of Norway)',
    licence: NLOD, url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/51243d4e-e86e-474b-baf8-b7ccfb59fe8e',
    via: 'WMS (live)',
    note: 'The loose material near the surface and the solid rock below it. How precise it is differs from place to place.',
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
  { id: 'topo', name: 'Topographic map', source: 'kartverket', url: 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png', maxNativeZoom: 18 },
];

const NVE = 'https://kart.nve.no/enterprise/services';
const FLOODS = `${NVE}/Flomsoner2/MapServer/WMSServer`;
const NO_FLOOD = 'No flood zone mapped here. That does not mean no risk: only some rivers have been studied, and cloudbursts are not on this map.';
const SURGE = 'https://wms.geonorge.no/skwms1/wms.stormflo_havniva';
// In both languages: map keys are not translated, and these are warnings.
const NOT_CLOUDBURST = 'No colour does not mean no risk: cloudbursts, waves and rivers are not on this map. / Ingen farge betyr ikke ingen risiko: styrtregn, bølger og elver er ikke med i dette kartet.';
const NOT_STUDIED = 'No colour does not mean no risk: only studied places are on this map. / Ingen farge betyr ikke ingen risiko: bare undersøkte steder er med i kartet.';
const surgeKey = (lead) => ({ lead, items: [{ c: '#a4eefc', label: 'sea, and land the sea could cover' }], note: NOT_CLOUDBURST });
const NO_SURGE = 'The sea is not expected to reach this spot in such a storm surge. Cloudbursts, waves and rivers are not on this map.';
const surgeHeight = { field: 'vannstandovernn2000', unit: 'cm', digits: 0, valid: [1, 1000], of: 'How high the sea could stand here, measured from the national zero level (NN2000, close to normal sea level).' };

// All checked 2026-12-25; `minZoom` follows each service's own scale limit.
export const OVERLAYS = [
  { id: 'noise', group: 'rules', name: 'Road traffic noise', kind: 'wms', source: 'vegvesen',
    url: 'https://www.vegvesen.no/kart/ogc/norstoy_1_0/ows', layer: 'Strategiskstoykart_lden', opacity: 0.6, minZoom: 14, query: true, infoFormat: 'text/plain',
    classes: { field: 'STØYINTERVALL', values: { 55: '55 to 59 dB', 60: '60 to 64 dB', 65: '65 to 69 dB', 70: '70 to 74 dB', 75: '75 dB or more' } },
    none: 'Less than 55 dB of road noise on this map. Quieter streets may not have been counted.',
    legend: {
      lead: 'Road noise in 2021, average over day, evening and night (Lden). Evening and night count extra.',
      items: [['#e6e600', '55 to 59 dB'], ['#ffc84a', '60 to 64 dB'], ['#ff0000', '65 to 69 dB'], ['#aa00a0', '70 to 74 dB'], ['#4169d2', '75 dB or more']].map(([c, label]) => ({ c, label })),
      note: 'No colour: less than 55 dB, or the road was not counted.',
    },
    explain: 'How loud road traffic is outside, on average over a day and night. Worked out by computer for 2021, not measured, and not meant for judging one single building. The World Health Organization advises less than 53 dB.' },
  { id: 'heritage', group: 'rules', name: 'Heritage sites', kind: 'wms', source: 'ra',
    url: 'https://kart.ra.no/wms/kulturminner2', layer: 'Lokaliteter,Lokalitetsikoner', opacity: 0.8, minZoom: 13, query: true, infoFormat: 'text/plain',
    fields: ['navn', 'vernetype', 'lokalitetsart', 'vernedato'],
    explain: 'Buildings, ruins, graves and other traces of the past in the official heritage register. Not all of them are protected by law: tap one to see its status. Traces from before 1537 are always protected.' },
  { id: 'quickclay', group: 'underground', name: 'Quick clay danger zones', kind: 'wms', source: 'nve',
    url: `${NVE}/SkredKvikkleire2/MapServer/WMSServer`, layer: 'KvikkleireFaregrad', opacity: 0.8, minZoom: 12, query: true, infoFormat: 'application/geo+json',
    none: 'No mapped quick clay zone here. That does not mean no risk: only studied places are on this map.',
    fields: ['skrdOmrNvn', 'faregrad', 'konsekvens', 'risiko', 'soneStatus'],
    legend: {
      lead: 'How likely a quick clay slide is in the zone. Stripes: where it could start. Dots: where it could flow.',
      items: [['#ff0000', 'high'], ['#ffaa00', 'medium'], ['#ffff73', 'low'], ['#9c9c9c', 'none']].map(([c, label]) => ({ c, label })),
      note: NOT_STUDIED,
    },
    explain: 'Quick clay is old sea clay that can turn liquid when it is disturbed, and cause large landslides. These zones have been studied one by one. Ask the municipality before you dig, fill or build here.' },
  { id: 'surge', group: 'water', name: 'Storm surge today (1 in 200 years)', kind: 'wms', source: 'kartverket',
    url: SURGE, layer: 'stormflo200ar_klimaarna', opacity: 0.6, minZoom: 13, query: true, infoFormat: 'text/plain', value: surgeHeight, none: NO_SURGE,
    legend: surgeKey('How far the sea could reach in a storm surge that happens about once in 200 years, with today’s sea level.'),
    explain: 'Land the sea could cover in a very high storm surge, one that happens about once every 200 years. The sea itself is coloured too.' },
  { id: 'surge2100', group: 'water', name: 'Storm surge in 2100 (1 in 200 years)', kind: 'wms', source: 'kartverket',
    url: SURGE, layer: 'stormflo200ar_klimaar2100', opacity: 0.6, minZoom: 13, query: true, infoFormat: 'text/plain', value: surgeHeight, none: NO_SURGE,
    legend: surgeKey('How far the sea could reach in a storm surge that happens about once in 200 years, with the sea level expected in 2100.'),
    explain: 'The same very high storm surge, with the higher sea expected in the year 2100. Municipalities use this map when they plan new buildings by the sea.' },
  { id: 'flood200', group: 'water', name: 'River floods today (1 in 200 years)', kind: 'wms', source: 'nve',
    url: FLOODS, layer: 'Flomsone_200arsflom', opacity: 0.7, minZoom: 12, query: true, infoFormat: 'application/geo+json', none: NO_FLOOD,
    classes: { field: 'gjentaksinterval', values: { 200: 'Could flood about once every 200 years' } },
    explain: 'Land that a studied river or lake could flood about once every 200 years. Only some rivers have been studied: a place without colour can still flood.' },
  // The service writes the year 2100, not 200, in this layer's gjentaksinterval.
  { id: 'flood2100', group: 'water', name: 'River floods in 2100 (1 in 200 years)', kind: 'wms', source: 'nve',
    url: FLOODS, layer: 'Flomsone_200arsflom_klima', opacity: 0.7, minZoom: 12, query: true, infoFormat: 'application/geo+json', none: NO_FLOOD,
    classes: { field: 'gjentaksinterval', values: { 2100: 'Could flood about once every 200 years, in the climate expected in 2100' } },
    explain: 'Land that a studied river or lake could flood about once every 200 years in the climate expected around 2100, with heavier rain. Only some rivers have been studied: a place without colour can still flood.' },
  { id: 'reserves', group: 'outdoors', name: 'Protected nature', kind: 'wms', source: 'miljodir',
    url: 'https://kart.miljodirektoratet.no/arcgis/services/vern/mapserver/WMSServer', layer: 'naturvern_klasser_omrade', opacity: 0.8, query: true, infoFormat: 'application/geo+json',
    fields: ['offisielt navn', 'verneform', 'vernedato', 'verneplan'],
    explain: 'National parks, nature reserves and other nature protected by law. You can usually visit; each area has its own rules, for example about landing on islands where birds nest.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'soil', group: 'underground', name: 'Soil types', kind: 'wms', source: 'ngu',
    url: 'https://geo.ngu.no/mapserver/LosmasserWMS3', layer: 'Losmasser_lokal_losmassetyper', opacity: 0.6, minZoom: 14, query: true, infoFormat: 'text/plain',
    fields: ['løsmassetypeNavn'],
    explain: 'What lies on top of the rock: clay from the sea, sand and gravel left by ice and rivers, thin soil, bare rock, or ground filled in by people.' },
  { id: 'bedrock', group: 'underground', name: 'Bedrock', kind: 'wms', source: 'ngu',
    url: 'https://geo.ngu.no/mapserver/BerggrunnWMS3', layer: 'Berggrunn_lokal_hovedbergarter', opacity: 0.5, minZoom: 12, query: true, infoFormat: 'text/plain',
    fields: ['hovedbergart_tekst', 'tilleggsbergart1_tekst', 'gruppe_tekst'],
    explain: 'The solid rock under the soil.' },
];

// ---------- 6. Glossary ----------
// Norwegian to English, for the names and values the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  navn: 'name', 'offisielt navn': 'name', vernetype: 'status', lokalitetsart: 'kind', vernedato: 'protected since', verneform: 'protection', verneplan: 'protection plan',
  forskriftsfredet: 'protected by regulation', vedtaksfredet: 'protected by decision', 'automatisk fredet': 'protected by law because of its age', 'ikke fredet': 'not protected by law',
  uavklart: 'not decided yet', 'listeført': 'listed church', forsvarsanlegg: 'fortification',
  naturreservat: 'nature reserve', nasjonalpark: 'national park', 'landskapsvernområde': 'protected landscape', naturminne: 'natural monument', 'verneplan for våtmark': 'plan for wetlands',
  skrdomrnvn: 'zone', faregrad: 'chance of a slide', konsekvens: 'damage if it slides', risiko: 'risk class (5 is highest)', sonestatus: 'how far the study is',
  lav: 'low', middels: 'medium', 'høy': 'high', ingen: 'none', 'mindre alvorlig': 'less serious', alvorlig: 'serious', 'meget alvorlig': 'very serious',
  'risikoklasse 1': 'risk class 1', 'risikoklasse 2': 'risk class 2', 'risikoklasse 3': 'risk class 3', 'risikoklasse 4': 'risk class 4', 'risikoklasse 5': 'risk class 5',
  'løsmassetypenavn': 'soil', 'fyllmasse (antropogent materiale)': 'ground filled in by people',
  'hovedbergart tekst': 'main rock', 'tilleggsbergart1 tekst': 'also', 'gruppe tekst': 'rock group',
  'hav- og fjordavsetning, sammenhengende dekke, stedvis med stor mektighet': 'clay and other deposits from the sea, in places thick',
  byanlegg: 'town site', 'supplerende undersøkelser / stabilitet': 'extra studies of stability done',
  'granittisk gneis': 'granitic gneiss', 'granodiorittisk gneis': 'granodioritic gneiss', leirskifer: 'shale', kalkstein: 'limestone', sandstein: 'sandstone', dolomittstein: 'dolomite', gneis: 'gneiss', granitt: 'granite', syenitt: 'syenite', basalt: 'basalt', gabbro: 'gabbro',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  vegvesen: { text: 'Noise maps (Statens vegvesen)', url: () => 'https://www.vegvesen.no/fag/fokusomrader/klima-miljo-og-omgivelser/forurensning-fra-vei/stoy-fra-trafikk/stoykart-og-handlingsplaner/' },
  ra: { text: 'Kulturminnesøk (heritage search)', url: () => 'https://kulturminnesok.no/' },
  kartverket: { text: 'Se havnivå (sea level tool)', url: () => 'https://kartverket.no/en/at-sea/se-havniva/sea-level/se-havniva-i-kart--a-web-tool-for-mapping-storm-surge-and-sea-level-rise' },
  miljodir: { text: 'Naturbase (map of protected nature)', url: () => 'https://kartkatalog.miljodirektoratet.no/MapService/Details/vern?lang=en-us' },
  ngu: { text: 'NGU soil map viewer', url: () => 'https://geo.ngu.no/kart/losmasse_mobil' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  no: {
    'Topographic map': 'Topografisk kart',
    'Road traffic noise': 'Støy fra veitrafikk',
    'Heritage sites': 'Kulturminner',
    'Quick clay danger zones': 'Faresoner for kvikkleire',
    'Storm surge today (1 in 200 years)': 'Stormflo i dag (200-årsnivå)',
    'Storm surge in 2100 (1 in 200 years)': 'Stormflo i 2100 (200-årsnivå)',
    'River floods today (1 in 200 years)': 'Elveflom i dag (200-årsflom)',
    'River floods in 2100 (1 in 200 years)': 'Elveflom i 2100 (200-årsflom)',
    'Protected nature': 'Vernet natur',
    'Buildings by height': 'Bygninger etter høyde',
    'Soil types': 'Løsmasser',
    'Bedrock': 'Berggrunn',
  },
};

// Everyday Norwegian for the layers in the search box.
export const SEARCH_WORDS = {
  noise: ['støy', 'trafikkstøy', 'veistøy', 'støykart'],
  heritage: ['kulturminne', 'kulturminner', 'fredet bygning', 'fornminne'],
  quickclay: ['kvikkleire', 'skredfare', 'leirskred'],
  surge: ['stormflo', 'havnivå', 'springflo'],
  surge2100: ['havnivåstigning'],
  flood200: ['flom', 'elveflom', 'flomsone'],
  flood2100: ['flom', 'elveflom', 'flomsone'],
  reserves: ['naturreservat', 'nasjonalpark', 'verneområde'],
  soil: ['løsmasser', 'jordsmonn', 'leire'],
  bedrock: ['berggrunn', 'bergart', 'geologi'],
};
