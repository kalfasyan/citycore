// Brussels, BE: everything that makes the map about Brussels. Made by scripts/new-city.mjs from
// cities/_template/city.js. Fill in the rest step by step with AGENTS.md; check with `npm run check-city -- brussels`.

// ---------- 1. Who and where (required) ----------
export const CITY = {
  id: 'brussels',
  name: 'Brussels',
  aliases: ['bruxelles', 'brussel'],
  country: 'BE',
  region: 'Brussels and Flanders', // where the regional layers apply, for messages (e.g. the region or country)
  center: [50.846, 4.357], zoom: 12, // start view: [lat, lon] and Leaflet zoom
  // The box around the region and its 17 neighbours (their Nominatim bounding boxes: 50.713-50.991 N, 4.139-4.613 E).
  bounds: [[50.71, 4.13], [51, 4.62]],
  // The boundary in OpenStreetMap. `relation` is exact; name + adminLevel is the fallback.
  // The 19 communes of the Brussels-Capital Region (openstreetmap.org/relation/54094, admin_level 4; this
  // takes in Stockel/Stokkel in Woluwe-Saint-Pierre and Uccle/Ukkel). `also`: the Flemish municipalities
  // around it, so the map covers the city as people live in it. Each one shares a border with the region
  // (tested against the boundaries from Nominatim, 2026-12-20), except Wezembeek-Oppem, about 300 m off
  // the border between Kraainem and Tervuren, kept as one of the six municipalities with language
  // facilities. Names and admin_level 8 read from Nominatim (namedetails, extratags), 2026-12-20.
  osmArea: {
    name: 'Région de Bruxelles-Capitale - Brussels Hoofdstedelijk Gewest', adminLevel: 4, relation: 54094,
    also: [
      { name: 'Asse', adminLevel: 8, relation: 225173 },
      { name: 'Beersel', adminLevel: 8, relation: 111613 },
      { name: 'Dilbeek', adminLevel: 8, relation: 225045 },
      { name: 'Drogenbos', adminLevel: 8, relation: 78953 },
      { name: 'Grimbergen', adminLevel: 8, relation: 112011 },
      { name: 'Hoeilaart', adminLevel: 8, relation: 191698 },
      { name: 'Kraainem', adminLevel: 8, relation: 78954 },
      { name: 'Linkebeek', adminLevel: 8, relation: 78808 },
      { name: 'Machelen', adminLevel: 8, relation: 196185 },
      { name: 'Overijse', adminLevel: 8, relation: 191699 },
      { name: 'Sint-Genesius-Rode - Rhode-Saint-Genèse', adminLevel: 8, relation: 78796 },
      { name: 'Sint-Pieters-Leeuw', adminLevel: 8, relation: 199135 },
      { name: 'Tervuren', adminLevel: 8, relation: 207264 },
      { name: 'Vilvoorde', adminLevel: 8, relation: 195697 },
      { name: 'Wemmel', adminLevel: 8, relation: 77186 },
      { name: 'Wezembeek-Oppem', adminLevel: 8, relation: 78958 },
      { name: 'Zaventem', adminLevel: 8, relation: 196184 },
    ],
  },
  timezone: 'Europe/Brussels',
  // Address search (Nominatim): countries comma-separated for a city on a border ('nl,be'), and a box to prefer.
  geocoder: { countrycodes: 'be', viewbox: [4.13, 51, 4.62, 50.71] }, // west, north, east, south
  languages: ['en', 'nl', 'fr'],
  // Places to start from on the welcome card. Coordinates from OpenStreetMap Nominatim, 2026-12-20.
  tryHere: [
    { name: '🏛️ Grand-Place / Grote Markt', lat: 50.84673, lon: 4.35241 },
    { name: '⚛️ Atomium', lat: 50.89492, lon: 4.34138 },
    { name: '🌳 Cinquantenaire Park / Jubelpark', lat: 50.84104, lon: 4.39349 },
    { name: '🛍️ Stockel / Stokkel (Place Dumon)', lat: 50.84017, lon: 4.46488 },
    { name: '🌲 Wolvendael Park, Uccle / Ukkel', lat: 50.79982, lon: 4.3438 },
  ],
  // The layers the welcome card offers: Brussels ones, since the welcome view is the centre.
  welcomeLayers: ['noisebxl', 'pras', 'floodbxl', 'heritagebxl', 'airindex'],
  surprise: '🍟 Looking for the best friterie…',
};

