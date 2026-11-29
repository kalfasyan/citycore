# AGENTS.md: CityCore for AI agents

You are working on **CityCore**: a static web map that gathers a city's public data and shows it to
its citizens, plus a JSON library and CLI over the same sources. This file tells you how the repo is
laid out, the rules that hold everywhere, and the exact recipe for setting it up for a new city.
Humans: the friendlier version is [docs/NEW-CITY.md](docs/NEW-CITY.md).

## Repo map

```yaml
cities/<id>/city.js:   Everything about one city. The ONLY place a city is named.
cities/_template/:     Copy this for a new city. Runs as-is (Utrecht, global sources only).
js/city.js:            One line, `export * from '../cities/<id>/city.js'`. Picks the city.
js/config.js:          Global core (works anywhere) merged with the city. All code imports from here.
js/main.js:            The app (map, layers panel, core sample cards).
js/data.js:            Overpass (OSM), Open-Meteo, Valhalla, RainViewer.
js/transit.js:         Public transport departures. Providers (Transitous worldwide, iRail Belgian trains) the city picks in TRANSIT.
js/wms.js:             WMS GetCapabilities / GetFeatureInfo.
js/net.js:             politeFetch(): per-host pacing, retries, caching. Global HOSTS rules + the city's HOSTS.
js/i18n.js:            t(), language pick, switcher. Texts in locales/<code>.json.
js/home.js:            Home prices (Belgian Statbel shape). Used only when the city has HOUSING.
js/legend.js:          Map key. Class tables per overlay id (currently Flemish layers).
lib/, cli/:            JSON library and CLI (`node cli/citycore.js help`). Reuse js/ modules.
locales/:              en.json is the reference. Every other file has the same keys.
data/, scripts/:       Files saved with the site, and the scripts that refresh them.
cities/<id>/feeds/:    The city's own point maps (FEEDS, e.g. Leuven's EV chargers from its Google My Maps KML), saved
                       weekly by scripts/fetch-feeds.mjs in the same Action. lib/kml.js reads the KML.
data/osm/<id>/:        Saved copies of the city-wide OpenStreetMap layers (scripts/fetch-osm.mjs, refreshed weekly
                       by .github/workflows/osm-snapshot.yml). The map reads them first, Overpass is the fallback.
test/:                 `npm test` (node --test, no dependencies, no network).
docs/:                 NEW-CITY (recipe), HOW-IT-WORKS (architecture, API rules), DATA (Leuven sources), API, REPORTS.
```

## Rules (always)

1. **No city names outside `cities/`.** Code reads `CITY.name`, `CITY.bounds`, `CITY.timezone`, ... from `js/config.js`.
2. **No build step, no dependencies, no API keys.** Plain ES modules; vendored libraries live in `vendor/`.
3. **Every network call goes through `politeFetch()`.** A host whose publisher states limits gets a
   rule in the city's `HOSTS` (or the global one in `js/net.js` for global services), with a link
   to the policy. Hosts without a rule get the mild default: 2 at a time, 0.15 s apart, cached.
4. **Only open data with a licence that allows reuse.** Every layer and place points at a `SOURCES`
   entry with `title, publisher, licence, url, via, note`. Never scrape behind logins or bot protection live.
5. **Never invent data.** If a source has nothing at a spot, the card says so. Blank stays blank.
6. **User-facing text in plain words**, for citizens, not GIS experts. Every layer has an `explain`.
7. **New interface text goes in `locales/en.json`** and is read with `t('key')`. Add the key to every
   locale file (English text is fine as a placeholder); `node scripts/i18n-check.mjs` must pass.
8. **Verify against the live service** before claiming a layer works, and record the date in the city's data notes (`cities/<id>/DATA.md`; Leuven's are in `docs/DATA.md`).

## Recipe: set up a new city

Inputs you need: the city name and country. Ask the human only for things you cannot look up.

