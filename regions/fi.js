// Finland, FI: open map services of the national agencies that cover the whole country.
// A city in Finland takes all of it with REGIONS = [fi] (cities/<id>/city.js); lib/city-parts.js says how a
// city changes, adds or leaves out something. Written like sections 2 to 8 of a city file.
// Endpoints, layer names, licences and check dates: regions/fi.md.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'fi', name: 'Finland', country: 'FI',
  // Layers for the start map (js/start.js): looked at with all of Finland in view, 2026-12-27.
  overview: { country: ['bedrock'] },
};

// ---------- 2. Publishers ----------
const CC = 'CC BY 4.0';
export const SOURCES = {
  museovirasto: {
    title: 'Protected sites of the cultural environment', publisher: 'Museovirasto (Finnish Heritage Agency)', licence: CC,
    url: 'https://www.museovirasto.fi/en/services-and-guidelines/data-systems/kulttuuriympaeristoen-tietojaerjestelmae/kulttuuriympaeristoen-paikkatietoaineistot',
    via: 'WMS (live)',
    note: 'The national registers of protected buildings and ancient remains, and the inventory of nationally important built environments (RKY).',
  },
  syke_floods: {
    title: 'Flood hazard zones', publisher: 'Suomen ympäristökeskus (Syke, Finnish Environment Institute)', licence: CC,
    url: 'https://www.syke.fi/en/environmental-data/use-license-and-responsibilities', via: 'WMS (live)',
    note: 'How deep the water could stand in floods from the sea and from rivers, in the areas that have been studied. Not cloudbursts.',
  },
  syke_nature: {
    title: 'Nature reserves and groundwater areas', publisher: 'Suomen ympäristökeskus (Syke, Finnish Environment Institute)', licence: CC,
    url: 'https://www.syke.fi/en/environmental-data/use-license-and-responsibilities', via: 'WMS (live)',
    note: 'Protected nature on state and private land, and the groundwater areas mapped for water supply.',
  },
  gtk: {
    title: 'Soil map 1:20 000, acid sulphate soils 1:250 000 and bedrock map 1:1 000 000', publisher: 'Geologian tutkimuskeskus (GTK, Geological Survey of Finland)', licence: CC,
    url: 'https://www.gtk.fi/en/open-licence/', via: 'WMS (live)',
    note: 'The soil about one metre down, where acid soils are likely, and the solid rock below, in broad strokes.',
  },
};

// ---------- 3. Map layers ----------
const HERITAGE = 'https://geoserver.museovirasto.fi/geoserver/rajapinta_suojellut/wms';
const SYKE = 'https://paikkatiedot.ymparisto.fi/geoserver';
const SOIL = 'https://gtkdata.gtk.fi/arcgis/services/Rajapinnat/GTK_Maapera_WMS/MapServer/WMSServer';
const ROCK = 'https://gtkdata.gtk.fi/arcgis/services/Rajapinnat/GTK_Kalliopera_WMS/MapServer/WMSServer';
// In three languages: map keys are not translated, and this is a warning.
const NOT_STUDIED = 'No colour does not mean no risk: only studied places are on this map, and cloudbursts are not. / '
  + 'Väritön ei tarkoita riskitöntä: kartalla ovat vain selvitetyt alueet, eivätkä rankkasateet ole mukana. / '
  + 'Ingen färg betyder inte ingen risk: bara undersökta områden finns med, och skyfall gör det inte.';
const NO_FLOOD = 'No flood water mapped at this spot. That does not mean no risk: only some places have been studied, and cloudbursts are not on this map.';
// The publisher's classes; colours read from a picture of its legend, 2026-12-27.
const floodKey = (lead) => ({
  lead,
  items: [['#7dccea', 'less than 0.5 m deep'], ['#5299cf', '0.5 to 1 m'], ['#2967b4', '1 to 2 m'], ['#01319d', '2 to 3 m'], ['#00276d', 'more than 3 m'],
    ['#c29bde', 'flooded, depth not known'], ['#cdffff', 'sea, lake or river']].map(([c, label]) => ({ c, label })),
  note: `Hatched: protected by flood barriers. ${NOT_STUDIED}`,
});