// ---------- 2. Local and regional publishers ----------
// Brussels is its own region, with its own publishers; the 17 municipalities around it are in Flanders
// and use the Flemish ones (the same services as cities/leuven/city.js). Belgian-wide: IRCEL-CELINE.
// Licences read on the publishers' own pages on 2026-12-20 (see DATA.md).
export const SOURCES = {
  bruenvi: {
    title: 'Brussels Environment map services (Bruxelles Environnement / Leefmilieu Brussel)', publisher: 'Brussels Environment (Brussels-Capital Region)',
    licence: 'CC BY (credit "Bruxelles Environnement / Leefmilieu Brussel")',
    url: 'https://environnement.brussels/pro/documentation-et-outils/cartes/des-donnees-cartographiques-accessibles-publiquement-pour-vos-analyses-et-publications',
    via: 'WMS (live)',
    note: 'Noise maps, flood hazard maps, the geological map, the soil condition inventory and the biological value of green spaces in the Brussels-Capital Region. Nothing outside the region.',
  },
  perspective: {
    title: 'Regional Land Use Plan (PRAS / GBP)', publisher: 'perspective.brussels, served by urban.brussels (BruGIS)',
    licence: 'CC BY 4.0', url: 'https://geobru-geonetwork.irisnet.be/geonetwork/srv/api/records/3e95bdeb-3fb1-11f0-a164-00090ffe0001',
    via: 'WMS (live)', note: 'The zoning of the Brussels-Capital Region: what each area may be used for, by law.',
  },
  urban_heritage: {
    title: 'Protected built heritage (legal status)', publisher: 'urban.brussels (Brussels Regional Public Service Urbanism and Heritage)',
    licence: 'CC BY 4.0', url: 'https://geobru-geonetwork.irisnet.be/geonetwork/srv/api/records/1ce535f2-7988-11ef-9100-010101010000',
    via: 'WMS (live)', note: 'Monuments, groups of buildings, landscapes and archaeological sites protected in the Brussels-Capital Region, with the date of the decree and a short history.',
  },
  dv: {
    title: 'Digital Flanders map services (Digitaal Vlaanderen)', publisher: 'Digital Flanders agency (Flemish government)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)',
    url: 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/geografische-webdiensten',
    via: 'WMS / WMTS (live)',
    note: 'Aerial photos and the 1 m terrain height model. Both also cover the Brussels-Capital Region.',
  },
  dhmv: {
    title: 'Digital Elevation Model Flanders II, terrain model 1 m (DHMV II DTM)', publisher: 'Digital Flanders agency (Flemish government)',
    licence: 'Free reuse with attribution (Modellicentie Gratis Hergebruik)',
    url: 'https://www.vlaanderen.be/datavindplaats/catalogus/digitaal-hoogtemodel-vlaanderen-ii-dtm-raster-1-m',
    via: 'WMS GetFeatureInfo (live, only when you ask for the climb of one of My routes)',
    note: 'The height of the bare ground, from airborne LiDAR flown in 2013-2015. Covers Flanders and Brussels.',
  },
  irceline: {
    title: 'Air quality maps (RIO-IFDM)', publisher: 'IRCEL-CELINE (Belgian Interregional Environment Agency)',
    licence: 'CC BY 4.0', url: 'https://github.com/irceline/open_data',
    via: 'WMS (live, hourly)', note: 'Hourly air quality across Belgium at street-block detail, from the three regions\' measuring stations and the RIO-IFDM model.',
  },
  vmm: {
    title: 'Waterinfo.be flood maps', publisher: 'Flanders Environment Agency (VMM)',
    licence: 'Free reuse with attribution', url: 'https://www.waterinfo.be/',
    via: 'WMS (live)', note: 'Flood-prone areas in Flanders, from rivers and from heavy rain (the maps used for the "water test" in building permits).',
  },
  omgeving: {
    title: 'Mercator public map services', publisher: 'Flemish Department of Environment and Spatial Development',
    licence: 'Free reuse with attribution', url: 'https://www.mercator.vlaanderen.be/',
    via: 'WMS (live)', note: 'Zoning in Flanders (the 1970s regional plan and the newer BPA and RUP plans) and the Flemish road noise map.',
  },
  erfgoed: {
    title: 'Flemish heritage map services', publisher: 'Flemish Heritage Agency (Onroerend Erfgoed)',
    licence: 'Free reuse with attribution', url: 'https://www.onroerenderfgoed.be/',
    via: 'WMS via Mercator (live)', note: 'Protected monuments in Flanders.',
  },
  anb: {
    title: 'Public forests', publisher: 'Agency for Nature and Forests (ANB)',
    licence: 'Free reuse with attribution', url: 'https://www.natuurenbos.be/',
    via: 'WMS via Mercator (live)', note: 'Woods and nature areas the Flemish government owns or manages, such as the Flemish part of the Sonian Forest.',
  },
  dov: {
    title: 'Flemish subsurface database (DOV)', publisher: 'Flemish government (DOV partners)',
    licence: 'Free reuse with attribution', url: 'https://www.dov.vlaanderen.be/',
    via: 'WMS (live)', note: 'The soil map of Flanders.',
  },
  irail: {
    title: 'iRail train times', publisher: 'iRail (open-source API on NMBS/SNCB open data)', licence: 'NMBS/SNCB open data, via iRail',
    url: 'https://docs.irail.be/', via: 'Liveboard API (live, keyless, max 3 requests a second)',
    note: 'Departures of Belgian trains with live delays and platforms.',
  },
};

