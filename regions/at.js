// Austria, AT: open map services that cover the whole country.
// A city in Austria takes all of it with REGIONS = [austria] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates, and why geology and national flood maps are not here: regions/at.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city
// (scripts/fetch-buildings.py): until a city has it, it lists the layer in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'at', name: 'Austria', country: 'AT',
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  basemap_at: {
    title: 'Aerial photos of Austria (basemap.at Orthofoto)', publisher: 'basemap.at (the Austrian federal states and their partners)',
    licence: 'CC BY 4.0', url: 'https://basemap.at/', via: 'Map tiles (live)',
    note: 'Datenquelle: basemap.at. Photos taken from a plane, put together from the newest flight of each state, so the date differs from place to place.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'basemap_at', url: 'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg', maxNativeZoom: 19 },
];

export const OVERLAYS = [
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
];

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  de: {
    'Aerial photo (latest)': 'Luftbild (neuestes)',
    'Buildings by height': 'Gebäude nach Höhe',
  },
};

// Everyday German for the layers in the search box.
export const SEARCH_WORDS = {
  buildingheights: ['gebäudehöhe', 'hochhaus', 'hochhäuser'],
};
