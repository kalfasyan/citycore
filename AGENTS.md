# AGENTS.md: CityCore for AI agents

You are working on **CityCore**: a static web map that gathers a city's public data and shows it to
its citizens, plus a JSON library and CLI over the same sources. This file is everything you need.
You do not need any earlier conversation. Read it top to bottom once, then follow the runbook.

Humans: the friendlier version is [docs/NEW-CITY.md](docs/NEW-CITY.md).

## 0. Start here (2 minutes)

```sh
node --version              # must be 20 or newer
npm test                    # all tests, offline, no install step. Must pass before you change anything.
npm run cities              # the cities that exist (one id per line)
```

Then pick your task:

| Task | Go to |
|---|---|
| Add a new city | [Runbook](#2-runbook-add-a-new-city) |
| Add a layer to an existing city | Runbook step 4 only |
| Add layers that a whole country or region shares | [Region packs](#region-packs-layers-that-several-cities-share) |
| Something fails | [Troubleshooting](#4-troubleshooting) |
| Change shared code in `js/`, `lib/` | [Rules](#1-rules-always), then `npm run check` |

## 1. Rules (always)

1. **No city names outside `cities/`.** Shared code reads `CITY.name`, `CITY.bounds`, ... from `js/config.js`.
   `test/city-names.test.js` fails on a new mention; older ones are listed there and only shrink.
2. **No build step, no dependencies, no API keys.** Plain ES modules; vendored libraries live in `vendor/`.
3. **Every network call goes through `politeFetch()`** (`js/net.js`). A host whose publisher states
   limits gets a rule in the city's `HOSTS`, with a link to the policy.
4. **Only open data with a licence that allows reuse.** Every layer and place points at a `SOURCES`
   entry with `title, publisher, licence, url, via, note`. Never scrape behind logins or bot protection.
5. **Never invent data.** No made-up layer names, coordinates, licences or check dates. A layer name comes
   from the service's GetCapabilities; a coordinate from Nominatim or OpenStreetMap. If you could not
   check something, say so in the city's `DATA.md` and leave the layer out.
6. **User-facing text in plain words**, for citizens, not GIS experts. Every layer has an `explain`.
7. **New interface text goes in `locales/en.json`** and every other locale; `npm run i18n` must pass.
8. **Verify against the live service** before adding a layer, and record the date in the city's `DATA.md`.
9. **Do not change `DEFAULT_CITY` in `js/city.js`** unless the human asks: it is what `city.html` and
   links from before the start map open. Use `?city=<id>` and `CITYCORE_CITY=<id>` to work on another city.
10. **Never bump the version, tag or publish a release.** Only the keeper starts a release
    (`docs/RELEASING.md`); the release workflow writes `package.json`'s version and `CHANGELOG.md`.
11. **Added, removed or renamed a file or an `import` in `js/`, `lib/`, `cities/` or `regions/`? Run `npm run brand`.** Every page
    lists the app's modules so a browser fetches them at once; `test/preload.test.js` fails when the list is old.

## 2. Runbook: add a new city

(Claude Code and other agents that read `.claude/skills/` also find this as the `new-city` skill,
`.claude/skills/new-city/SKILL.md`: the same runbook, plus the saved-data jobs, the pull request, the merge,
the live check and the report.)

**Inputs:** the city name and its country (ISO code, e.g. `PT`). Nothing else. Ask the human only if
the name is ambiguous (two municipalities with that name in that country).

**The id** is the name in lowercase ASCII, accents removed, spaces as dashes: `São Paulo` → `sao-paulo`.

Each step ends with a **checkpoint**: a command and what it must print. Do not go on until it does.
In every command below, replace `<id>`, `<Name>` and `<CC>`.

### Step 1. Scaffold (1 minute)

```sh
npm run new-city -- <id> --name "<Name>" --country <CC>
```

This writes `cities/<id>/city.js`, `cities/<id>/DATA.md` and the city's page, `<id>/index.html`. It looks up
the boundary, box, centre, zoom, time zone and landmarks in OpenStreetMap and Open-Meteo, and fills the
emergency number and languages from `lib/countries.js` (a country that is not there gets its language and time
zone worked out, and a `TODO` for the emergency number). It adds the [region packs](#region-packs-layers-that-several-cities-share)
that cover the city, so a city in a region we already have starts with all of its map layers. It ends by
running the city check.

- If the lookup picked the wrong place, find the boundary on openstreetmap.org and run again with
  `--relation <id> --force`.
- If the notes say the box is too large for one city (far-off islands, a whole region), take a smaller
  boundary with `--relation`, or narrow `bounds` and `geocoder.viewbox` by hand.
- If the lookup failed (no network), the file is still written with `TODO(new-city)` marks. Go to step 2.

**Checkpoint:** the files exist, and the output ends with a "Next" list.

### Step 2. Finish the profile (0 to 10 minutes)

```sh
npm run check-city -- <id>
```

Every `ERROR` line has a `fix:` line under it. Do exactly what it says, edit `cities/<id>/city.js`,
and run the check again. Repeat until it says `0 error(s)`. `TODO(new-city)` lines are errors on
purpose: each one names the value to look up. Delete the `TODO(new-city)` comment when the value is set.

If you have network access, also run the live check once:

```sh
npm run check-city -- <id> --live      # boundary resolves to one relation, layers exist, links answer
```

**Checkpoint:** `npm run check-city -- <id>` prints `0 error(s)`. Warnings are fine for now.

### Step 3. See it work (2 minutes)

```sh
CITYCORE_CITY=<id> npm test
npm run smoke -- <id>                  # headless browser: page boots, title, core sample opens
```

`smoke` prints `pass` or `FAIL` with a fix for each failure. Failed requests to outside services are
warnings (expected in a sandbox without internet); add `--offline` to check only the app itself.
If smoke says `SKIPPED` (no Playwright), run `npm run serve`, open
`http://localhost:8765/?city=<id>`, click a spot, and check the browser console has no red errors.

**Checkpoint:** tests pass (some say `skipped`: those are Leuven-only and that is correct), smoke says `pass`.

At this point the city works with everything global: 28 kinds of everyday places, shops, routes,
search, weather, air, travel-time areas, public transport (where Transitous covers it) and satellite.

### Step 4. Regional layers (time-boxed: about 20 minutes per stratum)

Does `cities/<id>/city.js` have a line `export const REGIONS = [<name>]`? Then it already has the layers of
that region: look at one spot in the city with each of them, note it in `DATA.md`, and only search for the
strata the pack lacks.

Do the strata in this order, and stop a stratum after **3 candidate services** if none is usable:
`rules` (zoning, noise, heritage) → `water` (floods) → `surface` (buildings, aerial photo, terrain) →
`underground` (soil, geology) → `outdoors` (forests, nature). A city with no regional layers is still
a valid city. A stratum appears in the app once it has one layer.

**Where to search** (in this order): the country's national geoportal or spatial data
infrastructure (search `<country> geoportal WMS`), the [INSPIRE Geoportal](https://inspire-geoportal.ec.europa.eu/)
for EU countries (`<topic> view service`), the region's or city's open data portal. The table in
[section 5](#5-where-public-city-data-usually-lives) says which agency usually publishes what.

**One command does checks 1, 2, 3 and 5** below and prints the entry to paste. The licence (4) is yours to read:

```sh
npm run probe-wms -- <service url> --city <id> --find "flood"     # layers with that word, over your city
npm run probe-wms -- <service url> --city <id> --layer <name>     # test one; prints SOURCES, OVERLAYS and the DATA.md row
```

Add `--at <lat>,<lon>` to click a place where the layer has something, so its fields show up.

**For each candidate layer, check all five, in this order. Any "no" except CORS: drop it.**

| # | Check | How | Record in DATA.md |
|---|---|---|---|
| 1 | Layer exists | `<url>?SERVICE=WMS&REQUEST=GetCapabilities`; copy the exact `<Name>` | endpoint, layer name |
| 2 | Draws in Web Mercator | `<CRS>EPSG:3857</CRS>` (or `EPSG:900913`) is listed for the layer | |
| 3 | Answers a click | `REQUEST=GetFeatureInfo` at a known point in town; try `INFO_FORMAT` `application/json`, then `text/plain`, then `text/html` | the format that works, the useful field names |
| 4 | Licence allows reuse | the publisher's licence page (look for CC BY, CC0, an open government licence) | licence + link |
| 5 | CORS | does the answer carry `Access-Control-Allow-Origin`? If not, keep the layer: it draws, and its card links to `LOOKUP` instead | yes / no |

**Add it** to `cities/<id>/city.js`, or to the region pack when the service covers the whole region or country
(check it at a point in the city either way). The shapes, as in `regions/be-flanders.js`:

```js
// SOURCES: one entry per publisher
apa: { title: 'Flood risk maps', publisher: 'Portuguese Environment Agency (APA)', licence: 'CC BY 4.0',
       url: 'https://<the licence page>', via: 'WMS (live)', note: 'What it covers, in one sentence.' },
// OVERLAYS: one entry per layer
{ id: 'flood', group: 'water', name: 'Flood-prone areas', kind: 'wms', source: 'apa',
  url: 'https://<service>/wms', layer: '<exact Name>', opacity: 0.6, query: true,
  infoFormat: 'text/html', fields: ['<field>'], explain: 'Where rivers can flood the land, from the national flood map.' },
```

Also, when they apply: a `HOSTS` rule if the publisher states usage limits; `GLOSSARY` entries
(lowercase keys) for local-language values the service answers in; a `LOOKUP` link to the
publisher's own map viewer, keyed by the source id.

**Checkpoint:** `npm run check-city -- <id>` has 0 errors and no "is not mentioned" warning (every layer
is in `DATA.md`); `npm run smoke -- <id>` passes. Searched and found nothing? Add a row under
"Searched, nothing usable" in `DATA.md` so nobody searches again.

#### Region packs: layers that several cities share

`regions/<country>-<region>.js` (`gb-england.js`, `be-flanders.js`) holds what every city there has in common:
publishers, layers, base maps, glossary, lookup links, translations. It is written like sections 2 to 8 of a
city file. A city takes it with `REGIONS = [england]` and keeps only what it has of its own:

```js
import * as england from '../../regions/gb-england.js';
export const REGIONS = [england];
export const WITHOUT = ['bedrock'];                                   // leave a layer of the region out
export const OVERLAYS = [
  { id: 'flood', explain: 'Where the Thames can flood the land.' },   // change only this field of the region's layer
  { id: 'parking', after: 'flood', group: 'rules', /* ... */ },       // the city's own layer, placed after 'flood'
];
```

`lib/city-parts.js` says how every part is merged. **Make a pack** when the services you found cover more than
the city: the next city there then needs none of this step. Copy `regions/gb-england.js` and its `.md`, and set
`REGION`: `id` (the file name), `name`, `country`, and `codes`, the ISO 3166-2 codes of the regions it covers
(`['GB-ENG']`; leave `codes` out for a whole country), and `overview` if some layers draw well with the whole
country on screen (look at them there first): the start map offers those, `country` ones for all of it, `region` ones
marked "only <name>". A tap outside the cities asks every `wms` layer with `query: true` of the pack whose `codes`
hold the spot, so a layer that answers for the whole region belongs in the pack, not in a city. `new-city` picks packs by these. Texts in a pack name no
city; endpoints, licences and check dates go in `regions/<id>.md`. `test/city-parts.test.js` checks all of it.

### Step 5. Fast OpenStreetMap layers (5 to 15 minutes, needs network)

```sh
CITYCORE_CITY=<id> npm run fetch-osm
```

Writes `data/osm/<id>/*.json`. Committing this folder also opts the city into the refresh every two weeks
(`.github/workflows/osm-snapshot.yml`). Overpass is often busy: the script retries on its own; a layer
that still fails can be fetched later with `CITYCORE_CITY=<id> npm run fetch-osm -- <layer>`.
No network? Skip this step and say so: the map works without it, just slower.

**Checkpoint:** `npm run check-city -- <id>` no longer warns about `data/osm/<id>/`.

### Step 6. Local language (10 minutes per language)

`check-city` warns when no local language is offered. For each language code `<lc>`:

```sh
cp locales/en.json locales/<lc>.json   # skip if it exists; translate the values, keep keys and {placeholders}
npm run i18n                           # lists missing keys
```

Then add `'<lc>'` to `CITY.languages` (English stays first unless the human asks for the local language as the
default: the first one is what the site opens in), and its native name to
`LANGUAGE_NAMES` in `js/i18n.js` if it is not there.

Translate the names every city shows (Parks, Pharmacies, ...) once, in `lib/global-names.js`: nl, fr, el and es are
done, and a language there is done for every city. Then the names on the map that are the city's own: the
layers, base maps and place kinds the city file names (or, for a region pack's layers, in the pack).
Add a `TRANSLATIONS = { '<lc>': { '<English name>': '<translated name>' } }` export (keyed by the
exact English name; Leuven has a worked example). `check-city` lists any name still missing for a
language the city offers; untranslated names fall back to English, never blank.

**Checkpoint:** `npm run i18n` exits 0; `npm run check-city -- <id>` reports no `TRANSLATIONS`
warning; `npm run smoke -- <id>` passes.

### Step 7. Optional local touches

Only with a source you can name. Each is described next to its export in `cities/_template/city.js`.

| Export | When |
|---|---|
| `PLACE_EXTRAS.patch` | a local note on a global kind (emergency number is prefilled) |
| `PLACE_EXTRAS.add` | places OpenStreetMap lacks, kept by hand with a `source` and a check date |
| `FEEDS` | the city publishes its own map as KML, or as GeoJSON on a server a web page cannot read (`http://` only, no CORS): saved about every two weeks; see docs/NEW-CITY.md "Local touches" |
| `TRANSIT` | keep `['transitous']` if [transitous.org/sources](https://transitous.org/sources/) lists the city's operators; `[]` if nothing covers it. Never a keyed API |
| `CITY.aliases` | other names people type for the city, in lowercase id form (`['antwerpen', 'anvers']`): each opens the city (`?city=antwerpen`) and gets its own address, `<site>/antwerpen/`, whose page names the real city's address as canonical. `npm run brand` writes `<alias>/index.html` and `js/city-aliases.js`; `check-city` rejects a name that is another city's id or alias, or a top-level folder or file of the repo |
| `CITY.formerIds` | only after renaming a city's id (its folder): the old ids, e.g. `['gent']` for `ghent`. Visitors' saved routes, settings and reports kept under the old id carry over; keep the old id in `CITY.aliases` too so old links still open the city |
| `CITY.stopWords` | only when a language in `CITY.languages` has no list in `js/stopwords.js` (today: en, nl, fr, el, de, es, it, pt): `{ hu: { search: 'a az egy hol van', name: 'a az es kft zrt' } }`, the little words the search box ignores and the legal forms that don't tell two place names apart. `check-city` warns when a language has neither |
| `CITY.worldcover` | 10 m land cover: run the command `check-city` prints (needs Python + rasterio) |
| `SEARCH_WORDS` | local names for places ("gasthuisberg" for the hospital), keyed by kind id |
| `CITY.crs` | the map grids people give x/y in (library and CLI): `[{ id, epsg, def }]`; `def` from epsg.io unless built in (UTM, Belgian Lambert) |
| overlay `legend` | a map key with the publisher's own classes: `{ lead, items: [{ c, label }], note }`, read from its legend |
| `HOUSING` | leave `null` unless `js/housing.js` has a provider for the country (today only Statbel, BE; see "Out of scope") |
| `ROUTE_HEIGHTS` | the country's own LiDAR terrain model (bare ground, a DTM, not a surface model) for the climb of My routes, when it answers WMS GetFeatureInfo with one value per point: `{ kind: 'wms-point', url, layer, source, service, bounds }`. Check one point live and put the answer in a test (see Leuven's and `test/route-heights.test.js`); `lib/route-heights.js` must parse it. Without it the climb uses FOSSGIS Valhalla's coarser worldwide model |

### Step 8. Finish

```sh
npm run finish-city -- <id>            # everything below in one go, one line per check
```

It runs these, which you can also run one by one:

```sh
npm run fetch-outlines                 # the city's limits (and a new country) on the start map: data/start/
npm run brand                          # writes <id>/index.html and js/start-cities.js: the city's own address, <site>/<id>/ (and <alias>/index.html for each CITY.aliases)
npm run check                          # all tests + translations + every city
CITYCORE_CITY=<id> npm test
npm run smoke -- <id>
```

**Done when:**

- [ ] `npm run check-city -- <id>` prints 0 errors; every remaining warning is explained in `DATA.md`
- [ ] `npm run check` and `CITYCORE_CITY=<id> npm test` pass
- [ ] `npm run smoke -- <id>` says `pass`
- [ ] `cities/<id>/DATA.md` lists each layer with endpoint, licence and check date, and what was searched without result
- [ ] the commit holds only `cities/<id>/`, `regions/<region>.js` and `.md` if you made or extended a pack, `<id>/index.html`, `js/start-cities.js`, `data/start/` (and `<alias>/index.html`, `js/city-aliases.js` if it has aliases), `data/osm/<id>/`, new `locales/*.json`, and `data/worldcover-<id>.tif` if made

Report to the human: the preview link `…/?city=<id>` (after merging, the city's own address `…/<id>/`), the strata filled, the strata searched without
result, and anything you could not verify (for example, no network).

## 3. Repo map

```yaml
cities/<id>/city.js:     Everything about one city. The ONLY place a city is named.
cities/<id>/DATA.md:     The city's sources: endpoint, licence, check date; what was searched without result.
cities/<id>/feeds/:      The city's own point maps (FEEDS), saved by scripts/fetch-feeds.mjs.
regions/<id>.js, .md:    What the cities of a country or region share (publishers, layers, words), and its checks. See Step 4.
index.html, js/start.js: The start map, <site>/: all countries, one country with its cities and country-wide layers, then a city's
                         own page. Loads no city. Its rules: lib/start-map.js; its list: js/start-cities.js (npm run brand); its
                         outlines: data/start/ (npm run fetch-outlines, lib/outline.js).
js/start-spot.js:        A tap outside the cities on the start map: a core sample from the country's region packs and the worldwide
                         services. Which layers reach the spot: layersAt() in lib/start-map.js. Loads no city.
js/spot-cards.js:        What a core sample's cards say (weather, air, height, a map service asked about one point), for the city map
                         and the start map. js/spot-data.js asks Open-Meteo. js/strata-ui.js: each stratum's emoji and depth.
city.html:               The city map's page, and what brand makes every <id>/index.html from. Opens ?city= or DEFAULT_CITY.
lib/city-parts.js:       Puts a city together: shared names, then its region packs, then its own file. All the merge rules.
lib/global-names.js:     The names every map shows (Parks, Pharmacies, ...), translated once per language for every city.
lib/regions.js:          Finds the packs for a place (new-city, check-city). Node only.
lib/probe-wms.js:        Reads GetCapabilities and drafts a layer entry; behind scripts/probe-wms.mjs. Node only.
cities/_template/:       What new-city copies. Runs as-is (Utrecht, global sources only): ?city=_template.
js/city.js:              Picks the city: ?city=<id>, then CITYCORE_CITY=<id>, then DEFAULT_CITY. An alias (CITY.aliases) opens its city.
js/city-aliases.js:      { alias: id }, written by npm run brand from CITY.aliases. Do not edit.
js/config.js:            Global core (works anywhere) merged with the city. All code imports from here.
js/main.js:              Wires the app together (about 200 lines). The parts it creates:
js/app.js:               What every part shares: the map, the state in the URL, base maps, toast, isPhone. Imports no other part.
js/core-panel.js:        Drilling a spot: the core sample's cards, strata sections, jump chips, closing.
js/reach.js:             How far you can get from the spot: profile and slider, walkshed drawing, layer column, colour maps.
js/nearby.js:            The Nearby cards and pointing one place out on the map.
js/overlays.js:          Map-service layers (WMS, areas, land cover, radar, satellite): toggleOverlay, loadAreas.
js/data-layers.js:       Everyday places, signposted routes and home price areas on the map.
js/drawer.js:            The Layers drawer.
js/pins.js:              Place pins: only those in view are on the page, one where several would overlap. Use pinLayer() for any layer of many places.
js/clear-map.js:         What is on the map, Clear and Undo.
js/shell.js:             Header size, Almanac, theme button, Escape key.
js/report-ui.js:         The report and suggest-an-edit buttons in popups and cards.
js/boundary.js:          The city limits line.
js/reveal.js:            Way lines (walks, streets, routes, the walkshed) wait for the map to stop moving, then trace themselves.
js/dom.js:               esc() and $(): the small helpers every module shares.
lib/geojson.js:          Areas from a city's GeoJSON file for FEEDS: reads, joins and simplifies them. Node only.
lib/preload.js:          The modules each page fetches at once, written into the pages by npm run brand.
lib/geo.js:              The one home of distance, bearing, line length, point-in-ring and box tests. lib/polyline.js is the one decoder.
lib/saved.js:            The saved OpenStreetMap copies for questions about one spot (query option `saved`): places, the nearest street.
js/businesses.js:        Every kind of shop, food and service: section, OSM tags, Overture categories, search words.
                         The one list the map, the add/edit form and the Overture matching share.
js/data.js:              Overpass (OSM), Open-Meteo, Valhalla, RainViewer.
js/transit.js:           Public transport providers (Transitous worldwide, iRail Belgian trains); station boards; vehicle segments.
js/station-board.js:     Departure and arrival boards in the popups of train stations and bus stops; a ride's route from a board.
js/vehicles-layer.js:    "Buses and trains, moving" (overlay kind 'vehicles'): every ride in view moving on the map, from Transitous.
lib/vehicles.js:         Where each vehicle probably is now, from Transitous's trip segments (an estimate from stop times, not GPS).
js/journeys.js:          "Train times": journeys between two stations (leave now, at, or arrive by), each train's stops,
                         platforms, delays, how busy and its carriages; parsers in lib/journeys.js. TRANSIT.trains orders the providers.
js/get-there.js:         "Bus to <address>" in the search box (lib/trip-query.js reads the words): door-to-door ways from the visitor,
                         walks to and from the stops included (Transitous plan), drawn on the map.
js/sky-chip.js:          The weather and air chip in the header and its popover (?sky opens it); words and warnings in lib/sky.js.
js/wms.js:               WMS GetCapabilities / GetFeatureInfo.
js/find.js:              The search box: kinds of place, streets (suggested while typing), addresses (Nominatim).
js/streets.js:           Street list from the OSM copy (data/osm/<id>/streets.json) and its matching.
js/net.js:               politeFetch(): per-host pacing, retries, caching.
js/saved-files.js:       savedJson(): reads the saved data, plain here and compressed on the published site (scripts/pack-site.mjs,
                         .github/workflows/pages.yml; CI stops a site over 900 MB or a city over 40 MB compressed).
js/theme.js:             Light / dark / auto look: sets <html data-theme>, the only code (with each page's boot script) that reads prefers-color-scheme.
js/i18n.js:              t(), tn() (city name translations), language pick, switcher. Texts in locales/<code>.json.
js/home.js:              The Home cards and price map. Used only when the city has HOUSING; names no place.
js/housing.js:           Home price providers: countries covered, script, and the words the cards use for each.
js/strata3d.js:          Optional: the 3D button on the core sample and "View in 3D" on the map (off with SITE.features.strata3d); its
                         header says how to remove it. The view is js/strata3d-view.js (plain WebGL, loaded on first press), its
                         controls js/orbit.js (turn, move, zoom, first-time hint), styles css/strata3d.css, pure parts lib/strata3d.js.
js/chat.js:              Optional: "Ask the map", a chat bubble answering with a model the visitor brings (Mistral with their key, or a
                         local server such as Ollama); off with SITE.features.chat; its header says how to remove it. The panel is
                         js/chat-panel.js, styles css/chat.css, everything without a browser in lib/chat/ (tools, prompt, providers,
                         loop, settings), the same tools for agents in cli/citycore-mcp.js (MCP over stdio). Guide: docs/CHAT.md.
js/past.js:              Optional: "Through time", a button and slider that fade between a city's old maps (CITY.past) and today's map;
                         off with SITE.features.past; its header lists every file. Pure parts lib/past.js, styles css/past.css.
js/buildings-layer.js:   "Buildings by height" (overlay kind 'buildings'): saved footprints coloured by height on a canvas, from zoom 15,
                         key in js/buildings-key.js. Works with the 3D view off or removed.
lib/buildings.js:        Saved buildings with no browser: cells for a box, decoding, the height rule, height classes and colours.
js/buildings-data.js:    Loads the saved index and cells once. Shared by the layer and the 3D view.
data/buildings/<id>/:    Saved building footprints and heights per city (Overture Maps), refreshed monthly by
                         .github/workflows/buildings-snapshot.yml with scripts/fetch-buildings.py.
js/legend.js:            Map key. Global layers' keys; a city layer brings its own as `legend` in its overlay.
js/stopwords.js:         Words search and name matching ignore, per language in CITY.languages, plus the city's name.
lib/, cli/:              JSON library and CLI (node cli/citycore.js help).
lib/validate-city.js:    Every rule a city file must follow, with its fix. Used by check-city and the tests.
js/myroutes.js:          My routes: storage in the browser, list, planning bar, following paths, climb requests.
js/route-sheet.js:       The route panel: figures, height chart, actions, "Where this comes from"; start/finish/km marks on the map.
js/route-dialogs.js:     Confirm dialog and the route form (name, activity, colour, notes).
js/route-suggest.js:     From A to B: two places, Valhalla's routes compared by time and climb, save or change one.
lib/route-suggest.js:    Which routes to ask, reading Valhalla's answers, merging look-alikes, fastest/flattest/quietest.
js/heights.js:           The heights along a route: the city's terrain model (ROUTE_HEIGHTS) first, else FOSSGIS Valhalla.
lib/route-heights.js:    GetFeatureInfo requests and answers for a city's terrain model, one point at a time.
lib/climb.js:            A route's climb from heights: total up and down, steepest stretch, height chart; fine or coarse data.
lib/route-time.js:       How long a route takes on foot (Tobler) or by bike (steady effort), at a chosen pace.
lib/route-geo.js:        Points along a route, kilometre marks, reverse, back to start, out and back.
lib/new-city.js:         The lookups and file writing behind new-city.
lib/countries.js:        Languages, emergency number and time zone per country. Add a line for a new country.
locales/:                en.json is the reference. Every other file has the same keys.
data/osm/<id>/:          Saved OpenStreetMap layers per city, refreshed about every two weeks by the Action.
data/overture/<id>/:     Overture Maps places inside the city that OSM lacks: offered in the Add a missing place form, and the
                         surest drawn on the map as unverified pins (js/unverified.js); refreshed monthly.
scripts/:                new-city, check-city, finish-city (every step 8 check), probe-wms (find and test a layer), smoke, fetch-osm, fetch-feeds, list-cities, i18n-check,
                         clip-worldcover.py (land cover copy), fetch-housing (the Statbel provider, any city with HOUSING.statbel),
                         fetch-overture.py + overture-gaps (places OSM lacks, for the Add a missing place form), fetch-buildings.py (saved buildings),
                         release.mjs (the version and changelog steps of a release; logic in lib/release.js).
.github/workflows/:      ci.yml (every push and PR), release.yml (only when the keeper starts it: docs/RELEASING.md),
                         the scheduled snapshot refreshes, and live-check.yml (weekly check-city --live of every city).
test/:                   npm test (node --test, no dependencies, no network).
js/suggest.js:           "Add a missing place" form and the approved-places layer (docs/PLACES.md).
js/unverified.js:        Unverified Overture places drawn next to OSM places of the same kind (docs/PLACES.md).
review.html, js/review.js: The keeper's page for approving visitors' places.
docs/:                   NEW-CITY (human guide), HOW-IT-WORKS, API, CHAT, REPORTS, PLACES, RELEASING. Each city's sources: cities/<id>/DATA.md.
```

## 4. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `CityCore: could not load cities/<id>/city.js` | wrong id, or a syntax error in the file | `ls cities/`; `node --check cities/<id>/city.js` |
| `new-city`: `could not reach nominatim.openstreetmap.org` | no internet in your sandbox | the file is written with `TODO(new-city)` marks: fill them by hand, or pass known values with `--profile values.json` |
| `new-city`: `no administrative boundary called ...` | the OSM name differs (official name, other language) | find the boundary on openstreetmap.org and pass `--relation <id>` |
| `check-city --live`: `N relations match` | several boundaries share the name | set `osmArea.relation` to the right id |
| `CITY.center: lies outside CITY.bounds` | lat and lon swapped | lat comes first everywhere except `geocoder.viewbox` (west, north, east, south) |
| Tests marked `skipped` with `CITYCORE_CITY=<id>` | Leuven-only tests | expected; they run with the default city |
| `cities/<id> passes the city check` fails in `npm test` | the city file broke a rule | `npm run check-city -- <id>` shows the fix |
| `smoke`: `missing file /cities/...` or `/locales/...` | a path in the city file is wrong, or a language has no locale file | fix the path; create the locale (step 6) |
| `smoke`: many `outside request failed` warnings | no internet in your sandbox | expected; run with `--offline` to check the app itself |
| A layer draws but its card says to look it up by hand | the service sends no CORS header | expected; keep the layer, add a `LOOKUP` link, note "CORS: no" in `DATA.md` |
| A layer draws nothing | wrong layer name, no EPSG:3857, or the service only draws when zoomed in | check GetCapabilities; set `minZoom` on the overlay for scale-limited services |
| A layer goes blank up close and clicks find nothing, but it draws when zoomed out | the service has a `MinScaleDenominator` in GetCapabilities (draws only at 1:N or wider) | set `maxNativeZoom` to the last zoom it draws (it is then enlarged), and `radius` so the click box reaches that scale (half-width ≈ N × 0.00028 × 50 m) with `radiusForScale: true`, so the card still says "at this spot" |
| `fetch-osm`: `attempt N failed` / `too busy` | Overpass is overloaded | wait; it retries 3 times. Run later for the failed layer only |
| `fetch-osm`: `empty answer; no file written` | the boundary does not match (`osmArea`) | `npm run check-city -- <id> --live` |
| `i18n` lists missing keys | a locale lacks keys added to `en.json` | add them (English text is fine as a placeholder) |

## 5. Where public city data usually lives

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
| Public transport times | Transitous (global, already wired); national open APIs (e.g. iRail) | MOTIS / JSON |
| Home prices, statistics | National statistics office | Tables (out of scope outside Belgium, see below) |

## 6. Out of scope for a new city (needs shared code first)

A city needs nothing outside `cities/<id>/` and its data files. These are the exceptions; do not try
them inside a city task, mention them to the human instead.

- **Home prices outside Belgium.** The only provider in `js/housing.js` is Statbel (BE); `check-city`
  says so for any other country. Another country needs a new provider (an entry in `js/housing.js` and a
  script that writes the same two files); until then `HOUSING = null`. A Belgian city can use Statbel
  with its own `HOUSING` (copy Leuven's: its rows to open, outlines URL, cards' text) and a run of
  `CITYCORE_CITY=<id> node scripts/fetch-housing.mjs`.
- **Mistake reports.** `js/report.js` sends every city's reports to one Supabase project (with
  coordinates and the city id; each city reads only its own counts). A fork that wants its own inbox
  changes `SITE.supabase` in `js/site.js` (docs/REPORTS.md). Places added by visitors use the same project (docs/PLACES.md).
- **Publishing another city as the default site.** Only when the human asks (rule 9): set `DEFAULT_CITY`
  in `js/city.js`, then `npm run brand` rewrites the static texts of `city.html` (CONTRIBUTING.md,
  "Running your own copy").

## 7. Commands

```sh
npm test                                   # all tests, offline (default city)
CITYCORE_CITY=<id> npm test                # all tests against another city
npm run check                              # tests + translations + every city
npm run new-city -- <id> --name "<Name>" --country <CC> [--relation N] [--profile f.json] [--offline] [--force]
npm run check-city -- <id> [--live]        # every problem, each with its fix
npm run check-city -- --all
npm run probe-wms -- <service url> --city <id> [--find "words"] [--layer <name>] [--at <lat>,<lon>]
npm run finish-city -- <id> [--offline]    # page, city check, translations, tests twice, browser
npm run smoke -- <id> [--offline] [--shot file.png]
CITYCORE_CITY=<id> npm run fetch-osm [-- layer ...]
CITYCORE_CITY=<id> npm run fetch-feeds
npm run i18n                               # missing translations
npm run cities                             # city ids
npm run brand                              # write DEFAULT_CITY's name into city.html, js/start-cities.js for the start map, and <id>/index.html for every city (after adding a city or changing DEFAULT_CITY)
npm run serve                              # then http://localhost:8765/?city=<id>
node cli/citycore.js query --lat <lat> --lon <lon> --datasets all
npm run release:patch                      # (or :minor, :major) start a release; the keeper decides when
```