// ---------- 3. Map layers ----------
const VL = 'https://geo.api.vlaanderen.be';
const wmts = (svc, layer, fmt = 'image/png') =>
  `${VL}/${svc}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=&FORMAT=${fmt}` +
  `&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;

// The Flemish aerial photo also covers Brussels (a zoom-17 tile over the Grand-Place answered a
// 181 kB photo, 2026-12-20).
export const BASEMAPS = [
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'dv', url: wmts('OMWRGBMRVL', 'omwrgbmrvl'), maxNativeZoom: 21 },
];

// Same rule as Leuven: the terrain model is asked up to 120 times for the climb of one route.
export const HOSTS = {
  'geo.api.vlaanderen.be': { concurrency: 4, gap: 40, ttl: 24 * 3600e3 },
};

// Brussels Environment: one QGIS Server per theme, at ows.environnement.brussels/<theme> (endpoints
// from the Geobru catalogue). urban.brussels: one GeoServer for PRAS and heritage. Every layer below
// was checked on 2026-12-20 from https://citycore.dev in a browser: GetCapabilities (name, EPSG:3857,
// queryable), GetFeatureInfo as application/json at a spot that has data, and CORS (the browser read
// the answers; a control request to a site without CORS was blocked). See DATA.md.
const BE = 'https://ows.environnement.brussels';
const URBAN = 'https://gis.urban.brussels/geoserver/ows';
const beKey = (svc, layer, lead, note) => ({
  lead, note,
  image: `${BE}/${svc}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=${layer}&FORMAT=image/png&STYLE=&SLD_VERSION=1.1.0`,
  imageAlt: 'The colour classes, from Brussels Environment',
});
const urbanKey = (layer, lead, note) => ({
  lead, note,
  image: `${URBAN}?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image%2Fpng&width=20&height=20&layer=${encodeURIComponent(layer)}`,
  imageAlt: 'The colour classes, from urban.brussels',
});

// The Flemish services, for the municipalities around the region (as in cities/leuven/city.js).
const MERCATOR = 'https://www.mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms';
const DOV = 'https://www.dov.vlaanderen.be/geoserver/wms';
const WATERINFO = 'https://inspirepub.waterinfo.be/arcgis/services/informatieplicht';
const FLOOD_CLASSES = {
  field: 'gridcode',
  values: { 0: 'No flooding modelled', 1: 'Small chance of flooding under climate change', 2: 'Small chance of flooding', 3: 'Medium chance of flooding' },
};
const IRCEL = 'https://geo.irceline.be/rioifdm/wms';
const ircelKey = (layer, lead) => ({
  lead,
  image: `https://geo.irceline.be/rioifdm/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image%2Fpng&width=20&height=20&layer=${layer}`,
  imageAlt: 'The colour classes, from the publisher',
  note: 'The latest hour IRCEL-CELINE has published, usually one to two hours old. A model map, not a sensor on your street.',
});
const FLANDERS = 'Only covers the Flemish municipalities around Brussels: inside the Brussels-Capital Region this card stays empty.';
const BRUSSELS = 'Only covers the 19 communes of the Brussels-Capital Region: in the municipalities around it this card stays empty.';

