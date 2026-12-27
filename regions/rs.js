// Serbia, RS: what every city in the country shares. A city in Serbia takes all of it with REGIONS = [rs]
// (cities/<id>/city.js); lib/city-parts.js says how a city changes, adds or leaves out something.
// Written like sections 2 to 8 of a city file. The national map services were looked at too, and none may be
// reused under the terms they state: which ones, and why, is in regions/rs.md.
//
// `{id}` stands for the city's id. The layer 'buildingheights' draws a file saved per city
// (scripts/fetch-buildings.py): until a city has it, it lists the layer in WITHOUT.

/** Which cities this pack is for: npm run new-city adds it to every city in the country (no `codes`). */
export const REGION = {
  id: 'rs', name: 'Serbia', country: 'RS',
  // Layers that draw a file saved for each city: new-city leaves them out (WITHOUT) until the file is there.
  saved: { buildingheights: 'data/buildings/{id}/index.json' },
};

// ---------- 2. Publishers ----------
export const SOURCES = {
  overture_buildings: {
    title: 'Overture Maps buildings', publisher: 'Overture Maps Foundation (contains OpenStreetMap data)',
    licence: 'ODbL 1.0', url: 'https://docs.overturemaps.org/attribution/',
    via: 'Saved monthly in data/buildings/{id}/ by scripts/fetch-buildings.py',
    note: 'Footprints of every building, with the height or the number of floors where Overture or OpenStreetMap has one. Where neither is known the map says so.',
  },
};

// ---------- 3. Map layers ----------
export const OVERLAYS = [
  { id: 'buildingheights', group: 'surface', name: 'Buildings by height', kind: 'buildings', source: 'overture_buildings', minZoom: 15,
    explain: 'Every building, coloured by how tall it is. Tap one for its height or number of floors; "not known" means nobody has recorded it.' },
];

// ---------- 7. Where to look things up by hand ----------
export const LOOKUP = {
  default: { text: 'GeoSrbija (the national map viewer)', url: () => 'https://geosrbija.rs/' },
};

// ---------- 8. Names on the map ----------
export const TRANSLATIONS = {
  sr: { 'Buildings by height': 'Зграде по висини' },
};

// Everyday Serbian in Latin letters: the map's own names are in Cyrillic, and people type both.
export const SEARCH_WORDS = {
  buildingheights: ['висина зграда', 'спратови', 'visina zgrada', 'spratovi'],
  toilets: ['toalet', 'javni toalet', 'wc', 'тоалет'], drinking_water: ['česma', 'česme', 'pijaća voda', 'пијаћа вода'],
  waste_basket: ['kanta', 'kanta za otpatke', 'korpa za smeće', 'корпа за смеће'], bench: ['klupa', 'klupe'],
  playground: ['igralište', 'igrališta', 'dečje igralište', 'дечје игралиште'], park: ['parkovi'],
  dog_park: ['park za pse'], viewpoint: ['vidikovac', 'vidikovci'], fitness_station: ['vežbalište', 'teretana na otvorenom'],
  recycling: ['reciklaža', 'рециклажа'], glass: ['kontejner za staklo'],
  bus_stop: ['autobus', 'autobusko stajalište', 'stajalište', 'аутобус', 'стајалиште'],
  station: ['železnička stanica', 'voz', 'воз'], charging: ['punjač', 'punjači', 'пуњач'], bicycle_parking: ['parking za bicikle'],
  library: ['biblioteka'], pharmacy: ['apoteka', 'apoteke'], supermarket: ['supermarketi', 'samoposluga', 'самопослуга'],
  hospital: ['bolnica', 'klinika', 'клиника'], school: ['škola'], childcare: ['vrtić', 'obdanište', 'обданиште'],
  post_office: ['pošta', 'paketomat'], police: ['policija', 'полиција'], fire_station: ['vatrogasci', 'ватрогасци'],
  townhall: ['opština', 'општина'], defibrillator: ['defibrilator'],
};
