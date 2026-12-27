# ⚙️ How it works

A static site: HTML, CSS and ES modules, no build step, no server of its own. Every visitor's
browser asks the publishers directly, politely.

```mermaid
flowchart LR
  subgraph city["cities/&lt;id&gt;/city.js"]
    C1[CITY: box, boundary,<br/>time zone, languages]
    C2[Regional SOURCES<br/>and OVERLAYS]
    C3[PLACE_EXTRAS, HOUSING,<br/>GLOSSARY, LOOKUP]
  end
  pick[js/city.js<br/>picks one city:<br/>?city=, CITYCORE_CITY,<br/>or DEFAULT_CITY] --> city
  reg[regions/*.js<br/>layers a region shares] --> city
  city --> cfg[js/config.js<br/>global core + city]
  cfg --> ui[js/main.js and the parts it wires<br/>the map]
  cfg --> lib[lib/ + cli/<br/>JSON for other apps]
  ui --> net[js/net.js<br/>politeFetch]
  lib --> net
  net --> pub[(Publishers:<br/>OSM, Open-Meteo,<br/>WMS services, ...)]
  loc[locales/*.json] --> i18n[js/i18n.js] --> ui
```

| Folder | What lives there |
|---|---|
| `cities/` | One folder per city. The only place a city is named. |
| `regions/` | Region packs: the publishers, layers and words that every city of a country or region shares. A city file imports the ones it uses; `lib/city-parts.js` puts the two together. |
| `js/config.js` | The global core (sources that work anywhere) merged with the city. Everything else imports from here. |
| `js/` | The map: `main.js` (wires the parts), `core-panel.js` (a drilled spot), `reach.js` (how far you can get), `overlays.js` and `data-layers.js` (layers), `app.js` (shared map and state), `data.js` (Overpass, Open-Meteo, Valhalla), `wms.js` (map services), `net.js` (polite fetch), `find.js` (search), `legend.js` (map key), `i18n.js` (languages), ... |
| `lib/`, `cli/` | The same data as JSON for other programs ([API.md](API.md)). |
| `locales/` | Interface texts, one JSON file per language. |
| `data/` | Files saved with the site when a source has no live service (home prices, land cover copy). |
| `scripts/` | Fetchers that refresh `data/`; `new-city.mjs` (scaffold a city), `probe-wms.mjs` (find and test a map layer), `check-city.mjs` (validate a city), `smoke.mjs` (headless browser check), `finish-city.mjs` (all checks in one go), `i18n-check.mjs`. |
| `lib/validate-city.js` | Every rule a city file must follow, with the fix for each. Used by `check-city` and by `test/cities.test.js`. |
| `test/` | `node --test`, no dependencies. |

## 🌐 Languages

Interface texts live in `locales/<code>.json` (flat `"key": "text"`, English is the reference and
fallback). In `index.html` and `city.html` an element carries `data-i18n="key"` (text), `data-i18n-html` (HTML)
or `data-i18n-attr="placeholder:key;title:key2"`; in code, `t('key', { vars })`. The language
comes from `?lang=`, then the visitor's last pick, then the city's first language (the browser's
language is not used). Picking a language in the switcher reloads the page in it. A switcher appears when `CITY.languages` has more than one.

**Status:** the page shell (header, search, welcome, panels, report form) is translated; the cards
drawn by `core-panel.js` are still English. Move their strings into `locales/en.json` one card at a
time, run `node scripts/i18n-check.mjs`, and translate.

## 🗺️ How map service layers are found

Each overlay in the city file names its WMS layer exactly (`layer`), checked against the live
server. Layer names do change now and then, so an overlay may give a pattern instead (`match`): the
app reads the service's GetCapabilities and picks the first layer whose name or title matches, with
`fallback` used when that lookup fails. Exact names are preferred because some capabilities files are
huge. If a service does not allow cross-origin requests, the layer still draws (tiles need no CORS),
and its card shows a "look it up by hand" link from the city's `LOOKUP` instead of the value.

## 🤝 Being a good API citizen

The map calls public services straight from the visitor's browser, so every visitor adds load. The
rule: **follow each source's published limits and terms; where none are published, be mild.**
All requests go through `politeFetch()` in [`js/net.js`](../js/net.js), which paces each host,
retries `429` and `5xx` answers at most twice (honouring `Retry-After`, otherwise waiting 2 s and then 4 s),
and caches answers. Larger datasets are also cached in `localStorage`. A service (a host and path, such
as one WMS endpoint) that times out twice in a row with no answer in between is left alone for a
minute: the other requests to it fail at once, as a timeout, instead of each waiting its own 12 s in
the queue. Other services on the same host are still asked (Mercator, down on 19 Dec 2026, kept six cards
drilling for over a minute). A click lookup that times out is not asked again in another format either.