export const OVERLAYS = [
  // ---- Air, all of Belgium (IRCEL-CELINE). Checked in Brussels 2026-12-20: BelAQI 2 at the Grand-Place.
  { id: 'airindex', group: 'sky', air: true, name: 'Air quality map (index, hourly)', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'belaqi', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', digits: 0, of: 'On the Belgian index from 1 (excellent) to 10 (horrible), for the last hour.' },
    legend: ircelKey('belaqi', 'The Belgian air quality index (BelAQI) for the last hour, from 1 (excellent) to 10 (horrible).'),
    explain: 'How clean the air is, hour by hour, street block by street block: the Belgian air quality index combining fine dust, nitrogen dioxide and ozone.' },
  { id: 'no2', group: 'sky', name: 'Exhaust gas (NO₂) map, hourly', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'no2_hmean', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', unit: 'µg/m³', of: 'Nitrogen dioxide, average of the last hour.' },
    legend: ircelKey('no2_hmean', 'Nitrogen dioxide in the last hour, in µg/m³. It comes mostly from traffic, so busy roads stand out.'),
    explain: 'Nitrogen dioxide from exhaust, hour by hour. Highest along busy roads and at rush hour.' },
  { id: 'pm25', group: 'sky', name: 'Fine dust (PM2.5) map, hourly', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'pm25_hmean', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', unit: 'µg/m³', of: 'Fine dust (PM2.5), average of the last hour.' },
    legend: ircelKey('pm25_hmean', 'Fine dust (PM2.5) in the last hour, in µg/m³. From traffic, wood stoves, industry and farming, and blown in from far away.'),
    explain: 'The smallest dust, which reaches deep into the lungs, hour by hour.' },
  { id: 'soot', group: 'sky', name: 'Soot (black carbon) map, hourly', kind: 'wms', source: 'irceline', url: IRCEL, layer: 'bc_hmean', opacity: 0.6, query: true, infoFormat: 'application/json', value: { field: 'GRAY_INDEX', unit: 'µg/m³', digits: 2, of: 'Black carbon (soot), average of the last hour.' },
    legend: ircelKey('bc_hmean', 'Black carbon (soot) in the last hour, in µg/m³: the part of fine dust that comes from burning, mostly diesel engines and wood stoves.'),
    explain: 'Soot from engines and stoves, hour by hour. It shows the street-to-street differences best.' },

  // ---- Surface. The Flemish terrain model covers Brussels too: 21.7 m at the Grand-Place, 49.8 m at Kraainem town hall (2026-12-20).
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'dv',
    url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', opacity: 0.55, query: true, infoFormat: ['text/plain', 'text/html'],
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane (2013–2015). The Senne valley through the centre is low; Uccle, Forest and the Sonian Forest sit much higher.' },

  // ---- Water
  { id: 'floodbxl', group: 'water', name: 'Flood hazard (Brussels)', kind: 'wms', source: 'bruenvi',
    url: `${BE}/water`, layer: 'flood_hazardmap_combined_2025', opacity: 0.6, query: true, infoFormat: 'application/json',
    // Codes read from the layer itself (WFS, 2026-12-20): 1 T1000, 2 T100, 3 T25, as its legende_nl says.
    classes: { field: 'code_alea', values: { 1: 'Small chance: a flood about once every 1,000 years', 2: 'Medium chance: a flood about once every 100 years', 3: 'High chance: a flood about once every 25 years' } },
    legend: beKey('water', 'flood_hazardmap_combined_2025', 'How likely the land is to flood, from overflowing rivers and streams and from heavy rain together (2025 map).', BRUSSELS),
    explain: `Where water can flood the land, from rivers and from heavy rain, and how often (2025 hazard map). ${BRUSSELS}` },
  { id: 'floodrainbxl', group: 'water', name: 'Rain flooding depth, once in 100 years (Brussels)', kind: 'wms', source: 'bruenvi',
    url: `${BE}/water`, layer: 'flood_hazardmap_pluvial_t100_depth', opacity: 0.6, query: true, infoFormat: 'application/json',
    value: { field: 'depth_cm', unit: 'cm of water', digits: 0, of: 'How deep the water could stand here in a heavy downpour that comes about once every 100 years (a model).' },
    legend: beKey('water', 'flood_hazardmap_pluvial_t100_depth', 'How deep rainwater could stand in a downpour that comes about once every 100 years.', BRUSSELS),
    explain: `How deep water from a very heavy downpour could stand in the street, away from rivers (2025 model). ${BRUSSELS}` },
  { id: 'flood', group: 'water', name: 'Flood-prone areas, rivers (Flanders)', kind: 'wms', source: 'vmm',
    url: `${WATERINFO}/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer`, layer: '0', opacity: 0.6, query: true,
    minZoom: 15, infoFormat: 'text/html', classes: FLOOD_CLASSES,
    explain: `Where rivers and streams can flood the land (the map used for the "water test" in building permits). ${FLANDERS}` },
  { id: 'floodrain', group: 'water', name: 'Flood-prone areas, heavy rain (Flanders)', kind: 'wms', source: 'vmm',
    url: `${WATERINFO}/overstromingsgevoelige_gebieden_pluviaal/MapServer/WMSServer`, layer: '0', opacity: 0.6, query: true,
    minZoom: 15, infoFormat: 'text/html', classes: FLOOD_CLASSES,
    explain: `Where heavy rain itself can flood streets and fields, away from rivers. ${FLANDERS}` },

  // ---- Underground
  { id: 'geologybxl', group: 'underground', name: 'Geological map (Brussels)', kind: 'wms', source: 'bruenvi',
    url: `${BE}/geology`, layer: 'stratigraphy_map', opacity: 0.55, query: true, infoFormat: 'application/json',
    fields: ['form_fr', 'etage_fr', 'age_fr', 'descrfr'],
    legend: beKey('geology', 'stratigraphy_map', 'Which layer of sand or clay lies first under the soil, named after the place it was first described.', BRUSSELS),
    explain: `The rock layer just under the soil: mostly sands and clays laid down by the sea 35 to 56 million years ago. ${BRUSSELS}` },
  { id: 'soilstate', group: 'underground', name: 'Soil pollution inventory (Brussels)', kind: 'wms', source: 'bruenvi',
    url: `${BE}/soil`, layer: 'soil_condition_inventory', opacity: 0.6, query: true, infoFormat: 'application/json',
    // Categories from the layer's own legend (GetLegendGraphic as JSON, 2026-12-20). Values such as "0+3" combine two categories.
    classes: { field: 'cat', values: { 0: 'Category 0: possibly polluted (a risky activity took place here)', 1: 'Category 1: not polluted', 2: 'Category 2: slightly polluted, no risk', 3: 'Category 3: polluted, no risk', 4: 'Category 4: polluted, being studied or cleaned up' } },
    fields: ['cat'],
    legend: beKey('soil', 'soil_condition_inventory', 'Plots in the official inventory of the state of the soil. Plots that are not coloured are not in the inventory.', 'The inventory is the legal register used when a plot is sold or built on. ' + BRUSSELS),
    explain: `Whether this plot is in the official soil inventory, and what is known about pollution there. ${BRUSSELS}` },
  { id: 'soil', group: 'underground', name: 'Soil map (Flanders)', kind: 'wms', source: 'dov',
    url: DOV, layer: 'bodemkaart:bodemtypes', opacity: 0.55, query: true, fields: ['Gegeneraliseerde_legende', 'Textuurklasse', 'Drainageklasse', 'Bodemtype'],
    explain: `The Belgian soil map: what the soil is made of (sand, loam, clay) and how wet it usually is. ${FLANDERS}` },

  // ---- Outdoors
  { id: 'biovalue', group: 'outdoors', name: 'Nature value of green spaces (Brussels)', kind: 'wms', source: 'bruenvi',
    url: `${BE}/green`, layer: 'map_bio_value_2020', opacity: 0.55, query: true, infoFormat: 'application/json',
    // A to E as Brussels Environment names them on its page about this map (read 2026-12-20).
    fields: ['score'],
    legend: beKey('green', 'map_bio_value_2020', 'How valuable each block\'s green space is for plants and animals, from A (very high) to E (limited), mapped in 2019–2020.', BRUSSELS),
    explain: `How valuable the green here is for wildlife: A very high (like the Sonian Forest), B high, C important, D significant, E limited (small closed gardens and squares). ${BRUSSELS}` },
  { id: 'forests', group: 'outdoors', name: 'Public forests and nature reserves (Flanders)', kind: 'wms', source: 'anb',
    url: MERCATOR, layer: 'am:am_patdat', opacity: 0.5, query: true, fields: ['domeinnaam', 'regio', 'rechtenanb'],
    explain: `Woods and nature areas owned or run by the Flemish nature agency (ANB), such as the Flemish part of the Sonian Forest. ${FLANDERS}` },

  // ---- Rules
  { id: 'pras', group: 'rules', name: 'Zoning: land-use plan PRAS (Brussels)', kind: 'wms', source: 'perspective',
    url: URBAN, layer: 'PERSPECTIVE:A10_AF_AFFECT', opacity: 0.55, query: true, infoFormat: 'application/json', fields: ['NAME_FR'],
    legend: urbanKey('PERSPECTIVE:A10_AF_AFFECT', 'What the Regional Land Use Plan (PRAS in French, GBP in Dutch) allows each area to be used for.', 'Streets and squares have no zone. ' + BRUSSELS),
    explain: `What the regional land-use plan (PRAS/GBP) says this area may be used for. A local plan (PPAS/BBP) can add rules. Not legally binding: for certainty, ask the commune's planning department. ${BRUSSELS}` },
  { id: 'noisebxl', group: 'rules', name: 'Noise from all traffic (Brussels)', kind: 'wms', source: 'bruenvi',
    url: `${BE}/noise`, layer: 'noise_multi_lden_21', opacity: 0.55, query: true, infoFormat: 'application/json',
    // DN classes from the layer's own legend (GetLegendGraphic as JSON, 2026-12-20); a click near Rue de la Loi answered DN 8 (db_lo 75).
    classes: { field: 'DN', values: { 1: 'Under 45 dB: quiet', 2: '45–50 dB', 3: '50–55 dB', 4: '55–60 dB: noticeable', 5: '60–65 dB: loud', 6: '65–70 dB: very loud', 7: '70–75 dB: next to a main road', 8: '75 dB or more: right beside heavy traffic' } },
    legend: beKey('noise', 'noise_multi_lden_21', 'Average noise from road, rail and air traffic together, over a whole day, with evening and night noise counted extra (2021).', BRUSSELS),
    explain: `Road, rail and aircraft noise together, averaged over day, evening and night (2021 strategic noise map). The World Health Organization advises keeping road noise under 53 dB on this measure. ${BRUSSELS}` },
  { id: 'heritagebxl', group: 'rules', name: 'Protected heritage (Brussels)', kind: 'wms', source: 'urban_heritage',
    url: URBAN, layer: 'URBAN_DCH_IBH:Classified_or_protected_built_heritage', opacity: 0.8, query: true, radius: 25, infoFormat: 'application/json',
    fields: ['BENAMING_FR', 'BESCHERMD_ALS_FR', 'TYPE_VRIJWARING_FR', 'DATUM_AG2', 'STRAAT_FR'],
    legend: urbanKey('URBAN_DCH_IBH:Classified_or_protected_built_heritage', 'Monuments, groups of buildings, landscapes and archaeological sites protected by law.', 'Owners need a heritage permit before changing them. ' + BRUSSELS),
    explain: `Buildings and sites protected by law because of their history or beauty: listed (classement) or on the safeguarding list (sauvegarde). ${BRUSSELS}` },
  { id: 'zoning', group: 'rules', name: 'Zoning: 1970s regional plan (Flanders)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, layer: 'lu:lu_gwp_gv', opacity: 0.55, query: true, fields: ['svnaam', 'fasedatum'], supersededBy: 'plans',
    explain: `The Flemish regional land-use plan from the 1970s (the "gewestplan"). In many places a newer plan (a BPA or a RUP) replaces it. Not legally binding: for certainty, ask the municipality's planning department. ${FLANDERS}` },
  { id: 'plans', group: 'rules', name: 'Newer zoning plans, BPA and RUP (Flanders)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, layer: 'lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv', opacity: 0.55, query: true,
    plan: {
      name: 'naam', kind: 'dossiertype', phase: 'fase', article: 'svnr', id: 'algplanid', rule: 'svid',
      kinds: { gewrup: 'regional RUP (Flemish government)', prorup: 'provincial RUP', provrup: 'provincial RUP', gemrup: 'municipal RUP', bpa: 'special plan (BPA)', apa: 'general plan (APA)' },
      phases: {
        ST: ['being drafted: started, not in force', 'draft'], PV: ['being drafted: plenary meeting, not in force', 'draft'],
        SP: ['being drafted: scoping, not in force', 'draft'], VV: ['draft: provisionally adopted, not in force yet', 'draft'],
        DV: ['definitively adopted', 'adopted'], BG: ['approved', 'approved'], NA: ['approved (after-track: publication and appeals)', 'approved'],
      },
    },
    explain: `Where a newer plan replaces the 1970s gewestplan: special plans (BPA) and regional, provincial and municipal spatial implementation plans (RUP). Drafts are listed last and marked ✏️, and are not in force. ${FLANDERS}` },
  { id: 'noise', group: 'rules', name: 'Road traffic noise (Flanders)', kind: 'wms', source: 'omgeving',
    url: MERCATOR, layer: 'hh:hh_weg_aan_lden_2021_c', opacity: 0.55, query: true, fields: ['categorie'],
    explain: `Average road noise over day, evening and night, in decibels (2021 strategic noise map). ${FLANDERS}` },
  { id: 'heritage', group: 'rules', name: 'Protected monuments (Flanders)', kind: 'wms', source: 'erfgoed',
    url: MERCATOR, layer: 'ps:ps_bes_monument', opacity: 0.8, query: true, radius: 25, fields: ['naam', 'type_naam', 'locatie', 'geld_start'],
    explain: `Buildings and sites protected as heritage in Flanders. ${FLANDERS}` },
];

