// England, GB: open map services that cover all of England.
// A city in England takes all of it with REGIONS = [england] (cities/<id>/city.js); lib/city-parts.js says
// how a city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/gb-england.md.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'gb-england', name: 'England', country: 'GB',
  codes: ['GB-ENG'], // ISO 3166-2, as Nominatim gives it for a place
};

// ---------- 2. Publishers ----------
// One entry per publisher, shown in the Sources list. Layers and places point at these ids.
// { title, publisher, licence, url, via, note }
// Licences read on the publishers' own pages, 2026-12-20 (see gb-england.md).
export const SOURCES = {
  ea: {
    title: 'Flood Map for Planning and LIDAR terrain model', publisher: 'Environment Agency (Defra Data Services Platform)',
    licence: 'Open Government Licence v3.0',
    url: 'https://www.data.gov.uk/dataset/flood-map-for-planning-flood-zones1',
    via: 'WMS (live)',
    note: "England's official flood zones for rivers and the sea, and the 1 m bare-ground height model measured by laser from the air. © Environment Agency copyright and/or database right.",
  },
  bgs: {
    title: 'BGS Geology 625k (DiGMapGB-625)', publisher: 'British Geological Survey (UKRI)',
    licence: 'Open Government Licence v3.0',
    url: 'https://www.bgs.ac.uk/datasets/bgs-geology-625k-digmapgb/',
    via: 'WMS (live)',
    note: 'The rock under Great Britain and the loose deposits on top of it, mapped at 1:625 000. Contains British Geological Survey materials © UKRI.',
  },
};

// ---------- 3. Regional map layers (optional) ----------
const EA = 'https://environment.data.gov.uk/spatialdata';
const BGS = 'https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms';
// Layer names from GetCapabilities, answers from GetFeatureInfo, all checked 2026-12-20 from
// https://citycore.dev (CORS: yes for all four). See gb-england.md.
export const OVERLAYS = [
  { id: 'flood', group: 'water', name: 'Flood zones (rivers and sea)', kind: 'wms', source: 'ea',
    url: `${EA}/flood-map-for-planning-flood-zones/wms`, layer: 'Flood_Zones_2_3_Rivers_and_Sea', opacity: 0.6, query: true,
    infoFormat: 'application/json', fields: ['flood_zone', 'flood_source'],
    explain: 'Where a river or the sea could flood the land if there were no flood defences, from the official map used for planning. Zone 3 is the highest chance, zone 2 lower; places not shaded are zone 1, the lowest.' },
  { id: 'dtm', group: 'surface', name: 'Terrain height (1 m LiDAR)', kind: 'wms', source: 'ea',
    url: `${EA}/lidar-composite-digital-terrain-model-dtm-1m/wms`, layer: 'Lidar_Composite_Elevation_DTM_1m', opacity: 0.55, query: true,
    infoFormat: 'application/json', value: { field: 'Elevation', unit: 'm', digits: 1, of: 'Height of the bare ground above sea level (Ordnance Datum Newlyn).' },
    explain: 'Height of the bare ground above sea level, measured with a laser from a plane, with buildings and trees taken out.' },
  { id: 'bedrock', group: 'underground', name: 'Bedrock geology', kind: 'wms', source: 'bgs',
    url: BGS, layer: 'GBR_BGS_625k_BLS', opacity: 0.5, query: true,
    infoFormat: 'text/plain', fields: ['LEX_D', 'RCS_D', 'MAX_TIME_D'],
    explain: 'The solid rock deep under the city, and how old it is.' },
  { id: 'superficial', group: 'underground', name: 'Loose deposits on top of the rock', kind: 'wms', source: 'bgs',
    url: BGS, layer: 'GBR_BGS_625k_SLS', opacity: 0.5, query: true,
    infoFormat: 'text/plain', fields: ['LEX_D', 'ROCK_D', 'MAX_TIME_D'],
    explain: 'The sand, gravel and clay that rivers and ice left on top of the rock in the last two million years.' },
];

// ---------- 6. Glossary (optional) ----------
// Translates words that your region's map services answer in the local language:
// { 'woongebied': 'residential area' }. Keys are lowercase.
export const GLOSSARY = {
  fz2: 'Flood Zone 2 (medium chance)', fz3: 'Flood Zone 3 (high chance)',
  sea: 'the sea',
};

// ---------- 7. Where to look things up by hand (optional) ----------
// `default` is the official map viewer for your region; add one per source id if useful.
// { default: { text: 'PDOK viewer', url: (lat, lon) => `https://...` } }
export const LOOKUP = {
  ea: { text: 'Flood map for planning', url: () => 'https://flood-map-for-planning.service.gov.uk/' },
  bgs: { text: 'BGS Geology Viewer', url: () => 'https://geologyviewer.bgs.ac.uk/' },
};
