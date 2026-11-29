# Leuven, top to bottom

Click any spot in Leuven and the map drills a **core sample** of public data for it, read live from the publishers:

| Stratum | What you get | Source |
|---|---|---|
| Sky | Weather now, chance of rain hour by hour for 24 h, air quality | Open-Meteo (national weather models), Copernicus CAMS |
| Surface | Height, land cover (10 m and 1 m), the building you clicked, and on request the latest satellite image | Copernicus DEM, ESA WorldCover, Digitaal Vlaanderen, Copernicus Sentinel-2 |
| Outdoors | Public woods and nature reserves, free-roam and play zones in woods | Agentschap Natuur en Bos (via Mercator) |
| Rules | Zoning (Gewestplan), road noise, protected monuments, zone 30, home zones (woonerf) and bike streets | Departement Omgeving, Onroerend Erfgoed, Agentschap Wegen en Verkeer |
| Water | Flood-prone areas, groundwater level vs normal, groundwater vulnerability | Watertoets (VMM), DOV |
| Underground | Soil type, texture and drainage | DOV soil map |
| Home | What homes sell for in this municipality (median price per quarter, three home types, against the arrondissement and Flanders); where to look up rents and crime figures | Statbel (be.STAT), Federal Police, Flemish government |
| Shops, food and services | Restaurants, cafés, food shops, other shops, hairdressers and services, doctors and other care, hotels, each with address, phone, website and opening hours, faded when closed right now | OpenStreetMap |
| Within reach (choose walking, slower walking, wheelchair, bike, car or a plain radius, and how many minutes or metres) | Nearest dog park, playground, fountain, toilet, litter bin, container park, glass bank, clothes container, pharmacy, EV charger, shared bike, book box, second-hand shop or repair café, community centre, bench, cycle and walking junction, bus stop, AED, ..., and the nearest walking, cycle and mountain bike routes, plus the area you can actually reach along streets | OpenStreetMap, EcoWerf (container parks), Valhalla (FOSSGIS) |

The search bar asks **"What are you looking for?"**. Type a kind of place in plain words ("litter bin", "trash can",
"somewhere to pee", "dog park", "apotheek", "ATM") and it lists the five nearest, numbered on the map, with walking
distance and directions. When you search, the browser asks for your location and distances are measured from you;
if you say no or are outside Leuven, they are measured from the spot you drilled or the middle of the map, and the
list says so. It knows the everyday places above plus pharmacies, supermarkets, cafés, cash machines,
post boxes, car parks, EV chargers and more, with English, Dutch and some French words for each, and small typos are
fine. Asking for "flooding", "noise" or "soil" turns that map layer on. Anything else is searched as an address.
The word list lives in [`js/find.js`](js/find.js); no AI is involved.

The round button with a target (bottom right on a phone, above the zoom buttons on a computer) shows **where you
are**, like on Google Maps: a blue dot with a pale circle for how accurate the position is. The map follows you as
you walk until you drag it; tap the button again to jump back. Tap the dot to drill a core sample where you stand.
The browser only asks for your location when you tap it, and the position never leaves your browser.

On a phone the header folds into one search row with a row of chips under it (Surprise me, Layers, Sources, and
quick searches such as toilets, water and bins). The core sample is a sheet you drag between a peek, half the screen
and almost full screen; the layers open as a sheet from the bottom that closes when you tap the map above it.

Every section names its publisher and licence, and the **Sources** button lists them all. The same layers can be
switched on as map overlays from the **Layers** panel. The URL keeps the clicked point and layers, so a link shares
exactly what you see.