// All checked 2026-12-27. GeoServer is asked for text/plain, as its JSON carries whole outlines; GTK's GeoJSON has none.
export const OVERLAYS = [
  { id: 'builtheritage', group: 'rules', name: 'Valuable built areas (RKY)', kind: 'wms', source: 'museovirasto',
    url: HERITAGE, layer: 'rky_alue', opacity: 0.6, query: true, infoFormat: 'text/plain', fields: ['kohdenimi'],
    explain: 'Areas that matter to the whole country for how they were built: old streets, villages, factories, forts. New plans have to take their value into account.' },
  // Points as well as areas: a wider click box, so that a building is found from its walls too.
  { id: 'monuments', group: 'rules', name: 'Protected buildings', kind: 'wms', source: 'museovirasto',
    url: HERITAGE, layer: 'suojellut_rakennukset_alue,suojellut_rakennukset_piste', opacity: 0.8, minZoom: 11, query: true, radius: 60,
    infoFormat: 'text/plain', fields: ['kohdenimi', 'rakennusnimi', 'suojelun_tila'],
    none: 'No nationally protected building at this spot. A town plan can protect a building too, and that is not on this map.',
    explain: 'Buildings protected by national law, such as churches, stations and state buildings. Changing them needs permission. Buildings protected only by a town plan are not on this map.' },
  { id: 'remains', group: 'rules', name: 'Ancient remains', kind: 'wms', source: 'museovirasto',
    url: HERITAGE, layer: 'muinaisjaannos_alue,muinaisjaannos_piste', opacity: 0.7, minZoom: 11, query: true, infoFormat: 'text/plain',
    fields: ['kohdenimi', 'tyyppi', 'alatyyppi', 'ajoitus'],
    explain: 'Traces of earlier people, from Stone Age camps to old town centres and First World War forts. The law protects them all, known or not: digging there needs permission.' },
  // Drawn between 1:300 000 and 1:1 000.
  { id: 'floodsea', group: 'water', name: 'Sea floods (1 in 100 years)', kind: 'wms', source: 'syke_floods',
    url: `${SYKE}/inspire_nz/wms`, layer: 'NZ.Tulvavaaravyohykkeet_Meritulva_1_100a', opacity: 0.7, minZoom: 11, maxNativeZoom: 19, query: true,
    infoFormat: 'text/plain', fields: ['syvsuojluokka'], none: NO_FLOOD, legend: floodKey('How deep the water could stand when the sea is very high.'),
    explain: 'Land the sea could cover about once in 100 years, and how deep. Water that is always there is coloured too.' },
  { id: 'floodriver', group: 'water', name: 'River floods (1 in 100 years)', kind: 'wms', source: 'syke_floods',
    url: `${SYKE}/inspire_nz/wms`, layer: 'NZ.Tulvavaaravyohykkeet_Vesistotulva_1_100a', opacity: 0.7, minZoom: 11, maxNativeZoom: 19, query: true,
    infoFormat: 'text/plain', fields: ['syvsuojluokka', 'nimi'], none: NO_FLOOD, legend: floodKey('How deep the water could stand when a river or lake floods.'),
    explain: 'Land that rivers and lakes could cover about once in 100 years, and how deep. Water that is always there is coloured too.' },
  // Drawn and answered only from 1:2 000 outwards, so the click box is wide enough for that scale.
  { id: 'groundwater', group: 'water', name: 'Groundwater areas', kind: 'wms', source: 'syke_nature',
    url: `${SYKE}/inspire_ge/wms`, layer: 'GE.Groundwaterbody', opacity: 0.9, maxNativeZoom: 18, query: true, radius: 40, radiusForScale: true,
    infoFormat: 'text/plain', fields: ['nimi', 'alueluokka_selite', 'subtype', 'tilakemia', 'tilamaara'],
    none: 'Not in a mapped groundwater area.',
    explain: 'Sand and gravel ground that holds water good enough for drinking. What people do here can spoil it, so extra care and permits apply. The inner line is where rain turns into groundwater.' },
  { id: 'reserves', group: 'outdoors', name: 'Nature reserves', kind: 'wms', source: 'syke_nature',
    url: `${SYKE}/inspire_ps/wms`, layer: 'PS.ProtectedSitesYksityistenMaillaOlevaLuonnonsuojelualue,PS.ProtectedSitesValtionOmistamaLuonnonsuojelualue',
    opacity: 0.6, query: true, infoFormat: 'text/plain', fields: ['nimi', 'tyyppinimi', 'paatpvm'],
    explain: 'Protected nature: national parks and other reserves of the state, and reserves on private or town land. Each has its own rules, and some places are closed while birds nest.' },
  { id: 'soil', group: 'underground', name: 'Soil types', kind: 'wms', source: 'gtk',
    url: SOIL, layer: 'maapera_20k_pohjamaalajit', opacity: 0.6, query: true, infoFormat: 'application/geo+json', fields: ['POHJAMAALAJI'],
    // The publisher's classes, the common ones; colours read from a picture of its legend, 2026-12-27.
    legend: {
      lead: 'What the ground is made of, about one metre down.',
      items: [['#ff7f83', 'rock at or near the surface'], ['#f6e0b7', 'till (mixed soil left by the ice)'], ['#73b575', 'gravel'], ['#c9eabb', 'sand'], ['#ffffb4', 'fine sand'],
        ['#e7beff', 'very fine sand'], ['#e3e3ff', 'silt'], ['#b5defe', 'clay'], ['#b5b5b5', 'mud'], ['#cecece', 'peat']].map(([c, label]) => ({ c, label })),
      note: 'Black stripes: filled ground, or not mapped.',
    },
    explain: 'What you would find about one metre down: rock, clay, sand, till or peat. City centres are often not mapped, because people have dug and filled there for so long.' },
  { id: 'acidsoil', group: 'underground', name: 'Acid sulphate soils', kind: 'wms', source: 'gtk',
    url: SOIL, layer: 'happamat_sulfaattimaat_250k_alueet', opacity: 0.55, query: true, infoFormat: 'application/geo+json', fields: ['ESIINTYMISEN_TODENNAKOISYYS'],
    legend: {
      lead: 'How likely acid sulphate soil is.',
      items: [['#e60100', 'likely'], ['#fea900', 'possible'], ['#71b4ff', 'unlikely'], ['#005ee3', 'very unlikely']].map(([c, label]) => ({ c, label })),
      note: 'An overview map: a building site needs its own soil samples.',
    },
    explain: 'Old sea-bed soils along the coast. Left wet they do no harm; dug up or drained they turn sour, which can kill fish and eat into concrete and steel.' },
  { id: 'bedrock', group: 'underground', name: 'Bedrock', kind: 'wms', source: 'gtk',
    url: ROCK, layer: 'kalliopera_1m_kivilajiseurueet', opacity: 0.5, query: true, infoFormat: 'application/geo+json', fields: ['ROCK_NAME_', 'EPOCH_', 'SUITE_'],
    explain: 'The solid rock under the soil, and when it formed (Ma: million years ago). Drawn for the whole country, so the borders between rocks are rough.' },
];

