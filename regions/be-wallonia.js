// Wallonia, BE: the map services of the Walloon government (SPW) and the Belgian ones that cover the region.
// A city in Wallonia takes all of it with REGIONS = [wallonia] (cities/<id>/city.js); lib/city-parts.js
// says how a city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/be-wallonia.md.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'be-wallonia', name: 'Wallonia', country: 'BE',
  codes: ['BE-WAL'], // ISO 3166-2, as Nominatim gives it for a place
  // Layers that draw well with the whole country on screen, for the start map (js/start.js). Each was looked at
  // with all of Belgium in view, 2026-12-25; why the others are not here: be-wallonia.md.
  overview: { region: ['natura', 'oldmines'] },
};

// ---------- 2. Publishers ----------
// Wallonia publishes its maps through one publisher, the Service public de Wallonie (SPW), with one
// catalogue record per dataset. Each record below states "Licence CC-BY 4.0" (read on 2026-12-22);
// Walloon datasets under stricter terms were left out (see be-wallonia.md).
const SPW = 'Service public de Wallonie (SPW)';
const record = (uuid) => `https://geoportail.wallonie.be/catalogue/${uuid}.html`;
export const SOURCES = {
  spw_flood: { title: 'Flood hazard map (Cartographie de l’aléa d’inondation)', publisher: SPW, licence: 'CC BY 4.0', url: record('14084108-2c7b-4091-b62d-ff0fc235213a'),
    via: 'WMS (live)', note: 'Where rivers and running rainwater can flood the land in Wallonia. The official map, adopted by the Walloon government on 4 March 2021, before the floods of July 2021.' },
  spw_flood2021: { title: 'Flooded areas of July 2021, water depth (Zones inondées IDW)', publisher: SPW, licence: 'CC BY 4.0', url: record('59f97c7e-c501-4e92-8c47-047d000f4c13'),
    via: 'WMS (live)', note: 'How deep the water stood in the floods of July 2021, calculated afterwards from measured points.' },
  spw_pds: { title: 'Regional land-use plan (Plan de secteur)', publisher: SPW, licence: 'CC BY 4.0', url: record('7fe2f305-1302-4297-b67e-792f55acd834'),
    via: 'WMS (live)', note: 'The zoning of Wallonia: what each area may be used for.' },
  spw_heritage: { title: 'Protected heritage (Biens classés)', publisher: SPW, licence: 'CC BY 4.0', url: record('01491630-78ce-49f3-b479-4b30dabc4c69'),
    via: 'WMS (live)', note: 'Monuments, groups of buildings, landscapes and archaeological sites protected by law in Wallonia.' },
  spw_seveso: { title: 'Seveso sites', publisher: SPW, licence: 'CC BY 4.0', url: record('2b091340-f78a-44dc-bd23-8d377167ff6b'),
    via: 'WMS (live)', note: 'Companies in Wallonia that store or use large amounts of dangerous substances, and the safety zones around them.' },
  spw_relief: { title: 'Terrain model of Wallonia 2021-2022 (MNT, 50 cm)', publisher: SPW, licence: 'CC BY 4.0', url: record('a004e570-99d6-4fe5-b83d-49b774409278'),
    via: 'WMS (live)', note: 'The height of the bare ground, measured with a laser from a plane in 2021-2022. Also gives the climb of My routes.' },
  spw_ortho: { title: 'Aerial photos, most recent (Orthophotos)', publisher: SPW, licence: 'CC BY 4.0', url: record('dfc9f3a2-adff-4b7f-ab77-8a890c4cabbb'),
    via: 'WMS (live)', note: 'The latest complete set of aerial photos of Wallonia.' },
  spw_soil: { title: 'Digital soil map of Wallonia (CNSW)', publisher: SPW, licence: 'CC BY 4.0', url: record('38c2a87e-d38a-4359-9899-9d4a6b9f0c2a'),
    via: 'WMS (live)', note: 'The Belgian soil map for Wallonia, surveyed from 1947 to 1991. Built-up areas were not surveyed.' },
  spw_bdes: { title: 'Soil condition database (BDES)', publisher: SPW, licence: 'CC BY 4.0', url: record('88f5f3ce-98f5-4ab3-b226-ad8a9692a339'),
    via: 'WMS (live)', note: 'Plots in Wallonia for which the authorities hold information on the state of the soil.' },
  spw_subsoil: { title: 'Areas with a risk of ground movement (mines, quarries, karst)', publisher: SPW, licence: 'CC BY 4.0', url: record('32a66edf-329f-4c41-a4f9-5c2fb4944b36'),
    via: 'WMS (live)', note: 'Areas where the Walloon geological and mining service must be asked for advice before a project, because of old mines, underground quarries or natural cavities.' },
  spw_trees: { title: 'Remarkable trees and hedges (AHREM)', publisher: SPW, licence: 'CC BY 4.0', url: record('d594f5a3-34ac-4cc2-a357-aae5d5263f35'),
    via: 'WMS (live)', note: 'Trees and hedges on the official Walloon list.' },
  spw_natura: { title: 'Natura 2000 sites', publisher: SPW, licence: 'CC BY 4.0', url: record('80a837d8-2c0b-4f77-b5d5-824e9780a4ae'),
    via: 'WMS (live)', note: 'Nature areas in Wallonia protected under European law.' },
  irceline: {
    title: 'Air quality maps (RIO-IFDM)', publisher: 'IRCEL-CELINE (Belgian Interregional Environment Agency)',
    licence: 'CC BY 4.0', url: 'https://github.com/irceline/open_data',
    via: 'WMS (live, hourly)', note: 'Hourly air quality across Belgium at street-block detail, from the three regions\' measuring stations and the RIO-IFDM model.',
  },
  irail: {
    title: 'iRail train times', publisher: 'iRail (open-source API on NMBS/SNCB open data)', licence: 'NMBS/SNCB open data, via iRail',
    url: 'https://docs.irail.be/', via: 'Liveboard API (live, keyless, max 3 requests a second)',
    note: 'Departures of Belgian trains with live delays and platforms.',
  },
};

