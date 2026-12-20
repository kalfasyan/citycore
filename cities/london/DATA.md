# London: data sources and checks

Notes for `cities/london/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- london` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-20.

## Scope: central London first

There is no administrative boundary called "central London". This first version covers the
**City of Westminster** (OpenStreetMap relation 51781, admin_level 8), chosen by the human who asked
for London. Other boroughs (the City of London, Camden, Kensington and Chelsea, ...) can join later
through `osmArea.also`, or the profile can move to Greater London (relation 175342) with wider
`bounds`. The regional layers below all cover the whole of England, so they need no change for that.

## City profile

`npm run new-city` could not reach Overpass (HTTP 503, then timeouts) on 2026-12-20, so the profile
was filled in by hand from Nominatim, checked 2026-12-20:

- Boundary: relation 51781 "City of Westminster", admin_level 8 (Nominatim details for R51781).
- `bounds` and `geocoder.viewbox`: Nominatim's box for relation 51781, 51.4838–51.5398 N,
  0.2161–0.1111 W, rounded outwards.
- `center`: Trafalgar Square (Nominatim, relation 3962877), 51.5085, -0.1284.
- `tryHere`: Westminster City Hall (way 16409717), Trafalgar Square (relation 3962877), London Victoria
  station (node 3768010552), Hyde Park (way 372975520), Palace of Westminster (relation 1567699).
- Emergency number, time zone, languages: `lib/countries.js` (GB). English only.

## Regional layers

Checked against the live servers on 2026-12-20 from a browser at `https://citycore.dev` (the
sandbox shell could not reach these hosts): GetCapabilities has the layer and lists EPSG:3857, and
GetFeatureInfo answers at a known point. "CORS: yes" means the page at citycore.dev could read the
answers.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `flood` | water | Environment Agency | `https://environment.data.gov.uk/spatialdata/flood-map-for-planning-flood-zones/wms`, `Flood_Zones_2_3_Rivers_and_Sea` | `application/json`: `flood_zone`, `flood_source`, `origin`. Pimlico (51.487, -0.137) answers `FZ3`, `sea`, `modelled`; Trafalgar Square answers no feature (zone 1) | OGL v3, [data.gov.uk](https://www.data.gov.uk/dataset/flood-map-for-planning-flood-zones1) | yes | 2026-12-20 |
| `dtm` | surface | Environment Agency | `https://environment.data.gov.uk/spatialdata/lidar-composite-digital-terrain-model-dtm-1m/wms`, `Lidar_Composite_Elevation_DTM_1m` | `application/json`: `Elevation`. Trafalgar Square answers 12.53 (m) | OGL v3, [data.gov.uk](https://data.gov.uk/dataset/3fc40781-7980-42fc-83d9-0498785c600c/lidar-composite-dtm-2019-1m) | yes | 2026-12-20 |
| `bedrock` | underground | British Geological Survey | `https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms`, `GBR_BGS_625k_BLS` | `text/plain` (no JSON): `LEX_D`, `RCS_D`, `MAX_TIME_D`. Trafalgar Square answers THAMES GROUP, CLAY, SILT, SAND AND GRAVEL, EOCENE | OGL, [BGS](https://www.bgs.ac.uk/datasets/bgs-geology-625k-digmapgb/) | yes | 2026-12-20 |
| `superficial` | underground | British Geological Survey | same endpoint, `GBR_BGS_625k_SLS` | `text/plain`: `LEX_D`, `ROCK_D`, `MAX_TIME_D`. Trafalgar Square answers RIVER TERRACE DEPOSITS (UNDIFFERENTIATED), SAND AND GRAVEL, QUATERNARY | OGL, [BGS](https://www.bgs.ac.uk/datasets/bgs-geology-625k-digmapgb/) | yes | 2026-12-20 |

The Environment Agency's platform answered HTTP 429 ("You are making too many requests") after
about 150 quick GetFeatureInfo requests from one browser. No usage limit is published that we could
find, so there is no `HOSTS` rule yet; if visitors hit 429s, add one with the policy link.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Heritage: listed buildings, conservation areas | Historic England Open Data Hub; `services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/.../Conservation_Areas/FeatureServer` | Open (OGL), but only as an ArcGIS FeatureServer and downloads, no WMS found. Needs an `areas` loader in shared code, or a WMS from planning.data.gov.uk if one appears | 2026-12-20 |
| rules | Noise (road, round 4) | `https://environment.data.gov.uk/spatialdata/road-noise-all-metrics-england-round-4/wms` (from data.gov.uk) | Not verified: the platform answered 429 to every request after the probe above. Licence OGL. Check again and add | 2026-12-20 |
| rules | Zoning / local plan | Westminster City Plan policies map | Not searched within the time box | 2026-12-20 |
| water | Surface-water flooding | `.../spatialdata/flood-map-for-planning-surface-water-spatial-planning-extents-present-day/wms` | GetCapabilities did not answer (address guessed from the dataset's name, so probably wrong). Find the WMS link on its data.gov.uk page | 2026-12-20 |
| outdoors | Nature sites | Defra platform WMS: `local-nature-reserves-england`, `sites-of-special-scientific-interest-england`, `national-nature-reserves-england`, `ancient-woodland-england` | All four exist, draw in EPSG:3857 and answer JSON with CORS, but a 12 × 12 grid of clicks over Westminster found no feature. Left out until the city grows past Westminster | 2026-12-20 |
| surface | Aerial photos | — | No open-licence aerial photography of England found (APGB is for public bodies only); the global satellite layer covers it | 2026-12-20 |

## Remaining warnings

- `data/osm/london/`: Overpass was overloaded from the test environment; see the pull request for
  which layers were saved. The weekly refresh fills the rest once the folder exists.

## Local touches

- `TRANSIT`: `['transitous']`. [transitous.org/sources](https://transitous.org/sources/) lists, under
  United Kingdom, the DfT Bus Open Data Service with London operators such as London Underground
  (TfL), London Docklands Light Railway (TfL), London Tramlink, Stagecoach London and Arriva London
  North (checked 2026-12-20).
- `PLACE_EXTRAS.patch.defibrillator`: 999 or 112, from `lib/countries.js`.
- `GLOSSARY`: `fz2`, `fz3`, `sea`, the codes the flood zone service answers in.
- `LOOKUP`: the Environment Agency's flood map for planning and the BGS Geology Viewer (both open the
  viewer's start page; no link format with coordinates was checked).