### Saved copies of OpenStreetMap layers

A city-wide Overpass query (all restaurants, all cafés and bars, every everyday place) takes from a
few seconds to over a minute, and the public servers often answer "busy" (measured from a browser
on 29 Nov 2026: restaurants took 40.6 s, cafés and bars failed with HTTP 502; from GitHub's servers
each layer took 31 to 49 s). With the saved copies, a layer is on the map about 0.5 s after the page
opens, with Overpass not reachable at all. So these layers are not asked live any more when a saved
copy exists:

* [`scripts/fetch-osm.mjs`](../scripts/fetch-osm.mjs) asks Overpass the same queries the map would,
  one at a time, and writes `data/osm/<city id>/<layer>.json` (`boundary`, `places`, `routes`,
  `streets`, `graph` (the street and path network), `access` (distances to everyday services for
  each 50 m square, worked out from the other files, with its detail in tiles under `access/`: see
  [SCORING.md](SCORING.md)) and one file per
  `BUSINESSES` group). Each file is `{fetched, source, licence, data}`. A layer that
  fails, or comes back with less than half of what it had, keeps its previous file.
* The [Refresh OpenStreetMap copies](../.github/workflows/osm-snapshot.yml) GitHub Action runs it
  every night at 01:17 UTC for the cities whose copies are 14 days old (the oldest first, at most 8), on a push to main (a change to the script, the workflow or
  other shared code it uses refreshes every city; a change to `cities/<id>/city.js` refreshes that city
  alone; other files in `cities/` refresh nothing), and by hand (Actions → Refresh OpenStreetMap copies
  → Run workflow, optionally with layer names and city ids). It commits the files as plain JSON;
  [Publish the site](../.github/workflows/pages.yml) then puts them online compressed, as `<layer>.json.gz` ([`scripts/pack-site.mjs`](../scripts/pack-site.mjs)),
  since GitHub Pages allows 1 GB for a site. The map unpacks them ([`js/saved-files.js`](../js/saved-files.js)).
* The map (`layered()` in [`js/data.js`](../js/data.js)) looks in `localStorage` first, then the saved
  copy, then Overpass live. Only live answers are kept in `localStorage`: a saved copy stays in the
  browser's HTTP cache (GitHub Pages: 10 minutes, then a cheap check), since a large one would fill
  the few MB a site gets there. A copy older than `CITY.snapshotMaxDays` (default 30) is ignored, so a
  stopped Action never leaves stale pins: the map quietly goes back to asking Overpass.
* The map key says how old the data on screen is ("OpenStreetMap, data from 24 Nov 2026").

### The city's own point maps

Some cities keep a better list than OpenStreetMap for one kind of place. Leuven's EV charging
points are one: the city keeps a Google My Maps map of every public and semi-public charging point,
and OpenStreetMap missed many of them. Such a map is a `FEEDS` entry in the city file.
[`scripts/fetch-feeds.mjs`](../scripts/fetch-feeds.mjs) downloads the KML, reads it with
[`lib/kml.js`](../lib/kml.js) and writes `cities/<id>/feeds/<name>.js`, a small module with the
placemarks as published. The same weekly Action runs it (a failure there never stops the
OpenStreetMap copies), and the same rule holds: an empty or halved answer keeps the old file. The
city file imports that module and turns placemarks into `points` in plain words, so a kind with
`points` and a `source` replaces OpenStreetMap for that kind, in the map, search and the library.
Google My Maps sends no CORS header, so the browser could not read it live anyway.

This is one weekly query per layer for the whole site instead of one per visitor per day, which is
also kinder to Overpass. Searches near a point and single place outlines are still asked live,
because they are small and different for every visitor.