// ---------- 3. Map layers ----------
// The SPW gives no number, but asks users not to call its services "de manière disproportionnée"
// (https://geoportail.wallonie.be/files/documents/ConditionsSPW/LicServicesSPW.pdf, article 5).
export const HOSTS = {
  'geoservices.wallonie.be': { concurrency: 3, gap: 100, ttl: 24 * 3600e3 },
};

// The SPW's ArcGIS map services, one per theme. Layer names are numbers, and they run the other way
// round from the numbers in the REST pages: always take them from the WMS GetCapabilities. Every layer
// was checked on 2026-12-22 from https://citycore.dev in a browser (name, EPSG:3857, GetMap,
// GetFeatureInfo as GeoJSON, CORS). See be-wallonia.md.
const spw = (service) => `https://geoservices.wallonie.be/arcgis/services/${service}/MapServer/WMSServer`;
const GEOJSON = 'application/geo+json';
const IRCEL = 'https://geo.irceline.be/rioifdm/wms';
const ircelKey = (layer, lead) => ({
  lead,
  image: `https://geo.irceline.be/rioifdm/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image%2Fpng&width=20&height=20&layer=${layer}`,
  imageAlt: 'The colour classes, from the publisher',
  note: 'The latest hour IRCEL-CELINE has published, usually one to two hours old. A model map, not a sensor on your street.',
});

