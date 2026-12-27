# Northern Ireland: data sources and checks

Notes for `regions/gb-northern-ireland.js`, shared by every city with `REGIONS = [northernIreland]`. A city's own `DATA.md`
keeps what was checked at a point in that city.

## Layers

Checked 2026-12-27 against the live servers in a browser, at City Hall in Belfast: the layer is in GetCapabilities, a map picture
(GetMap in EPSG:3857) was looked at, and a click (GetFeatureInfo) was read.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `bedrock` | underground | Geological Survey of Northern Ireland | `https://map.bgs.ac.uk/arcgis/services/GeoIndex_GSNI/GSNI_Geology_Landsat_WMS/MapServer/WMSServer`, `9` ("Bedrock Geology (10k)") | `application/geo+json`: `LEX_D`, `RCS_D`, `MIN_PERIOD`. City Hall: SHERWOOD SANDSTONE GROUP, SANDSTONE, TRIASSIC | OGL ([GSNI](https://gsni.bgs.ac.uk/data-and-maps/wms-services.html) and the service's own AccessConstraints) |
| `superficial` | underground | GSNI | same endpoint, `10` ("Superficial Geology (10k)") | `application/geo+json`: `LEX_D`, `MIN_PERIOD`. City Hall: RAISED TIDAL FLAT DEPOSITS, QUATERNARY | same |
| `aquifer` | water | GSNI | `https://map.bgs.ac.uk/arcgis/services/GeoIndex_GSNI/GSNI_Hydrogeology/MapServer/WMSServer`, `2` ("Bedrock aquifer") | `application/geo+json`: `Class`. City Hall: Bh(l-f) | same |

- **Credit asked for:** "Contains Geological Survey of Northern Ireland materials © Crown Copyright [year]".
- **Format:** GetCapabilities lists `application/geojson`, but the server refuses that and accepts `application/geo+json`.
- **Scale:** both geology layers draw at 1:250 000 or closer (`minZoom: 12`). The aquifer layer has a MinScaleDenominator of 75 594,
  so it draws only up to zoom 12 (`maxNativeZoom`, `radius`).
- **Projection:** the hydrogeology service does not list EPSG:3857 but draws it: the picture matched the geology one and the coast.
- **Loose deposits:** the lithology field (`RCS_D`) carries coding notes in brackets, so it is left out of the card.
- **Aquifer classes:** words from [GSNI's help page](https://mapapps2.bgs.ac.uk/GSNI_Geoindex/LayerHelp/bedrock_aquifer.htm); colours in
  the key read off a picture of the legend, so they can be a shade off.
- **Coarser geology** (1:250 000, layers `5` and `6`) also answers, at every scale: for the start map one day.
- **Buildings** (`buildingheights`): saved per city. A city lists it in `WITHOUT` until `data/buildings/<id>/` is there.

## Areas a city saves itself (FEEDS)

These publishers' servers answer with shapes, not map pictures (no WMS), so a city saves them weekly: copy the feeds and
layers of `cities/belfast/city.js` and change the box in the address. All under the Open Government Licence.

| What | Service | Licence page |
|---|---|---|
| Scheduled monuments, archaeological potential, historic parks | Department for Communities, `https://services2.arcgis.com/BdBkthNLO9mzGAMO/arcgis/rest/services/Historic_Environment_Division_GIS_Data/FeatureServer`, layers 10, 6, 9 | [OpenDataNI](https://admin.opendatani.gov.uk/dataset/historic-environment-division-esri-rest-api) |
| Areas of Special Scientific Interest | DAERA / NIEA, `https://gis.daera-ni.gov.uk/server/rest/services/ASSI/MapServer/0` | [OpenDataNI](https://admin.opendatani.gov.uk/dataset/areas-of-special-scientific-interest) |
| Special Protection Areas (birds) | DAERA / NIEA, `.../SPA/MapServer/0` | [OpenDataNI](https://admin.opendatani.gov.uk/dataset/special-protection-areas) |
| Areas of Outstanding Natural Beauty | DAERA / NIEA, `.../AONB/MapServer/0` | [OpenDataNI](https://admin.opendatani.gov.uk/dataset/areas-of-outstanding-natural-beauty) |

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| water | Flood maps (rivers, sea, surface water) | DfI Rivers, Flood Maps (NI) | Not open: the data is supplied under a paid licence through Land & Property Services ([application form](https://www.finance-ni.gov.uk/sites/default/files/2026-04/Digital%2010%20-%20Application%20Form%20for%20Land%20%26%20Property%20Services%20-%20Rivers%20Agency%20%282.0%29%20WRITABLE.pdf)). **Worth asking** DfI Rivers for an open release | 2026-12-27 |
| all | Spatial NI web services (OSNI base maps and aerial photos, planning) | `https://services.spatialni.gov.uk/ogc/services/...` | Needs an OSNI licence and a login ([developer guide](https://docs.spatialni.gov.uk/NimaSupport/Guidance/General/WebServices/SpatialNIWebservices_DeveloperGuide.pdf)) | 2026-12-27 |
| rules | Noise maps, round 4 (2022) | DAERA, `https://gis.daera-ni.gov.uk/server/rest/services/NoiseMapsRound4/Agglomeration_Consolidated/MapServer`, OGL | Open, but a picture service of Esri's own kind with no WMS. **First thing to add** once the app can draw an ArcGIS `export`. Rounds 1 to 3 are zipped shapefiles | 2026-12-27 |
| surface | Terrain height (LiDAR) | OpenDataNI, several sets, OGL | Downloads only, no map service | 2026-12-27 |
| rules | Listed buildings | Department for Communities, the service above, layer 1, OGL | Points; the weekly script saves only areas from GeoJSON. Needs shared code | 2026-12-27 |

## Not on the start map yet

`REGION.overview` is not set: the detailed geology is blank with the whole region on screen.