| Source | Published rule | What the map does |
|---|---|---|
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) (search, street names) | Max 1 request/s, no bulk or autocomplete, cache results, identify the app | 1 at a time, ≥ 1.1 s apart; address search only on Enter or a click, up to 5 answers to pick from (suggestions while typing are a local word list and the saved street list, never Nominatim); street name only after a click has settled for 0.7 s, rounded to ~10 m and cached for a day. Browsers send the page as Referer, which identifies the app. |
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances) (places, routes, boundary) | A few slots per IP, about 10 000 queries a day | City-wide layers come from saved copies made once a week (see below), so visitors normally send no Overpass query for them. Live, as a fallback: 1 query at a time, ≥ 1 s apart; results kept in `localStorage` (places 1 day, routes 7 days, boundary 30 days). The search adds a query only when someone searches: one small query around the starting point (1.5 km, else 5 km) for that kind, kept 1 day per kind and 1 km square. Tapping a place in the Nearby list asks for that one place's outline (a single way or relation), only for areas, kept 30 days per place. Shops, food and services: one query for the whole city per group, only when that group is switched on, kept 1 day. Answers carrying an Overpass error remark count as failures and are never cached |
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) | Valid Referer, attribution, no bulk downloading or prefetching | Normal Leaflet browsing with attribution; never asks beyond zoom 19 |
| [Valhalla by FOSSGIS](https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) (travel-time areas, paths and heights for My routes) | Max 1 request/s, low-traffic and non-commercial sites only, OpenStreetMap attribution with a "fix the map" link, valid Referer | 1 at a time, ≥ 1.1 s apart; asked only after the visitor has settled on a spot and a profile for 0.8 s; spot rounded to ~10 m; answers kept in `localStorage` for 7 days; the "Just distance" profile never calls it. If it does not answer, the card says so and falls back to a straight-line circle. |
| [Open-Meteo](https://open-meteo.com/en/terms) (weather, air, elevation) | Non-commercial, < 10 000 calls a day, 5 000 an hour, 600 a minute | ≤ 2 at a time, 0.2 s apart, 3 calls per click, cached 15 min |
| [RainViewer](https://www.rainviewer.com/api.html) | Free with attribution | Frame list fetched once, cached 5 min |
| [Earth Search](https://element84.com/earth-search/) (Sentinel-2 catalogue) and [Sentinel-2 COGs on AWS Open Data](https://registry.opendata.aws/sentinel-2-l2a-cogs/) | No published limit; open data, no account; Copernicus data must be credited | Never called until a visitor asks for the satellite image. Then one search (1 at a time, ≥ 1 s apart), point rounded to ~1 km and kept 3 hours in `localStorage`; the image is read with HTTP range requests for the visible tiles only, never beyond zoom 15 (10 m pixels), and credited "Contains modified Copernicus Sentinel data" |
| Flemish WMS (Digitaal Vlaanderen, Mercator, DOV, Waterinfo, Wegen en Verkeer), Terrascope | No published limits for GetFeatureInfo | Mild: ≤ 2 at a time per host, 0.15 s apart, cached 10 min; exact layer names so the big capabilities files are not downloaded |
| [ESA WorldCover](https://esa-worldcover.org/) (10 m land cover) | CC BY 4.0, credit ESA | Not called by visitors at all: the map reads `data/worldcover-leuven.tif` (7.6 MB), the map's area cut once from ESA's files on AWS Open Data by `scripts/clip-worldcover.py`. ESA's bucket sends no CORS headers, so a page cannot read it directly, and the 2021 map never changes. It is a Cloud-Optimised GeoTIFF, so a visitor downloads only the parts on screen (about 0.3 MB for a view of town). The library still asks Terrascope's map service |
| Statbel be.STAT (home prices) | No API for drilled-down tables; the site sits behind bot protection | Not called by visitors at all: the figures are saved in the city's `HOUSING.prices` file (Leuven: `data/housing/leuven.json`) by `scripts/fetch-housing.mjs`, run by hand about once a quarter. It opens one table at a time, waits 4 s between clicks and does nothing in parallel |
| Supabase (mistake reports, votes, comments) | Our own free-tier project | Counts read once per visit; comments only when someone opens them; the database caps each address at 30 reports per 10 minutes |
| Google Forms / Sheets (mistake reports) | Normal form use | One post per report; the counts CSV is read once per visit |

When adding a source whose publisher states limits, give its host a rule in `HOSTS`: in the city file for regional services, in `js/net.js` for global ones, with a link to the policy. Other hosts get the mild default. The library and
CLI in `lib/` and `cli/` use the same `politeFetch()`, so the rules hold there too; outside a browser it also sends
a generic User-Agent naming this project (apps can set their own) and keeps a disk cache (see [docs/API.md](API.md)).

## 🏠 Home prices (Leuven): what the figures are, and what they are not

Statbel publishes **median sale prices per municipality, per quarter**, from registered deeds of sale. That is the
finest official level: the whole city of Leuven (centre, Heverlee, Kessel-Lo, Wilsele, Wijgmaal) is one figure.
Statbel leaves a quarter blank when a municipality had too few sales; the map shows those as grey, dashed bars or
areas and never fills them in. There is no price model: estimating a price for a street would need sale-level data
that is not public, and a model trained on 30 municipal medians would only invent detail that is not in the data.

Rents and crime are not on the map because no official source publishes them below the municipality (crime) or at
all for Leuven (typical rents). The Home cards say so and link to the official places to look.

To refresh the prices (needs Node and Playwright):

```
CITYCORE_CITY=leuven node scripts/fetch-housing.mjs
```

It is the Statbel provider (`js/housing.js`) and reads everything about the city from its `HOUSING`: the
tables, the rows to open (`statbel.open`) and the outlines (`statbel.outlines`). It rewrites the city's
`HOUSING.prices` file (prices and the be.STAT table each came from; for Leuven `data/housing/leuven.json`)
and `HOUSING.areas` (for Leuven the 30 municipalities of its arrondissement, from the Flemish reference
boundaries VRBG2025). The cards' local text (areas to compare with, rent and safety) is in the city file
too, so `js/home.js` names no place.

## 🛰️ Latest satellite image (via vresto)

Ask for it and the map shows the newest Sentinel-2 picture of the area, in true colour at 10 m: switch on
**Layers → Surface → Latest satellite image**, press **🛰️ Show the latest satellite image here** in a core sample,
or type "satellite" in the search bar. It takes the newest image whatever the clouds; pick a limit under the switch
(**Clouds: at most 5 to 50 %**) for a clearer one. The map key gives the date, time and cloud cover and links to
[Vresto Lite](https://vresto-yannis20.vercel.app/) on the same scene, to compare dates or download the bands.

It uses no account, key or token: the catalogue is Element 84's public Earth Search and the images are the
Cloud-Optimised GeoTIFFs on AWS Open Data. The search ([`js/satellite.js`](../js/satellite.js)) and the in-browser
renderer ([`js/satellite-layer.js`](../js/satellite-layer.js)) are ported from Vresto Lite
([kalfasyan/vresto](https://github.com/kalfasyan/vresto), `web/stac.js` and `web/cog.js`). They are copied rather than
imported because Vresto Lite draws with MapLibre and this map with Leaflet, and because importing code from another
live site would let a change there break this one. The library has it too, as the opt-in `satellite` dataset.

## 🔁 Suggested loops

Under Nearby, "Suggested loops from here" offers round trips of 3, 5 or 10 km on foot (10, 20 or
30 km by bike) from the picked spot. Your browser works them out on the saved street and path
network ([`lib/loops.js`](../lib/loops.js)): two turning points about a quarter of the length away,
tried in eight directions; each leg takes the cheapest way, where quiet paths cost less than their
length, main roads twice it, and a street already used in the loop three times it. The three best
loops within 25 % of the length, pointing different ways, are shown as dashed lines. They are
suggestions, not signposted routes, and say so; each can be downloaded as GPX or kept in My routes.
Nothing is sent anywhere. (The plan had them worked out weekly on the server; doing it on demand
needs no extra files and works for any spot.)

## 🧭 My routes: planning, the route panel, climb and time

The visitor's guide, with screenshots, is [ROUTES.md](ROUTES.md). This part is how it is built.

My routes ([`js/myroutes.js`](../js/myroutes.js)) keeps walks, hikes and bike rides in the visitor's
own browser (IndexedDB, or `localStorage` as a fallback). Nothing about them is stored on a server.

**Planning.** "Plan a route" opens a bar at the bottom of the map: tap to add points, drag a point to
move it, tap it to remove it, tap a `+` to add one in between. The bar holds the activity (walk, hike,
bike), "Along paths" or straight lines per leg, "Avoid hills" for bikes, "Heights", undo and redo
(also Ctrl+Z, Ctrl+Shift+Z), and under "More": back to the start, out and back the same way, reverse
and start over. Distance and time follow every change; with "Heights" on, so do the climb and a
time that counts it. Cancelling with unsaved changes asks first; saving asks for a name, activity,
colour and notes ([`js/route-dialogs.js`](../js/route-dialogs.js)).

**Following paths.** A leg follows the street and path network saved with the site when there is
one, otherwise Valhalla by FOSSGIS. A hike always asks Valhalla first (trails up to SAC T3,
`max_hiking_difficulty: 3`, `use_tracks: 1`), and so does a bike leg that avoids hills
(`use_hills: 0`), because the saved network has neither trail grades nor heights. Each route
remembers how many legs came from which source, so its panel can say so.

**The route panel** ([`js/route-sheet.js`](../js/route-sheet.js)) opens on a tap on the route or in
the list: distance, time at the chosen pace, climb, descent, highest and lowest point, a height
chart that follows the pointer (or the arrow keys) and moves a dot along the route on the map, the
notes, start, finish, direction arrows and kilometre marks on the map, and the actions: edit route,
name/colour/notes, reverse, duplicate, GPX, GeoJSON and delete (which asks first, then offers Undo).
Its last part, "Where this comes from", names the source of the line, of the paths, of the heights
and of the time.

**Climb.** Heights are asked only when the visitor presses "Show the climb" or switches on "Heights"
while planning, from the best source there is for the route ([`js/heights.js`](../js/heights.js)):

1. **The city's own terrain model**, when the city names one (`ROUTE_HEIGHTS` in its `city.js`) and
   the whole route is inside it. Leuven uses the Flemish LiDAR model of the bare ground (DHMV II DTM,
   1 m), one WMS GetFeatureInfo per point ([`lib/route-heights.js`](../lib/route-heights.js)): up to
   120 points for a saved route, 60 while planning, kept per 5 m cell. If more than a fifth of the
   points, or more than half of those asked so far, get no height, it gives up and uses the next.
2. **FOSSGIS Valhalla's `/height`**, a worldwide model with cells of about 30 m: up to 200 evenly
   spaced points per line, one request per line, paced like the rest of Valhalla.

The two are not equally good. On 2026-12-07 the FOSSGIS model read 1 to 8 m higher than the LiDAR
ground model at four points in Leuven (35.2 m on the Grote Markt, where the ground is at 27.3 m):
its cells mix in roofs and treetops, and along a street that error rises and falls, which a plain sum
turns into hills that are not there. So [`lib/climb.js`](../lib/climb.js) reads the city's model as
`fine` heights (light smoothing, a rise counts from 1 m, steepness over 100 m) and FOSSGIS's as
`coarse` ones (smoothing over about 150 m, a rise counts from 5 m, steepness over 200 m). That takes out
much of the false climb, but not all of it, which is why a city's own model comes first, and why the
panel names the source and says how far to trust it, under the chart and in "Where this comes from".
The chart never stretches a small difference to its full height: the range drawn is at least 15 m and
at least 0.6 % of the distance.

The answer is saved with the route (`climb`, with its `source`, `quality` and a version, so climbs
worked out an older way are asked again) and asked again only when the line changes; reversing a route
turns its climb round without asking again. A new city with a national LiDAR model can name it the
same way (see AGENTS.md, step 7).

**From A to B** ([`js/route-suggest.js`](../js/route-suggest.js), [`lib/route-suggest.js`](../lib/route-suggest.js)):
for the chosen activity, Valhalla is asked for its usual route with `alternates: 2` (Valhalla gives
alternates only between two points, and may give fewer), a flatter one (`use_hills: 0`) and, by bike,
a quieter one (`use_roads: 0`), one request a second. Routes that lie within 30 m of each other along
90 % of their length both ways are merged; Valhalla's alternates are tagged apart from its usual
route. Each option gets its time from our model and its climb from js/heights.js (60 points each, one
option after the other). Labels: fastest (shortest time), flattest (least climb, once every climb is
in, and only if it saves 5 m), quietest (the quiet request's route, unless it is the usual one).
Saving keeps the route's corners as control points with every leg following paths; editing then
seeds each leg with the route's own line, both ways round, so only the legs next to a moved point are
planned again (this applies to every saved route).

**Time** ([`lib/route-time.js`](../lib/route-time.js)) is moving time without breaks, at a pace the
visitor picks per activity (relaxed, normal, brisk). On foot it follows Tobler's hiking function,
scaled so the flat speed is the pace (walk 4/5/6 km/h, hike 3.5/4.5/5.5 km/h): slower uphill and on
steep descents. By bike it is a rider at a steady effort, the one that gives the pace on the flat
(14/18/24 km/h), pushing 1.8 times harder on climbs, slowed by gravity, rolling resistance and air
(90 kg, Crr 0.007, CdA 0.5 m²), walking the bike below 4.5 km/h and braking to stay under 1.7 times
the pace on descents. Without heights both are the distance at the flat speed, and the panel says so.