// ---------- 4. Local additions to the everyday places (optional) ----------
// add:   kinds only this city has, kept by hand: { after, id, name, icon, color, source, points: [{ name, lat, lon, tags }] }
// patch: local notes and links on global kinds: { pharmacy: { note, link: { text, href } } }
export const PLACE_EXTRAS = {
  add: [],
  patch: {
    defibrillator: { note: 'In an emergency call 112 first.' },
  },
};

// Point maps your city publishes itself (optional), saved next to the site every week by
// scripts/fetch-feeds.mjs: { id, kind: 'kml', url, file: 'cities/<id>/feeds/<name>.js' }. Import
// the saved file here and give a kind `points` and a `source` (see cities/leuven/city.js, EV charging).
// Before the first run, create the file as `export default { fetched: '', url: '', placemarks: [] };`.
// An area map (zones drawn as shapes) uses kind: 'kml-areas', starts as `{ fetched: '', url: '', areas: [] }`,
// and feeds an overlay of kind 'areas' (see cities/leuven/city.js, parking zones).
export const FEEDS = [];

// ---------- 4b. Public transport (optional) ----------
// Next departures from the stops near a spot. Providers are tried in order (js/transit.js):
// 'transitous' works in every country Transitous covers (check yours at transitous.org/sources),
// 'irail' is Belgian trains. [] hides the card. radius in metres.
// Transitous carries STIB (Brussels metro, trams and buses; timetables), De Lijn, TEC and NMBS/SNCB
// (transitous.org/sources, read 2026-12-20). iRail gives NMBS trains with live delays and platforms.
export const TRANSIT = { providers: ['transitous', 'irail'], trains: ['irail', 'transitous'], radius: 400 };

