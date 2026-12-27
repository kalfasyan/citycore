// Northern Ireland, GB: open map services that cover all of Northern Ireland.
// A city there takes all of it with REGIONS = [northernIreland] (cities/<id>/city.js); lib/city-parts.js says
// how a city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates, and why floods and noise are not here: regions/gb-northern-ireland.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city
// (scripts/fetch-buildings.py): until a city has it, it lists the layer in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it by country and region code. */
export const REGION = {
  id: 'gb-northern-ireland', name: 'Northern Ireland', country: 'GB',
  codes: ['GB-NIR'], // ISO 3166-2, as Nominatim gives it for a place
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  gsni: {
    title: 'GSNI GeoIndex: geology and groundwater', publisher: 'Geological Survey of Northern Ireland',
    licence: 'Open Government Licence v3.0', url: 'https://gsni.bgs.ac.uk/data-and-maps/wms-services.html', via: 'WMS (live)',
    note: 'The rock under Northern Ireland and the loose deposits on top of it, mapped at 1:10 000, and how much groundwater the rock can give, at 1:250 000. Contains Geological Survey of Northern Ireland materials © Crown Copyright 2026.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
const GSNI = 'https://map.bgs.ac.uk/arcgis/services/GeoIndex_GSNI';
export const OVERLAYS = [
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
  // Draws only at 1:75 594 or wider: the pictures of zoom 12 are enlarged closer in, and a click asks with a wide box.
  { id: 'aquifer', group: 'water', name: 'Groundwater in the rock', kind: 'wms', source: 'gsni',
    url: `${GSNI}/GSNI_Hydrogeology/MapServer/WMSServer`, layer: '2', opacity: 0.5, maxNativeZoom: 12, query: true,
    radius: 1100, radiusForScale: true, infoFormat: 'application/geo+json', fields: ['Class'],
    legend: {
      lead: 'How much water a well in the rock could give, by the kind of rock.',
      items: [
        { c: '#ffffff', label: 'High, through cracks in the rock' },
        { c: '#ffffcc', label: 'High, through cracks and between the grains' },
        { c: '#bee8ff', label: 'High, through cracks and hollows in limestone or chalk' },
        { c: '#ffd9bf', label: 'Moderate' },
        { c: '#d9ffcc', label: 'Limited' },
        { c: '#ffd1e8', label: 'Poor' },
      ],
      note: 'A coarse map of the whole region, so the edges are rough. It says nothing about floods or about the water from the tap.',
    },
    explain: 'How much water the rock deep below can hold and pass on. It tells whether a well could work here, not how good the water is.' },
  // Both draw only at 1:250 000 or closer, so from zoom 12.
  { id: 'bedrock', group: 'underground', name: 'Bedrock geology', kind: 'wms', source: 'gsni', minZoom: 12,
    url: `${GSNI}/GSNI_Geology_Landsat_WMS/MapServer/WMSServer`, layer: '9', opacity: 0.5, query: true,
    infoFormat: 'application/geo+json', fields: ['LEX_D', 'RCS_D', 'MIN_PERIOD'],
    explain: 'The solid rock under the soil and the loose ground, and how old it is.' },
  { id: 'superficial', group: 'underground', name: 'Loose deposits on top of the rock', kind: 'wms', source: 'gsni', minZoom: 12,
    url: `${GSNI}/GSNI_Geology_Landsat_WMS/MapServer/WMSServer`, layer: '10', opacity: 0.5, query: true,
    infoFormat: 'application/geo+json', fields: ['LEX_D', 'MIN_PERIOD'],
    none: 'No loose deposits mapped at this spot: the rock is close to the surface.',
    explain: 'The clay, sand and gravel that ice, rivers and the sea left on top of the rock.' },
];

// ---------- 6. Glossary ----------
// The services' field names (underscores are read as spaces) and codes, in plain words.
// Aquifer classes: GSNI's own help page, https://mapapps2.bgs.ac.uk/GSNI_Geoindex/LayerHelp/bedrock_aquifer.htm
export const GLOSSARY = {
  'lex d': 'name', 'rcs d': 'made of', 'min period': 'age (period)', class: 'water the rock can give',
  'bh(f)': 'high to moderate, through cracks in the rock',
  'bh(l-f)': 'high to moderate, through cracks and between the grains of the rock',
  'bh(f-k)': 'high to moderate, through cracks and hollows dissolved in the rock',
  'bm(f)': 'moderate, through cracks in the rock',
  'bl(f)': 'limited: small amounts are more common',
  'bp(f)': 'poor: small supplies at best',
  'raised tidal flat deposits': 'mud and sand of an old shore, now dry land',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  gsni: { text: 'GSNI GeoIndex map', url: () => 'https://mapapps2.bgs.ac.uk/GSNI_Geoindex/home.html' },
};

// ---------- 9. Names in the search box ----------
export const SEARCH_WORDS = {
  aquifer: ['groundwater', 'well', 'borehole', 'aquifer'],
  bedrock: ['geology', 'rock', 'basalt', 'sandstone'],
  superficial: ['sleech', 'boulder clay', 'geology'],
};