// ---------- 6. Glossary ----------
// Finnish to English, for the names and values the services answer in (a field's underscores are read as spaces).
export const GLOSSARY = {
  kohdenimi: 'name', rakennusnimi: 'building', 'suojelun tila': 'status', suojeltu: 'protected', tyyppi: 'kind', alatyyppi: 'more exactly', ajoitus: 'from',
  asuinpaikat: 'places where people lived', kaupungit: 'towns', historiallinen: 'historical times', esihistoriallinen: 'prehistoric times', moniperiodinen: 'several periods',
  kivikautinen: 'Stone Age', pronssikautinen: 'Bronze Age', rautakautinen: 'Iron Age', keskiaikainen: 'Middle Ages', 'ei määritelty': 'not stated',
  puolustusvarustukset: 'defence works', 'hautapaikat': 'burial places', 'työ- ja valmistuspaikat': 'places of work and crafts', 'kylänpaikat': 'village sites', 'kivirakenteet': 'stone structures',
  'hautaröykkiöt': 'burial cairns', tykkitiet: 'cannon roads', juoksuhaudat: 'trenches', linnoitukset: 'fortresses',
  syvsuojluokka: 'water depth', 'vesistö': 'always water: sea, lake or river', nimi: 'name', 'alueluokka selite': 'importance', subtype: 'part',
  'vedenhankintaa varten tärkeä pohjavesialue': 'important for drinking water', 'muodostumisalue': 'where rain turns into groundwater', 'pohjavesialue': 'the whole groundwater area',
  tilakemia: 'water quality', tilamaara: 'amount of water', 'hyvä': 'good', huono: 'poor',
  tyyppinimi: 'kind', paatpvm: 'protected since', 'yksityinen luonnonsuojelualue (lsl 47 §)': 'reserve on private or town land', kansallispuisto: 'national park', luonnonpuisto: 'strict nature reserve',
  pohjamaalaji: 'soil', 'kartoittamaton (0)': 'not mapped', 'savi (sa) rt': 'clay', 'savi (sa)': 'clay', 'täytemaa (ta)': 'filled ground', 'hiekka (hk)': 'sand', 'hiekka (hk) rt': 'sand', 'sora (sr)': 'gravel', 'sora (sr) rt': 'gravel',
  'hiekkamoreeni (mr) rt': 'sandy till', 'hiekkamoreeni (mr)': 'sandy till', 'karkea hieta (kht) rt': 'fine sand', 'hieno hieta (hht) rt': 'very fine sand', 'hiesu (hs) rt': 'silt', 'liejusavi (ljsa) rt': 'muddy clay', 'lieju (lj) rt': 'mud',
  'saraturve (ct) rt': 'sedge peat', 'rahkaturve (st) rt': 'moss peat', 'rapakallio (rpka) rt': 'crumbling rock', 'vesi (ve)': 'water',
  'esiintymisen todennakoisyys': 'chance of acid sulphate soil', suuri: 'likely', kohtalainen: 'possible', pieni: 'unlikely', 'hyvin pieni': 'very unlikely',
  'rock name': 'rock', epoch: 'formed', suite: 'group',
};

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  museovirasto: { text: 'Kyppi (heritage registers)', url: () => 'https://www.kyppi.fi/' },
  syke_floods: { text: 'Vesi.fi (water and flood information)', url: () => 'https://www.vesi.fi/' },
  gtk: { text: 'Maankamara (GTK map viewer)', url: () => 'https://gtkdata.gtk.fi/maankamara/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  fi: {
    'Valuable built areas (RKY)': 'Arvokkaat rakennetut ympäristöt (RKY)',
    'Protected buildings': 'Suojellut rakennukset',
    'Ancient remains': 'Muinaisjäännökset',
    'Sea floods (1 in 100 years)': 'Meritulvat (kerran 100 vuodessa)',
    'River floods (1 in 100 years)': 'Vesistötulvat (kerran 100 vuodessa)',
    'Groundwater areas': 'Pohjavesialueet',
    'Nature reserves': 'Luonnonsuojelualueet',
    'Soil types': 'Maalajit',
    'Acid sulphate soils': 'Happamat sulfaattimaat',
    'Bedrock': 'Kallioperä',
  },
  sv: {
    'Valuable built areas (RKY)': 'Värdefulla byggda miljöer (RKY)',
    'Protected buildings': 'Skyddade byggnader',
    'Ancient remains': 'Fornlämningar',
    'Sea floods (1 in 100 years)': 'Havsöversvämningar (en gång på 100 år)',
    'River floods (1 in 100 years)': 'Översvämningar i vattendrag (en gång på 100 år)',
    'Groundwater areas': 'Grundvattenområden',
    'Nature reserves': 'Naturskyddsområden',
    'Soil types': 'Jordarter',
    'Acid sulphate soils': 'Sura sulfatjordar',
    'Bedrock': 'Berggrund',
  },
};

// Everyday Finnish and Swedish for the layers in the search box.
export const SEARCH_WORDS = {
  builtheritage: ['rky', 'kulttuuriympäristö', 'kulturmiljö', 'heritage area'],
  monuments: ['suojeltu rakennus', 'rakennusperintö', 'skyddad byggnad', 'listed building'],
  remains: ['muinaisjäännös', 'arkeologia', 'fornlämning', 'archaeology'],
  floodsea: ['tulva', 'meritulva', 'tulvariski', 'översvämning', 'sea level'],
  floodriver: ['jokitulva', 'vesistötulva', 'översvämning'],
  groundwater: ['pohjavesi', 'pohjavesialue', 'grundvatten'],
  reserves: ['luonnonsuojelualue', 'luonnonsuojelu', 'naturskydd', 'naturreservat', 'kansallispuisto'],
  soil: ['maaperä', 'maalaji', 'savi', 'jordart', 'jordmån'],
  acidsoil: ['sulfaattimaa', 'happamat maat', 'sulfatjord'],
  bedrock: ['kallioperä', 'kivilaji', 'geologia', 'berggrund', 'geologi'],
};
