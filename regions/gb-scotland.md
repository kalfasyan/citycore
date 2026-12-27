# Scotland: data sources and checks

Notes for `regions/gb-scotland.js`, shared by every city with `REGIONS = [scotland]`. A city's own `DATA.md`
keeps what was checked at a point in that city.

## Layers

Checked 2026-12-27 against the live servers in a browser, at points in Edinburgh: a click (GetFeatureInfo in EPSG:3857) was read, and a map
picture (GetMap in EPSG:3857) was looked at. CORS shows on the published site: see `cities/edinburgh/DATA.md`, "Live check".

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence |
|---|---|---|---|---|---|
| `heritageareas` | rules | Historic Environment Scotland | `https://inspire.hes.scot/arcgis/services/HES/HES_Designations/MapServer/WMSServer`, `1,5` (1: World Heritage Sites, 5: Conservation Areas) | `application/geo+json`: `DESIGNATION_TITLE` (1), `DES_TITLE`, `DES_TYPE` (5) | OGL v3, [terms](https://portal.historicenvironment.scot/termsandconditions) |
| `listed` | rules | the same | same endpoint, `7` (Listed Buildings by Category, points) | `application/geo+json`: `DESIGNATION_TITLE`, `CATEGORY`, `DESIGNATED` | the same |
| `noise` | rules | Scottish Government, served by SEPA | `https://map.sepa.org.uk/server/services/Noise/Noise/MapServer/WMSServer`, `2` (Noise_Consolidated_LDEN) | `application/geo+json`: `Classify.Pixel Value` (dB) | Open Government Licence, in the [service's own text](https://map.sepa.org.uk/server/rest/services/Noise/Noise/MapServer) |
| `flood` | water | SEPA | `https://map.sepa.org.uk/server/services/Open/Flood_Maps/MapServer/WMSServer`, `River_Flooding_Medium_Likelihood22646,Coastal_Flooding_Medium_Likelihood21859` | `application/geo+json`: `SOURCE` | OGL v3, in GetCapabilities and the [service's own text](https://map.sepa.org.uk/server/rest/services/Open/Flood_Maps/MapServer) |
| `rainflood` | water | SEPA | same endpoint, `Surface_Water_and_Small_Watercourses_Flooding_Medium_Likelihood29035` | `application/geo+json`: `SOURCE` | the same |
| `nature` | outdoors | NatureScot | `https://ogc.nature.scot/geoserver/protectedareas/ows`, `sssi,lnr` | `text/plain`: `NAME` | OGL v3, in the record of the [same data as WFS](https://www.data.gov.uk/dataset/naturescot-protected-areas-wfs); the WMS record says "OS OpenData licence", also open |

- **EPSG:3857 is not listed** in the GetCapabilities of SEPA's flood maps (it lists CRS:84, 4326 and 27700), but the server draws in it, and the
  Water of Leith, Leith Docks and the coast were in the right place. NatureScot's lists it. The capabilities of the heritage and noise services
  were not read: their layers were identified by the `layerName` in each click's answer, and both draw in EPSG:3857 in the right place.
- **Layer numbers and names that can change:** the heritage and noise services name their layers by number, and SEPA adds a number to
  each name (`...22646`). If a card stops answering, look these up again first.
- **Flood likelihood:** "medium" is a flood with a 0.5% chance each year (once in 200 years on average), as the publisher's legend says. The service also has
  high (1 in 10), low (1 in 1000) and future ones. It draws only from 1:80 000 inwards, so `minZoom` is 13.
- **Listed buildings:** the server finds a dot only within a few pixels of the click, so the click box is 1 km wide (about 20 m around the click in practice).
- **Colours** in the map keys: noise, listed buildings and rivers from the publishers' legends; the others read from map pictures, so approximate.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| underground | Geology: bedrock and loose deposits, as in `regions/gb-england.js` (they cover Great Britain) | British Geological Survey, `https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms` | Down for maintenance; its page says services come back from 4 January 2027. **First thing to add**: copy the two layers from the England pack after checking a point | 2026-12-27 |
| underground | National soil map of Scotland, 1:250 000 | James Hutton Institute, `https://druid.hutton.ac.uk/arcgis/services/Hutton_NSIS_Soils/MapServer/WmsServer` | Answered "The request not allowed" | 2026-12-27 |
| surface | Terrain height (LiDAR) for the whole country | Scottish Remote Sensing Portal, `https://ows.remotesensing.data.gov.scot/geoserver/ows` | Works, OGL, but in separate surveys that each cover a part: a city takes the survey that covers it (Edinburgh: phase 5) | 2026-12-27 |
| surface | Aerial photos | not searched further | The England pack found no open one for Great Britain; the global satellite layer covers it | 2026-12-27 |

## Not on the start map yet

`REGION.overview` is not set: no layer was looked at with all of Scotland on screen, and the flood maps do not draw that far out.
