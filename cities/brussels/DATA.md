# Brussels: data sources and checks

Notes for `cities/brussels/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- brussels` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-20.

## Area covered

Brussels as people live in it: the Brussels-Capital Region and the Flemish municipalities around it.

- **The 19 communes of the Brussels-Capital Region**: OpenStreetMap relation
  [54094](https://www.openstreetmap.org/relation/54094), `name` "Région de Bruxelles-Capitale - Brussels
  Hoofdstedelijk Gewest", `admin_level` 4 (read from Nominatim, 2026-12-20). This takes in Stockel/Stokkel
  (Woluwe-Saint-Pierre) and Uccle/Ukkel.
- **17 Flemish municipalities around it** (`osmArea.also`, all `admin_level` 8, names and relations read from
  Nominatim on 2026-12-20). 16 share a border with the region: each boundary from Nominatim, buffered by
  about 30 m, intersects the region's boundary. Wezembeek-Oppem does not touch (it lies about 300 m off,
  between Kraainem and Tervuren) and is kept as one of the six municipalities with language facilities.

| Municipality | Relation | Touches the region |
|---|---|---|
| Asse | 225173 | yes |
| Beersel | 111613 | yes |
| Dilbeek | 225045 | yes |
| Drogenbos | 78953 | yes |
| Grimbergen | 112011 | yes |
| Hoeilaart | 191698 | yes |
| Kraainem | 78954 | yes |
| Linkebeek | 78808 | yes |
| Machelen | 196185 | yes |
| Overijse | 191699 | yes |
| Sint-Genesius-Rode - Rhode-Saint-Genèse | 78796 | yes |
| Sint-Pieters-Leeuw | 199135 | yes |
| Tervuren | 207264 | yes |
| Vilvoorde | 195697 | yes |
| Wemmel | 77186 | yes |
| Wezembeek-Oppem | 78958 | no (about 300 m) |
| Zaventem | 196184 | yes |

Not included (checked, no shared border): Meise, Halle, Kortenberg, Steenokkerzeel, Waterloo.

The box `bounds` is the union of the Nominatim bounding boxes (50.713-50.991 N, 4.139-4.613 E), rounded out.
It is large for a city (about 31 km by 34 km): Grimbergen, Asse, Overijse and Tervuren are big and partly rural.
To make the area smaller, drop those from `osmArea.also` and narrow `bounds` and `geocoder.viewbox`.

**Two regions, two sets of map services.** Brussels and Flanders each publish their own zoning, noise,
flood, heritage and soil maps, and neither covers the other. So the map has both, labelled "(Brussels)" and
"(Flanders)", and each one's explanation says where it stays empty. A click in Brussels shows "Nothing mapped
at this spot" on the Flemish cards, and the other way round. A shared-code option to skip a layer outside its
own area (an overlay `area` or `bounds`) would tidy this up; it is not part of this city file.
Belgian-wide layers (IRCEL air quality, the Flemish terrain model and aerial photo, which also cover Brussels)
appear once.

## City profile

- Boundary, neighbours and box: Nominatim lookups and boundary polygons (2026-12-20), see above. The
  `new-city` lookup itself needs Overpass, which the build environment could not reach, so the profile was
  written with `--profile` from these values.
- Centre `[50.846, 4.357]`: the old town (Grand-Place area). Zoom 12 shows the region.
- Time zone `Europe/Brussels`, emergency number 112, languages `en`, `nl`, `fr` (lib/countries.js; both
  locale files exist).
- Welcome spots (`tryHere`), coordinates from Nominatim (2026-12-20): Grand-Place (way 991425177), Atomium
  (relation 19189218), Cinquantenaire Park (relation 555230), Place Dumon in Stockel (way 520304995),
  Wolvendael Park in Uccle (way 14384466).
- Aliases `bruxelles` and `brussel`: neither is another city's id or alias, nor a folder of the repo.

## Regional layers

