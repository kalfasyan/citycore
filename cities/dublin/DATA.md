# Dublin: data sources and checks

Notes for `cities/dublin/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- dublin` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1109531 "Dublin" admin_level 7 (https://www.openstreetmap.org/relation/1109531)
- "Try here" spots: coordinates from OpenStreetMap through Nominatim, 2026-12-26 (Dublin Castle way 350242806, St Stephen's Green
  relation 18631965, Ha'penny Bridge way 399007550, Kilmainham Gaol way 41662413, National Botanic Gardens way 16141015).
- The map covers the area of Dublin City Council only, not Fingal, South Dublin or Dún Laoghaire-Rathdown.

## Regional layers

Checked against the live servers: GetCapabilities has the layer, GetMap draws over the city,
GetFeatureInfo answers at a known point, and whether the server sends `Access-Control-Allow-Origin`.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `zoning` | rules | Dublin City Council | 13 GeoJSON files (Z1 to Z12 and Z14) of [Development Plan DCC 2022-2028](https://data.smartdublin.ie/dataset/development-plan-dcc-2022-2028), saved by `scripts/fetch-feeds.mjs` in `feeds/` | property `Zone` ("Zone Z9 - DEV PLAN 2022-2028"), longitude and latitude (CRS84) | CC BY (dataset page) | not needed: read by a script | 2026-12-26 |
| `conservation` | rules | Dublin City Council | `https://data.smartdublin.ie/geoserver/sd/wms`, `ACA_2157` | `application/json`: `ACA` (name), `Apas_code`; O'Connell Street answers "O'Connell Street" | CC BY ([data.gov.ie](https://data.gov.ie/ga/dataset/dcc-development-plan-2016-2022/resource/955a1d56-57b7-4aba-97fc-4b4788c5a933)) | yes ("Live check") | 2026-12-26 |
| `buildingheights` | surface | Overture Maps | saved in `data/buildings/dublin/` by the monthly job | height or floors, where recorded | ODbL 1.0 | not needed: saved with the site | 2026-12-26 |

- **Checked how:** the shell this was made in could not reach the Irish servers. The services were opened in a browser, and map
  pictures (GetMap, EPSG:3857) and a click (GetFeatureInfo) were looked at there.
- **Zoning, checked:** all 13 files saved, no two zones overlap on a grid of 736 points, and known spots answer as expected: Phoenix Park Z9,
  O'Connell Street Z5, Merrion Square Z8, Dublin Port Z7, the bay nothing.
- **Zoning, why not the WMS:** the council also publishes each zone as a WMS layer (`zone-z1-dev-plan-2022-2028.shp` and so on), but
  its pictures are a tangle of lines across the city. The GeoJSON files of the same dataset are sound.
- **Zoning, what is missing:** Z15 (community and social infrastructure: schools, hospitals) is only a zipped shapefile there, which
  the feed script cannot read. The map key and the card say so. Z13 does not exist. **Worth asking** the council (data@opendata.ie)
  for Z15 as GeoJSON. Zone names and aims: chapter 14 of the plan, put into plain words by an AI.
- **Conservation areas:** outlines of the 2016-2022 plan. The council's page for the new plan says the only area added since is North
  Great Georges Street (2021), which is missing. The 2016-2022 dataset is gone from data.smartdublin.ie (404 on 2026-12-26) but is still
  listed on data.gov.ie, and the service answers. If it stops, look for a newer layer. The service draws the areas in grey only.

## Live check

On https://citycore.dev/dublin/, 2026-12-26, at O'Connell Street (53.3494, -6.2609):

- **CORS: yes** for `conservation`: its card answered "O'Connell Street". `zoning` answered "City centre (Z5)".
- `zoning`, `conservation` and `buildingheights` were seen drawing.
- 8 of 10 readings answered. Weather and height did not: Open-Meteo said the daily limit was used up for the shared address of the
  browser used. That has nothing to do with the city; the weather answered in a local test the same morning.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules, for all of Ireland | Zoning in one national style (Generalised Zoning Types) | `https://maps.housing.gov.ie/arcgis/services/MyPlan/GZTZoning/MapServer/WMSServer`, CC BY 4.0 ([data.gov.ie](https://data.gov.ie/dataset/current-development-plans-gzt2)) | **First thing to try again**, for a region pack for Ireland. Not verified: the server could not be reached. The Department of Housing's servers showed "under maintenance" that day | 2026-12-26 |
| rules | Archaeological monuments (Sites and Monuments Record) | `https://webservices.archaeology.ie/arcgis/services/NM/NationalMonuments/MapServer/WMSServer`, CC BY 4.0 | **Try again.** Not verified: "Site is currently under maintenance". An older copy at `atlas.marine.ie` has been retired | 2026-12-26 |
| rules | Protected structures | [Record Protected Structures DCC](https://data.smartdublin.ie/dataset/record-protected-structures-dcc), GeoJSON, CC BY | The points are in the wrong place (first one at longitude -11.87, latitude 48.80, in the Atlantic). **Needs a person**: tell the council | 2026-12-26 |
| rules | Noise from roads, rail and the airport (round 4, 2022) | EPA, `https://gis.epa.ie/geoserver/EPA/wms`, CC BY 4.0 | Behind a bot check (Azure WAF), so not used (rule 4). The same goes for EPA's soil, water and land cover layers. The council's own noise maps are of 2012 | 2026-12-26 |
| water | River and coastal flood maps (CFRAM, NIFM, NCFHM) | Office of Public Works, `https://www.floodinfo.ie/geoserver/opw/wms` | Works, but the licence is CC BY-NC-ND 4.0 and the site's terms forbid commercial use. Its copy of the zoning map and its past flood events fall under the same terms. The council's own flood data is CC BY-NC | 2026-12-26 |
| water | Groundwater flooding | Geological Survey Ireland | CC BY-NC-ND 4.0 | 2026-12-26 |
| underground | Bedrock (1:500,000) and quaternary sediments (1:50,000) | Geological Survey Ireland, `https://gsi.geodata.gov.ie/server/services/Bedrock/IE_GSI_GSNI_Bedrock_Geology_Datasets_500K_IE32_ITM/MapServer/WMSServer` and `.../Quaternary/IE_GSI_Quaternary_Sediments_50K_IE26_ITM/MapServer/WMSServer`, CC BY 4.0 | **Try again.** Not verified: no connection, three times, an hour apart | 2026-12-26 |
| outdoors | Protected nature areas (SAC, SPA, NHA) | National Parks and Wildlife Service, `https://webservices.npws.ie/arcgis/services/NPWS/NPWSDesignatedAreas/MapServer/WMSServer`, CC BY 4.0 | **Try again.** Not verified: no connection over https, error 502 over http | 2026-12-26 |

## Local touches

Transit providers, place extras, feeds, lookup links, and where each came from.

- **Transit:** `transitous`, the default. On the live site it answered with city buses and the Luas, with live times.
- **Other names:** `dublino` (Italian). The Irish name, `baile-atha-cliath`, is left out: `npm run brand` writes an alias with a dash
  without quotes in `js/city-aliases.js`, which breaks every page. Add it once that shared script quotes its names.
- **Emergency number:** 112 or 999, from `lib/countries.js`.

## Remaining warnings of the city check

- **No Irish (`ga`):** the interface has over 1,000 texts. English is offered; an Irish translation should be written or read by
  someone who speaks it. That needs `locales/ga.json`, names in `lib/global-names.js` and `CITY.stopWords.ga` or `js/stopwords.js`.
