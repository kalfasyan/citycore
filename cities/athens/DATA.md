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

The municipal map server answers over `http://` only, which a web page may not read. So these are not live WMS layers:
`scripts/fetch-feeds.mjs` reads them as GeoJSON (WFS, in longitude and latitude) in the weekly refresh, and saves them in
`cities/athens/feeds/`. Areas that say the same are joined, and points within 1 m of a straight line are left out.

All: `http://gis.cityofathens.gr/geoserver/ows`, licence CC BY 3.0 GR (on each dataset at https://opendata.cityofathens.gr, and in
the welcome text of https://domisi.cityofathens.gr: council decision 302/2013). First read by GitHub Actions on 2026-12-25.

| Layer id | Stratum | WFS layer | Fields used | Notes |
|---|---|---|---|---|
| landuse | rules | `geonode:xriseis` | `ypomnima` (class), `xriseis` (fuller wording), `xriseis_fe` (gazette) | 13 466 blocks, 105 classes, put in 11 groups for the colours; the city's own word stays in the label. Streets are empty |
| buildingratio | rules | `geonode:synt_domisis` | `sd` (number), `label` (with gazette) | 189 areas. One area says "as is" (ΩΣ ΕΧΕΙ) next to a number: shown without a number |
| maxheight | rules | `geonode:ypsos` | `label_1` (rule with gazette), `plaka_labe` | 297 areas. The dataset is called "building heights", but every value is a rule (Υ=18.00m with a gazette): the highest allowed, not measured |
| parkingzones | rules | `geonode:zones_stathmeusis` | `zone_descr` | 13 zones, without hours or prices. How recent the map is, is not stated |
| historiccentre | rules | `geonode:istoriko_kentro_poly` | none | 1 area |

Checked on 2026-12-25 against known places: Parthenon (green space, ratio 0, archaeological site), Syntagma (centre of
more than local importance, ratio 5.40, parking zone 5), Lycabettus (green, its own height rule), Pangrati and Ampelokipoi.
Odd in the source itself: some ruins on the south slope of the Acropolis (such as the Odeon of Herodes Atticus) are
marked general housing (ΓΕΝΙΚΗ ΚΑΤΟΙΚΙΑ). Shown as published.
The city's own disclaimer: digitised from paper plans, not a certificate of land use or building terms. The texts say so.
The labels are English with the Greek words of the plan; the card texts are not translated, as in the other cities.

## Searched, nothing usable

Checked 2026-12-25. The build environment's shell could not reach any of these hosts, so they were opened in a
browser running in the cloud. "No answer" means no answer there: try once from an ordinary computer.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Inner traffic ring (`geonode:daktylios2021`) | the municipal map server above | Holds no areas, so it cannot be drawn as one. Its contents were not looked at further | 2026-12-25 |
| rules | Acropolis protection zone (`geonode:buffer_efapa`) | the municipal map server above | Not added: its licence is listed as ODbL (OpenStreetMap), not CC BY, and what the zone means for a building is not described | 2026-12-25 |
| rules | The city's planning map | https://domisi.cityofathens.gr | A viewer over https, with the CC BY 3.0 GR notice. No WMS at `/geoserver/ows` (404). Used as the `LOOKUP` link | 2026-12-25 |
| rules | Road noise (Environmental Noise Directive) | EEA, `noise.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-25 |
| water | Flood hazard areas, Floods Directive (`NZ.Flood`) | Ministry of Environment, `http://geoportal.ypen.gr/geoserver/fd-hlp-wms/ows` (INSPIRE Geoportal record bde0b0c5-4009-4c42-aa59-d6c0c8d88996) | Listed over `http://` only; https did not answer. The record names CC BY-SA 4.0, and says that licence is not yet confirmed by an official act | 2026-12-25 |
| water | Flood hazard areas, European copy | EEA, `water.discomap.eea.europa.eu` `FloodsDirective/Floods2024_HazardArea_WM` | Found by web search only. Not opened: two other EEA map servers had refused the browser. Whether it covers Greece was not checked | 2026-12-25 |
| surface | Aerial photo | Hellenic Cadastre, `https://gis.ktimanet.gr/wms/wmsopen/wmsserver.aspx` | No answer (timeout). Thessaloniki's notes: it works, but states no licence | 2026-12-25 |
| surface | Building height, tree cover (Copernicus) | EEA, `image.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-25 |
| underground | Geological map 1:1 000 000 | Greek geological survey, `http://gaia.igme.gr/geoserver/Onegeology/wms` (EGDI record 5757c959-6734-47f6-8b0d-62d70a010855) | Listed over `http://` only. The EGDI record of the map names charges and other conditions. Not opened | 2026-12-25 |
| underground | Earthquake hazard (ESHM20, CC BY 4.0) | https://hazard.efehr.org, web search | Data is open; no WMS address found | 2026-12-25 |
| outdoors | Protected nature | not searched on its own: the ministry's and the EEA's servers above are the usual places | open | 2026-12-25 |

## Local touches

- Transit: Transitous lists the Athens bus, metro and tram stops (checked 2026-12-25 around Syntagma Square: feeds
  `gr-Athens-Bus` and `gr-Athens-Rail`). Departure times were not checked.
- Lookup: the municipal planning map, https://domisi.cityofathens.gr (in Greek; no link to a given spot).
- OpenStreetMap copies: all layers saved 2026-12-25 with `npm run fetch-osm`.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it
  (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 37.84 23.58 38.14 23.9 --out data/worldcover-athens.tif`
  and add the line it prints to `CITY`.