Checked against the live servers on **2026-12-20**. The Brussels hosts (`ows.environnement.brussels`,
`gis.urban.brussels`) are not reachable from the build environment, so they were checked from the published
site (`https://citycore.dev`) in a browser: GetCapabilities has the layer, lists `EPSG:3857` and marks it
queryable; GetFeatureInfo answers at a spot that has data (found by drawing the layer and querying a coloured
pixel); and the browser could read every answer cross-origin, so CORS is allowed (a control request from the
same page to a site without CORS was blocked). The Flemish layers were also checked from the build
environment.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `airindex`, `no2`, `pm25`, `soot` | sky | IRCEL-CELINE | `geo.irceline.be/rioifdm/wms`, `belaqi`, `no2_hmean`, `pm25_hmean`, `bc_hmean` (same as Leuven) | `application/json`, `GRAY_INDEX` (BelAQI 2 at the Grand-Place, `belaqi` only, from the build environment) | CC BY 4.0 | yes (checked for Leuven from the published site, 2026-12-11) | 2026-12-20 |
| `dtm` | surface | Digitaal Vlaanderen | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m`. Covers Brussels: 21.65 m at the Grand-Place, 49.80 m at Kraainem town hall | `text/plain`, pixel value | MLGH | yes | 2026-12-20 |
| `floodbxl` | water | Brussels Environment | `ows.environnement.brussels/water`, `flood_hazardmap_combined_2025` (rivers and rain together, 2025) | `application/json`, `code_alea` 1/2/3 = T1000/T100/T25, read from all three features of the layer (WFS) with their `legende_nl` | CC BY | yes | 2026-12-20 (high chance at 50.87984, 4.29941) |
| `floodrainbxl` | water | Brussels Environment | same service, `flood_hazardmap_pluvial_t100_depth` | `application/json`, `depth_cm` (23 cm at 50.87984, 4.30543) | CC BY | yes | 2026-12-20 |
| `flood`, `floodrain` | water | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal` and `_pluviaal`, layer `0` (same as Leuven; from zoom 15) | `text/html`, `gridcode` | MLGH | yes (`_fluviaal`; `_pluviaal` is on the same server, checked for Leuven) | 2026-12-20 (`_fluviaal` answers near the Woluwe at Zaventem/Kraainem) |
| `geologybxl` | underground | Brussels Environment | `ows.environnement.brussels/geology`, `stratigraphy_map` | `application/json`, `form_fr`, `etage_fr`, `age_fr`, `descrfr` (Kortrijk formation, Moen member, Ypresian, 50-56 million years at the Grand-Place) | CC BY | yes | 2026-12-20 |
| `soilstate` | underground | Brussels Environment | `ows.environnement.brussels/soil`, `soil_condition_inventory` | `application/json`, `cat`. Values in the layer (WFS, 14 708 plots): 0, 1, 2, 3, 4, 0+1, 0+2, 0+3, 0+4; their meaning from the layer's own legend (GetLegendGraphic as JSON). The fields `fich_tech_fr`/`_nl` link to an `http://x622.ibgebim.be` page and are not shown | CC BY | yes | 2026-12-20 (category 4 at Tour & Taxis) |
| `soil` | underground | DOV | `dov.vlaanderen.be/geoserver/wms`, `bodemkaart:bodemtypes` (same as Leuven) | as Leuven | MLGH | yes | 2026-12-20 (answers in Kraainem) |
| `biovalue` | outdoors | Brussels Environment | `ows.environnement.brussels/green`, `map_bio_value_2020` | `application/json`, `score` A-E (5 660 blocks). Meaning of A-E from Brussels Environment's page on its nature maps (`environnement.brussels/pro/outils-et-donnees/cartes/toutes-les-cartes-danalyse-nature-bruxelles`) | CC BY | yes | 2026-12-20 |
| `forests` | outdoors | ANB via Mercator | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `am:am_patdat` (same as Leuven) | as Leuven | MLGH | yes | 2026-12-20 (readable; no forest at the test spot) |
| `pras` | rules | perspective.brussels, via urban.brussels | `gis.urban.brussels/geoserver/ows`, `PERSPECTIVE:A10_AF_AFFECT` ("Land Use Designations") | `application/json`, `NAME_FR` (21 zone names in the layer, all in `GLOSSARY`). Streets and squares have no zone polygon | CC BY 4.0 ([Geobru record](https://geobru-geonetwork.irisnet.be/geonetwork/srv/api/records/3e95bdeb-3fb1-11f0-a164-00090ffe0001)) | yes | 2026-12-20 |
| `noisebxl` | rules | Brussels Environment | `ows.environnement.brussels/noise`, `noise_multi_lden_21` (road, rail and air, Lden, 2021) | `application/json`, `DN` 1-8 = under 45 dB, 45-50, …, 75 dB and more (legend as JSON; DN 8 with `db_lo` 75 and DN 4 with `db_lo` 55 near Rue de la Loi agree) | CC BY | yes | 2026-12-20 |
| `heritagebxl` | rules | urban.brussels | `gis.urban.brussels/geoserver/ows`, `URBAN_DCH_IBH:Classified_or_protected_built_heritage` (1 395 protections) | `application/json`, `BENAMING_FR`, `BESCHERMD_ALS_FR`, `TYPE_VRIJWARING_FR`, `DATUM_AG2`, `STRAAT_FR` (Town Hall, Monument, Classement AG2, 1936-03-09 at the Grand-Place) | CC BY 4.0 ([Geobru record](https://geobru-geonetwork.irisnet.be/geonetwork/srv/api/records/1ce535f2-7988-11ef-9100-010101010000)) | yes | 2026-12-20 |
| `zoning`, `plans`, `noise`, `heritage` | rules | Departement Omgeving, Onroerend Erfgoed (Mercator) | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `lu:lu_gwp_gv`, `lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv`, `hh:hh_weg_aan_lden_2021_c`, `ps:ps_bes_monument` (same as Leuven) | as Leuven | MLGH | yes | 2026-12-20 (gewestplan Halle-Vilvoorde-Asse and Lden 60-64 in Kraainem) |
| Base map `ortho` | | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl`. Covers Brussels (a zoom-17 tile over the Grand-Place is a 181 kB photo) | | MLGH | | 2026-12-20 |

Licence of Brussels Environment's map data: CC BY, credit "Bruxelles Environnement / Leefmilieu Brussel",
as stated on its page for map data
(`environnement.brussels/pro/documentation-et-outils/cartes/des-donnees-cartographiques-accessibles-publiquement-pour-vos-analyses-et-publications`)
and its environment atlas page. The page does not give a version of CC BY.

Map keys for the Brussels layers are the publishers' own `GetLegendGraphic` images.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Groundwater depth (Brussels) | `ows.environnement.brussels/geology`, `groundwater_model_phreatic_depth` | Draws, but GetFeatureInfo answered no feature at a pixel the layer colours (raster). Left out | 2026-12-20 |
| sky | Urban heat islands (Brussels) | `ows.environnement.brussels/air`, `urban_heat_islands` | Answers a bare `Band 1` number (85 at Gare du Midi); the legend is a grey ramp with no unit, so the number cannot be put into words. Left out | 2026-12-20 |
| rules | Heritage inventory (not protected, Brussels) | `gis.urban.brussels`, `URBAN_DCH_IBH:Irismonument_inventory` | Answered nothing at the Grand-Place; not pursued | 2026-12-20 |
| surface | Historic aerial photos 1930-1996 (Brussels) | `gis.urban.brussels`, `URBAN_DCC_ER:Orthophotoplans_1935` … `_1996` | The layers exist with EPSG:3857; their licence was not found. Left out until it is | 2026-12-20 |
| surface | UrbIS base map, buildings and aerial photo (Brussels) | `geoservices-urbis.irisnet.be/geoserver` | The workspace paths tried (`/ows`, `/wms`, `/UrbisAdm/wms`, `/urbisvector/wms`) answered "no workspace" or no layers; the catalogue lists `geoservices-vector.irisnet.be/geoserver/urbisvector/ows`, not tried. UrbIS is under an open data licence (be.brussels). The Flemish aerial photo covers Brussels in the meantime | 2026-12-20 |
| underground | Soil map (Brussels) | — | The Flemish soil map (DOV) stops at the regional border; the Brussels geological map is used instead | 2026-12-20 |

## Local touches

- `TRANSIT`: Transitous then iRail, as in Leuven. transitous.org/sources (read 2026-12-20) lists STIB
  (timetables, no live data listed), De Lijn, TEC and NMBS/SNCB for Belgium. Not checked from the map itself:
  Transitous is not reachable from the build environment.
- `ROUTE_HEIGHTS`: the Flemish terrain model (see `dtm` above), which covers Brussels.
- `LOOKUP`: BruGIS (`gis.urban.brussels/brugis/`) for PRAS and heritage, Brussels Environment's atlas page,
  the DOV viewer. None takes coordinates: their link formats were not checked.
- `GLOSSARY`: the PRAS zone names and heritage terms the layers answer in French, translated by hand; the
  field names the Brussels layers use.
- Not done: `HOUSING` (Statbel would work for Brussels and the 17 municipalities), `BUILDING_AGE`,
  `worldcover`, `SEARCH_WORDS`, `PLACE_EXTRAS`.

## OpenStreetMap copies

Saved by the "Refresh OpenStreetMap copies" workflow; first on 2026-12-20 (run 50597559070), refreshed weekly.
Sizes below are from the refresh of 2026-12-20 23:09 UTC, gzipped as GitHub Pages serves them.

The cityScore grid is no longer one 33.7 MB file (6.7 MB gzipped, all read when the score map was switched on).
Since #182 and #186 it is saved in pieces (`docs/SCORING.md`):

| File | Gzipped | Read when |
|---|---|---|
| `access.json` (index, settings only) | 0.7 kB | on a click, and when the score map is switched on |
| `access/over.json` (overview, one square per 4 x 4 block) | 0.61 MB | when the score map is drawn |
| `access/<r>_<c>.json` (82 tiles of about 3.2 km) | median 105 kB, largest 133 kB, 6.73 MB in all | the tile under a clicked spot, and the tiles in view from zoom 14 |

Measured in headless Chromium: zoom 14 on the Grand-Place reads 12 tiles; zooming further in reads none; a click
shows the cityScore card from one tile before the street network arrives.

Still read whole:

| File | Size | Gzipped | Read when |
|---|---|---|---|
| `graph.json` | 8.3 MB | 2.71 MB | on the first click: the walking-time area and loops use it (it waits for the score card), and for names and paths on the card |
| `routes.json` | 5.3 MB | 1.29 MB | when the public transport routes layer is switched on |
| `places.json` | 4.8 MB | 0.76 MB | when the map opens |

`check-city` still warns that `graph.json` and `routes.json` are over 5 MB. The area is large on purpose (the region plus 17
municipalities, about 31 by 34 km).
