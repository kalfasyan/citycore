// Switzerland, CH: open map services of the federal offices that cover the whole country, all served by the Federal
// Spatial Data Infrastructure (geo.admin.ch). A city in Switzerland takes all of it with REGIONS = [ch]
// (cities/<id>/city.js); lib/city-parts.js says how a city changes, adds or leaves out something. Written like
// sections 2 to 8 of a city file. Endpoints, layer names, licences and check dates: regions/ch.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city
// (scripts/fetch-buildings.py): until a city has it, it lists the layer in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'ch', name: 'Switzerland', country: 'CH',
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
// "Open use. Must provide the source." is the wording of opendata.swiss, the national open data portal: free for any
// purpose, also commercial, with credit. Read there or at the publisher, 2026-12-25 (regions/ch.md).
const OPEN_BY = 'Open use, credit required (opendata.swiss terms)';
export const SOURCES = {
  ch_noise: {
    title: 'Road and train noise (sonBASE)', publisher: 'Federal Office for the Environment (FOEN / BAFU)',
    licence: OPEN_BY, url: 'https://opendata.swiss/en/dataset/larmbelastung-durch-strassenverkehr-lr_tag', via: 'WMS (live)',
    note: 'Noise worked out by computer for the whole country, with the traffic of 2021. Not legally binding: the canton, and the roads office for motorways, hold the binding figures.',
  },
  ch_water: {
    title: 'Surface runoff and flood overview (Aquaprotect)', publisher: 'Federal Office for the Environment (FOEN / BAFU)',
    licence: OPEN_BY, url: 'https://opendata.swiss/en/dataset/gefahrdungskarte-oberflachenabfluss', via: 'WMS (live)',
    note: 'Two rough overviews made with simple methods, not checked on the ground. The runoff map was made with the insurers (SVV, VKG). The canton’s own hazard maps are more exact.',
  },
  ch_nature: {
    title: 'Federal inventories of protected habitats', publisher: 'Federal Office for the Environment (FOEN / BAFU)',
    licence: OPEN_BY, url: 'https://opendata.swiss/en/dataset/bundesinventar-der-trockenwiesen-und-weiden-von-nationaler-bedeutung-tww', via: 'WMS (live)',
    note: 'Only places of national importance. What a canton or town protects itself is not in it.',
  },
  ch_are: {
    title: 'Building zones of Switzerland (harmonised)', publisher: 'Federal Office for Spatial Development (ARE) and the cantons',
    licence: OPEN_BY, url: 'https://opendata.swiss/en/dataset/bauzonen-schweiz-harmonisiert', via: 'WMS (live)',
    note: 'The zones of every town, put into nine common kinds. State of 1 January 2022: the town or canton has the plan that counts.',
  },
  ch_kgs: {
    title: 'Cultural property of national importance (KGS inventory)', publisher: 'Federal Office for Civil Protection (FOCP / BABS)',
    licence: OPEN_BY, url: 'https://ckan.opendata.swiss/en/dataset/6fd35e97-db62-4e61-bcce-1f7019f85251', via: 'WMS (live)',
    note: 'About 3,400 buildings, collections and archaeological sites. What only a canton protects is not in it.',
  },
  ch_solar: {
    title: 'How well roofs suit solar energy', publisher: 'Swiss Federal Office of Energy (SFOE / BFE)',
    licence: OPEN_BY, url: 'https://opendata.swiss/en/dataset/eignung-von-hausdachern-fur-die-nutzung-von-sonnenenergie', via: 'WMS (live)',
    note: 'Worked out from the shape of each roof and the path of the sun over a year. An estimate, not an offer or a permit.',
  },
  swisstopo: {
    title: 'Aerial photos, terrain and geology', publisher: 'Federal Office of Topography swisstopo',
    licence: 'Free use, credit required (swisstopo OGD terms)', url: 'https://www.swisstopo.admin.ch/ogd-conditions', via: 'WMS and WMTS (live)',
    note: '© swisstopo. The newest aerial photo, the shape of the bare ground, and the geological maps joined into one.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// Fair use is asked, "moderate-level use": https://www.geo.admin.ch/en/general-terms-of-use-fsdi
export const HOSTS = { 'wms.geo.admin.ch': { concurrency: 3, gap: 100, ttl: 24 * 3600e3 } };

// ---------- 3. Map layers ----------
export const BASEMAPS = [
  { id: 'swissimage', name: 'Aerial photo (latest)', source: 'swisstopo', url: 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg', maxNativeZoom: 19 },
];

const WMS = 'https://wms.geo.admin.ch/';
// The JSON answers carry whole outlines; text/plain does not.
const PLAIN = 'text/plain';
const key = (lead, items, note) => ({ lead, items: items.map(([c, label]) => ({ c, label })), ...(note ? { note } : {}) });

// Colours and classes from the publishers' own legends (read from a picture of each), 2026-12-25.
const noiseKey = (lead) => key(lead, [['#2d472a', '40 to 44 dB'], ['#ebe632', '45 to 49 dB'], ['#fcbb57', '50 to 54 dB'], ['#ef6c38', '55 to 59 dB'], ['#e74542', '60 to 64 dB'],
  ['#8c2b3c', '65 to 69 dB'], ['#aa8fbc', '70 to 74 dB'], ['#424b8e', '75 dB or more']], 'White: less than 40 dB. No colour: not worked out there. The limit at night where people live is 50 dB.');
const noise = (layer, of) => ({ kind: 'wms', source: 'ch_noise', url: WMS, layer, opacity: 0.55, query: true, infoFormat: PLAIN,
  none: 'No noise figure for this spot.', value: { field: `${layer}.value_0.name`, unit: 'dB', digits: 0, valid: [0, 130], of } });

const SOLAR = [['#01c4ff', 'low'], ['#feff04', 'medium'], ['#ffab00', 'good'], ['#fe5504', 'very good'], ['#a70001', 'excellent']];
const GEO = 'ch.swisstopo.geologie-geocover';

export const OVERLAYS = [
  { id: 'zones', group: 'rules', name: 'Building zones', kind: 'wms', source: 'ch_are',
    url: WMS, layer: 'ch.are.bauzonen', opacity: 0.55, query: true, infoFormat: PLAIN, fields: ['ch.are.bauzonen.ch_bez_d.name'],
    none: 'Not in a building zone: a street, water, farmland or woodland, for example.',
    legend: key('What building land is mainly meant for, in nine kinds that are the same all over the country.',
      [['#ffa304', 'homes'], ['#cc98ff', 'businesses and industry'], ['#f5a59e', 'homes and businesses mixed'], ['#d7b39b', 'town centre'], ['#8c8c8c', 'public use, such as schools and hospitals'],
        ['#7fff2a', 'little or no building allowed'], ['#fd95ff', 'tourism and leisure'], ['#cbcbcb', 'roads and railways'], ['#e0d4f8', 'other']], 'State of January 2022.'),
    explain: 'What building land is meant for. The exact rules, such as how high you may build, are in the plan of the town or canton.' },
  { id: 'noise', group: 'rules', name: 'Road noise by day', ...noise('ch.bafu.laerm-strassenlaerm_tag', 'Road noise by day (6 am to 10 pm), with the traffic of 2021.'),
    explain: 'How loud road traffic is outside by day. Worked out by computer, not measured.' },
  { id: 'noisenight', group: 'rules', name: 'Road noise at night', ...noise('ch.bafu.laerm-strassenlaerm_nacht', 'Road noise at night (10 pm to 6 am), with the traffic of 2021.'),
    legend: noiseKey('Road noise at night, from 10 pm to 6 am.'),
    explain: 'How loud road traffic is outside at night, when it disturbs sleep. Worked out by computer, not measured.' },
  { id: 'railnoise', group: 'rules', name: 'Train noise at night', ...noise('ch.bafu.laerm-bahnlaerm_nacht', 'Train noise at night (10 pm to 6 am), in 2021.'),
    none: 'No train noise worked out here: usually because no railway is near.',
    explain: 'How loud trains are outside at night. Worked out by computer, not measured.' },
  // Points: the server only finds one within a few pixels of the click, so the box is wide (about 10 m to a pixel).
  { id: 'heritage', group: 'rules', name: 'Heritage of national importance', kind: 'wms', source: 'ch_kgs',
    url: WMS, layer: 'ch.babs.kulturgueter', opacity: 1, query: true, radius: 500, radiusForScale: true, infoFormat: PLAIN, fields: ['Bezeichnung'],
    none: 'None right here. A building can still be protected by the canton.',
    explain: 'Buildings, museum collections and archaeological sites that matter to the whole country, and are to be kept safe in a disaster or war. Tap close to a sign for its name.' },
  { id: 'relief', group: 'surface', name: 'Shape of the ground', kind: 'wms', source: 'swisstopo',
    url: WMS, layer: 'ch.swisstopo.swissalti3d-reliefschattierung', opacity: 0.6, query: false,
    explain: 'The bare ground as if lit from the side, with buildings and trees taken away. Old river banks, cuttings and hills stand out.' },
  { id: 'solar', group: 'surface', name: 'Solar roofs', kind: 'wms', source: 'ch_solar',
    url: WMS, layer: 'ch.bfe.solarenergie-eignung-daecher', opacity: 0.8, minZoom: 15, query: true, infoFormat: PLAIN,
    none: 'No roof at this spot.', classes: { field: 'Eignung', values: Object.fromEntries(SOLAR.map(([, l], i) => [i + 1, `${l[0].toUpperCase()}${l.slice(1)} for solar panels`])) },
    legend: key('How well each side of a roof suits solar panels.', SOLAR),
    explain: 'How much sun each side of a roof gets over a year. Heritage rules or a weak roof can still stand in the way.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  { id: 'drymeadows', group: 'outdoors', name: 'Protected dry meadows', kind: 'wms', source: 'ch_nature',
    url: WMS, layer: 'ch.bafu.bundesinventare-trockenwiesen_trockenweiden', opacity: 0.8, query: true, infoFormat: PLAIN, fields: ['Objektname'],
    explain: 'Dry, sunny grassland of national importance, full of rare flowers and insects. Often a narrow strip, such as a railway bank.' },
  { id: 'amphibians', group: 'outdoors', name: 'Protected ponds for frogs and newts', kind: 'wms', source: 'ch_nature',
    url: WMS, layer: 'ch.bafu.bundesinventare-amphibien', opacity: 0.8, query: true, infoFormat: PLAIN, fields: ['Objektname'],
    explain: 'Ponds of national importance where frogs, toads and newts breed, with the land around that they need.' },
  // Not clickable: the answer holds no depth, and is the same for a river as for a flooded street. The publisher says
  // not to read the map closer than 1:12 500, so it is not drawn finer than zoom 15.
  { id: 'runoff', group: 'water', name: 'Heavy rain: where water runs', kind: 'wms', source: 'ch_water',
    url: WMS, layer: 'ch.bafu.gefaehrdungskarte-oberflaechenabfluss', opacity: 0.65, maxNativeZoom: 15, query: false,
    legend: key('How deep rainwater could flow over the ground in a rare cloudburst, less often than once in 100 years.',
      [['#ffbafb', 'up to 10 cm'], ['#dc76f6', '10 to 25 cm'], ['#8102a9', 'more than 25 cm'], ['#00a7ff', 'rivers and lakes']], 'A rough overview from a computer model. No colour does not mean no risk.'),
    explain: 'Where rainwater that cannot sink in could run or gather in a very heavy storm. Flood walls and passages under roads and railways are not in the model, so do not read it house by house.' },
  // No fields: the answer only says that the spot is inside. JSON, since a plain answer without fields cannot be read.
  { id: 'flood100', group: 'water', name: 'River floods (rough overview)', kind: 'wms', source: 'ch_water',
    url: WMS, layer: 'ch.bafu.aquaprotect_100', opacity: 0.5, query: true, infoFormat: 'application/json',
    none: 'Outside the areas on this rough map. That does not mean no risk: the canton has the exact hazard maps.',
    explain: 'Low land that a river could reach in a flood that comes about once in 100 years, if there were no flood defences. A rough map from 2008: the hazard maps of the canton are the ones to go by.' },
  { id: 'geology', group: 'underground', name: 'Geology (what the ground is made of)', kind: 'wms', source: 'swisstopo',
    url: WMS, layer: GEO, opacity: 0.6, query: true, infoFormat: PLAIN, fields: [`${GEO}.litho_de.name`, `${GEO}.description_de.name`, `${GEO}.chrono_de.name`],
    explain: 'The gravel, clay or rock at the surface, below the garden soil, and when it was left there.' },
];

// ---------- 6. Glossary ----------
// German to English, for the names and values the services answer in.
export const GLOSSARY = {
  bezeichnung: 'name', objektname: 'name',
  'ch.are.bauzonen.ch bez d.name': 'meant for',
  wohnzonen: 'homes', arbeitszonen: 'businesses and industry', mischzonen: 'homes and businesses mixed', zentrumszonen: 'town centre',
  'zonen für öffentliche nutzungen': 'public use', 'eingeschränkte bauzonen': 'little or no building allowed', 'tourismus- und freizeitzonen': 'tourism and leisure',
  'verkehrszonen innerhalb der bauzonen': 'roads and railways', 'weitere bauzonen': 'other',
  [`${GEO}.litho de.name`]: 'made of', [`${GEO}.description de.name`]: 'layer', [`${GEO}.chrono de.name`]: 'age', '-': 'not given',
  'alluvion, undifferenziert': 'sand, gravel and mud left by a river', 'glazifluviatiler schotter': 'gravel left by meltwater from glaciers',
  'löss, lösslehm': 'loess: fine dust blown in during the ice ages, partly weathered to loam', niederterrasse: 'lower river terrace',
  'holozän': 'since the last ice age', 'pleistozän': 'the ice ages', 'spätes pleistozän': 'late in the ice ages',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  default: { text: 'map.geo.admin.ch (federal map viewer)', url: () => 'https://map.geo.admin.ch/' },
  ch_solar: { text: 'sonnendach.ch (your roof and the sun)', url: () => 'https://www.sonnendach.ch/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  de: {
    'Aerial photo (latest)': 'Luftbild (neuestes)', 'Building zones': 'Bauzonen', 'Road noise by day': 'Strassenlärm am Tag', 'Road noise at night': 'Strassenlärm in der Nacht',
    'Train noise at night': 'Bahnlärm in der Nacht', 'Heritage of national importance': 'Kulturgüter von nationaler Bedeutung', 'Shape of the ground': 'Geländerelief',
    'Solar roofs': 'Solardächer', 'Buildings by height': 'Gebäude nach Höhe', 'Protected dry meadows': 'Geschützte Trockenwiesen',
    'Protected ponds for frogs and newts': 'Geschützte Laichgebiete für Amphibien', 'Heavy rain: where water runs': 'Starkregen: wo das Wasser fliesst',
    'River floods (rough overview)': 'Hochwasser an Flüssen (grobe Übersicht)', 'Geology (what the ground is made of)': 'Geologie (woraus der Untergrund besteht)',
  },
  fr: {
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)', 'Building zones': 'Zones à bâtir', 'Road noise by day': 'Bruit routier le jour', 'Road noise at night': 'Bruit routier la nuit',
    'Train noise at night': 'Bruit des trains la nuit', 'Heritage of national importance': 'Biens culturels d’importance nationale', 'Shape of the ground': 'Relief du terrain',
    'Solar roofs': 'Toits solaires', 'Buildings by height': 'Bâtiments par hauteur', 'Protected dry meadows': 'Prairies sèches protégées',
    'Protected ponds for frogs and newts': 'Étangs protégés pour les amphibiens', 'Heavy rain: where water runs': 'Fortes pluies : où l’eau ruisselle',
    'River floods (rough overview)': 'Crues des rivières (aperçu sommaire)', 'Geology (what the ground is made of)': 'Géologie (de quoi le sol est fait)',
  },
  it: {
    'Aerial photo (latest)': 'Foto aerea (la più recente)', 'Building zones': 'Zone edificabili', 'Road noise by day': 'Rumore stradale di giorno', 'Road noise at night': 'Rumore stradale di notte',
    'Train noise at night': 'Rumore dei treni di notte', 'Heritage of national importance': 'Beni culturali d’importanza nazionale', 'Shape of the ground': 'Rilievo del terreno',
    'Solar roofs': 'Tetti solari', 'Buildings by height': 'Edifici per altezza', 'Protected dry meadows': 'Prati secchi protetti',
    'Protected ponds for frogs and newts': 'Stagni protetti per gli anfibi', 'Heavy rain: where water runs': 'Forti piogge: dove scorre l’acqua',
    'River floods (rough overview)': 'Piene dei fiumi (quadro generale)', 'Geology (what the ground is made of)': 'Geologia (di cosa è fatto il suolo)',
  },
};

// Everyday German, French and Italian for the layers in the search box.
export const SEARCH_WORDS = {
  zones: ['bauzone', 'zonenplan', 'zone à bâtir', 'zona edificabile'],
  noise: ['lärm', 'strassenlärm', 'bruit', 'rumore'],
  railnoise: ['bahnlärm', 'zuglärm', 'bruit des trains'],
  heritage: ['kulturgut', 'kulturgüter', 'denkmal', 'patrimoine', 'beni culturali'],
  relief: ['relief', 'gelände'],
  solar: ['solar', 'solardach', 'sonnendach', 'photovoltaik', 'panneaux solaires', 'fotovoltaico'],
  drymeadows: ['trockenwiese', 'prairie sèche'],
  amphibians: ['amphibien', 'frösche', 'grenouilles', 'anfibi'],
  runoff: ['starkregen', 'oberflächenabfluss', 'ruissellement'],
  flood100: ['hochwasser', 'überschwemmung', 'inondation', 'crue', 'alluvione'],
  geology: ['geologie', 'untergrund', 'gestein', 'géologie', 'geologia'],
};
