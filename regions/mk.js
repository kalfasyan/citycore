// North Macedonia, MK: open map services that cover the whole country. The country's own services have no
// open licence or do not answer (regions/mk.md), so these come from European and worldwide programmes.
// A city in North Macedonia takes all of it with REGIONS = [mk] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/mk.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'mk', name: 'North Macedonia', country: 'MK', overview: { country: ['earthquake'] } };

// ---------- 2. Publishers ----------
export const SOURCES = {
  glofas: {
    title: 'River flood hazard, once in 100 years (GloFAS)', publisher: 'Copernicus Emergency Management Service (European Commission)',
    licence: 'CEMS-FLOODS datasets licence: free reuse with credit',
    url: 'https://ecds.ecmwf.int/licences/cems-floods', via: 'WMS (live)',
    note: 'Generated using Copernicus Emergency Management Service information 2026. A worldwide computer model of river floods, for information only: it is not a flood warning.',
  },
  efehr: {
    title: 'European Seismic Hazard Model 2020 (ESHM20)', publisher: 'EFEHR, Swiss Seismological Service at ETH Zurich',
    licence: 'CC BY 4.0', url: 'https://hazard.efehr.org/en/Documentation/specific-hazard-models/europe/eshm2020-overview', via: 'WMS (live)',
    note: 'How strongly the ground can be expected to shake in an earthquake, across Europe. Danciu et al. (2021), https://doi.org/10.12686/a15.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [];
export const OVERLAYS = [
  // Draws only: the service answers every click with "No feature selected".
  { id: 'flood', group: 'water', name: 'River floods, once in 100 years', kind: 'wms', source: 'glofas',
    url: 'https://ows.globalfloods.eu/glofas-ows/ows.py', layer: 'FloodHazard100y', opacity: 0.65, query: false,
    explain: 'Where large rivers could flood the land in a very big flood, one with about a 1 in 100 chance each year. It comes from a worldwide computer model with coarse squares, so use it for the bigger picture, not for one house. Floods from heavy rain and small streams are not on it.' },
  // Values sit on a grid of points about 10 km apart, and the service finds one only within 3 pixels of the click: hence the wide box.
  { id: 'earthquake', group: 'underground', name: 'Earthquake shaking to expect', kind: 'wms', source: 'efehr',
    url: 'https://efehr-services.ethz.ch/cgi-bin/mapserv/eshm20-output/', layer: 'hmap1846', opacity: 0.55, query: true,
    radius: 160000, radiusForScale: true, infoFormat: 'text/plain',
    value: { field: 'value_0', unit: 'g', digits: 2, valid: [0, 5], of: 'Strongest shaking to expect, as a share of the pull of gravity (1 g). There is about a 10% chance of stronger shaking in 50 years.' },
    explain: 'How hard the ground could shake in a strong earthquake. Yellow is weaker, red and purple are stronger. The figure is for firm rock: on soft ground, such as river sand and clay, the shaking can be stronger. The squares are about 10 km wide, and it does not say when an earthquake will come.' },
];

// ---------- 6. Glossary ----------
export const GLOSSARY = {};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  efehr: { text: 'EFEHR earthquake hazard maps', url: () => 'https://hazard.efehr.org' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  mk: {
    'River floods, once in 100 years': 'Речни поплави, еднаш на 100 години',
    'Earthquake shaking to expect': 'Очекувано тресење при земјотрес',
  },
  sq: {
    'River floods, once in 100 years': 'Përmbytje nga lumenjtë, një herë në 100 vjet',
    'Earthquake shaking to expect': 'Lëkundjet e pritshme nga tërmeti',
  },
};

// Everyday words for the layers in the search box, in English, Macedonian and Albanian.
export const SEARCH_WORDS = {
  flood: ['flood', 'floods', 'flooding', 'поплава', 'поплави', 'вардар', 'permbytje', 'përmbytje'],
  earthquake: ['earthquake', 'earthquakes', 'seismic', 'shaking', 'земјотрес', 'земјотреси', 'сеизмички', 'termet', 'tërmet'],
};