// ---------- 5. Home prices (optional) ----------
// null hides the Home stratum. To show prices, the country needs a provider in js/housing.js
// (today: statbel for BE). Then, as in cities/leuven/city.js:
// { provider, prices: 'data/housing/<id>.json', areas: 'data/housing/<id>-areas.geojson',
//   types: { <id>: { short, name, icon, url } }, colors: [cheap, dear], outside: 'text',
//   compare: [{ label, area }], mergedAreas: { <area>: 'places that share its figure' },
//   rent: { source, links, text: [paragraphs], explain } or null, safety: (same) or null,
//   <provider>: { the provider's settings for this city, read by its script } }
export const HOUSING = null;
// When homes were built, per neighbourhood (Belgium only, from the land register): { file }, saved by
// scripts/fetch-building-age.mjs. See cities/leuven/city.js. null for every other country.
export const BUILDING_AGE = null;
// ✏️ optional: the country's own LiDAR terrain model (bare ground, a DTM) for the climb of My routes,
// when it answers WMS GetFeatureInfo with one value per point:
//   { kind: 'wms-point', url, layer, source: '<id in SOURCES>', service: 'who gets the points', bounds: [[s, w], [n, e]] }
// Check one point live and add its answer to test/route-heights.test.js. See cities/leuven/city.js.
// null: the climb uses FOSSGIS Valhalla's worldwide model (cells of about 30 m, reads high near
// buildings and trees).
// The Flemish LiDAR terrain model also covers Brussels: checked 2026-12-20, the Grand-Place answers
// "@DHMVII_DTM_1m Stretched value;Pixel Value; 21.650000;21.650000;" and Kraainem town hall 49.8 m.
export const ROUTE_HEIGHTS = {
  kind: 'wms-point', url: `${VL}/DHMV/wms`, layer: 'DHMVII_DTM_1m', source: 'dhmv', service: 'Digitaal Vlaanderen',
  bounds: [[50.64, 2.52], [51.51, 5.94]],
};

// ---------- 6. Glossary (optional) ----------
// Translates words that your region's map services answer in the local language:
// { 'woongebied': 'residential area' }. Keys are lowercase.
export const GLOSSARY = {
  // Field names the Brussels services answer with
  'name fr': 'zone', 'form fr': 'rock layer (formation)', 'etage fr': 'stage', 'age fr': 'age', descrfr: 'description',
  'benaming fr': 'name', 'beschermd als fr': 'protected as', 'type vrijwaring fr': 'protection', 'datum ag2': 'decree date', 'straat fr': 'street',
  cat: 'category', score: 'nature value (A very high to E limited)',
  // PRAS zones (NAME_FR, all 21 found in the layer on 2026-12-20)
  'domaine royal': 'royal estate', eau: 'water', 'zones administratives': 'administrative areas (mainly offices)', 'zones agricoles': 'farmland',
  "zones d'activités portuaires et de transports": 'port and transport areas', "zones d'entreprises en milieu urbain": 'business areas in an urban setting',
  "zones d'habitation": 'housing areas', "zones d'habitation à prédominance résidentielle": 'mainly residential housing areas',
  "zones d'industries urbaines": 'urban industry areas', "zones d'intérêt régional": 'areas of regional interest',
  "zones d'équipement d'intérêt collectif ou de service public": 'public facilities and services (schools, hospitals, …)',
  'zones de chemin de fer': 'railway land', 'zones de cimetières': 'cemeteries', 'zones de forte mixité': 'strongly mixed areas (homes, offices, businesses)',
  'zones de parcs': 'parks', 'zones de réserves foncières': 'land kept in reserve', 'zones de sports ou de loisirs de plein air': 'outdoor sports and leisure',
  'zones forestières': 'forest', 'zones mixtes': 'mixed areas (homes and businesses)', 'zones verte de haute valeur biologique': 'green areas of high biological value',
  'zones vertes': 'green areas',
  // Heritage (BESCHERMD_ALS_FR, TYPE_VRIJWARING_FR as found in the layer on 2026-12-20)
  monument: 'monument', site: 'landscape or site', ensemble: 'group of buildings', 'site archéologique': 'archaeological site',
  'monument + site': 'monument and its surroundings', 'ensemble + monument': 'group of buildings and monument', 'ensemble + site': 'group of buildings and landscape',
  'classement ag2': 'listed', 'sauvegarde ag2': 'on the safeguarding list',
  // Soil inventory: combined categories (the layer's legend calls all four "possibly polluted")
  '0+1': 'possibly polluted', '0+2': 'possibly polluted', '0+3': 'possibly polluted', '0+4': 'possibly polluted',
  // Flemish layers (as in cities/leuven/city.js)
  'gegeneraliseerde legende': 'soil', textuurklasse: 'made of', drainageklasse: 'how wet', bodemtype: 'soil code',
  domeinnaam: 'name of the wood', rechtenanb: 'how the agency holds it', eigendom: 'owned by the Flemish government',
  naam: 'name', regio: 'region', woongebied: 'residential area', industriegebied: 'industrial area', agrarisch: 'agricultural',
  'agrarisch gebied': 'agricultural area', natuurgebied: 'nature area', bosgebied: 'forest area', parkgebied: 'park area',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  default: { text: 'BruGIS (Brussels planning map)', url: () => 'https://gis.urban.brussels/brugis/' },
  perspective: { text: 'BruGIS', url: () => 'https://gis.urban.brussels/brugis/' },
  urban_heritage: { text: 'BruGIS', url: () => 'https://gis.urban.brussels/brugis/' },
  bruenvi: { text: 'Brussels Environment atlas', url: () => 'https://environnement.brussels/citoyen/documentation-et-outils/cartes/atlas-de-letat-de-lenvironnement-bruxelles' },
  dov: { text: 'DOV viewer', url: (lat, lon) => `https://www.dov.vlaanderen.be/portaal/?module=verkenner&pos=${lat},${lon}` },
};

