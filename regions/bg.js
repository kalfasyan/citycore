// Bulgaria, BG: open map services of the national government that cover the whole country.
// A city in Bulgaria takes all of it with REGIONS = [bg] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/bg.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = { id: 'bg', name: 'Bulgaria', country: 'BG', overview: { country: ['groundwater'] } };

// ---------- 2. Publishers ----------
const EXEA = 'Executive Environment Agency (ИАОС)';
export const SOURCES = {
  exea_groundwater: {
    title: 'Groundwater bodies (Water Framework Directive)', publisher: `${EXEA}, for the Ministry of Environment and Water`,
    licence: 'No conditions apply to access and use (INSPIRE)',
    url: 'https://inspireportal.egov.bg/geonetwork/srv/api/records/661CD920-97C2-4911-9FDF-3CA81D265775', via: 'WMS (live)',
    note: 'The underground water of Bulgaria, divided into the bodies the country reports on to the EU.',
  },
  exea_industry: {
    title: 'Large industrial sites (Industrial Emissions Directive)', publisher: EXEA,
    licence: 'No constraints on use, as the publisher states in its record',
    url: 'https://inspireportal.egov.bg/geonetwork/srv/api/records/d7a5a078-9468-4905-b8e6-95f2cdd7691e', via: 'WMS (live)',
    note: 'Power stations, factories and other sites that fall under the EU rules for large polluters. Some have closed since.',
  },
};

// ---------- 3. Map layers ----------
const EXEA_WMS = 'https://inspire.eea.government.bg/geoserver/inspire/ows';
export const BASEMAPS = [];
export const OVERLAYS = [
  // Points: a click finds one from a few pixels away, so the click box is wider than for areas. The answer also has a
  // STATUS field, left out because it looks out of date (regions/bg.md).
  { id: 'industry', group: 'rules', name: 'Large industrial sites', kind: 'wms', source: 'exea_industry',
    url: EXEA_WMS, layer: 'inspire:PF.ProductionSiteIEDInstallations', opacity: 1, query: true, radius: 500,
    infoFormat: 'text/plain', fields: ['NAME'],
    none: 'No large industrial site is listed at this spot. Turn the layer on to see where they are.',
    explain: 'Power stations, factories, landfills and other sites big enough to fall under the EU rules on industrial pollution. The list also has sites that have closed, and smaller workshops are not on it.' },
  // Asked as text/plain: the JSON answer carries the whole outline, thousands of points.
  { id: 'groundwater', group: 'underground', name: 'Groundwater bodies', kind: 'wms', source: 'exea_groundwater',
    url: EXEA_WMS, layer: 'inspire:AM.WaterBodyForWFD.WFDGroundWaterBody', opacity: 0.6, query: true,
    infoFormat: 'text/plain', fields: ['NAME'],
    explain: 'The water stored in the ground under this spot, by the name the country gives it. Several can lie on top of each other. The name says where the water sits: in the pores of sand and gravel, or in cracks and caves in the rock. It does not say how deep the water is or whether you can drink it.' },
];

// ---------- 6. Glossary ----------
// Field names, looked up in lowercase.
export const GLOSSARY = { name: 'name' };

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  bg: {
    'Large industrial sites': 'Големи промишлени обекти',
    'Groundwater bodies': 'Подземни водни тела',
  },
};

// Everyday words for the layers in the search box, in English and Bulgarian.
export const SEARCH_WORDS = {
  industry: ['industry', 'factory', 'factories', 'power station', 'промишленост', 'завод', 'заводи', 'фабрика', 'тец', 'замърсители'],
  groundwater: ['groundwater', 'underground water', 'подземни води', 'подпочвени води', 'грунтови води'],
};
