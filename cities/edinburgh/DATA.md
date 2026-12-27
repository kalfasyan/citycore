# Edinburgh: data sources and checks

Notes for `cities/edinburgh/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- edinburgh` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from the region
pack are written up in `regions/gb-scotland.md`: here is only what was checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1920901 "City of Edinburgh", admin_level 6 (https://www.openstreetmap.org/relation/1920901). It is the
  whole council area, with South Queensferry, the airport and the north of the Pentland Hills.
- `tryHere`, Nominatim, 2026-12-27: Edinburgh Castle (way 4301292), Arthur's Seat (node 31209291), Royal Botanic Garden (way 5209575), National Museum of
  Scotland (way 1593033376), Portobello Beach (way 445214677).
- Region pack: `regions/gb-scotland.js` (Scotland, made for this city).

## Regional layers from the pack

Seen at points in this city on 2026-12-27, in a browser (the shell could not reach these servers):

| Layer id | What it answered in Edinburgh |
|---|---|
| `heritageareas` | Edinburgh Castle: "Edinburgh World Heritage Site Boundary" and "OLD TOWN", CONSERVATION AREA |
| `listed` | near St Giles' Cathedral: "Parliament Hall, Parliament Square, Edinburgh", category A, 14/12/1970 |
| `noise` | Princes Street: 79 dB |
| `flood` | Water of Leith at Stockbridge: `River` |
| `rainflood` | Princes Street Gardens: `Surface Water` |
| `nature` | Arthur's Seat: "Arthur's Seat Volcano" (SSSI). The local nature reserves of the city are there too, such as Corstorphine Hill and Ravelston Woods |

## The city's own layers

Checked the same way on 2026-12-27. CORS: see "Live check".

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence |
|---|---|---|---|---|---|
| `lez` | rules | City of Edinburgh Council | `https://edinburghcouncilmaps.info/arcgis/services/Misc/INSPIRE/MapServer/WMSServer`, "Low Emission Zone" (`50`) | `application/geo+json`: `OBJECTID` 3 is the zone | OGL: Edinburgh's zone is in the [Spatial Hub's set](https://data.spatialhub.scot/dataset/low_emission_zones-is) |
| `parkingzones` | rules | the same | same endpoint, "Controlled Parking Zones" (`48`) | `application/geo+json`: `Zone_Type`, `Zone_No`. Princes Street: Controlled Parking Zone, 3 | OGL v3, [data.gov.uk](https://data.gov.uk/dataset/d6f99667-0a43-44d9-a352-3266d98fde75/controlled-parking-zones-cpz-city-of-edinburgh) |
| `localnature` | outdoors | the same | same endpoint, "Local Nature Conservation Site" (`12`) | `application/geo+json`: `Name`. Braid Hills answers, with policy Env 21 of City Plan 2030 | OGL, [Spatial Hub](https://data.spatialhub.scot/dataset/local_nature_conservation_sites-ce) |
| `dtm` | surface | Scottish Government | `https://ows.remotesensing.data.gov.scot/geoserver/ows`, `scotland:scotland-lidar-5-dtm` | `text/plain`: `GRAY_INDEX`. Princes Street 66.0 m, near the top of Arthur's Seat 246.3 m | Open Government Licence, [record](https://spatialdata.gov.scot/geonetwork/srv/api/records/03f38cce-d3c0-4003-ac5c-4a16da193e69) |

- **Low Emission Zone:** the service still calls it "Proposed Low Emission Zone". Its area, 3.03 km², is close to the 3.1 km² in the council's
  [report for 2025 to 2026](https://www.edinburgh.gov.uk/downloads/file/41073/low-emission-zone-report-2025-to-2026), which also gives 1 June 2024 as the
  start of enforcement. The two outlines were not compared street by street. Vehicle standards from the [council's page](https://www.edinburgh.gov.uk/low-emission-zone/lez-works/2).
- **Layer numbers** of the council's service move when it adds a layer, so its layers are found by title (`match`); the numbers are only the `fallback`.
  Layers found that way do not show in the 3D view, the library or the command line, which need a fixed name.
- **`ROUTE_HEIGHTS`** uses the same terrain model. The Forth and parts of the coast have no height (`-9999`), so its box stops at 55.97 N.
- The colours of the parking zones and of the terrain in the map key were read from a picture, so they are approximate.

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/edinburgh/` on 2026-12-27.

## Searched, nothing usable

National services (geology, soil, aerial photo): see `regions/gb-scotland.md`. The stratum `underground` has no layer until the geological survey is back.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Zoning: City Plan 2030, in force since 7 November 2024 | the council's server, `Localplans/CityPlan2030` | The service exists, but no licence was found for it, and it was not opened further. **Needs a person**: ask GIS@edinburgh.gov.uk whether the Open Government Licence covers it | 2026-12-27 |
| rules | Green belt | the council's service above, "Greenbelt" | Works, but it points to a policy of the old plan of 2016, which City Plan 2030 replaced: it could mislead | 2026-12-27 |

## Local touches

- Transit: Transitous answers with stops at Waverley Bridge and Princes Street, from the feed `gb-dft-bods-scotland`
  (https://transitous.org/sources-great-britain, 2026-12-27).
- Aliases: a name with a dash (Dùn Èideann, Scottish Gaelic) cannot be one yet: `npm run brand` would write a broken `js/city-aliases.js`.
- Language: English, as for London. Scottish Gaelic is not offered: there is no `locales/gd.json`.
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-27 by the GitHub jobs.
  `check-city` warns that `biz_notary` and `biz_therapy` are missing: OpenStreetMap answered with no such places inside the city, so no file was written.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 55.81 -3.45 56.01 -3.07 --out data/worldcover-edinburgh.tif` and add the line it prints to `CITY`.
