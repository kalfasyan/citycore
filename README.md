# Leuven, top to bottom

Click any spot in Leuven and the map drills a **core sample** of public data for it, read live from the publishers:

| Stratum | What you get | Source |
|---|---|---|
| Sky | Weather now, chance of rain hour by hour for 24 h, air quality | Open-Meteo (national weather models), Copernicus CAMS |
| Surface | Height, land cover (10 m and 1 m), the building you clicked | Copernicus DEM, ESA WorldCover, Digitaal Vlaanderen |
| Outdoors | Public woods and nature reserves, free-roam and play zones in woods | Agentschap Natuur en Bos (via Mercator) |
| Rules | Zoning (Gewestplan), road noise, protected monuments | Departement Omgeving, Onroerend Erfgoed |
| Water | Flood-prone areas, groundwater level vs normal, groundwater vulnerability | Watertoets (VMM), DOV |
| Underground | Soil type, texture and drainage | DOV soil map |
| Within a 15-minute walk | Nearest dog park, playground, fountain, toilet, litter bin, bench, cycle and walking junction, bus stop, AED, ..., and the nearest walking, cycle and mountain bike routes | OpenStreetMap |

Every section names its publisher and licence, and the **Sources** button lists them all. The same layers can be
switched on as map overlays from the **Layers** panel. The URL keeps the clicked point and layers, so a link shares
exactly what you see.

It is the city-scale sibling of [eu-civ](https://github.com/kalfasyan/eu-civ). eu-civ bakes Eurostat data into
JSON at build time. This one fetches live from the services in your browser, because most Flemish data is published
as live map services (WMS) and changes often (groundwater, rain, permits).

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

## Status

First version. The layer names and CORS behaviour of the Flemish services were **not verified** against the live
servers while building (the build environment could not reach them), so some cards may show "look it up by hand"
until their `match` / `fallback` entries are corrected. See [docs/DATA.md](docs/DATA.md) for the full dataset plan
and what comes next.

## Licences

Code: MIT. Leaflet is bundled in `vendor/leaflet` under its BSD-2-Clause licence. Data belongs to its publishers,
under the licences listed in the app and in `docs/DATA.md`.
