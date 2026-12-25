// Spain, ES: open map services of the national government that cover the whole country.
// A city in Spain takes all of it with REGIONS = [es] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/es.md. What a region of Spain publishes itself
// (land use plans, its own flood map) belongs in a pack of its own, e.g. regions/es-valencia.js, next to this one.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'es', name: 'Spain', country: 'ES',
  // Layers for the start map (js/start.js): looked at with all of mainland Spain in view, 2026-12-24.
  overview: { country: ['flood100', 'earthquakes'] },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  pnoa: {
    title: 'PNOA aerial photos', publisher: 'Instituto Geográfico Nacional (IGN) / Sistema Cartográfico Nacional',
    licence: 'CC BY 4.0 scne.es',
    url: 'https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf',
    via: 'WMTS (live)',
    note: 'The newest aerial photo of every place in Spain, 25 to 50 cm sharp. Neighbouring areas can be from different years.',
  },
  ign_sismos: {
    title: 'Earthquake catalogue', publisher: 'Instituto Geográfico Nacional (IGN)',
    licence: 'CC BY 4.0',
    url: 'https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf',
    via: 'WMS (live)',
    note: 'Earthquakes recorded by the national seismic network, and older ones known from reports.',
  },
  snczi: {
    title: 'Flood hazard maps (SNCZI)', publisher: 'Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO)',
    licence: 'Free to use with credit to the ministry',
    url: 'https://www.idee.es/csw-codsi-idee/srv/api/records/f6c6eaac-2126-4a43-909f-3467380e6cde',
    via: 'WMS (live)',
    note: 'How deep the water could get in the stretches of river and coast studied for the EU Floods Directive. Other places have not been studied.',
  },
  igme: {
    title: 'Continuous geological map of Spain (GEODE), 1:50 000', publisher: 'Instituto Geológico y Minero de España (IGME-CSIC)',
    licence: 'IGME licence: free reuse, also commercial, with credit',
    url: 'https://info.igme.es/media/Pdfs/LicUsoIGME_GENERICA_2022.pdf',
    via: 'WMS (live)',
    note: 'The rock or loose ground at the surface and its age, mapped at 1:50 000 (1:25 000 on the islands). © IGME-CSIC.',
  },
};

// ---------- 3. Map layers ----------
export const BASEMAPS = [
  { id: 'pnoa', name: 'Aerial photo (latest)', source: 'pnoa', maxNativeZoom: 19,
    url: 'https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default'
      + '&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}' },
];

