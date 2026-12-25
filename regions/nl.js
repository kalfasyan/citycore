// The Netherlands, NL: open map services of the national agencies and the provinces that cover the whole country.
// A city in the Netherlands takes all of it with REGIONS = [nl] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/nl.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city (scripts/fetch-buildings.py):
// until a city has it, it lists it in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'nl', name: 'the Netherlands', country: 'NL',
  // Layers for the start map (js/start.js): looked at with all of the Netherlands in view, 2026-12-25.
  overview: { country: ['dtm', 'geology', 'natura2000'] },
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
// Licences read in the services' own GetCapabilities or in the national data portal, 2026-12-25 (see nl.md).
export const SOURCES = {
  rivm: {
    title: 'Noise from road and rail traffic', publisher: 'RIVM (National Institute for Public Health and the Environment)',
    licence: 'Public domain (Public Domain Mark 1.0)',
    url: 'https://data.overheid.nl/en/dataset/5589-geluid-in-nederland-van-wegverkeer--lden-',
    via: 'WMS (live)',
    note: 'Noise worked out by computer for the whole country in squares of 10 m: roads for 2022, railways for 2023.',
  },
  rce: {
    title: 'National monuments, protected townscapes and world heritage', publisher: 'Rijksdienst voor het Cultureel Erfgoed (Cultural Heritage Agency)',
    licence: 'CC BY 4.0',
    url: 'https://data.overheid.nl/en/dataset/54117-inspire-geharmoniseerde-beschermde-gebieden---cultuur-historie',
    via: 'WMS (live, through PDOK)',
    note: 'What the state protects for its history. Monuments that only a city or province protects are not in it.',
  },
  ipo: {
    title: 'Flood depth maps for the EU Floods Directive', publisher: 'The Dutch provinces (Interprovinciaal Overleg)',
    licence: 'CC0 1.0',
    url: 'https://data.overheid.nl/dataset/13224-overstromingsrisicokaarten',
    via: 'WMS (live)',
    note: 'Land that could be under water if a dyke or other flood defence fails. Floods from heavy rain or full sewers are not in these maps. The newest edition the service has (its third).',
  },
  kadaster: {
    title: 'Register of addresses and buildings (BAG)', publisher: 'Kadaster (Dutch land registry)',
    licence: 'CC0 1.0',
    url: 'https://data.overheid.nl/en/dataset/10491-bag',
    via: 'WMS (live, through PDOK)',
    note: 'Every building in the country with its year of construction and what it is used for, updated every day. For old buildings the year is often an estimate.',
  },
  beeldmateriaal: {
    title: 'Aerial photos', publisher: 'Beeldmateriaal Nederland, through PDOK',
    licence: 'CC BY 4.0',
    url: 'https://data.overheid.nl/dataset/77581-luchtfoto-beeldmateriaal-2026-5cm---8cm-rgb-open-data',
    via: 'WMTS (live)',
    note: 'The newest open aerial photo of the whole country, about 8 cm sharp, taken every year.',
  },
  ahn: {
    title: 'Height model of the Netherlands (AHN)', publisher: 'Rijkswaterstaat and the water authorities, through PDOK',
    licence: 'CC0 1.0',
    url: 'https://data.overheid.nl/en/dataset/47567-actueel-hoogtebestand-nederland--ahn--dtm',
    via: 'WMS (live)',
    note: 'The height of the bare ground every half metre, measured with a laser from the air. Water and the ground under buildings have no height.',
  },
  bro: {
    title: 'Soil map 1:50 000 (BRO Bodemkaart)', publisher: 'Wageningen Environmental Research and TNO, through PDOK',
    licence: 'CC0 1.0',
    url: 'https://www.wur.nl/nl/onderzoek/producten-diensten/bodemkaart-van-nederland',
    via: 'WMS (live)',
    note: 'The top 1.2 m of the ground outside towns. Built-up areas are blank: the soil there was not mapped.',
  },
  gdn: {
    title: 'Geological map of the Netherlands', publisher: 'TNO, Geological Survey of the Netherlands',
    licence: 'CC0 1.0',
    url: 'https://data.overheid.nl/en/dataset/74999-oppervlaktegeologie--geologische-kaart-as-is',
    via: 'WMS (live)',
    note: 'The natural layers at or near the surface, down to about 5 m, also under towns. Sand that people put on top is not shown.',
  },
  natura2000: {
    title: 'Natura 2000 areas', publisher: 'Ministry of Agriculture, Nature and Food Quality, through PDOK',
    licence: 'Public domain (Public Domain Mark 1.0)',
    url: 'https://data.overheid.nl/dataset/63169-natura-2000-gebieden',
    via: 'WMS (live)',
    note: 'Nature that is protected by European law, for its birds, or for its plants, animals and landscapes.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
const PDOK = 'https://service.pdok.nl';
const RIVM = 'https://data.rivm.nl/geo/alo/wms';
const FLOODS = 'https://ldo-geoserver.lizard.net/geoserver/ows';

export const BASEMAPS = [
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'beeldmateriaal', url: `${PDOK}/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg`, maxNativeZoom: 21 },
];

// The publisher's own classes; colours read from a picture of its legend, 2026-12-25.
const noiseKey = (lead) => ({
  lead,
  items: [['#ffffb3', '46 to 50 dB'], ['#ffff00', '51 to 55 dB'], ['#ffd200', '56 to 60 dB'], ['#ffa500', '61 to 65 dB'], ['#ff0000', '66 to 70 dB'], ['#800000', '71 dB or more']].map(([c, label]) => ({ c, label })),
  note: 'No colour: 45 dB or less.',
});
const noiseValue = (of) => ({ field: 'GRAY_INDEX', unit: 'dB', digits: 0, valid: [1, 130], of });
// Kept in both languages: map keys are not translated, and this is a warning.
const NO_RAIN = 'No colour does not mean no risk: floods from heavy rain or full sewers are not on this map. / Geen kleur betekent niet geen risico: wateroverlast door hevige regen of volle riolen staat er niet op.';
const NO_FLOOD = 'No flood water mapped at this spot for this chance. That does not mean no risk: floods from heavy rain or full sewers are not on this map.';

// The flood layers answer a class number; these are the publisher's own classes and colours (read from its legend, 2026-12-25).
const DEPTHS = [['#cefefe', 'less than 0.5 m'], ['#94bff7', '0.5 to 1 m'], ['#278ef4', '1 to 1.5 m'], ['#0000cc', '1.5 to 2 m'], ['#4a0177', '2 to 5 m'], ['#73004c', 'more than 5 m']];
const depthKey = (lead) => ({ lead, items: DEPTHS.map(([c, label]) => ({ c, label })), note: NO_RAIN });
const floodDepth = (layer) => ({
  group: 'water', kind: 'wms', source: 'ipo', url: FLOODS, layer, opacity: 0.6, minZoom: 11, query: true, infoFormat: 'text/plain', none: NO_FLOOD,
  classes: { field: 'ror', values: Object.fromEntries(DEPTHS.map(([, label], i) => [i + 1, `Water ${label} deep`])) },
});
const ALL_AT_ONCE = 'All possible floods are drawn together: they would not all happen at once.';

// All checked 2026-12-25. text/plain is asked where the JSON would carry the whole outline (up to 230,000 points).
export const OVERLAYS = [
  { id: 'noise', group: 'rules', name: 'Road traffic noise', kind: 'wms', source: 'rivm',
    url: RIVM, layer: 'rivm_20250101_Geluid_lden_wegverkeer_2022', opacity: 0.55, query: true, infoFormat: 'application/json',
    value: noiseValue('Road traffic noise, average over day, evening and night (Lden), in 2022.'),
    legend: noiseKey('Noise from all roads in 2022, average over day, evening and night. Evening and night count extra.'),
    explain: 'How loud road traffic is outside, on average over a day and night. Worked out by computer, not measured. The World Health Organization advises less than 53 dB.' },
  { id: 'railnoise', group: 'rules', name: 'Train noise', kind: 'wms', source: 'rivm',
    url: RIVM, layer: 'rivm_20250101_Geluid_lden_treinverkeer_2023', opacity: 0.55, query: true, infoFormat: 'application/json',
    value: noiseValue('Train noise, average over day, evening and night (Lden), in 2023.'),
    legend: noiseKey('Noise from trains in 2023, average over day, evening and night. Evening and night count extra.'),
    explain: 'How loud trains are outside, on average over a day and night. Worked out by computer, not measured. The World Health Organization advises less than 54 dB.' },
  // The answer holds points (monuments) as well as areas: a wider click box, so that a tap near a monument finds it.
  { id: 'heritage', group: 'rules', name: 'Monuments and protected townscapes', kind: 'wms', source: 'rce',
    url: `${PDOK}/rce/beschermde-gebieden-cultuurhistorie/wms/v1_0`, layer: 'PS.ProtectedSite', opacity: 0.45, query: true,
    radius: 150, radiusForScale: true, infoFormat: 'application/json', fields: ['namespace', 'text', 'legalfoundationdate', 'ciCitation'],
    explain: 'What the state protects for its history: single monuments (small squares), whole old quarters, and world heritage (grey areas). Changing a monument needs a permit.' },

  // Each picture takes the server seconds to draw with the whole city in view, so these start at zoom 11.
  { id: 'flood100', name: 'Flood depth: medium chance (1 in 100 a year)', ...floodDepth('ror3:t100_maximale_waterdiepte'),
    legend: depthKey('How deep the water could get, in floods with a chance of about 1 in 100 each year.'),
    explain: `How deep the water could get if water defences fail, with a chance of about 1 in 100 each year. ${ALL_AT_ONCE}` },
  { id: 'flood1000', name: 'Flood depth: small chance (1 in 1,000 a year)', ...floodDepth('ror3:t1000_maximale_waterdiepte'),
    legend: depthKey('How deep the water could get, in floods with a chance of about 1 in 1,000 each year.'),
    explain: `How deep the water could get if a dyke or other flood defence breaks, with a chance of about 1 in 1,000 each year. ${ALL_AT_ONCE}` },
  { id: 'flood10000', name: 'Flood depth: very small chance (extreme)', ...floodDepth('ror3:t10000_maximale_waterdiepte'),
    legend: depthKey('How deep the water could get in extreme floods, with a very small chance.'),
    explain: `How deep the water could get in an extreme flood, for example when a big dyke breaks in a very heavy storm. The chance is very small. ${ALL_AT_ONCE}` },

  { id: 'buildingyear', group: 'surface', name: 'Buildings and their year', kind: 'wms', source: 'kadaster',
    url: `${PDOK}/kadaster/bag/wms/v2_0`, layer: 'pand', opacity: 0.7, minZoom: 17, query: true, infoFormat: 'text/plain',
    fields: ['bouwjaar', 'gebruiksdoel', 'status', 'aantal_verblijfsobjecten'],
    explain: 'The outline of every building in the official register. Tap one to see when it was built and what it is used for. For old buildings the year is often an estimate.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (0.5 m laser)', kind: 'wms', source: 'ahn',
    url: `${PDOK}/rws/ahn/wms/v1_0`, layer: 'dtm_05m', opacity: 0.55, query: true, infoFormat: 'application/json',
    value: { field: 'value_list', unit: 'm', digits: 1, valid: [-30, 400], of: 'Height of the bare ground compared with NAP, about sea level. A minus means below sea level.' },
    none: 'No height here: water, or the ground under a building.',
    explain: 'How high the bare ground is, measured with a laser from the air, without buildings and trees. Dark blue is lowest; much of the west lies below sea level.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },

  { id: 'geology', group: 'underground', name: 'Geology (upper 5 m)', kind: 'wms', source: 'gdn',
    url: 'https://www.gdngeoservices.nl/inspire/geoserver/geomap_as_is/ows', layer: 'GKNederlandGeolVlak', opacity: 0.55,
    query: true, infoFormat: 'text/plain', fields: ['OMSCHRIJVI', 'OUDERDOM'],
    explain: 'What nature left in the upper 5 m of the ground, such as peat, or clay and sand from the sea and rivers. In towns there is often a layer of sand on top, put there by people to build on.' },
  { id: 'soil', group: 'underground', name: 'Soil types (outside town)', kind: 'wms', source: 'bro',
    url: `${PDOK}/tno/bro-bodemkaart/wms/v1_0`, layer: 'soilarea', opacity: 0.5, query: true, infoFormat: 'text/plain',
    fields: ['first_soilname', 'soilcode'], none: 'No soil mapped here: the map leaves out built-up areas and water.',
    explain: 'The kind of soil in the top 1.2 m, such as peat, clay or sand. Towns are blank, because the soil there was not mapped.' },

  { id: 'natura2000', group: 'outdoors', name: 'Protected nature (Natura 2000)', kind: 'wms', source: 'natura2000',
    url: `${PDOK}/rvo/natura2000/wms/v1_0`, layer: 'natura2000', opacity: 0.6, query: true, infoFormat: 'text/plain',
    fields: ['naamN2K', 'beschermin', 'status'],
    explain: 'Nature protected by European law, on land and on water, for its birds or for its plants, animals and landscapes. Most areas can be visited; look at the signs for the rules.' },
];

// ---------- 6. Glossary ----------
// Dutch (and register codes) to English, for the names and values the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  namespace: 'what it is', text: 'name', legalfoundationdate: 'protected since', cicitation: 'read more',
  'nlps-rijksmonumenten': 'national monument', 'nlps-stadsendorpsgezichten': 'protected town or village view', 'nlps-werelderfgoed': 'UNESCO world heritage',
  bouwjaar: 'built in', gebruiksdoel: 'used for', 'aantal verblijfsobjecten': 'homes and other units inside',
  woonfunctie: 'homes', bijeenkomstfunctie: 'meeting place', winkelfunctie: 'shop', kantoorfunctie: 'office', industriefunctie: 'industry',
  onderwijsfunctie: 'education', gezondheidszorgfunctie: 'health care', logiesfunctie: 'place to stay', sportfunctie: 'sport', celfunctie: 'prison', 'overige gebruiksfunctie': 'other',
  'pand in gebruik': 'in use', 'bouw gestart': 'being built', 'bouwvergunning verleend': 'building permit given', 'pand in gebruik (niet ingemeten)': 'in use, not measured yet',
  'sloopvergunning verleend': 'demolition permit given', 'verbouwing pand': 'being rebuilt', 'pand buiten gebruik': 'not in use',
  omschrijvi: 'what it is', ouderdom: 'age', holoceen: 'the time since the last ice age (about the last 11,700 years)', pleistoceen: 'the time of the ice ages',
  'getijdengeulafzettingen, lokaal bedekt door overige getijdenafzettingen': 'sand and clay from an old tidal channel, in places covered by other tidal sand and clay',
  'oudere getijdenafzettingen, op zee deels omgewerkt': 'old sand and clay left by the tides',
  'kustveen op oudere getijden- of komafzettingen': 'peat, on top of old clay and sand from the tides or rivers',
  'getijdenafzettingen op kustveen op oudere getijden- of komafzettingen': 'clay and sand from the tides, on top of peat, on top of older clay and sand',
  'getijdenafzettingen op kustveen op oudere getijdengeul- of stroomgordelafzettingen': 'clay and sand from the tides, on top of peat, on top of sand from an old tidal channel or river',
  'komafzettingen op kustveen op oudere getijden- of komafzettingen': 'river clay, on top of peat, on top of older clay',
  'first soilname': 'soil', soilcode: 'code on the soil map',
  'vlierveengronden op veenmosveen': 'peat soil on moss peat', 'koopveengronden op veenmosveen': 'peat soil with a dark, clayey top, on moss peat',
  'koopveengronden op rietveen of zeggerietveen': 'peat soil with a dark, clayey top, on reed peat',
  'vlierveengronden op (meestal niet-gerijpte) zavel of klei, beginnend ondieper dan 1.2 m': 'peat soil, with soft clay less than 1.2 m deep',
  naamn2k: 'name', beschermin: 'protected for', vr: 'birds', hr: 'plants, animals and landscapes', 'vr+hr': 'birds, and plants, animals and landscapes',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  default: { text: 'PDOK map viewer', url: () => 'https://app.pdok.nl/viewer/' },
  rivm: { text: 'Atlas Leefomgeving', url: () => 'https://www.atlasleefomgeving.nl/kaarten' },
  rce: { text: 'Monumentenregister', url: () => 'https://monumentenregister.cultureelerfgoed.nl/' },
  ipo: { text: 'Risicokaart', url: () => 'https://www.risicokaart.nl/' },
  gdn: { text: 'DINOloket', url: () => 'https://www.dinoloket.nl/ondergrondgegevens' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  nl: {
    'Aerial photo (latest)': 'Luchtfoto (nieuwste)',
    'Road traffic noise': 'Geluid van wegverkeer',
    'Train noise': 'Geluid van treinen',
    'Monuments and protected townscapes': 'Monumenten en beschermde stadsgezichten',
    'Flood depth: medium chance (1 in 100 a year)': 'Waterdiepte bij overstroming: middelgrote kans (1 op 100 per jaar)',
    'Flood depth: small chance (1 in 1,000 a year)': 'Waterdiepte bij overstroming: kleine kans (1 op 1.000 per jaar)',
    'Flood depth: very small chance (extreme)': 'Waterdiepte bij overstroming: zeer kleine kans (extreem)',
    'Buildings and their year': 'Gebouwen en hun bouwjaar',
    'Terrain height (0.5 m laser)': 'Hoogte van het maaiveld (AHN, 0,5 m)',
    'Buildings by height': 'Gebouwen naar hoogte',
    'Geology (upper 5 m)': 'Geologie (bovenste 5 m)',
    'Soil types (outside town)': 'Bodemsoorten (buiten de bebouwde kom)',
    'Protected nature (Natura 2000)': 'Beschermde natuur (Natura 2000)',
  },
};

// Everyday Dutch for the layers in the search box.
export const SEARCH_WORDS = {
  noise: ['geluid', 'geluidsoverlast', 'verkeerslawaai', 'lawaai', 'geluidkaart'],
  railnoise: ['treinlawaai', 'spoorlawaai', 'treingeluid'],
  heritage: ['rijksmonument', 'rijksmonumenten', 'monument', 'beschermd stadsgezicht', 'werelderfgoed', 'erfgoed'],
  flood1000: ['overstroming', 'overstromingen', 'overstromingsrisico', 'dijkdoorbraak', 'waterdiepte'],
  buildingyear: ['bouwjaar', 'pand', 'panden'],
  dtm: ['hoogtekaart', 'ahn', 'maaiveld', 'nap', 'onder zeeniveau'],
  geology: ['geologie', 'ondergrond', 'veen', 'geologische kaart'],
  soil: ['bodemkaart', 'bodemsoort', 'grondsoort'],
  natura2000: ['natuurgebied', 'natura 2000', 'beschermde natuur'],
};
