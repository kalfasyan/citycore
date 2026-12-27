# Riga: data sources and checks

Notes for `cities/riga/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- riga` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 13048688 "Rīga" admin_level 5 (https://www.openstreetmap.org/relation/13048688)
- Landmarks from OpenStreetMap, through Overpass, 2026-12-27.

## Regional layers

From the pack for Latvia (`regions/lv.md` has endpoints, licences and answers). Looked at over Riga, 2026-12-27:

| Layer id | Checked in Riga |
|---|---|
| `noise` (layer 9) | Draws over the whole city. The edge of the Old Town by the river: 55 to 59 dB |
| `floodsea`, `floodspring` (layer 1) | Draw along the Daugava, the lakes and the low land in the north. A spot in the Daugava: inside both |
| `geology` (layer 0,1,2,3,4,5,6,7,8) | Old Town: river sand and gravel. North of the centre: sand of the Baltic Ice Lake. South-west: bog. Ķīšezers: lake |

## The city's own layers

Read from the city's map server GEO RĪGA (ArcGIS REST; its WMS is switched off) and saved weekly in `cities/riga/feeds/`. Checked 2026-12-27.

| Layer id | Stratum | Publisher | Endpoint | Fields | Licence |
|---|---|---|---|---|---|
| `zoning` | rules | Riga City Council | `https://georiga.lv/server/rest/services/RTP_2030_funkcionalais_zonejums/MapServer/2` (6132 zones, of which about 3 900 are shown, asked in five groups: the server gives 2000 at a time) | `Planotais_` (code), `Stāvi` (height) | CC BY 4.0 ([dataset](https://data.gov.lv/dati/lv/dataset/rigas-teritorijas-planojuma-funkcionalais-zonejums)) |
| `zoning`, historic centre | rules | Riga City Council | `https://georiga.lv/server/rest/services/Planota_atlauta_izmantosana_22102019/MapServer/5` (3770 areas, in two pages) | `Izm_veids`, `Izm_v_izv`, `Unesco_zona`, `Unesco_buferzona`, `RVC_KP_zona1`, `RVC_KP_zona2` | CC BY 4.0 ([dataset](https://data.gov.lv/dati/lv/dataset/rigas-vesturiska-centra-un-ta-aizsardzibas-zonas-teritorijas-planojums)) |
| `nature` | outdoors | Nature Conservation Agency (DAP) | `https://georiga.lv/server/rest/services/Aizsargajamas_teritorijas/MapServer/3` | `name`, `category` | CC0 1.0 ([the agency's dataset](https://data.gov.lv/dati/lv/dataset/ipasi-aizsargajamas-dabas-teritorijas)) |

- **Licence and server:** the licences are those on data.gov.lv, where the same data is offered as files. The map server itself states no licence.
- **Left out of the city's plan:** JC8 and DA4 ("see the plan of the historic centre", which is shown there), and streets, railways (TR) and water (Ū), which were half of the data and say little.
- **Saved files:** fetched by the workflow on GitHub, 2026-12-27; `zoning-green` and `zoning-other` were then cut to the groups above. The next weekly run asks for exactly these.
- **Nature:** the city's copy is titled "IADT 2021", so a newer site can be missing. The agency's own file is a zipped shapefile, which the map cannot read.
- Colours are the publisher's, but one colour stands for each group of zones.
- The English names of the zones were written by an AI from the Latvian ones, and not yet read by a planner.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Listed monuments and their protection zones | GEO RĪGA, `NKMP_mantojums` | The outlines are there (state of 11-11-2024), but no licence for them was found. The heritage agency's open list has no outlines | 2026-12-27 |
| surface | Aerial photo | see `regions/lv.md` | No open one newer than 2008 | 2026-12-27 |
| surface | Heat islands, tree cover | GEO RĪGA, `PAD_satsdifaction_*` | On the city's map, but not among its datasets on data.gov.lv, so no licence | 2026-12-27 |
| home | Home prices | not searched | Outside Belgium this needs shared code first (AGENTS.md section 6) | 2026-12-27 |

## Local touches

- Latvian (`lv`): interface, everyday names and layer names were written by an AI and not yet read by a native speaker.
- Public transport: Transitous, the default.

## Remaining city-check warnings

- `data/osm/riga/graph.json` is 6 MB: the street network of the whole municipality, which is large and includes forests. It is loaded only
  for walking distances and loops. Tighter bounds would cut off parts of the city.