```yaml
step_1_profile:
  do: cp -r cities/_template cities/<id>; fill every line marked ✏️ in CITY.
  find:
    bounds: "[[south, west], [north, east]] around the municipality"
    osmArea: "exact name and admin_level of the boundary relation (Nominatim or openstreetmap.org)"
    timezone: "IANA name"
    geocoder: "ISO country code(s); viewbox = west, north, east, south"
    languages: "['en', <local language codes>]"
    tryHere: "3-5 landmarks with coordinates (Nominatim)"
  check: npm test

step_2_switch:
  do: "set js/city.js to export * from '../cities/<id>/city.js'"
  check:
    - npm test
    - "serve the folder (python3 -m http.server), open it, click the map: Nearby, Sky and Surface cards fill, no console errors"

step_3_regional_layers:
  repeat_for_each: [surface, outdoors, rules, water, underground]
  find: "open WMS services from national/regional agencies (search '<country> geoportal WMS', INSPIRE view services, national SDI)"
  for_each_layer:
    - "GetCapabilities: exact layer Name, CRS support (EPSG:3857 or 4326)"
    - "GetMap over the city draws something"
    - "GetFeatureInfo at a known point answers; note INFO_FORMAT and the useful fields"
    - "Access-Control-Allow-Origin present? (if not: layer draws, card links to LOOKUP)"
    - "licence allows reuse with attribution"
  add:
    - "SOURCES entry for the publisher"
    - "OVERLAYS entry: { id, group, name, kind: 'wms', source, url, layer, opacity, query, fields, explain }"
    - "HOSTS rule in the city file, if the publisher states limits"
    - "GLOSSARY entries for values in the local language"
    - "a line in cities/<id>/DATA.md (Leuven's is docs/DATA.md): endpoint, layer, licence, verified date"
  check: npm test; the layer draws, its card shows a value in plain words

step_4_languages:
  for_each: "code in CITY.languages except en"
  do: "cp locales/en.json locales/<code>.json and translate the values (keep keys and {placeholders})"
  check: node scripts/i18n-check.mjs; open ?lang=<code>

step_5_local_touches:
  optional:
    PLACE_EXTRAS.patch: "local notes on global kinds: emergency number, pharmacy on duty"
    PLACE_EXTRAS.add: "places OSM lacks, kept by hand with a source and a check date"
    LOOKUP: "official map viewer URL builder per source, plus default"
    TRANSIT: "providers in order; keep 'transitous' if transitous.org/sources lists the city's operators, add a keyless national one after it, [] if none. Never a keyed API."
    snapshotMaxDays: "in CITY; how old data/osm copies may be before the map asks Overpass live (default 30)"
    HOUSING: "only if a national statistics office publishes prices per municipality; otherwise null"

step_6_fast_osm:
  do: "node scripts/fetch-osm.mjs; commit data/osm/<id>/ (the weekly Action keeps it fresh)"
  check: "every file has data; toggling Restaurants shows pins at once and the map key says 'data from <date>'"

done_when:
  - npm test passes
  - the page opens on the city in every listed language with no console errors
  - every SOURCES link works and states a licence
  - each regional layer was checked live, with the date recorded
```

## Where public city data usually lives

| Kind | Typical publisher | Format to look for |
|---|---|---|
| Base map, places, shops, routes | OpenStreetMap (global, already wired) | Overpass |
| Weather, air, elevation | Open-Meteo (global, already wired) | JSON |
| Travel-time areas | Valhalla by FOSSGIS (global, already wired) | JSON |
| Satellite, land cover | Copernicus Sentinel-2, ESA WorldCover (global, already wired) | STAC + COG |
| Buildings, parcels, aerial photos | National mapping agency, cadastre | WMS / WMTS |
| Zoning, land-use plans | Planning department (city, region or state) | WMS |
| Noise maps | Environment agency (EU: Environmental Noise Directive) | WMS |
| Flood risk | Water agency (EU: Floods Directive) | WMS |
| Soil, geology, groundwater | Geological survey | WMS |
| Heritage | Heritage agency | WMS |
| Traffic zones, speed limits | Roads agency, or OSM | WMS / Overpass |
| Public transport times | Transitous (global, already wired); national open APIs (e.g. iRail) | MOTIS / JSON; GTFS + GTFS-RT behind it |
| Home prices, statistics | National statistics office | Tables (save to `data/` with a script) |

## Commands

```sh
npm test                                  # all tests, offline
node scripts/i18n-check.mjs               # missing translations
node scripts/fetch-osm.mjs [layer ...]    # save the city-wide OpenStreetMap layers to data/osm/<id>/
node scripts/fetch-feeds.mjs [feed ...]   # save the city's own point maps (FEEDS) to cities/<id>/feeds/
node cli/citycore.js datasets             # what the library can answer, with sources
node cli/citycore.js query --lat <lat> --lon <lon> --datasets all
python3 -m http.server 8765               # run the map locally
```