export const OVERLAYS = [
  // ---- Air, all of Belgium (IRCEL-CELINE). The same four as in the pack for Flanders.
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

  // ---- Surface
  { id: 'dtm', group: 'surface', name: 'Terrain height (50 cm LiDAR)', kind: 'wms', source: 'spw_relief',
    url: spw('RELIEF/WALLONIE_MNT_2021_2022'), layer: '0', opacity: 0.55, query: true, infoFormat: GEOJSON,
    value: { field: 'Stretch.Pixel Value', unit: 'm', of: 'Height of the bare ground above sea level.' },
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane (2021–2022).' },
  { id: 'hillshade', group: 'surface', name: 'Relief in light and shadow', kind: 'wms', source: 'spw_relief',
    url: spw('RELIEF/WALLONIE_MNT_2021_2022_HILLSHADE'), layer: '0', opacity: 0.5,
    explain: 'The shape of the bare ground, without buildings and trees, as if the sun shone on it from the side: slopes, valleys and old embankments stand out.' },
  { id: 'aerial', group: 'surface', name: 'Aerial photo (latest)', kind: 'wms', source: 'spw_ortho',
    url: spw('IMAGERIE/ORTHO_LAST'), layer: '0', opacity: 1,
    explain: 'The land seen from a plane: the most recent complete set of aerial photos of Wallonia.' },

  // ---- Water
  // The service has three versions of the map. Layer 6 (a raster) is the only one that holds the "very low"
  // class, which covers much of the wide valley floors; it stops drawing below 1:23,622, so past zoom 14 it is enlarged.
  { id: 'flood', group: 'water', name: 'Flood hazard', kind: 'wms', source: 'spw_flood',
    url: spw('EAU/ALEA_INOND'), layer: '6', maxNativeZoom: 14, opacity: 0.6, query: true, infoFormat: GEOJSON,
    // Codes, words and colours from the layers' own CLASSEMENT, VALEUR, TYPEALEA and RGB fields (2026-12-22).
    classes: { field: 'UniqueValue.Pixel Value', values: {
      101: 'Very low flood hazard, from a river', 110: 'Low flood hazard, from a river', 120: 'Medium flood hazard, from a river', 130: 'High flood hazard, from a river',
      210: 'Low flood hazard, from running rainwater', 220: 'Medium flood hazard, from running rainwater', 230: 'High flood hazard, from running rainwater',
      310: 'Low flood hazard, from a river and running rainwater', 320: 'Medium flood hazard, from a river and running rainwater', 330: 'High flood hazard, from a river and running rainwater',
    } },
    fields: ['UniqueValue.Pixel Value'],
    legend: { lead: 'How likely and how badly the land can flood, from rivers and from rainwater running off the slopes.',
      items: [{ c: '#d2ffbe', label: 'Very low' }, { c: '#ffff00', label: 'Low' }, { c: '#ffaa00', label: 'Medium' }, { c: '#ff0000', label: 'High' }],
      note: 'The official map in force, adopted in March 2021, before the floods of July 2021. Not coloured: no hazard mapped, which is not a promise that it stays dry.' },
    explain: 'Where rivers can overflow and where rainwater rushes down the slopes, combining how often and how deep. This is the official map, adopted in March 2021, a few months before the floods of July 2021.' },
  { id: 'flood2021', group: 'water', name: 'Floods of July 2021 (water depth)', kind: 'wms', source: 'spw_flood2021',
    url: spw('EAU/ZONES_INONDEES_IDW'), layer: '0', opacity: 0.7, query: true, infoFormat: GEOJSON,
    value: { field: 'Stretch.Pixel Value', unit: 'm of water', valid: [0, 100], of: 'How deep the water stood here in July 2021 (calculated from measured points).' }, // 'NoData' where nothing is mapped
    none: 'No flood water of July 2021 mapped at this spot. The map only covers the valleys that were measured, so it does not prove that this spot stayed dry.',
    explain: 'How deep the water stood in the floods of July 2021, calculated afterwards from measured points: darker blue is deeper. Not every flooded place was measured.' },

  // ---- Underground
  { id: 'soilstate', group: 'underground', name: 'Soil condition inventory (possible pollution)', kind: 'wms', source: 'spw_bdes',
    url: spw('SOL_SOUS_SOL/BDES_INVENTAIRE'), layer: '0,1', minZoom: 14, opacity: 0.6, query: true, infoFormat: GEOJSON,
    // The two categories of article 12 of the Walloon soil decree, as the layer words them (2026-12-22).
    classes: { field: "Catégorie de la parcelle au sens de l'Article 12 du Décret Sols (Code)", values: {
      1: 'Soil studies or clean-up have been done here, or are still to be done', 3: 'Some information is on file, for guidance only: no obligations',
    } },
    legend: { lead: 'Plots for which the Walloon authorities hold information on the state of the soil.',
      items: [{ c: '#cd8966', label: 'Soil studies or clean-up done, or to be done' }, { c: '#444f89', label: 'Information for guidance only, no obligations' }],
      note: 'A coloured plot is not always polluted, and a plot without colour is not proven clean.' },
    explain: 'Whether this plot is in the official soil database, for example because of a past factory, workshop or fuel tank. Being listed does not mean the soil is polluted.' },
  // The subsoil layers answer a click with a shape and no text, so the card says "inside the area" (GLOSSARY).
  { id: 'mineshafts', group: 'underground', name: 'Old mine shafts', kind: 'wms', source: 'spw_subsoil',
    url: spw('SOL_SOUS_SOL/CONSULT_SSOL'), layer: '3', opacity: 0.7, query: true, infoFormat: GEOJSON, fields: ['Shape'],
    explain: 'Areas around known old mine shafts, mostly from coal mining. The Walloon geological and mining service must be asked for advice before a project here.' },
  { id: 'oldmines', group: 'underground', name: 'Possible forgotten mine shafts', kind: 'wms', source: 'spw_subsoil',
    url: spw('SOL_SOUS_SOL/CONSULT_SSOL'), layer: '2', opacity: 0.5, query: true, infoFormat: GEOJSON, fields: ['Shape'],
    explain: 'The wider area where old mine shafts may exist that nobody has located. It follows the old coal belt across the middle of Wallonia; being inside it does not mean there is a shaft under this spot.' },
  { id: 'quarries', group: 'underground', name: 'Underground quarries', kind: 'wms', source: 'spw_subsoil',
    url: spw('SOL_SOUS_SOL/CONSULT_SSOL'), layer: '4', opacity: 0.7, query: true, infoFormat: GEOJSON, fields: ['Shape'],
    explain: 'Areas around known underground quarries, where stone was dug out and hollows may remain.' },
  { id: 'soil', group: 'underground', name: 'Soil map', kind: 'wms', source: 'spw_soil',
    url: spw('SOL_SOUS_SOL/CNSW'), layer: '1', minZoom: 15, maxNativeZoom: 16, opacity: 0.8, query: true, infoFormat: GEOJSON,
    fields: ['Définiton du type de sol principal', 'Sigle pédologique repris sur la carte'], // "Définiton": the service's own spelling
    explain: 'What the soil is made of (loam, clay, stones) and how well water drains away. Built-up areas were never surveyed, so towns answer "man-made or not mapped".' },

  // ---- Outdoors
  { id: 'trees', group: 'outdoors', name: 'Remarkable trees and hedges', kind: 'wms', source: 'spw_trees',
    url: spw('FAUNE_FLORE/AHREM'), layer: '2,3', minZoom: 14, opacity: 0.9, query: true, radius: 25, infoFormat: GEOJSON,
    fields: ['Nom français', 'Adresse', 'Hauteur', 'Circonférence', 'Année du dernier relevé'],
    legend: { lead: 'Trees and hedges on the official Walloon list.', items: [{ c: '#e60000', label: 'Tree or group of trees' }, { c: '#ff0000', label: 'Row of trees (line)' }, { c: '#38a700', label: 'Hedge (line)' }] },
    explain: 'Trees, rows of trees and hedges on the official list of remarkable ones, for their age, size, rarity or place in the landscape. Height is in metres and girth in centimetres, as last measured, sometimes long ago.' },
  { id: 'natura', group: 'outdoors', name: 'Natura 2000 nature areas', kind: 'wms', source: 'spw_natura',
    url: spw('FAUNE_FLORE/NATURA2000'), layer: '1,2', opacity: 0.6, query: true, infoFormat: GEOJSON, fields: ['NOM', 'CODE_SITE'],
    explain: 'Nature areas protected under European law for their plants and animals.' },

  // ---- Rules
  { id: 'zoning', group: 'rules', name: 'Zoning: regional land-use plan (plan de secteur)', kind: 'wms', source: 'spw_pds',
    url: spw('AMENAGEMENT_TERRITOIRE/PDS'), layer: '2', opacity: 0.5, query: true, infoFormat: GEOJSON, fields: ['Description affectation'],
    legend: { lead: 'What the regional land-use plan (plan de secteur) allows each area to be used for.',
      items: [
        { c: '#ff0000', label: 'Housing (striped: rural housing)' }, { c: '#a8ffff', label: 'Public services and facilities' }, { c: '#ffa800', label: 'Leisure' },
        { c: '#d6a8ff', label: 'Mixed business' }, { c: '#d600ff', label: 'Industry' }, { c: '#ffbebe', label: 'Area of municipal interest' }, { c: '#ffff80', label: 'Farmland' },
        { c: '#00af00', label: 'Forest' }, { c: '#d6ffa8', label: 'Green area' }, { c: '#a8ffc0', label: 'Nature area' }, { c: '#d6ff00', label: 'Park' }, { c: '#2d73ff', label: 'Water' },
      ],
      note: 'White, or white with red or purple lines: land kept for later development, or not given a use.' },
    explain: 'What the regional land-use plan says this area may be used for. Local plans can add rules. Not legally binding here: for certainty, ask the municipality’s planning department.' },
  { id: 'heritage', group: 'rules', name: 'Protected heritage', kind: 'wms', source: 'spw_heritage',
    url: spw('AMENAGEMENT_TERRITOIRE/BC_PAT'), layer: '1,2,3,4', opacity: 0.8, query: true, radius: 25, infoFormat: GEOJSON, fields: ['Libellé', 'Historique dossier'],
    legend: { lead: 'What is protected by law for its history or beauty.',
      items: [{ c: '#0070ff', label: 'Monument' }, { c: '#267300', label: 'Landscape or site' }, { c: '#c500ff', label: 'Group of buildings' }, { c: '#000000', label: 'Archaeological site' }] },
    explain: 'Monuments, groups of buildings, landscapes and archaeological sites protected by law (classés). The decree and its description are in French.' },
  { id: 'seveso', group: 'rules', name: 'Seveso sites (dangerous substances)', kind: 'wms', source: 'spw_seveso',
    url: spw('INDUSTRIES_SERVICES/SEVESO'), layer: '0,1,2', maxNativeZoom: 16, opacity: 0.7, query: true, infoFormat: GEOJSON,
    fields: ['SOC_NOM', 'SEUIL_DESC', 'STATUT_DESC', 'ZV_INTITULE', 'ZVP_INTITULE'],
    legend: { lead: 'Companies that store or use large amounts of dangerous substances, and the zones around them.',
      items: [{ c: '#ff8080', label: 'Upper-tier site (largest amounts)' }, { c: '#ffa900', label: 'Lower-tier site' }, { c: '#79fadd', label: 'Safety zone, 100 m band' }, { c: '#fa7a7a', label: 'Safety zone, 200 m band' }],
      note: 'Not every site has a zone yet: the zones are added as each site is studied. A site without one is not a site without risk.' },
    explain: 'Fuel depots, chemical plants and other companies that fall under the European Seveso rules on major accidents, with the safety zones around them.' },
];

// ---------- 4b. Public transport ----------
// Transitous carries TEC (buses and trams, with live times), De Lijn and NMBS/SNCB (transitous.org/sources,
// 2026-12-22). iRail gives NMBS/SNCB trains with live delays and platforms.
export const TRANSIT = { providers: ['transitous', 'irail'], trains: ['irail', 'transitous'], radius: 400 };

// Heights along My routes (lib/route-heights.js, js/heights.js): the Walloon LiDAR terrain model. `bounds` is the box
// around Wallonia; where the model has no data (across a border) the map asks the worldwide one instead.
export const ROUTE_HEIGHTS = {
  kind: 'wms-point', url: spw('RELIEF/WALLONIE_MNT_2021_2022'), layer: '0', source: 'spw_relief', service: 'Service public de Wallonie',
  bounds: [[49.49, 2.84], [50.82, 6.41]],
};

// ---------- 6. Glossary ----------
// The Walloon services answer in French. Keys are lowercase.
export const GLOSSARY = {
  null: 'not given', nodata: 'nothing mapped here',
  // Field names
  'uniquevalue.pixel value': 'flood hazard', 'stretch.pixel value': 'height (m)', shape: 'this spot', polygon: 'inside the area',
  'description affectation': 'zone',
  libellé: 'what is protected', 'historique dossier': 'decree',
  'soc nom': 'company', 'seuil desc': 'Seveso class', 'statut desc': 'status', 'zv intitule': 'safety zone', 'zvp intitule': 'provisional safety zone',
  'définiton du type de sol principal': 'soil', 'sigle pédologique repris sur la carte': 'soil code',
  'nom français': 'tree', adresse: 'where', hauteur: 'height (m)', circonférence: 'girth (cm)', 'année du dernier relevé': 'last measured',
  nom: 'name', 'code site': 'site code',
  // Zones of the plan de secteur: every value of the layer (2026-12-25)
  habitat: 'housing', 'habitat à caractère rural': 'rural housing', 'services publics et équipements communautaires': 'public services and facilities',
  loisirs: 'leisure', 'activité économique mixte': 'mixed business', 'activité économique industrielle': 'industry',
  'aménagement communal concerté': 'land kept for later development', 'aménagement communal concerté à caractère économique': 'land kept for later business use',
  'enjeu communal': 'area of municipal interest', agricole: 'farmland', forestière: 'forest', 'espaces verts': 'green area', naturelle: 'nature area', parc: 'park',
  "plan d'eau": 'water', "dépendance d'extraction": 'quarry', 'non affecté  ("zone blanche")': 'no use given (such as railways and motorways)', 'non affecté ("zone blanche")': 'no use given (such as railways and motorways)',
  'vierge de toute affectation (annulation du conseil etat)': 'no use given (the plan was struck down here by the Council of State)',
  'activité éco. spécifique agro-économique': 'business linked to farming', 'activité eco. spécifique grande distribution': 'large shops',
  "plan d'eau à créer": 'water, still to be made', "centre d'enfouissement technique": 'landfill',
  'extraction avec destination future de zone agricole': 'quarry, to become farmland afterwards', 'extraction avec destination future de zone naturelle': 'quarry, to become a nature area afterwards',
  "extraction avec destination future de zone d'espaces verts": 'quarry, to become a green area afterwards',
  // Seveso
  'seuil haut': 'upper tier (largest amounts of dangerous substances)', 'seuil bas': 'lower tier', 'en activité': 'in operation',
  "zone vulnérable basée sur un risque de probabilité d'effets dangereux supérieure à e-5 et sur une distance de 100  mètres autour du site seveso": '100 m band around a Seveso site',
  "zone vulnérable basée sur un risque de probabilité d'effets dangereux supérieure à e-5 et sur une distance de 100 mètres autour du site seveso": '100 m band around a Seveso site',
  "zone vulnérable basée sur un risque de probabilité d'effets dangereux supérieur à e-6 et sur une distance de 200m autour du site seveso": '200 m band around a Seveso site',
  "zone vulnérable basée sur un risque de probabilité d'effets dangereux comprise entre e-5 et e-6 et sur une distance entre 100 et 200 mètres autour du site seveso": 'band from 100 to 200 m around a Seveso site',
  "zone vulnérable basée sur un risque de probabilité d'effets dangereux compris entre e-5 et e-6 et sur une distance entre 100 et 200 mètres autour du site seveso": 'band from 100 to 200 m around a Seveso site',
  'zone vulnérable basée sur une courbe provisoire de risque et sur une distance de 200m autour du site seveso': '200 m around a Seveso site, not studied in full yet',
  'zone vulnérable empirique déterminée par la cellule ram': 'estimated by the Walloon team for major accidents (Cellule RAM)',
  // Soil types: all 23 of the layer (2026-12-25)
  'sols artificiels ou non cartographiés': 'man-made or not mapped',
  'sols limoneux à drainage naturel favorable': 'loam, drains well',
  'sols limoneux à drainage naturel modéré ou imparfait': 'loam, drains moderately',
  'sols limoneux à drainage naturel assez pauvre à très pauvre': 'loam, drains poorly',
  'sols limoneux peu caillouteux à drainage naturel favorable': 'loam with few stones, drains well',
  'sols limoneux peu caillouteux à drainage naturel principalement modéré à assez pauvre': 'loam with few stones, drains moderately to poorly',
  'sols sablo-limoneux à drainage naturel principalement favorable': 'sandy loam, mostly drains well',
  'sols sablo-limoneux à drainage naturel principalement modéré ou imparfait': 'sandy loam, mostly drains moderately',
  'sols sableux ou limono-sableux à drainage naturel excessif ou légèrement excessif': 'sand or loamy sand, drains very fast',
  'sols sableux ou limono-sableux à drainage naturel principalement modéré ou imparfait': 'sand or loamy sand, mostly drains moderately',
  'sols argileux à drainage naturel favorable à imparfait': 'clay, drains well to moderately',
  'sols argileux à drainage naturel assez pauvre à très pauvre': 'clay, drains poorly',
  'sols tourbeux ou tourbières': 'peat',
  'sols limono-caillouteux à charge calcaire ou contenant du calcaire et à drainage naturel quasi-exclusivement favorable': 'stony loam with limestone, drains well',
  'sols limono-caillouteux à charge schisteuse et à drainage naturel principalement favorable': 'stony loam with shale, mostly drains well',
  'sols limono-caillouteux à charge schisto-gréseuse ou gréseuse et à drainage naturel favorable': 'stony loam with sandstone, drains well',
  'sols limono-caillouteux à charge schisto-gréseuse ou gréseuse et à drainage naturel modéré à assez pauvre': 'stony loam with sandstone, drains moderately to poorly',
  'sols limono-caillouteux à charge psammitique ou schisto-psammitique et à drainage naturel principalement favorable': 'stony loam with mica sandstone, mostly drains well',
  'sols limono-caillouteux à charge de silexite ou de gravier ou de conglomérat et à drainage naturel principalement favorable': 'stony loam with flint or gravel, mostly drains well',
  'sols limono-caillouteux à charge schisto-phylladeuse et à drainage naturel quasi-exclusivement favorable': 'stony loam with slate, drains well',
  'sols limono-caillouteux à charge crayeuse et à drainage naturel favorable': 'stony loam with chalk, drains well',
  'sols limono-caillouteux à charge de grès calcaire ou de grès argilo-calcaire et à drainage naturel favorable à imparfait': 'stony loam with limy sandstone, drains well to moderately',
  'regroupement de complexes de sols de textures différentes ou sur fortes pentes et de sols de fonds de vallons limoneux ou rocailleux': 'mixed soils on steep slopes and valley floors',
};

// ---------- 7. Where to look things up by hand ----------
// The SPW's own viewer. Its links do not take coordinates in a form that was checked.
export const LOOKUP = {
  default: { text: 'WalOnMap (Walloon map viewer)', url: () => 'https://geoportail.wallonie.be/walonmap' },
  spw_bdes: { text: 'BDES viewer', url: () => 'https://bdes.spw.wallonie.be/carte' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  fr: {
    'Terrain height (50 cm LiDAR)': 'Altitude du terrain (LiDAR 50 cm)',
    'Relief in light and shadow': 'Relief ombré',
    'Flood hazard': 'Aléa d\'inondation',
    'Floods of July 2021 (water depth)': 'Inondations de juillet 2021 (hauteur d\'eau)',
    'Soil condition inventory (possible pollution)': 'Inventaire de l\'état des sols (pollution possible)',
    'Old mine shafts': 'Anciens puits de mine',
    'Possible forgotten mine shafts': 'Anciens puits de mine potentiels',
    'Underground quarries': 'Carrières souterraines',
    'Soil map': 'Carte des sols',
    'Remarkable trees and hedges': 'Arbres et haies remarquables',
    'Natura 2000 nature areas': 'Sites Natura 2000',
    'Zoning: regional land-use plan (plan de secteur)': 'Affectation du sol : plan de secteur',
    'Protected heritage': 'Patrimoine classé',
    'Seveso sites (dangerous substances)': 'Sites Seveso (substances dangereuses)',
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    'Air quality map (index, hourly)': 'Carte de la qualité de l\'air (indice, par heure)',
    'Exhaust gas (NO₂) map, hourly': 'Carte des gaz d\'échappement (NO₂), par heure',
    'Fine dust (PM2.5) map, hourly': 'Carte des particules fines (PM2,5), par heure',
    'Soot (black carbon) map, hourly': 'Carte de la suie (black carbon), par heure',
  },
  nl: {
    'Terrain height (50 cm LiDAR)': 'Hoogte van het terrein (50 cm LiDAR)',
    'Relief in light and shadow': 'Reliëf in licht en schaduw',
    'Flood hazard': 'Overstromingsgevaar',
    'Floods of July 2021 (water depth)': 'Overstromingen van juli 2021 (waterdiepte)',
    'Soil condition inventory (possible pollution)': 'Inventaris van de bodemtoestand (mogelijke vervuiling)',
    'Old mine shafts': 'Oude mijnschachten',
    'Possible forgotten mine shafts': 'Mogelijke vergeten mijnschachten',
    'Underground quarries': 'Ondergrondse groeven',
    'Soil map': 'Bodemkaart',
    'Remarkable trees and hedges': 'Opmerkelijke bomen en hagen',
    'Natura 2000 nature areas': 'Natura 2000-gebieden',
    'Zoning: regional land-use plan (plan de secteur)': 'Bestemming: gewestplan (plan de secteur)',
    'Protected heritage': 'Beschermd erfgoed',
    'Seveso sites (dangerous substances)': 'Seveso-bedrijven (gevaarlijke stoffen)',
    'Aerial photo (latest)': 'Luchtfoto (meest recente)',
    'Air quality map (index, hourly)': 'Kaart luchtkwaliteit (index, per uur)',
    'Exhaust gas (NO₂) map, hourly': 'Kaart uitlaatgas (NO₂), per uur',
    'Fine dust (PM2.5) map, hourly': 'Kaart fijn stof (PM2,5), per uur',
    'Soot (black carbon) map, hourly': 'Kaart roet (black carbon), per uur',
  },
};