// ---------- 8. Translating the names on the map (optional) ----------
// If CITY.languages offers more than English, translate the names your layers, base maps and place
// kinds use, so visitors switching language do not see an English map. Keyed by the exact English
// name; anything left out falls back to English. check-city lists the names still missing.
// See cities/leuven/city.js for a worked example.
// The city's own names first, then the global names (layers, place kinds) as cities/leuven/city.js translates them.
// The city's own names first, then the global names (layers, place kinds) as cities/leuven/city.js translates them.
export const TRANSLATIONS = {
  nl: {
    'Aerial photo (latest)': 'Luchtfoto (meest recente)',
    'Air quality map (index, hourly)': 'Kaart luchtkwaliteit (index, per uur)',
    'Exhaust gas (NO₂) map, hourly': 'Kaart uitlaatgas (NO₂), per uur',
    'Fine dust (PM2.5) map, hourly': 'Kaart fijn stof (PM2,5), per uur',
    'Soot (black carbon) map, hourly': 'Kaart roet (black carbon), per uur',
    'Terrain height (1 m LiDAR)': 'Hoogte van het terrein (1 m LiDAR)',
    'Flood hazard (Brussels)': 'Overstromingsgevaar (Brussel)',
    'Rain flooding depth, once in 100 years (Brussels)': 'Waterdiepte bij hevige regen, eens in 100 jaar (Brussel)',
    'Flood-prone areas, rivers (Flanders)': 'Overstromingsgevoelige gebieden, rivieren (Vlaanderen)',
    'Flood-prone areas, heavy rain (Flanders)': 'Overstromingsgevoelige gebieden, hevige regen (Vlaanderen)',
    'Geological map (Brussels)': 'Geologische kaart (Brussel)',
    'Soil pollution inventory (Brussels)': 'Inventaris van de bodemtoestand (Brussel)',
    'Soil map (Flanders)': 'Bodemkaart (Vlaanderen)',
    'Nature value of green spaces (Brussels)': 'Biologische waardering van groene ruimten (Brussel)',
    'Public forests and nature reserves (Flanders)': 'Publieke bossen en natuurgebieden (Vlaanderen)',
    'Zoning: land-use plan PRAS (Brussels)': 'Bestemming: Gewestelijk Bestemmingsplan GBP (Brussel)',
    'Noise from all traffic (Brussels)': 'Geluid van alle verkeer (Brussel)',
    'Protected heritage (Brussels)': 'Beschermd erfgoed (Brussel)',
    'Zoning: 1970s regional plan (Flanders)': 'Bestemming: gewestplan uit de jaren 1970 (Vlaanderen)',
    'Newer zoning plans, BPA and RUP (Flanders)': 'Recentere bestemmingsplannen, BPA en RUP (Vlaanderen)',
    'Road traffic noise (Flanders)': 'Geluid van het wegverkeer (Vlaanderen)',
    'Protected monuments (Flanders)': 'Beschermde monumenten (Vlaanderen)',
    'Buses and trains, moving': 'Bussen en treinen, rijdend',
    'Rain radar (last 2 hours)': 'Regenradar (laatste 2 uur)',
    'Latest satellite image': 'Nieuwste satellietbeeld',
    'Dog parks': 'Hondenweides',
    'Playgrounds': 'Speeltuinen',
    'Parks': 'Parken',
    'Drinking fountains': 'Drinkwaterfonteintjes',
    'Public toilets': 'Openbare toiletten',
    'Litter bins': 'Vuilbakken',
    'Glass bottle banks': 'Glascontainers',
    'Clothes and shoe containers': 'Kleding- en schoenencontainers',
    'All recycling points': 'Alle recyclagepunten',
    'Benches': 'Banken',
    'Picnic tables': 'Picknicktafels',
    'Outdoor fitness': 'Buitenfitness',
    'Viewpoints': 'Uitzichtpunten',
    'Bike repair stations': 'Fietsherstelstations',
    'Bike parking': 'Fietsenstallingen',
    'EV charging points': 'Laadpunten voor elektrische auto\'s',
    'Shared cars': 'Deelauto\'s',
    'Bus stops': 'Bushaltes',
    'Train stations': 'Treinstations',
    'Metro stations': 'Metrostations',
    'Libraries': 'Bibliotheken',
    'Free book and give-away boxes': 'Boeken- en weggeefkastjes',
    'Second-hand shops and repair cafés': 'Kringwinkels en repaircafés',
    'Neighbourhood and community centres': 'Buurt- en gemeenschapscentra',
    'Pharmacies': 'Apotheken',
    'Supermarkets': 'Supermarkten',
    'Hospitals': 'Ziekenhuizen',
    'Schools': 'Scholen',
    'Nurseries and childcare': 'Kinderopvang (kinderdagverblijven)',
    'Sports centres, pools and pitches': 'Sportcentra, zwembaden en sportvelden',
    'Post offices and parcel points': 'Postkantoren en pakketautomaten',
    'Town hall and service centres': 'Stadhuis en dienstencentra',
    'Police stations': 'Politieposten',
    'Fire stations': 'Brandweerposten',
    'Defibrillators (AED)': 'Defibrillatoren (AED)',
    'Signposted walks': 'Gemarkeerde wandelroutes',
    'Signposted cycle routes': 'Gemarkeerde fietsroutes',
    'Mountain bike trails': 'Mountainbikeroutes',
    'Cycle junction network': 'Fietsknooppuntennetwerk',
    'Walking junction network': 'Wandelknooppuntennetwerk',
  },
  fr: {
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    'Air quality map (index, hourly)': 'Carte de la qualité de l\'air (indice, par heure)',
    'Exhaust gas (NO₂) map, hourly': 'Carte des gaz d\'échappement (NO₂), par heure',
    'Fine dust (PM2.5) map, hourly': 'Carte des particules fines (PM2,5), par heure',
    'Soot (black carbon) map, hourly': 'Carte de la suie (black carbon), par heure',
    'Terrain height (1 m LiDAR)': 'Altitude du terrain (LiDAR 1 m)',
    'Flood hazard (Brussels)': 'Aléa d\'inondation (Bruxelles)',
    'Rain flooding depth, once in 100 years (Brussels)': 'Hauteur d\'eau en cas de forte pluie, une fois en 100 ans (Bruxelles)',
    'Flood-prone areas, rivers (Flanders)': 'Zones inondables, cours d\'eau (Flandre)',
    'Flood-prone areas, heavy rain (Flanders)': 'Zones inondables, fortes pluies (Flandre)',
    'Geological map (Brussels)': 'Carte géologique (Bruxelles)',
    'Soil pollution inventory (Brussels)': 'Inventaire de l\'état du sol (Bruxelles)',
    'Soil map (Flanders)': 'Carte des sols (Flandre)',
    'Nature value of green spaces (Brussels)': 'Valeur biologique des espaces verts (Bruxelles)',
    'Public forests and nature reserves (Flanders)': 'Forêts publiques et réserves naturelles (Flandre)',
    'Zoning: land-use plan PRAS (Brussels)': 'Affectation du sol : PRAS (Bruxelles)',
    'Noise from all traffic (Brussels)': 'Bruit de tous les trafics (Bruxelles)',
    'Protected heritage (Brussels)': 'Patrimoine protégé (Bruxelles)',
    'Zoning: 1970s regional plan (Flanders)': 'Affectation : plan de secteur des années 1970 (Flandre)',
    'Newer zoning plans, BPA and RUP (Flanders)': 'Plans d\'affectation plus récents, BPA et RUP (Flandre)',
    'Road traffic noise (Flanders)': 'Bruit du trafic routier (Flandre)',
    'Protected monuments (Flanders)': 'Monuments protégés (Flandre)',
    'Buses and trains, moving': 'Bus et trains, en mouvement',
    'Rain radar (last 2 hours)': 'Radar de pluie (2 dernières heures)',
    'Latest satellite image': 'Dernière image satellite',
    'Dog parks': 'Parcs à chiens',
    'Playgrounds': 'Aires de jeux',
    'Parks': 'Parcs',
    'Drinking fountains': 'Fontaines d\'eau potable',
    'Public toilets': 'Toilettes publiques',
    'Litter bins': 'Poubelles',
    'Glass bottle banks': 'Bulles à verre',
    'Clothes and shoe containers': 'Conteneurs à vêtements et chaussures',
    'All recycling points': 'Tous les points de recyclage',
    'Benches': 'Bancs',
    'Picnic tables': 'Tables de pique-nique',
    'Outdoor fitness': 'Fitness en plein air',
    'Viewpoints': 'Points de vue',
    'Bike repair stations': 'Stations de réparation pour vélos',
    'Bike parking': 'Parkings à vélos',
    'EV charging points': 'Bornes de recharge électrique',
    'Shared cars': 'Voitures partagées',
    'Bus stops': 'Arrêts de bus',
    'Train stations': 'Gares',
    'Metro stations': 'Stations de métro',
    'Libraries': 'Bibliothèques',
    'Free book and give-away boxes': 'Boîtes à livres et à dons',
    'Second-hand shops and repair cafés': 'Magasins de seconde main et repair cafés',
    'Neighbourhood and community centres': 'Maisons de quartier et centres communautaires',
    'Pharmacies': 'Pharmacies',
    'Supermarkets': 'Supermarchés',
    'Hospitals': 'Hôpitaux',
    'Schools': 'Écoles',
    'Nurseries and childcare': 'Crèches et garderies',
    'Sports centres, pools and pitches': 'Centres sportifs, piscines et terrains de sport',
    'Post offices and parcel points': 'Bureaux de poste et points colis',
    'Town hall and service centres': 'Hôtel de ville et centres de services',
    'Police stations': 'Commissariats de police',
    'Fire stations': 'Casernes de pompiers',
    'Defibrillators (AED)': 'Défibrillateurs (DAE)',
    'Signposted walks': 'Sentiers de randonnée balisés',
    'Signposted cycle routes': 'Itinéraires cyclables balisés',
    'Mountain bike trails': 'Sentiers VTT',
    'Cycle junction network': 'Réseau de nœuds cyclables',
    'Walking junction network': 'Réseau de nœuds de promenade',
  },
};

// ---------- 9. Local names in the search box (optional) ----------
// Names people use for places that only make sense in this city, keyed by the kind they belong to
// (a place kind such as hospital, a search-only kind such as university or museum, or a layer id).
// Plain words for kinds of place ("toilet", "bin") are shared and need nothing here.
export const SEARCH_WORDS = {}; // { hospital: ['wilhelmina'], university: ['uu'] }