const FLOODS = 'https://servicios.idee.es/wms-inspire/riesgos-naturales/inundaciones';
// The service's own river legend (leyendas/riesgos-naturales-fluvial.png), read 2026-12-22.
const DEPTHS = {
  lead: 'How deep the water could get.',
  items: [['#1fe0ff', 'less than 0.2 m'], ['#1fbffb', '0.2 to 0.4 m'], ['#1a97f0', '0.4 to 0.7 m'], ['#1373ec', '0.7 to 1 m'], ['#0c4ee2', '1 to 1.5 m'], ['#0427dc', '1.5 to 2 m'], ['#0000b0', 'more than 2 m']]
    .map(([c, label]) => ({ c, label })),
  // In both languages: map keys are not translated, and this is a warning.
  note: 'No colour does not mean no risk: only some rivers and stretches of coast have been studied. / Sin color no significa sin riesgo: solo se han estudiado algunos ríos y tramos de costa.',
};
const NO_FLOOD = 'No flood water mapped at this spot. That does not mean no risk: only some rivers and stretches of coast have been studied.';
export const OVERLAYS = [
  // GetFeatureInfo answers the depth in metres as GRAY_INDEX. -3 (beside a studied stretch) and 3.4e38 (elsewhere)
  // both mean no flood water mapped, hence `valid` (es.md).
  { id: 'flood10', group: 'water', name: 'River floods: high chance (1 in 10 years)', kind: 'wms', source: 'snczi',
    url: FLOODS, layer: 'NZ.Flood.FluvialT10', opacity: 0.7, legend: DEPTHS,
    query: true, infoFormat: 'application/json', none: NO_FLOOD,
    value: { field: 'GRAY_INDEX', unit: 'm deep', digits: 1, valid: [0, 100], of: 'How deep the water could get here in a flood that comes about once every 10 years.' },
    explain: 'Where rivers and dry streams could flood about once every 10 years, and how deep. Only studied stretches are on this map: a place without colour can still flood.' },
  { id: 'flood100', group: 'water', name: 'Floods: medium chance (1 in 100 years)', kind: 'wms', source: 'snczi',
    url: FLOODS, layer: 'NZ.Flood.FluvialT100,NZ.Flood.MarinaT100', opacity: 0.7, legend: DEPTHS,
    query: true, infoFormat: 'application/json', none: NO_FLOOD,
    value: { field: 'GRAY_INDEX', unit: 'm deep', digits: 1, valid: [0, 100], of: 'How deep the water could get here in a flood that comes about once every 100 years.' },
    explain: 'Where rivers, dry streams or the sea could flood about once every 100 years, and how deep. Only studied stretches are on this map: a place without colour can still flood.' },
  { id: 'flood500', group: 'water', name: 'Floods: low chance (1 in 500 years)', kind: 'wms', source: 'snczi',
    url: FLOODS, layer: 'NZ.Flood.FluvialT500,NZ.Flood.MarinaT500', opacity: 0.7, legend: DEPTHS,
    query: true, infoFormat: 'application/json', none: NO_FLOOD,
    value: { field: 'GRAY_INDEX', unit: 'm deep', digits: 1, valid: [0, 100], of: 'How deep the water could get here in a flood that comes about once every 500 years.' },
    explain: 'Where rivers, dry streams or the sea could flood in a very rare storm, about once every 500 years, and how deep. Only studied stretches are on this map: a place without colour can still flood.' },
  // Layer '1' is "Recintos geología". It draws from 1:300 000 on.
  { id: 'geology', group: 'underground', name: 'Geology (rock and loose ground)', kind: 'wms', source: 'igme',
    url: 'https://mapas.igme.es/gis/services/Cartografia_Geologica/IGME_Geode_50/MapServer/WMSServer', layer: '1', opacity: 0.55, minZoom: 11,
    query: true, infoFormat: 'application/geo+json', fields: ['Descripción Unidad Geológica', 'Edad Inferior', 'Edad Superior'],
    explain: 'What the ground is made of at the surface: solid rock, or sand, gravel and clay left by rivers, slopes and the sea, and how old it is.' },
  { id: 'earthquakes', group: 'underground', name: 'Recorded earthquakes', kind: 'wms', source: 'ign_sismos',
    url: 'https://www.ign.es/wms-inspire/geofisica', layer: 'NZ.ObservedEvent', opacity: 0.8,
    explain: 'Earthquakes recorded in the national catalogue. Bigger, redder dots are stronger ones; most are too weak to feel.' },
];

// ---------- 6. Glossary ----------
// Spanish to English, for the names and values the services answer in.
export const GLOSSARY = {
  'descripción unidad geológica': 'ground or rock', 'edad inferior': 'oldest age', 'edad superior': 'youngest age',
  holoceno: 'Holocene (the last 11,700 years)', pleistoceno: 'Pleistocene (2.6 million to 11,700 years ago)',
  plioceno: 'Pliocene (5 to 2.6 million years ago)', mioceno: 'Miocene (23 to 5 million years ago)',
  'llanura de inundación': 'floodplain, ground laid down by a river when it floods',
  'manto de arroyada': 'sheet-wash deposit, soil spread by heavy rain',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  snczi: { text: 'SNCZI flood map viewer', url: () => 'https://sig.mapama.gob.es/snczi/' },
  igme: { text: 'IGME map viewer', url: () => 'https://info.igme.es/visor/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  es: {
    'Aerial photo (latest)': 'Foto aérea (la más reciente)',
    'River floods: high chance (1 in 10 years)': 'Inundaciones de ríos: probabilidad alta (1 cada 10 años)',
    'Floods: medium chance (1 in 100 years)': 'Inundaciones: probabilidad media (1 cada 100 años)',
    'Floods: low chance (1 in 500 years)': 'Inundaciones: probabilidad baja (1 cada 500 años)',
    'Geology (rock and loose ground)': 'Geología (rocas y suelos sueltos)',
    'Recorded earthquakes': 'Terremotos registrados',
  },
};

// Everyday Spanish for the layers in the search box.
export const SEARCH_WORDS = {
  flood100: ['inundación', 'inundaciones', 'zona inundable', 'zonas inundables', 'riada', 'gota fría', 'dana'],
  geology: ['geología', 'mapa geológico', 'roca', 'tipo de suelo'],
  earthquakes: ['terremoto', 'terremotos', 'sismo', 'sismos', 'seísmo'],
};
