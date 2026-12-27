# Skopje: data sources and checks

Notes for `cities/skopje/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- skopje` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 6966465 "Скопје", admin_level 8 (https://www.openstreetmap.org/relation/6966465), the
  city itself. Mount Vodno's cross is inside the map's box; Matka canyon, to the west, is not.
- `tryHere`, from Nominatim, 2026-12-27: Stone Bridge, Old Bazaar, Kale Fortress, City Museum, Millennium Cross.
- Emergency number: 112 is the general line and 194 the ambulance
  ([US State Department, OSAC country report](https://www.osac.gov/Content/Report/839631e1-83bc-41ae-9279-1c3d350404dc), read 2026-12-27).
- Region pack: `regions/mk.js` (North Macedonia, made for this city).

## Regional layers

From the pack, seen at points in this city on 2026-12-27, in a browser running in the cloud (endpoints and licences in `regions/mk.md`):

| Layer id | Layer | What it showed in Skopje |
|---|---|---|
| `flood` | `FloodHazard100y` | The Vardar, Treska and Lepenec, with flooded land along the Vardar, mostly south and east of the centre |
| `earthquake` | `hmap1846` | 0.20 g near the centre (0.18 to 0.20 g at the neighbouring grid points) |

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/skopje/` on 2026-12-27.

## Searched, nothing usable

National services (geology, cadastre, orthophoto, spatial plans): see `regions/mk.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules, water, surface | The city's own maps: flood simulations, general plan (GUP), erosion, wells, heat islands, green cadastre, satellite photos | City of Skopje GIS, https://gisportal.skopje.gov.mk/arcgis/rest/services | Public and open to a browser, but the services looked at name no licence ("Copyright Text" is empty) and the city's GIS pages found state no terms. The flood service offers no WMS (`supportedExtensions` is empty). **Needs a person**: ask the city for an open licence; the flood simulations (`OUT/Simulacii_Poplavi`, with water depth) are the best thing to add next | 2026-12-27 |
| water, underground | Torrent hotspots and identified landslides | City of Skopje on https://data.gov.mk (`xapnwhn-tohkn-bo-nopojhnte-kopnte`, `kapaktepnctnkn-ha-ndehtnqpnkybahn-cbjiehnwta-ckonckn-pernoh`) | **CC0**, as tables with X/Y in the national grid (published 2019 and 2020). Not added: the files could not be read whole and exactly from here, and most landslide rows are empty. Worth adding by hand | 2026-12-27 |
| rules | Noise | web search | no open map service found | 2026-12-27 |

So the strata `rules` and `outdoors` have no layer of their own yet.

## Local touches

- Transit: Transitous has the city buses of JSP with live times (GTFS-RT), the railways and AD Galeb's coaches
  ([its list](https://github.com/public-transport/transitous/blob/main/feeds/mk.json), and stops around the centre seen in its API, 2026-12-27).
- Aliases: Shkup (Albanian), Skopie (Spanish), Üsküp (Turkish, as `uskup`).
- Languages: English, Macedonian and Albanian. The Macedonian texts (`locales/mk.json`, and the names in `lib/global-names.js`, `regions/mk.js` and `city.js`)
  and the Albanian names of this city's layers were written by an AI and not yet read by a native speaker. The rest of the Albanian comes from `locales/sq.json`.
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-27 by the GitHub jobs.
- `check-city` warns that `biz_funeral`, `biz_physio` and `biz_care_other` have no saved copy: OpenStreetMap has none mapped in the city (asked twice, 2026-12-27).
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 41.93 21.31 42.08 21.54 --out data/worldcover-skopje.tif` and add the line it prints to `CITY`.
