# England: data sources and checks

Notes for `regions/gb-england.js`, shared by every city with `REGIONS = [england]`. A city's own `DATA.md`
keeps what was checked at a point in that city.

## Layers

Checked against the live servers from a browser at `https://citycore.dev`, at points in London.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `flood` | water | Environment Agency | `https://environment.data.gov.uk/spatialdata/flood-map-for-planning-flood-zones/wms`, `Flood_Zones_2_3_Rivers_and_Sea` | `application/json`: `flood_zone`, `flood_source`, `origin`. Pimlico (51.487, -0.137) answers `FZ3`, `sea`, `modelled`; Trafalgar Square answers no feature (zone 1) | OGL v3, [data.gov.uk](https://www.data.gov.uk/dataset/flood-map-for-planning-flood-zones1) | yes | 2026-12-20 |
| `dtm` | surface | Environment Agency | `https://environment.data.gov.uk/spatialdata/lidar-composite-digital-terrain-model-dtm-1m/wms`, `Lidar_Composite_Elevation_DTM_1m` | `application/json`: `Elevation`. Trafalgar Square answers 12.53 (m) | OGL v3, [data.gov.uk](https://data.gov.uk/dataset/3fc40781-7980-42fc-83d9-0498785c600c/lidar-composite-dtm-2019-1m) | yes | 2026-12-20 |
| `bedrock` | underground | British Geological Survey | `https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms`, `GBR_BGS_625k_BLS` | `text/plain` (no JSON): `LEX_D`, `RCS_D`, `MAX_TIME_D`. Trafalgar Square answers THAMES GROUP, CLAY, SILT, SAND AND GRAVEL, EOCENE | OGL, [BGS](https://www.bgs.ac.uk/datasets/bgs-geology-625k-digmapgb/) | yes | 2026-12-20 |
| `superficial` | underground | British Geological Survey | same endpoint, `GBR_BGS_625k_SLS` | `text/plain`: `LEX_D`, `ROCK_D`, `MAX_TIME_D`. Trafalgar Square answers RIVER TERRACE DEPOSITS (UNDIFFERENTIATED), SAND AND GRAVEL, QUATERNARY | OGL, [BGS](https://www.bgs.ac.uk/datasets/bgs-geology-625k-digmapgb/) | yes | 2026-12-20 |

The Environment Agency's platform answered HTTP 429 ("You are making too many requests") after
about 150 quick GetFeatureInfo requests from one browser. No usage limit is published that we could
find, so there is no `HOSTS` rule yet; if visitors hit 429s, add one with the policy link.

## Searched, nothing usable yet

England-wide data worth another look: a layer found here helps every English city.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Heritage: listed buildings, conservation areas | Historic England Open Data Hub; `services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/.../Conservation_Areas/FeatureServer` | Open (OGL), but only as an ArcGIS FeatureServer and downloads, no WMS found. Needs an `areas` loader in shared code, or a WMS from planning.data.gov.uk if one appears | 2026-12-20 |
| rules | Noise (road, round 4) | `https://environment.data.gov.uk/spatialdata/road-noise-all-metrics-england-round-4/wms` (from data.gov.uk) | Not verified: the platform answered 429 to every request after the probe above. Licence OGL. Check again and add | 2026-12-20 |
| water | Surface-water flooding | `.../spatialdata/flood-map-for-planning-surface-water-spatial-planning-extents-present-day/wms` | GetCapabilities did not answer (address guessed from the dataset's name, so probably wrong). Find the WMS link on its data.gov.uk page | 2026-12-20 |
| outdoors | Nature sites | Defra platform WMS: `local-nature-reserves-england`, `sites-of-special-scientific-interest-england`, `national-nature-reserves-england`, `ancient-woodland-england` | All four exist, draw in EPSG:3857 and answer JSON with CORS, but a 12 × 12 grid of clicks over Westminster found no feature. Left out until the city grows past Westminster; it has since 2026-12-22, so worth checking again | 2026-12-20 |
| surface | Aerial photos | — | No open-licence aerial photography of England found (APGB is for public bodies only); the global satellite layer covers it | 2026-12-20 |

## Not on the start map yet

`REGION.overview` is not set. On 2026-12-24, with all of England in one picture, the flood zones did not answer within
50 seconds, and the geology service was down for maintenance (its page said until 4 January 2027). To do: look again,
then add `overview: { region: ['bedrock', 'superficial'] }` if they draw.
