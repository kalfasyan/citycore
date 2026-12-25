// France, FR: open map services of the State that cover the whole country, most of them on IGN's Géoplateforme.
// A city in France takes all of it with REGIONS = [fr] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/fr.md.
//
// The layer 'buildingheights' draws a file saved per city (scripts/fetch-buildings.py): until a city has it,
// it lists it in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'fr', name: 'France', country: 'FR',
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  ign_ortho: {
    title: 'Aerial photos (BD ORTHO)', publisher: "Institut national de l'information géographique et forestière (IGN)",
    licence: 'Licence Ouverte / Open Licence 2.0', url: 'https://www.data.gouv.fr/datasets/bd-ortho-r', via: 'WMTS (live)',
    note: 'The newest aerial photo of every place in France, 20 cm sharp, flown again about every three years.',
  },
  ign_ortho_old: {
    title: 'Aerial photos of 1950 to 1965 (BD ORTHO Historique)', publisher: "Institut national de l'information géographique et forestière (IGN)",
    licence: 'Licence Ouverte / Open Licence 2.0', url: 'https://www.data.gouv.fr/datasets/bd-ortho-r-historique', via: 'WMTS (live)',
    note: 'Old aerial photos, scanned and laid over the map of today. Neighbouring areas can be from different years.',
  },
  ign_plan: {
    title: 'Plan IGN', publisher: "Institut national de l'information géographique et forestière (IGN)",
    licence: 'Licence Ouverte / Open Licence 2.0', url: 'https://www.data.gouv.fr/datasets/plan-ign', via: 'WMTS (live)',
    note: "The national mapping agency's own map, for use on a screen.",
  },
  ign_topo: {
    title: 'Buildings (BD TOPO)', publisher: "Institut national de l'information géographique et forestière (IGN)",
    licence: 'Licence Ouverte / Open Licence 2.0', url: 'https://www.data.gouv.fr/datasets/bd-topo-r', via: 'WMS (live)',
    note: 'Every building in the official large-scale map, with its height and use, and often its number of floors and year.',
  },
  gpu: {
    title: "Planning rules and restrictions (Géoportail de l'urbanisme)", publisher: 'French State, with the towns and ministries that publish their plans there; served by IGN',
    licence: 'Licence Ouverte (open licence)', url: 'https://www.data.gouv.fr/dataservices/672cf67520c9ae9747b4015c', via: 'WMS (live)',
    note: 'Land use plans, and the public restrictions on land: listed monuments, protected sites, risk plans. For information: the signed documents decide.',
  },
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
const wmts = (layer, style, format) =>
  `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${style}&FORMAT=${format}`
  + '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
