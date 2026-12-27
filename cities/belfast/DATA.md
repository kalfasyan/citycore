# Belfast: data sources and checks

Notes for `cities/belfast/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- belfast` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/gb-northern-ireland.md`: here is only what was checked at a point in this city.
Started 2026-12-27.

## City profile

- **Boundary:** relation 19414244 "Belfast City District", admin_level 7, from Nominatim: the council area since 2015.
- **Landmarks** (`tryHere`), from Nominatim, 2026-12-27: Titanic Belfast (way 399604756), Belfast City Hall (way 539787113),
  St George's Market (way 26342055), Botanic Gardens (its Tropical Ravine, way 311516181: the middle of
  the park's own outline falls on the sports centre beside it), Belfast Castle (way 14926876).
- **Emergency number, time zone:** `lib/countries.js` (GB).

## Regional layers

| Layer id | Stratum | Publisher | Endpoint and layer | Fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `bedrock`, `superficial`, `aquifer` | underground, water | Geological Survey of Northern Ireland | region pack | City Hall (54.5964, -5.9295) answers Sherwood Sandstone, Triassic; raised tidal flat deposits, Quaternary; aquifer class Bh(l-f) | OGL | yes ("Live check") | 2026-12-27 |
| `monuments` | rules | Department for Communities, Historic Environment Division | `https://services2.arcgis.com/BdBkthNLO9mzGAMO/arcgis/rest/services/Historic_Environment_Division_GIS_Data/FeatureServer/10` ("Scheduled Zones"), saved in `feeds/` | `EDITED_TYP`, `TOWNLAND` | OGL v3 ([OpenDataNI](https://admin.opendatani.gov.uk/dataset/historic-environment-division-esri-rest-api)) | not needed: read by a script | 2026-12-27 |
| `archaeology` | rules | same | same, layer 6 ("Areas of Archaeological Potential") | `LOCATION` | same | not needed | 2026-12-27 |
| `historicparks` | outdoors | same | same, layer 9 ("Historic Parks, Gardens and Demesnes") | `SITE` | same | not needed | 2026-12-27 |
| `nature` | outdoors | Northern Ireland Environment Agency (DAERA) | `https://gis.daera-ni.gov.uk/server/rest/services/ASSI/MapServer/0`, saved in `feeds/` | `NAME` | OGL v3 ([OpenDataNI](https://admin.opendatani.gov.uk/dataset/areas-of-special-scientific-interest)) | not needed | 2026-12-27 |
| `birds` | outdoors | same | `.../SPA/MapServer/0` | `NAME` | OGL v3 ([OpenDataNI](https://admin.opendatani.gov.uk/dataset/special-protection-areas)) | not needed | 2026-12-27 |
| `landscape` | outdoors | same | `.../AONB/MapServer/0` | `NAME` | OGL v3 ([OpenDataNI](https://admin.opendatani.gov.uk/dataset/areas-of-outstanding-natural-beauty)) | not needed | 2026-12-27 |
| `buildingheights` | surface | Overture Maps | region pack, saved in `data/buildings/belfast/` by the monthly job | height or floors, where recorded | ODbL 1.0 | not needed | 2026-12-27 |

- **Checked how:** the shell this was made in could not reach these servers. They were opened in a browser on 2026-12-27; the
  weekly script then read them from GitHub.
- **Saved areas, checked 2026-12-27:** 65 kinds of monument, 3 areas of archaeological potential, 26 historic parks, 6 ASSIs, 2 SPAs and
  1 AONB. The city's box reaches past its limits, so a few lie outside it. Spelling in the names ("Chimeny Stack") is the publisher's.
- **Refresh:** the weekly run that renews these files is paused for every city since 2026-12-27 (`.github/workflows/osm-snapshot.yml`).
- **Historic parks:** the data has a `Grade` (A or B) whose meaning the service does not explain, so the map leaves it out.
- **National nature reserves:** the agency's layer has none inside the city's box.

## Live check

On https://citycore.dev/belfast/, 2026-12-27, at City Hall (54.5964, -5.9295) and by the Botanic Gardens (54.5806, -5.9303):

- **CORS: yes** for `bedrock`, `superficial` and `aquifer`: their cards answered Sherwood Sandstone, raised tidal flat deposits and
  aquifer class Bh(l-f). `archaeology` answered "Area of archaeological potential: Belfast".
- Seen drawing: `bedrock`, `superficial`, `aquifer`, `buildingheights`, `historicparks`, `nature`, `landscape`. `monuments`, `birds` and
  `archaeology` were seen drawing in a local copy the same day.
- **Departures** answered with city buses, the Glider (G1) and longer-distance buses, from the timetable.
- 15 of 17 readings answered. Weather and height (Open-Meteo) had not answered when the page was left, a few seconds after opening;
  air quality, from the same publisher, had. Not looked into further.

## Searched, nothing usable

What was looked for in all of Northern Ireland (floods, noise, base maps, listed buildings, terrain) is in `regions/gb-northern-ireland.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Floods from rivers, the sea and rain | Flood Maps (NI), DfI Rivers | Paid licence, so not on this map. Every core sample links to the official viewer | 2026-12-27 |
| rules | Zoning (Local Development Plan 2035), conservation areas, tree preservation orders | [Belfast City Council's interactive maps](https://www.belfastcity.gov.uk/planning-and-building-control/planning/development-plan-and-policy/interactive-maps); OpenDataNI has no zoning or conservation areas for the city | Viewers only: no open licence found. Copies exist in a university's ArcGIS account, without a licence. **Worth asking** the council | 2026-12-27 |

## Local touches

- **Transit:** `transitous`, which reads Northern Ireland's timetables (`GTFS_NI.zip` of Transport for Ireland, feed `northern-ireland` in its `gb.json`, 2026-12-27).
- **Lookup links:** the start pages of the official viewers; no link format with coordinates was checked.
- **Irish and Ulster-Scots:** not offered. The interface has over 1,000 texts, and a translation should be written or read by a
  speaker. The Irish name, `beal-feirste`, is no alias yet: names with a dash break `js/city-aliases.js` (see `cities/dublin/DATA.md`).

## Remaining warnings of the city check

- **`LOOKUP.dfi_rivers` is not a `SOURCES` id:** on purpose. The flood maps are not open, so no layer uses them, but the link to the
  official viewer belongs in "Check by hand" of every core sample.
- **`data/osm/belfast/`: missing `biz_fish`, `biz_notary`:** OpenStreetMap has no fishmonger or notary inside the city limits, so there was
  nothing to save (Overpass gave an empty answer, 2026-12-27).
