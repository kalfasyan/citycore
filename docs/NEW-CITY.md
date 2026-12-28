# 🌍 Bring it to your city

From zero to a working map in about ten minutes, then one layer at a time for as long as you like.
AI agent? The same steps with checks to run are in [AGENTS.md](../AGENTS.md).

```
  ┌──────────── works anywhere (js/config.js) ───────────┐   ┌──── your city (cities/<id>/city.js) ───┐
  │ OpenStreetMap places, shops, routes, search          │ + │ where it is, its boundary, time zone   │
  │ Open-Meteo weather and air · RainViewer radar        │   │ regional map layers (zoning, floods…)  │
  │ Valhalla travel times · Sentinel-2 · ESA WorldCover  │   │ local notes, links, home prices        │
  └──────────────────────────────────────────────────────┘   └────────────────────────────────────────┘
```

## 1. Make the city file (1 minute)

```sh
npm run new-city -- porto --name Porto --country PT
```

This writes `cities/porto/city.js` and `cities/porto/DATA.md`, looking up the city's boundary, box,
centre, time zone and a few landmarks in OpenStreetMap, and the emergency number and languages for
the country. If the city lies in a region we already have (England, Flanders, Wallonia: see `regions/`), it starts with
all of that region's map layers. It also writes the city's page and ends with a check of the new file. Picked the wrong Porto? Find the boundary on
[openstreetmap.org](https://www.openstreetmap.org) and add `--relation <id> --force`.

Without internet the file is still written, with `TODO(new-city)` marks on what to fill in by hand:

| Field | How to find it |
|---|---|
| `center`, `zoom`, `bounds` | Draw a box around the city on [bboxfinder.com](http://bboxfinder.com); bounds are `[[south, west], [north, east]]` |
| `osmArea` | Search the city on [openstreetmap.org](https://www.openstreetmap.org), open its boundary relation, copy `name`, `admin_level` and the relation id. To cover neighbours as part of the city, list their boundaries in `osmArea.also` (same fields) and widen `bounds` |
| `timezone` | The [IANA name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), e.g. `Europe/Lisbon` |
| `geocoder` | Country code(s) and the same box as `west, north, east, south` |
| `tryHere` | 3 to 5 places everyone knows, with coordinates |
| `welcomeLayers` | Optional: up to 5 layer ids the welcome card offers to switch on. Pick ones that show something at the city's zoom; without it the card picks one per group |

Check it any time; every problem comes with its fix:

```sh
npm run check-city -- porto
```

## 2. See it (10 seconds)

No need to change any code: open the map with `?city=porto`.

```sh
npm run serve          # then open http://localhost:8765/?city=porto
npm run smoke -- porto # or let a headless browser check it for you
```

Click the map. You already have: 28 kinds of everyday place, shops with opening hours, walking and
cycle routes, plain-words search, weather, rain, air, terrain height, travel-time areas and the
latest satellite image. (To make Porto what the site shows without `?city=`, set `DEFAULT_CITY` in
`js/city.js` and run `npm run brand`; see "Running your own copy" in [CONTRIBUTING.md](../CONTRIBUTING.md).)

Your city also gets its own address, `<site>/<id>/` (like [citycore.dev/thessaloniki/](https://citycore.dev/thessaloniki/)): commit the `<id>/index.html` that `new-city` wrote (`npm run brand` writes it again).

It also joins the start map, the site's front page: `npm run fetch-outlines` saves its limits (and its country's outline, if it is the first city there) in `data/start/`, and `npm run brand` adds it to the list. Commit both.

Everything about your city lives in `cities/porto/` (plus the data files the scripts save under
`data/`). If you find yourself editing `js/`, `lib/` or `cli/` to make your city work, that is a
bug in CityCore: please open an issue.

## 3. Add your region's layers (one at a time)

This is where a city gets its character. Look for **open WMS map services** (most European
governments publish them because of the [INSPIRE](https://inspire.ec.europa.eu/) directive).

| Stratum | Look for | Where it usually lives |
|---|---|---|
| 🌱 Surface | Buildings, land cover, terrain height, aerial photos | National mapping agency, cadastre |
| 🌲 Outdoors | Public forests, nature reserves, play zones | Nature or forestry agency |
| 📜 Rules | Zoning / land-use plan, noise maps, heritage, traffic zones | Planning department, environment agency, roads agency |
| 💧 Water | Flood risk, groundwater | Water or environment agency |
| 🪨 Underground | Soil map, geology | Geological survey |
| 🏠 Home | Sale prices per municipality | National statistics office |

**Search tips:** `<country> geoportal WMS`, `<region> INSPIRE view service`,
`<agency> GetCapabilities`, the [INSPIRE Geoportal](https://inspire-geoportal.ec.europa.eu/), or your
country's open data portal. Outside Europe: national spatial data infrastructure (SDI) portals.

**The quick way.** Give the service's address, and get the layers over your city, a test of the one you pick,
and the entry to paste. Only the licence and the plain words are left to you:

```sh
npm run probe-wms -- https://example.gov/wms --city porto --find "flood"
npm run probe-wms -- https://example.gov/wms --city porto --layer flood_risk
```

**Does the service cover the whole region or country?** Put its layers in a region pack, `regions/pt.js`, and the
next city there gets them for free. [AGENTS.md](../AGENTS.md#region-packs-layers-that-several-cities-share) shows how, in twenty lines.

**By hand, for each layer:**

1. Open `<service>?SERVICE=WMS&REQUEST=GetCapabilities` and find the layer's exact `Name`.
2. Check it draws over your city (GetMap) and answers a click (GetFeatureInfo). Note which
   `INFO_FORMAT` works and which fields carry the useful value.
3. Check the licence allows reuse, and whether the server sends `Access-Control-Allow-Origin`
   (without it the layer still draws, but the card shows a "look it up by hand" link).
4. Add the publisher to `SOURCES` and the layer to `OVERLAYS`. A model (more in `regions/be-flanders.js`):

```js
{ id: 'flood', group: 'water', name: 'Flood-prone areas', kind: 'wms', source: 'apa',
  url: 'https://example.gov/wms', layer: 'flood_risk', opacity: 0.6, query: true,
  fields: ['risk_class'], explain: 'Where rivers can flood the land, from the national flood map.' },
```

5. Optional: a map key. Give the overlay `legend: { lead, items: [{ c: '#rrggbb', label }], note }`
   with the classes from the publisher's own legend (its GetLegendGraphic image). An item may also
   keep the class name the publisher uses, in `nl`, shown next to the English. Without a legend the
   key shows the layer's `explain`.
6. If the publisher states usage limits, give the host a rule in the city's `HOSTS` (see [HOW-IT-WORKS.md](HOW-IT-WORKS.md#-being-a-good-api-citizen)). Without one it gets a mild default.
7. Note the endpoint, licence and the date you checked it in `cities/<id>/DATA.md` (Leuven's is [cities/leuven/DATA.md](../cities/leuven/DATA.md)).

A stratum appears in the app as soon as it has one layer.

## 4. Speak the local language

```sh
cp locales/en.json locales/pt.json      # translate the values, keep the keys
node scripts/i18n-check.mjs             # lists anything missing
```

Add `'pt'` to `CITY.languages` and a switcher appears in the header. `{city}` in a text is
replaced by the city's name. Words the local services answer in (zoning classes, soil types) go in
the city's `GLOSSARY`, so English readers see a translation and the original side by side.

The names every city shows (Parks, Pharmacies, Bus stops) are translated once for everyone, in
`lib/global-names.js`: add your language there if it is new. Your own layers, base maps and place kinds are
English strings in the city file. Translate those with a `TRANSLATIONS` export, keyed by the exact English name (Leuven has
a worked example):

```js
export const TRANSLATIONS = { pt: { 'Flood-prone areas': 'Zonas inundáveis' } };
```

A name without an entry falls back to English. `check-city` lists the names still missing for every
language the city offers.

## 5. Local touches (optional)

* `PLACE_EXTRAS.patch`: local notes on global kinds (the emergency number on AEDs, the pharmacy on duty).
* `PLACE_EXTRAS.add`: places OpenStreetMap does not know well, kept by hand with their source.
* `FEEDS`: a point map the city publishes itself (a KML, such as a Google My Maps export:
  `https://www.google.com/maps/d/kml?mid=<id>&forcekml=1`), saved weekly by
  `scripts/fetch-feeds.mjs`. Import the saved file in the city file and give a kind `points` and a
  `source`, through `PLACE_EXTRAS.patch` to replace an OpenStreetMap kind or `.add` for a new one.
  Leuven does this for EV charging points. Check that the city publishes the map for anyone to use.
  A city whose map server answers over `http://` only, or sends no CORS header, can be saved the same way: a feed of
  `kind: 'geojson-areas'` with the address of a GeoJSON file in longitude and latitude (for a GeoServer:
  `...ows?service=WFS&version=1.0.0&request=GetFeature&typename=<layer>&outputFormat=json&srsName=EPSG:4326`), a `file` ending
  in `.json`, the `fields` to keep and a `tolerance` in metres. An overlay of `kind: 'areas'` draws it, with `areasUrl` (the
  file) and `toAreas`. Athens does this for land use and four more. To try it on a branch, run the workflow
  "Refresh OpenStreetMap copies" there with `feeds_only`.
* `LOOKUP`: your region's official map viewer, for "check by hand" links.
* `SEARCH_WORDS`: local names people search for, keyed by kind (`{ hospital: ['santo antonio'] }`).
  Words such as "the" and your city's name are ignored in searches already, in each of `CITY.languages`.
* `CITY.crs`: the map grids people give x/y in, for the library and CLI (`[{ id, epsg, def }]`; UTM
  zones and the Belgian grids are built in, others need their proj4 definition from epsg.io).
* `HOUSING`: home prices, from a provider in `js/housing.js` (today Statbel, Belgium only); `check-city`
  says whether your country has one. Leave `null` and the Home stratum hides itself. The cards'
  local text (areas to compare with, renting and safety) lives in `HOUSING` too: see Leuven's.
* `TRANSIT`: public transport departures near a clicked spot (see below).
* `snapshotMaxDays`: in `CITY`, how old the saved OpenStreetMap copies may be before the map asks
  Overpass live instead (default 30). See "Fast OpenStreetMap layers" below.
* `surprise`: a local joke for the "Surprise me" button. Everyone needs one.

## 🚌 Public transport

The Nearby stratum shows the next departures from the stops near a clicked spot. Where the times come
from is a **transit provider** (`js/transit.js`), picked per city:

```js
// cities/<id>/city.js
export const TRANSIT = { providers: ['transitous'], radius: 400 }; // metres
```

1. **Check Transitous first.** It is keyless, worldwide and carries live data where operators share it.
   Look for your operators on [transitous.org/sources](https://transitous.org/sources/). If they are there,
   you are done: the template already uses it. (Only for non-commercial, open-source sites.)
2. **Add a national or local provider** after it as a fallback, or before it if it is better (Belgium:
   `irail` for trains). Providers are tried in order; the first that finds stops answers.
3. **No cover at all?** Set `providers: []` and the card hides; bus stops and stations from
   OpenStreetMap stay on the map.

**Writing a new provider** (your operator has an open, keyless API with CORS):

* Add an entry to `PROVIDERS` in `js/transit.js`: `{ id, source, modes, url(q), async departures({ lat, lon, radius, lang }) }`.
  `departures` returns rows of `{ stop: { id, name, lat, lon }, dep: { line, headsign, mode, color, textColor, agency, scheduled, expected, delay_min, realtime, cancelled, track } }`;
  times are ISO strings, `expected` and `delay_min` are `null` without live data. Keep the parsing in its own exported function.
* Add its `SOURCES` entry (in the city file if it is national or local) and a `HOSTS` rule if the publisher states limits.
* Add a test in `test/transit.test.js` with a trimmed answer saved from the live service.
* **Never put an API key in the site.** If an operator only offers keyed access (De Lijn's own API does),
  a static site cannot use it safely: use Transitous, or save the timetable to `data/` with a script run where the key is kept.

## ⚡ Fast OpenStreetMap layers

Restaurants, cafés, everyday places and routes are asked from OpenStreetMap for the whole city at
once, which can take a minute. Save a copy with the site so the map shows them straight away:

```sh
CITYCORE_CITY=porto node scripts/fetch-osm.mjs     # writes data/osm/porto/*.json
```

Commit the files. The **Refresh OpenStreetMap copies** Action then keeps them fresh, about every two weeks, for
every city that has a `data/osm/<id>/` folder (enable Actions on the fork if GitHub asks). Without the files everything still works,
just slower: the map asks Overpass live. Details: [How it works](HOW-IT-WORKS.md#saved-copies-of-openstreetmap-layers).

Optional, once the OpenStreetMap copies exist: save the Overture Maps places they lack, so the
**➕ Add a missing place** form can offer them ([PLACES.md](PLACES.md#is-it-one-of-these)). The monthly
**Refresh Overture places** Action does this for every city with `data/osm/<id>/`; to do it now:

```sh
python3 -m venv .venv && .venv/bin/pip install pyarrow
.venv/bin/python scripts/fetch-overture.py --bounds $(CITYCORE_CITY=porto node scripts/overture-gaps.mjs --bounds) --out /tmp/porto.json
CITYCORE_CITY=porto node scripts/overture-gaps.mjs /tmp/porto.json   # writes data/overture/porto/places.json
```

## ✅ Done when

- [ ] `npm run finish-city -- <id>` passes: the city check, translations, all tests and the browser check in one go
- [ ] The page opens on your city, in every language you listed, with no errors in the console
- [ ] Clicking the map fills Nearby, Sky and Surface; every regional layer draws and answers a click
- [ ] Every source in the Sources list has a working link and its licence
- [ ] `data/osm/<id>/` holds fresh copies (`node scripts/fetch-osm.mjs`), so layers load at once
- [ ] `cities/<id>/DATA.md` lists each endpoint with the date it was checked

Then share it: open an issue or pull request with a link to your city. 🎉