export const BASEMAPS = [
  { id: 'ortho', name: 'Aerial photo (latest)', source: 'ign_ortho', maxNativeZoom: 19, url: wmts('ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'image/jpeg') },
  { id: 'ortho1950', name: 'Aerial photo (1950 to 1965)', source: 'ign_ortho_old', maxNativeZoom: 18, url: wmts('ORTHOIMAGERY.ORTHOPHOTOS.1950-1965', 'BDORTHOHISTORIQUE', 'image/png') },
  { id: 'planign', name: 'Official map (Plan IGN)', source: 'ign_plan', maxNativeZoom: 19, url: wmts('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'image/png') },
];

// IGN allows 50 requests a second from one address (https://www.data.gouv.fr/dataservices/api-geoplateforme-diffusion-dimages-wms-vecteur).
export const HOSTS = { 'data.geopf.fr': { concurrency: 4, gap: 50, ttl: 3600e3 } };

const GPF = 'https://data.geopf.fr/wms-v/ows'; // takes at most two layers at once
// text/plain leaves the outlines out; the JSON answers carry thousands of points.
const PLAIN = ['text/plain', 'text/html'];
export const OVERLAYS = [
  // Two layers: the town's plan, and the separate plans of protected old centres (PSMV), which are holes in the first.
  { id: 'zoning', group: 'rules', name: 'Land use plan (zones)', kind: 'wms', source: 'gpu',
    url: GPF, layer: 'zone_secteur,zone_secteur_psmv', opacity: 0.45, query: true, minZoom: 13, infoFormat: PLAIN,
    fields: ['libelle', 'libelong'],
    none: 'No zone published for this spot. The town may have no plan, or not have put it online.',
    explain: "What may be built where, from the town's own plan. The letters on the map are the zone: U is built-up, AU is to be built later, A is farmland, N is nature. The plan's rules say how high and how dense." },
  { id: 'heritage', group: 'rules', name: 'Listed monuments and their surroundings', kind: 'wms', source: 'gpu',
    url: GPF, layer: 'monument_historique', opacity: 0.6, query: true, minZoom: 15, infoFormat: PLAIN,
    fields: ['nomsuplitt', 'typeass'],
    explain: 'Dots mark the listed monuments. Stripes mark the area around one, often 500 metres wide, where changing how a building looks needs the opinion of the State architect. Up to three are named here; there can be more.' },
  { id: 'sites', group: 'rules', name: 'Protected sites and landscapes', kind: 'wms', source: 'gpu',
    url: GPF, layer: 'monument_naturel_site', opacity: 0.6, query: true, infoFormat: PLAIN,
    fields: ['nomsuplitt'],
    explain: 'Places protected by law for their beauty or their history, such as parks, squares, riverbanks and whole quarters. Work there has to be announced or approved first.' },
  { id: 'riskplans', group: 'rules', name: 'Risk plans and safety zones', kind: 'wms', source: 'gpu',
    url: GPF, layer: 'securite_publique', opacity: 0.6, query: true, infoFormat: PLAIN,
    fields: ['nomsuplitt'],
    none: 'No risk plan published for this spot. That does not mean no risk.',
    explain: 'Where building has extra rules because of a danger, such as floods or sinking ground. Click to read which plan applies. It shows where the rules are, not how deep the water could get.' },
  // JSON here: a building is a small outline, and what is not known comes as empty instead of the word "null".
  { id: 'buildings', group: 'surface', name: 'Buildings (official map)', kind: 'wms', source: 'ign_topo',
    url: GPF, layer: 'BDTOPO-GEOPO-BATI_WLD_WGS84G', opacity: 0.6, query: true, minZoom: 15, infoFormat: 'application/json',
    fields: ['hauteur', 'nombre_d_etages', 'usage_1', 'date_d_apparition'],
    explain: 'Every building in the official map. Click one for its height, floors and use, and when it was built, if known. For old buildings the date is often a guess: 1 January means only the year, or the period, is known.' },
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
];

// ---------- 6. Glossary ----------
// French to English, for the names and values the services answer in.
export const GLOSSARY = {
  // field names (underscores read as spaces)
  libelle: 'zone', libelong: 'kind of zone', nomsuplitt: 'name', typeass: 'what applies here',
  hauteur: 'height in metres', 'nombre d etages': 'floors', 'usage 1': 'use', 'date d apparition': 'built',
  // values
  'zone naturelle et forestière': 'nature and forest',
  'monument historique': 'the listed monument itself', 'périmètre des abords': "a monument's protected surroundings",
  résidentiel: 'homes', 'commercial et services': 'shops, offices and services', industriel: 'industry', religieux: 'religious',
  sportif: 'sports', agricole: 'farming', annexe: 'outbuilding', indifférencié: 'not specified',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  default: { text: 'cartes.gouv.fr (the national map viewer)', url: () => 'https://cartes.gouv.fr/' },
  gpu: { text: "Géoportail de l'urbanisme", url: () => 'https://www.geoportail-urbanisme.gouv.fr/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  fr: {
    'Aerial photo (latest)': 'Photo aérienne (la plus récente)',
    'Aerial photo (1950 to 1965)': 'Photo aérienne (1950 à 1965)',
    'Official map (Plan IGN)': 'Carte officielle (Plan IGN)',
    'Land use plan (zones)': "Plan local d'urbanisme (zones)",
    'Listed monuments and their surroundings': 'Monuments historiques et leurs abords',
    'Protected sites and landscapes': 'Sites classés et inscrits',
    'Risk plans and safety zones': 'Plans de prévention des risques et zones de sécurité',
    'Buildings (official map)': 'Bâtiments (carte officielle)',
    'Buildings by height': 'Bâtiments selon leur hauteur',
  },
};

// Everyday French for the layers in the search box.
export const SEARCH_WORDS = {
  zoning: ['plu', "plan local d'urbanisme", 'urbanisme', 'zonage'],
  heritage: ['monument historique', 'monuments historiques', 'patrimoine'],
  sites: ['site classé', 'site inscrit'],
  riskplans: ['inondation', 'inondations', 'zone inondable', 'ppri', 'risques', 'carrières'],
  buildings: ['bâtiment', 'bâtiments'],
};