It is the city-scale sibling of [eu-civ](https://github.com/kalfasyan/eu-civ). eu-civ bakes Eurostat data into
JSON at build time. This one fetches live from the services in your browser, because most Flemish data is published
as live map services (WMS) and changes often (groundwater, rain, permits).

## Use the data in your own app

The same data is available as JSON from a small library and command line, for any point around
Leuven given as GPS lat/lon or Belgian Lambert 72 / 2008 x/y:

```
node cli/leuven.js query --lat 50.8798 --lon 4.7005 --radius 800 --datasets places,water,rules
node cli/leuven.js query --x 173347 --y 174434 --travel walk:15
```

It uses the map's own source definitions and polite fetch layer, so it obeys the same rate limits,
and caches answers on disk. See [docs/API.md](docs/API.md) for the reference and
[`examples/rate-house.js`](examples/rate-house.js) for a toy house rater built on it.

## Latest satellite image (via Vresto)

Ask for it and the map shows the newest Sentinel-2 picture of the area, in true colour at 10 m: switch on
**Layers → Surface → Latest satellite image**, press **🛰️ Show the latest satellite image here** in a core sample,
or type "satellite" in the search bar. It takes the newest image whatever the clouds; pick a limit under the switch
(**Clouds: at most 5 to 50 %**) for a clearer one. The map key gives the date, time and cloud cover and links to
[Vresto Lite](https://vresto-yannis20.vercel.app/) on the same scene, to compare dates or download the bands.

It uses no account, key or token: the catalogue is Element 84's public Earth Search and the images are the
Cloud-Optimised GeoTIFFs on AWS Open Data. The search ([`js/satellite.js`](js/satellite.js)) and the in-browser
renderer ([`js/satellite-layer.js`](js/satellite-layer.js)) are ported from Vresto Lite
([kalfasyan/vresto](https://github.com/kalfasyan/vresto), `web/stac.js` and `web/cog.js`). They are copied rather than
imported because Vresto Lite draws with MapLibre and this map with Leaflet, and because importing code from another
live site would let a change there break this one. The library has it too, as the opt-in `satellite` dataset.

## Run locally

Static site, no build step:

```
python3 -m http.server 8765
# open http://localhost:8765/
```

To publish, turn on GitHub Pages for the default branch (Settings, Pages, deploy from branch, root).

## How the Flemish layers are found

Flemish WMS layer names change now and then. `js/config.js` gives each overlay a pattern (`match`), and the app
reads the service's GetCapabilities and picks the first layer whose name or title matches. If a service does not
allow cross-origin requests, it falls back to the configured `fallback` name for drawing (drawing tiles does not need
CORS), and the core sample shows a "look it up by hand" link for that layer instead of the value.

## Being a good API citizen

The map calls public services straight from the visitor's browser, so every visitor adds load. The
rule: **follow each source's published limits and terms; where none are published, be mild.**
All requests go through `politeFetch()` in [`js/net.js`](js/net.js), which paces each host,
retries `429` and `5xx` answers at most twice (honouring `Retry-After`, otherwise waiting 2 s and then 4 s),
and caches answers. Larger datasets are also cached in `localStorage`.

| Source | Published rule | What the map does |
|---|---|---|
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) (search, street names) | Max 1 request/s, no bulk or autocomplete, cache results, identify the app | 1 at a time, ≥ 1.1 s apart; address search only on Enter (suggestions while typing are a local word list, never Nominatim); street name only after a click has settled for 0.7 s, rounded to ~10 m and cached for a day. Browsers send the page as Referer, which identifies the app. |
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances) (places, routes, boundary) | A few slots per IP, about 10 000 queries a day | 1 query at a time, ≥ 1 s apart; results kept in `localStorage` (places 1 day, routes 7 days, boundary 30 days). The search adds a query only when someone searches: one small query around the starting point (1.5 km, else 5 km) for that kind, kept 1 day per kind and 1 km square. Tapping a place in the Nearby list asks for that one place's outline (a single way or relation), only for areas, kept 30 days per place. Shops, food and services: one query for the whole city per group, only when that group is switched on, kept 1 day. Answers carrying an Overpass error remark count as failures and are never cached |
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) | Valid Referer, attribution, no bulk downloading or prefetching | Normal Leaflet browsing with attribution; never asks beyond zoom 19 |
| [Valhalla by FOSSGIS](https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) (travel-time areas) | Max 1 request/s, low-traffic and non-commercial sites only, OpenStreetMap attribution with a "fix the map" link, valid Referer | 1 at a time, ≥ 1.1 s apart; asked only after the visitor has settled on a spot and a profile for 0.8 s; spot rounded to ~10 m; answers kept in `localStorage` for 7 days; the "Just distance" profile never calls it. If it does not answer, the card says so and falls back to a straight-line circle. |
| [Open-Meteo](https://open-meteo.com/en/terms) (weather, air, elevation) | Non-commercial, < 10 000 calls a day, 5 000 an hour, 600 a minute | ≤ 2 at a time, 0.2 s apart, 3 calls per click, cached 15 min |
| [RainViewer](https://www.rainviewer.com/api.html) | Free with attribution | Frame list fetched once, cached 5 min |
| [Earth Search](https://element84.com/earth-search/) (Sentinel-2 catalogue) and [Sentinel-2 COGs on AWS Open Data](https://registry.opendata.aws/sentinel-2-l2a-cogs/) | No published limit; open data, no account; Copernicus data must be credited | Never called until a visitor asks for the satellite image. Then one search (1 at a time, ≥ 1 s apart), point rounded to ~1 km and kept 3 hours in `localStorage`; the image is read with HTTP range requests for the visible tiles only, never beyond zoom 15 (10 m pixels), and credited "Contains modified Copernicus Sentinel data" |
| Flemish WMS (Digitaal Vlaanderen, Mercator, DOV, Waterinfo, Wegen en Verkeer), Terrascope | No published limits for GetFeatureInfo | Mild: ≤ 2 at a time per host, 0.15 s apart, cached 10 min; exact layer names so the big capabilities files are not downloaded |
| [ESA WorldCover](https://esa-worldcover.org/) (10 m land cover) | CC BY 4.0, credit ESA | Not called by visitors at all: the map reads `data/worldcover-leuven.tif` (7.6 MB), the map's area cut once from ESA's files on AWS Open Data by `scripts/clip-worldcover.py`. ESA's bucket sends no CORS headers, so a page cannot read it directly, and the 2021 map never changes. It is a Cloud-Optimised GeoTIFF, so a visitor downloads only the parts on screen (about 0.3 MB for a view of town). The library still asks Terrascope's map service |
| Statbel be.STAT (home prices) | No API for drilled-down tables; the site sits behind bot protection | Not called by visitors at all: the figures are saved in `data/housing.json` by `scripts/fetch-housing.mjs`, run by hand about once a quarter. It opens one table at a time, waits 4 s between clicks and does nothing in parallel |
| Supabase (mistake reports, votes, comments) | Our own free-tier project | Counts read once per visit; comments only when someone opens them; the database caps each address at 30 reports per 10 minutes |
| Google Forms / Sheets (mistake reports) | Normal form use | One post per report; the counts CSV is read once per visit |

When adding a source, give its host a rule in `HOSTS` in `js/net.js`, with a link to its policy. The library and
CLI in `lib/` and `cli/` use the same `politeFetch()`, so the rules hold there too; outside a browser it also sends
a generic User-Agent naming this project (apps can set their own) and keeps a disk cache (see [docs/API.md](docs/API.md)).

## Home prices: what the figures are, and what they are not

Statbel publishes **median sale prices per municipality, per quarter**, from registered deeds of sale. That is the
finest official level: the whole city of Leuven (centre, Heverlee, Kessel-Lo, Wilsele, Wijgmaal) is one figure.
Statbel leaves a quarter blank when a municipality had too few sales; the map shows those as grey, dashed bars or
areas and never fills them in. There is no price model: estimating a price for a street would need sale-level data
that is not public, and a model trained on 30 municipal medians would only invent detail that is not in the data.

Rents and crime are not on the map because no official source publishes them below the municipality (crime) or at
all for Leuven (typical rents). The Home cards say so and link to the official places to look.

To refresh the prices (needs Node and Playwright):

```
node scripts/fetch-housing.mjs
```

It rewrites `data/housing.json` (prices and the be.STAT table each came from) and `data/municipalities.geojson`
(outlines of the 30 municipalities in the Leuven arrondissement, from the Flemish reference boundaries VRBG2025).

## Status

First version. The layer names and CORS behaviour of the Flemish services were **not verified** against the live
servers while building (the build environment could not reach them), so some cards may show "look it up by hand"
until their `match` / `fallback` entries are corrected. See [docs/DATA.md](docs/DATA.md) for the full dataset plan
and what comes next.

## Support

The map is free and has no ads. If it is useful to you, you can [buy me a coffee](https://buymeacoffee.com/kalfasyan).

## Licences

Code: MIT. Leaflet is bundled in `vendor/leaflet` under its BSD-2-Clause licence, geotiff.js (`vendor/geotiff`, MIT)
and proj4js (`vendor/proj4`, MIT) are loaded only for the satellite image. Data belongs to its publishers,
under the licences listed in the app and in `docs/DATA.md`.
