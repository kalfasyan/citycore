# London: data sources and checks

Notes for `cities/london/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- london` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-20.

## Scope: the centre and the boroughs around it

There is no administrative boundary called "central London". The first version (2026-12-20) covered the
City of Westminster only. Since 2026-12-22 the map covers eight areas, about 152 km²: the City of
Westminster, the City of London, Camden, Islington, Lambeth, Southwark, Tower Hamlets, and Kensington
and Chelsea (`osmArea` and `osmArea.also`).

They were picked for the most centre at a bearable download. Share of a circle around Charing Cross
that is inside the map, worked out from the boundaries in Nominatim:

| Within | Westminster only | The eight areas |
|---|---|---|
| 3 km | 43% | 98% |
| 4 km | 33% | 92% |

The limit is the street graph (`graph.json`), the largest file a visitor's browser reads. Westminster's
is 1.1 MB for 22 km². At that density eight areas come to at most about 7.7 MB (2.6 MB as sent,
compressed), just under Brussels (8.3 MB, 2.7 MB), the largest city already live. **This is an estimate**:
Overpass was at capacity on 2026-12-22, so the real size is known only after the first refresh.
`check-city` warns above 5 MB, so expect that warning for `graph.json`, as for Brussels.

Left out, because each adds little of the centre for its size: Hackney (2% of the 4 km circle, 19 km²),
Wandsworth (5%, 35 km²; this leaves out Battersea Power Station), and Hammersmith and Fulham (none of
it, 17 km²). Whole boroughs are used because the wards of Lambeth and Tower Hamlets we looked for were
mostly not in Nominatim. The regional layers below cover the whole of England, so they need no change.

## City profile

`npm run new-city` could not reach Overpass (HTTP 503, then timeouts) on 2026-12-20, so the profile
was filled in by hand from Nominatim, checked 2026-12-20:

- Boundary: relation 51781 "City of Westminster", admin_level 8 (Nominatim details for R51781).
- `osmArea.also`: relations 51800 (admin_level 6), 51827, 51821, 184710, 8450265, 51805 and 51793
  (admin_level 8), names and levels from Nominatim, checked 2026-12-22.
- `bounds` and `geocoder.viewbox`: the Nominatim boxes of the eight areas together, 51.4110–51.5755 N,
  0.2288 W–0.0099 E, rounded outwards (2026-12-22).
- `center`: Trafalgar Square (Nominatim, relation 3962877), 51.5085, -0.1284.
- `tryHere`: Trafalgar Square (relation 3962877), Tower of London (way 370870741), Tate Modern
  (way 24642569), Hyde Park (way 372975520), Palace of Westminster (relation 1567699). The Tower and
  Tate Modern were checked 2026-12-22.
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
| outdoors | Nature sites | Defra platform WMS: `local-nature-reserves-england`, `sites-of-special-scientific-interest-england`, `national-nature-reserves-england`, `ancient-woodland-england` | All four exist, draw in EPSG:3857 and answer JSON with CORS, but a 12 × 12 grid of clicks over Westminster found no feature. Left out until the city grows past Westminster; it has since 2026-12-22, so worth checking again | 2026-12-20 |
| surface | Aerial photos | — | No open-licence aerial photography of England found (APGB is for public bodies only); the global satellite layer covers it | 2026-12-20 |

## OpenStreetMap copies

`data/osm/london/`: all 59 layers saved on 2026-12-20 with `npm run fetch-osm` (Overpass needed
retries). These cover Westminster only. The eight areas are fetched by the refresh Action, which starts by
itself when a change to `cities/london/city.js` reaches `main`.

## Local touches

- `TRANSIT`: `['transitous']`. [transitous.org/sources](https://transitous.org/sources/) lists, under
  United Kingdom, the DfT Bus Open Data Service with London operators such as London Underground
  (TfL), London Docklands Light Railway (TfL), London Tramlink, Stagecoach London and Arriva London
  North (checked 2026-12-20).
- `PLACE_EXTRAS.patch.defibrillator`: 999 or 112, from `lib/countries.js`.
- `GLOSSARY`: `fz2`, `fz3`, `sea`, the codes the flood zone service answers in.
- `LOOKUP`: the Environment Agency's flood map for planning and the BGS Geology Viewer (both open the
  viewer's start page; no link format with coordinates was checked).
