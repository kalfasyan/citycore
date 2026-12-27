// Lithuania, LT: open map services of the national government that cover the whole country.
// A city in Lithuania takes all of it with REGIONS = [lt] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/lt.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'lt', name: 'Lithuania', country: 'LT' };

const INSPIRE = 'https://www.inspire-geoportal.lt/geoserver';
const record = (id) => `https://www.inspire-geoportal.lt/geonetwork/srv/api/records/${id}`;

// ---------- 2. Publishers ----------
export const SOURCES = {
  lt_risks: {
    title: 'Natural risk zones (INSPIRE)', publisher: 'Environmental Protection Agency and Lithuanian Geological Survey, through the Construction Sector Development Agency (geoportal.lt)',
    licence: 'CC BY 4.0', url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/a72edbdc-7c24-428c-a085-b3b4b7c4d28d', via: 'WMS (live)',
    note: 'Land that rivers and the sea can flood, and places where the ground can slide or sink.',
  },
  lt_noise: {
    title: 'Human health and safety: strategic noise maps (INSPIRE)', publisher: 'Construction Sector Development Agency (geoportal.lt)',
    licence: 'CC BY 4.0', url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/b56af818-89f6-47c4-997c-f3501a4bb552', via: 'WMS (live)',
    note: 'Noise in the large cities and along main roads and railways, calculated for the European noise directive.',
  },
  lt_soil: {
    title: 'Soil map 1:10 000 (INSPIRE)', publisher: 'Construction Sector Development Agency (geoportal.lt), from the national soil database Dirv_DB10LT',
    licence: 'CC BY 4.0', url: record('fd071af5-3753-4c51-a625-01b0c0cee9da'), via: 'WMS (live)',
    note: 'Kinds of soil on farmland and other open land. Built-up areas are mostly blank.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [];
// Clicks ask for text/plain: the JSON answer carries whole outlines (one flood area has 480 000 points).
export const OVERLAYS = [
  // Draws at 1:10 000 or closer: from zoom 16. A click answers day-evening-night bands first, then night ones,
  // stacked: the card shows the highest. `measure` is the bottom of a 5 dB band.
  { id: 'noise', group: 'rules', name: 'Traffic noise', kind: 'wms', source: 'lt_noise',
    url: `${INSPIRE}/hh/wms`, layer: 'HH.HealthDeterminantMeasure.Noise', opacity: 0.6, minZoom: 16,
    query: true, infoFormat: 'text/plain',
    value: { field: 'measure', unit: 'dB', digits: 0, valid: [35, 90], of: 'The loudest band at this spot, and the bottom of it: 60 means 60 dB or a little more.' },
    none: 'No noise figure at this spot: it is below the lowest band, or the noise here was not calculated.',
    legend: {
      lead: 'Calculated average noise. The darker the red, the louder.',
      note: 'Bands for the whole day and for the night lie on top of each other, so the colours add up. No colour does not mean silent.',
    },
    explain: 'How loud traffic is here on average, calculated for the current national noise maps (valid from 2024 to 2028). It is a calculation, not a measurement, and leaves out neighbours, building sites and nightlife.' },
  // Draws from zoom 15.
  { id: 'flood', group: 'water', name: 'River flood zones', kind: 'wms', source: 'lt_risks',
    url: `${INSPIRE}/nz/wms`, layer: 'NZ.Flood', opacity: 0.6, minZoom: 15,
    query: true, infoFormat: 'text/plain', fields: ['qualitativelikelihood', 'description'],
    none: 'Not in a mapped flood zone. Cloudbursts and small streams are not on this map.',
    legend: {
      lead: 'Land that can flood, and how often to expect it.',
      items: [['#20ae24', 'once in 10 years (10% chance a year)'], ['#f69a47', 'once in 100 years (1% a year)'], ['#e45475', 'once in 1000 years (0.1% a year)']].map(([c, label]) => ({ c, label })),
      // In both languages: map keys are not translated, and this is a warning.
      note: 'The zones lie on top of each other, so green can be hidden under orange: tap a spot to see all of them. No colour does not mean no risk. / Zonos dengia viena kitą: palieskite vietą, kad pamatytumėte visas. Jei spalvos nėra, tai nereiškia, kad pavojaus nėra.',
    },
    explain: 'Land that rivers can flood after snowmelt or heavy rain (on the coast, the sea too), and how often to expect it. From the national flood maps.' },
  { id: 'unstableground', group: 'underground', name: 'Unstable ground', kind: 'wms', source: 'lt_risks',
    url: `${INSPIRE}/nz/wms`, layer: 'NZ.NaturalGroundInstability,NZ.NaturalGroundMovement,NZ.AnthropogenicGroundInstability', opacity: 0.6,
    query: true, infoFormat: 'text/plain', fields: ['specifichazardtype_title', 'hazardcategory_title'],
    none: 'No unstable ground mapped at this spot. That is not a guarantee: a steep slope can still move.',
    explain: 'Places the geological survey marks because the ground can slide, sink or be pressed together, by nature or because of people. Only some areas were studied.' },
  // Draws at 1:10 000 or closer: from zoom 16, as thin outlines.
  { id: 'soil', group: 'underground', name: 'Soil types', kind: 'wms', source: 'lt_soil',
    url: `${INSPIRE}/so/wms`, layer: 'SO.SoilBody', opacity: 0.8, minZoom: 16,
    query: true, infoFormat: 'text/plain', fields: ['soilbodylabel'],
    none: 'No soil mapped here. Built-up areas are mostly blank on this map.',
    legend: { lead: 'Each outline is one kind of soil. Tap inside it for its code.' },
    explain: 'The code of the soil in the Lithuanian classification. Its first letters give the group: SD sandy soil (Arenosol), AD river-valley soil (Fluvisol), RD brown soil (Cambisol), ID Luvisol, JI Retisol, PL Planosol, JD Podzol.' },
];

// ---------- 6. Glossary ----------
// For the field names and values the services answer in.
export const GLOSSARY = {
  qualitativelikelihood: 'how likely', description: 'cause',
  'floods with a high probability': 'high chance, about once in 10 years', 'floods with a medium probability': 'medium chance, about once in 100 years',
  'floods with a low probability, or extreme event scenarios': 'low chance, about once in 1000 years',
  'areas of flood caused by snow melting and rains': 'snowmelt and rain', 'areas of flooded coastal': 'the sea or the lagoon',
  'specifichazardtype title': 'what is known', 'hazardcategory title': 'kind of risk', null: 'not recorded',
  'compressible ground': 'soft ground that gives way under weight', 'groundwater abstraction': 'ground affected by pumping up groundwater',
  'natural ground instability': 'slopes that can slide, by nature', 'natural ground movement': 'ground that can move, by nature',
  'anthropogenic ground instability': 'unstable because of people',
  soilbodylabel: 'soil code',
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  lt: {
    'Traffic noise': 'Transporto triukšmas',
    'River flood zones': 'Upių potvynių zonos',
    'Unstable ground': 'Nestabilus gruntas',
    'Soil types': 'Dirvožemio tipai',
  },
};

// Everyday Lithuanian for the layers in the search box.
export const SEARCH_WORDS = {
  noise: ['triukšmas', 'triukšmo žemėlapis', 'eismo triukšmas'],
  flood: ['potvynis', 'potvyniai', 'potvynių zona', 'užliejama teritorija'],
  unstableground: ['nuošliauža', 'nuošliaužos', 'gruntas'],
  soil: ['dirvožemis', 'dirvožemiai', 'dirva'],
};
