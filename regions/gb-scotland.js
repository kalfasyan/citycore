// Scotland, GB: open map services that cover all of Scotland.
// A city in Scotland takes all of it with REGIONS = [scotland] (cities/<id>/city.js); lib/city-parts.js says
// how a city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/gb-scotland.md.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'gb-scotland', name: 'Scotland', country: 'GB',
  codes: ['GB-SCT'], // ISO 3166-2, as Nominatim gives it for a place
};

// ---------- 2. Publishers ----------
const OGL = 'Open Government Licence v3.0';
export const SOURCES = {
  sepa: {
    title: 'Flood maps', publisher: 'Scottish Environment Protection Agency (SEPA)', licence: OGL,
    url: 'https://map.sepa.org.uk/server/rest/services/Open/Flood_Maps/MapServer', via: 'WMS (live)',
    note: "Scotland's flood hazard maps for rivers, the sea and heavy rain, version 3.0 of February 2025. © SEPA 2025.",
  },
  scot_noise: {
    title: 'Strategic noise maps, round 4', publisher: 'Scottish Government (served by SEPA)', licence: 'Open Government Licence',
    url: 'https://map.sepa.org.uk/server/rest/services/Noise/Noise/MapServer', via: 'WMS (live)',
    note: 'Noise from roads, railways, airports and industry, worked out by computer. © Scottish Government, contains Ordnance Survey data © Crown copyright and database right 2024.',
  },
  hes: {
    title: 'Listed buildings, conservation areas and World Heritage Sites', publisher: 'Historic Environment Scotland', licence: OGL,
    url: 'https://portal.historicenvironment.scot/termsandconditions', via: 'WMS (live)',
    note: 'The official record of protected heritage. Contains Historic Environment Scotland and OS data © Historic Environment Scotland and Crown Copyright and database right 2026.',
  },
  naturescot: {
    title: 'Protected areas', publisher: 'NatureScot', licence: OGL,
    url: 'https://www.data.gov.uk/dataset/naturescot-protected-areas-wfs', via: 'WMS (live)',
    note: 'The official map of places protected for their plants, animals and rocks. Contains NatureScot information licensed under the Open Government Licence v3.0.',
  },
};

// ---------- 3. Map layers ----------
const SEPA = 'https://map.sepa.org.uk/server/services';
const FLOOD = `${SEPA}/Open/Flood_Maps/MapServer/WMSServer`;
const HES = 'https://inspire.hes.scot/arcgis/services/HES/HES_Designations/MapServer/WMSServer';
const GEOJSON = 'application/geo+json';
const key = (lead, items, note) => ({ lead, items: items.map(([c, label]) => ({ c, label })), ...(note ? { note } : {}) });
const NO_FLOOD = 'Not in a mapped flood area. That does not mean no risk: the map is a computer estimate and leaves out small places and burst pipes.';

