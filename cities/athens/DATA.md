# Athens: data sources and checks

Notes for `cities/athens/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- athens` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-25.

## City profile

- Boundary: OpenStreetMap relation 1370736 (Δήμος Αθηναίων, admin_level 7), looked up in Nominatim. This is the
  Municipality of Athens only: Piraeus, Kallithea, Zografou and the other municipalities of the Athens area are not
  in it. They can be added with `osmArea.also`, as Thessaloniki does with Kalamaria.
- Centre and bounds: from the same boundary (`npm run new-city`).
- `tryHere`, coordinates from Nominatim on 2026-12-25: Parthenon (way 910010406), Syntagma Square (relation 16363966),
  National Garden (relation 11505137), top station of the Lycabettus funicular (way 64737553), National
  Archaeological Museum (relation 2828).
- Map grid: EPSG:2100 (GGRS87 / ΕΓΣΑ87), the same definition as `cities/thessaloniki/city.js`.
- Emergency number 112 (EU-wide) in the defibrillator note.

## Regional layers

None yet. Open data exists, but no service found so far can be used by a web page: see below.

## Searched, nothing usable

Checked 2026-12-25. The build environment's shell could not reach any of these hosts, so they were opened in a
browser running in the cloud. "No answer" means no answer there: try once from an ordinary computer.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Land use of the general town plan (`geonode:xriseis`), building ratios (`geonode:synt_domisis`), building heights (`geonode:ypsos`), controlled parking zones (`geonode:zones_stathmeusis`), inner traffic ring (`geonode:daktylios2021`), historic centre (`geonode:istoriko_kentro_poly`) | Municipality of Athens map server, `http://gis.cityofathens.gr/geoserver/wms`; layer names from the catalogue at https://opendata.cityofathens.gr | **Licence is fine** (CC BY 3.0 GR on each of these, council decision 302/2013). But the catalogue gives only `http://` addresses and `https://gis.cityofathens.gr` did not answer. An https page cannot use it, and `check-city` asks for https. **First thing to try again** | 2026-12-25 |
| rules | The same six layers as GeoJSON copies kept by the open data portal | `https://opendata.cityofathens.gr/cached/...` (address in each resource's `archiver.cache_url`) | Answers over https, but a browser on another site could not load the one tried (`buffer_efapa`): most likely no CORS header. The portal's robots rules also keep automated readers out of `/cached/`. Coordinates are in EPSG:2100. The contents were not read | 2026-12-25 |
| rules | Acropolis protection zone (`geonode:buffer_efapa`) | same portal | Same obstacles; its licence is listed as ODbL (OpenStreetMap), not CC BY | 2026-12-25 |
| rules | The city's planning map | https://domisi.cityofathens.gr | A viewer over https, with the CC BY 3.0 GR notice. No WMS at `/geoserver/ows` (404). Used as the `LOOKUP` link | 2026-12-25 |
| rules | Road noise (Environmental Noise Directive) | EEA, `noise.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-25 |
| water | Flood hazard areas, Floods Directive (`NZ.Flood`) | Ministry of Environment, `http://geoportal.ypen.gr/geoserver/fd-hlp-wms/ows` (INSPIRE Geoportal record bde0b0c5-4009-4c42-aa59-d6c0c8d88996) | Listed over `http://` only; https did not answer. The record names CC BY-SA 4.0, and says that licence is not yet confirmed by an official act | 2026-12-25 |
| water | Flood hazard areas, European copy | EEA, `water.discomap.eea.europa.eu` `FloodsDirective/Floods2024_HazardArea_WM` | Found by web search only. Not opened: two other EEA map servers had refused the browser. Whether it covers Greece was not checked | 2026-12-25 |
| surface | Aerial photo | Hellenic Cadastre, `https://gis.ktimanet.gr/wms/wmsopen/wmsserver.aspx` | No answer (timeout). Thessaloniki's notes: it works, but states no licence | 2026-12-25 |
| surface | Building height, tree cover (Copernicus) | EEA, `image.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-25 |
| underground | Geological map 1:1 000 000 | Greek geological survey, `http://gaia.igme.gr/geoserver/Onegeology/wms` (EGDI record 5757c959-6734-47f6-8b0d-62d70a010855) | Listed over `http://` only. The EGDI record of the map names charges and other conditions. Not opened | 2026-12-25 |
| underground | Earthquake hazard (ESHM20, CC BY 4.0) | https://hazard.efehr.org, web search | Data is open; no WMS address found | 2026-12-25 |
| outdoors | Protected nature | not searched on its own: the ministry's and the EEA's servers above are the usual places | open | 2026-12-25 |

### How to unlock the city's own layers

The six municipal layers need one of these: the city turns on https for `gis.cityofathens.gr`; or CityCore keeps a
saved copy, made by a script (which can read `http://`). `FEEDS` takes only KML over https today, so the second
needs a small change to shared code and is outside a new-city change.

## Local touches

- Transit: Transitous lists the Athens bus, metro and tram stops (checked 2026-12-25 around Syntagma Square: feeds
  `gr-Athens-Bus` and `gr-Athens-Rail`). Departure times were not checked.
- Lookup: the municipal planning map, https://domisi.cityofathens.gr (in Greek; no link to a given spot).
- OpenStreetMap copies: all layers saved 2026-12-25 with `npm run fetch-osm`.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it
  (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 37.84 23.58 38.14 23.9 --out data/worldcover-athens.tif`
  and add the line it prints to `CITY`.
