// Romania, RO: open map services of the national government that cover the whole country.
// A city in Romania takes all of it with REGIONS = [ro] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/ro.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'ro', name: 'Romania', country: 'RO' };

// ---------- 2. Publishers ----------
export const SOURCES = {
  ro_nature: {
    title: 'Protected natural areas (INSPIRE)', publisher: 'Ministry of Environment, Waters and Forests (Romania)',
    licence: 'No conditions apply (INSPIRE)',
    url: 'https://inspire.mmap.ro/server/rest/services/INSPIRE/PS_view/MapServer/exts/InspireView/service?VERSION=1.3.0&SERVICE=WMS&REQUEST=GetCapabilities', via: 'WMS (live)',
    note: 'National parks, nature parks, reserves, Natura 2000 sites and other protected nature in Romania.',
  },
  ro_roadnoise: {
    title: 'Noise maps of the national roads (INSPIRE)', publisher: 'CNAIR, road research centre CESTRIN (Romania)',
    licence: 'No conditions apply (INSPIRE)',
    url: 'https://inspire-geoportal.ec.europa.eu/srv/api/records/%7B959FACD9-2626-448C-B982-D1B6A05475C5%7D', via: 'WMS (live)',
    note: 'Average noise over a whole day beside the busiest national roads and motorways, in the edition of January 2020. City streets are not on it.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [];
export const OVERLAYS = [
  // Layer 11 is "Protected Sites - Nature Conservation [Surface]": every kind of protected area in one layer.
  { id: 'protectednature', group: 'outdoors', name: 'Protected nature', kind: 'wms', source: 'ro_nature',
    url: 'https://inspire.mmap.ro/server/services/INSPIRE/PS_view/MapServer/WMSServer', layer: '11', opacity: 0.6,
    query: true, infoFormat: 'application/geo+json', fields: ['siteName', 'designation', 'legalFoundationDocument'],
    none: 'No protected natural area at this spot.',
    explain: 'Nature protected by law: national and nature parks, reserves and the European Natura 2000 sites. Building and other activities there have extra rules.' },
  // Layer 1 is "Noise Restriction Zone [Surface]". The bands lie on top of each other, so a click answers several: the
  // card shows the highest. The app asks for 5 answers and the lowest band is 55, so 75 can also mean more than 75.
  { id: 'roadnoise', group: 'rules', name: 'Noise from national roads', kind: 'wms', source: 'ro_roadnoise',
    url: 'https://gis.cestrin.ro/inspire/services/AM_Noise_View_LZSN/MapServer/WMSServer', layer: '1', opacity: 0.55,
    query: true, infoFormat: 'application/geo+json',
    value: { field: 'NoiseMeasure', unit: 'dB', digits: 0, valid: [35, 90], of: 'The top of a 5 dB band: 65 means between 60 and 65. Right on the road, 75 can also mean more.' },
    none: 'No noise figure at this spot. That does not mean it is quiet: only the busiest national roads and motorways are on this map, not city streets, trains or planes.',
    legend: {
      lead: 'Average noise over a whole day, with evening and night noise counted extra. Pale yellow at the edge is the quietest band (50 to 55 dB); the darker and redder, the louder.',
      note: 'No colour does not mean quiet: only the busiest national roads and motorways are on this map, not city streets.',
    },
    explain: 'How loud the busiest national roads and motorways are beside the road, averaged over day, evening and night. City streets, trains and planes are not on this map.' },
];

// ---------- 6. Glossary ----------
// For the names and values the services answer in. Designations: the IUCN and Natura 2000 code lists of INSPIRE,
// http://inspire.ec.europa.eu/codelist/IUCNDesignationValue and .../Natura2000DesignationValue.
export const GLOSSARY = {
  sitename: 'name', designation: 'kind of protection', legalfoundationdocument: 'legal document',
  protectedlandscapeorseascape: 'nature park (protected landscape)', nationalpark: 'national park', naturereserve: 'nature reserve',
  naturalmonument: 'natural monument', habitatspeciesmanagementarea: 'area managed for habitats and species',
  specialareaofconservation: 'Natura 2000, for habitats and species', siteofcommunityimportance: 'Natura 2000, for habitats and species',
  specialprotectionarea: 'Natura 2000, for birds', ramsar: 'wetland of international importance (Ramsar)', biospherereserve: 'UNESCO biosphere reserve',
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  ro: {
    'Protected nature': 'Arii naturale protejate',
    'Noise from national roads': 'Zgomotul drumurilor naționale',
  },
};

// Everyday Romanian for the layers in the search box.
export const SEARCH_WORDS = {
  protectednature: ['arii protejate', 'arie protejată', 'parc natural', 'parc național', 'rezervație', 'natura 2000'],
  roadnoise: ['zgomot', 'zgomotul traficului', 'hartă de zgomot'],
};
