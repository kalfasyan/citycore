# Tirana: data sources and checks

Notes for `cities/tirana/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- tirana` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1250106 "Tiranë", admin_level 8 (https://www.openstreetmap.org/relation/1250106). It is the
  city itself. The Municipality of Tirana (Bashkia Tiranë) is far larger, with villages and mountains, and is not covered.
- `tryHere`, OpenStreetMap through Nominatim, 2026-12-27: Skanderbeg Square (relation 21803823), Pyramid (way 174510408), New Bazaar (way 480510821),
  Castle (node 3845187200), Grand Park (relation 3351946).
- Emergency number: 112 answers for all services, 127 is the ambulance's own number (Canadian and Czech foreign ministries, and the ITU's list, 2026-12-27).
- Region pack: `regions/al.js` (Albania, made for this city).

## Regional layers

From the pack, clicked at points in this city on 2026-12-27, in a browser (endpoints and licences in `regions/al.md`):

| Layer id | Layer | What it showed in Tirana |
|---|---|---|
| `landuseplan` | `kategorite_propozuara_perdorimit_te_tokes` | Whole city in colour. Skanderbeg Square: `S+IS+AR+A`; a block north-east of it: `A.Banim` (housing) |
| `heritage` | `zonatembrojturatetrashegimisekulturore22_07_2026` | Skanderbeg Square: "Qendra Historike e Qytetit të Tiranës" and its protected zone, decision 582 of 03.10.2018 |
| `protectednature` | `zonat_mbrojtura_081124` | Only the north-east corner of the map: "Park Kombëtar Mali i Dajtit", decision 59 of 26.01.2022 |
| `geology` | `harta_gjeologjike_100k` | Skanderbeg Square: "Pleistocene - Holocene. Mixed alluvial-proluvial sediments: sands, gravels, silts." |
| `soil` | `pedologjia_23042024` | "City" for the built-up centre; Gleyic Fluvisol, Calcaric Gleysol, Rhodic Luvisol, Luvic Phaeozem and Vertic Luvisol around it |

The city's own:

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `rivers` | water | Water Resources Management Agency (AMBU) | `https://geoportal.asig.gov.al/service/ambu/wms`, `trupa_ujore_siperfaqesore_ishem` | `text/plain`: `riv_name`, `stat_text`, `risk` | CC BY 4.0 (`regions/al.md`) | yes | 2026-12-27: the Lana: "Bad", "At Risk" |

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/tirana/` on 2026-12-27.

## Searched, nothing usable

National services: see `regions/al.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Flood maps | National Geoportal, service `ambu` | The Ishëm and Erzen maps stop north and west of the city: nothing for Tirana itself | 2026-12-27 |
| surface, rules | The municipality's buildings, streets and bus lines, given to OpenStreetMap | Open Labs geoportal, https://geoportal.openlabs.cc | Connection timed out | 2026-12-27 |
| rules | Maps from the city | https://opendata.tirana.al | Described elsewhere as tables of figures, not maps. Not opened | 2026-12-27 |

## Local touches

- Transit: Transitous lists the Municipality of Tirana's own feed (from pt.tirana.al) and ShowMeBus for buses between towns
  (https://transitous.org/sources/, 2026-12-27).
- Languages: English and Albanian. The Albanian texts (`locales/sq.json`, and the names in `lib/global-names.js`, `regions/al.js` and `city.js`)
  were written by an AI and not yet read by a native speaker.
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-27 by the GitHub jobs. OpenStreetMap has no therapists
  (`biz_therapy`) and no midwives, podiatrists or similar (`biz_care_other`) in the city: the answer was empty, so there is no file, and `check-city` warns about it.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 41.29 19.75 41.37 19.88 --out data/worldcover-tirana.tif` and add the line it prints to `CITY`.

## Live check

On https://citycore.dev/tirana/, 2026-12-27, at Skanderbeg Square (41.3281, 19.8184), in a browser running in the cloud, in English and Albanian:

- **CORS: yes** for all six map services: `landuseplan`, `heritage`, `protectednature`, `geology`, `soil` and `rivers`. 14 of 14 cards answered.
  No protected nature and no river at this spot, as expected.
- Seen drawing: land use in the city plan, heritage areas and the rivers.
- Departures nearby came for the city's buses (lines 8A, 5A, 13A and others). Weather, air and height answered.
- Not looked at live: buildings by height, geology and soil as layers on the map.