// Layer names from the services, answers from GetFeatureInfo, colours from the publishers' legends: 2026-12-27.
// The flood maps are drawn only from 1:80 000 inwards: `minZoom` 13.
export const OVERLAYS = [
  { id: 'heritageareas', group: 'rules', name: 'Conservation areas and World Heritage', kind: 'wms', source: 'hes',
    url: HES, layer: '1,5', opacity: 0.45, query: true, infoFormat: GEOJSON, fields: ['DESIGNATION_TITLE', 'DES_TITLE', 'DES_TYPE'],
    none: 'Not in a conservation area or a World Heritage Site.',
    legend: key('Neighbourhoods protected for how they look and for their history.', [['#b43f00', 'World Heritage Site'], ['#d8c6e8', 'conservation area (striped)']]),
    explain: 'In a conservation area you often need permission to change the outside of a building or to cut down a tree. A World Heritage Site is a place the United Nations counts as important to the whole world. Ask the council what applies to your home.' },
  // Points: the server only finds one within a few pixels of the click, so the box is wide (about 10 m to a pixel).
  { id: 'listed', group: 'rules', name: 'Listed buildings', kind: 'wms', source: 'hes',
    url: HES, layer: '7', opacity: 1, minZoom: 14, query: true, radius: 500, radiusForScale: true, infoFormat: GEOJSON, fields: ['DESIGNATION_TITLE', 'CATEGORY', 'DESIGNATED'],
    none: 'No listed building right here. The dot can be a little way off, on the middle of the building.',
    legend: key('Buildings protected by law, in three categories.', [['#ff0000', 'A: important to the whole nation or beyond'], ['#005ce6', 'B: important to the region'], ['#ff00c5', 'C: important locally']]),
    explain: 'Buildings and other structures protected for their special history or design. You need consent from the council to change one in a way that affects its character, inside as well as outside.' },
  { id: 'noise', group: 'rules', name: 'Noise, day and night', kind: 'wms', source: 'scot_noise',
    url: `${SEPA}/Noise/Noise/MapServer/WMSServer`, layer: '2', opacity: 0.55, query: true, infoFormat: GEOJSON,
    none: 'No noise figure for this spot.',
    value: { field: 'Classify.Pixel Value', unit: 'dB', digits: 0, valid: [0, 130], of: 'Average over day, evening and night (Lden), from traffic, trains, planes and industry together. Evening and night count extra.' },
    legend: key('Average noise outside over a day, evening and night (Lden).', [['#a0babf', '35 to 40 dB'], ['#b8d6d1', '40 to 45 dB'], ['#cee4cc', '45 to 50 dB'], ['#e2f2bf', '50 to 55 dB'], ['#f3c683', '55 to 60 dB'],
      ['#e87e4d', '60 to 65 dB'], ['#cd463e', '65 to 70 dB'], ['#a11a4d', '70 to 75 dB'], ['#75085c', '75 to 80 dB'], ['#430a4a', 'more than 80 dB']], 'White: 35 dB or less. No colour: not worked out there.'),
    explain: 'How loud roads, railways, airports and industry are together, outside and 4 metres above the ground. Worked out by computer, not measured, and noise from neighbours or building sites is not in it.' },
  { id: 'flood', group: 'water', name: 'Flooding from rivers and the sea', kind: 'wms', source: 'sepa',
    url: FLOOD, layer: 'River_Flooding_Medium_Likelihood22646,Coastal_Flooding_Medium_Likelihood21859', opacity: 0.6, minZoom: 13, query: true, infoFormat: GEOJSON, fields: ['SOURCE'],
    none: NO_FLOOD,
    legend: key('Land that could flood, with a chance of about 1 in 200 each year.', [['#00c5ff', 'from a river'], ['#4dca00', 'from the sea']], 'The sea itself is coloured too. No colour does not mean no risk.'),
    explain: 'Land that a river or the sea could flood, with a chance of about 1 in 200 in any year. SEPA made it to look at whole neighbourhoods, not to judge one house.' },
  { id: 'rainflood', group: 'water', name: 'Flooding from heavy rain', kind: 'wms', source: 'sepa',
    url: FLOOD, layer: 'Surface_Water_and_Small_Watercourses_Flooding_Medium_Likelihood29035', opacity: 0.65, minZoom: 13, query: true, infoFormat: GEOJSON, fields: ['SOURCE'],
    none: NO_FLOOD,
    legend: key('Where rainwater could gather, with a chance of about 1 in 200 each year.', [['#c500ff', 'rainwater and small streams']], 'No colour does not mean no risk.'),
    explain: 'Low spots and streets where water could gather in a very heavy storm, when drains and small streams cannot cope, with a chance of about 1 in 200 in any year. Not made to judge one house.' },
  // Asked as text/plain: the JSON answer carries whole outlines.
  { id: 'nature', group: 'outdoors', name: 'Protected nature', kind: 'wms', source: 'naturescot',
    url: 'https://ogc.nature.scot/geoserver/protectedareas/ows', layer: 'sssi,lnr', opacity: 0.8, query: true, infoFormat: 'text/plain', fields: ['NAME'],
    none: 'Not in one of these protected nature areas.',
    legend: key('Two kinds of protected nature.', [['#e31a1c', 'protected by law for its plants, animals or rocks (SSSI)'], ['#109610', 'local nature reserve']]),
    explain: 'Places kept for their plants, animals or rocks. Sites of Special Scientific Interest (SSSI) are protected by law: damaging them is an offence. Local nature reserves are run by the council, for nature and for people to enjoy.' },
];

// ---------- 6. Glossary ----------
// Field names and values the services answer in, looked up in lowercase.
export const GLOSSARY = {
  'designation title': 'name', 'des title': 'name', 'des type': 'kind', category: 'category', designated: 'protected since',
  source: 'floods from', river: 'a river', coastal: 'the sea', 'surface water': 'rainwater and small streams',
  'conservation area': 'conservation area', 'world heritage site': 'World Heritage Site',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  sepa: { text: 'SEPA flood maps', url: () => 'https://map.sepa.org.uk/floodmaps' },
  hes: { text: 'Heritage portal', url: () => 'https://portal.historicenvironment.scot/' },
  scot_noise: { text: "Scotland's Noise", url: () => 'https://noise.environment.gov.scot/' },
  naturescot: { text: 'NatureScot SiteLink', url: () => 'https://sitelink.nature.scot/' },
};

// Everyday words for the layers in the search box.
export const SEARCH_WORDS = {
  heritageareas: ['conservation area', 'world heritage', 'unesco'], listed: ['listed building', 'listed buildings', 'heritage'],
  noise: ['noise', 'noisy', 'loud', 'traffic noise'], flood: ['flood', 'flooding', 'flood map', 'river flood'],
  rainflood: ['surface water', 'heavy rain', 'rain flood'], nature: ['sssi', 'nature reserve', 'nature reserves'],
};
