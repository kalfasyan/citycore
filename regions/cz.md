# Czechia: data sources and checks

Notes for `regions/cz.js`, shared by every city with `REGIONS = [cz]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-26 against the live servers in a browser, over the capital. For each layer a map picture (GetMap in EPSG:3857)
was looked at; for the layers with a click answer, GetFeatureInfo was read at 50.0866, 14.4207 (Old Town).

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `noise` | rules | Ministry of Health | `https://geoportal.mzcr.cz/server/services/SHM2022/Aglomerace_Celek_Ldvn/ImageServer/WMSServer`, `0` | none: the service offers no GetFeatureInfo | "bez omezení" (no restrictions), fees "žádné", read in GetCapabilities of the road map of the same series (`Aglomerace_Silnice_Ldvn`) |
| `relief` | surface | ČÚZK | `https://ags.cuzk.gov.cz/arcgis2/services/dmr5g/ImageServer/WMSServer`, `dmr5g:GrayscaleHillshade` | none useful: file names, no height | CC BY 4.0 ([conditions](https://www.cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-prostorovych-dat-CUZK.aspx)) |
| `geology` | underground | Czech Geological Survey | `https://mapy.geology.cz/arcgis/services/Geologie/geologicka_mapa50/MapServer/WmsServer`, `0`, blank closer than 1:3 780 | `application/geo+json`: `Hornina`, `Geneze`, `Útvar`, `Oddělení` | CC BY 4.0 (the service's AccessConstraints) |
| `radon` | underground | Czech Geological Survey | `https://mapy.geology.cz/arcgis/services/Geohazardy/radon50/MapServer/WMSServer`, `1`, draws from 1:7 134 to 1:472 469 | `text/plain` (refuses `application/geojson`): `Převažující radonový index` 1 low, 2 medium, 3 high, 0 not determined | "žádné podmínky neplatí" (no conditions apply), [record](https://micka.geology.cz/en/record/full/51bf1543-92ac-467d-a60e-4a8c0a010817?dlang=cze) |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

Base maps, both CC BY 4.0 from ČÚZK, tiles in Web Mercator: `ortho` `https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}`
(one tile at zoom 17 looked at) and `topo` `.../ZTM_WM/MapServer/tile/{z}/{y}/{x}` (one at zoom 16). The services say they go to 1:564 and
1:1 128; the deepest zooms were not looked at.

- **CORS: yes** for `geology` and `radon`, checked 2026-12-26 on the live site (https://citycore.dev/, over the capital): both cards were filled.
  The other layers are pictures without a click answer and do not need it.
- **Projection:** GetCapabilities of `geology` and `radon` does not list EPSG:3857 and that of `noise` lists only its old name (102100), but all
  three drew correctly in EPSG:3857, and `geology` and `radon` answered clicks in it.
- **Noise:** the total of all sources, day, evening and night. The key's colours were read from the legend of the road noise map of the
  same series; the picture uses the same ones.
- **Geological Survey, copyright page:** it asks for written permission for the website's material and gives CC BY 4.0 for the datasets.
  `geology` names CC BY 4.0 in the service itself. **Worth asking** the Survey for a named licence for `radon`.
- **Start map:** no `overview`: nobody has looked at these layers with the whole country on screen.
- The Czech texts and the English glossary were written by an AI and not yet read by a native speaker or a geologist.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| underground | Soil types 1:50 000 | `https://mapy.geology.cz/arcgis/services/Pudy/pudni_typy50/MapServer/WMSServer` | Answers HTTP 400 to EPSG:3857 | 2026-12-26 |
| underground | Landslides | `https://mapy.geology.cz/arcgis/services/Geohazardy/svahove_nestability/MapServer/WMSServer`, `1` | Drew nothing where it was tried. **Worth another look** in a hillier region | 2026-12-26 |
| rules | Heritage | `https://geoportal.npu.cz` (National Heritage Institute) | The site's robots.txt bars automated reading, so it was not tested. Its INSPIRE service is CC BY-SA 4.0. **Worth asking** the publisher | 2026-12-26 |
| outdoors | Protected nature | `https://gis.nature.cz` (Nature Conservation Agency) | The site's robots.txt bars automated reading, so it was not tested. **Worth asking** the publisher | 2026-12-26 |
| water | Flood zones, 5 to 500 years | `https://ags.vuv.cz/arcgis/rest/services/zu/q/MapServer`; `https://heis.vuv.cz/data/webmap/wms.dll` | The first is switched off ("not started"); the second is barred by robots.txt. The 100-year flood of 2013 is open as shapes at `https://ags.vuv.cz/arcgis/rest/services/inspire/FD_FA/MapServer/0` (CC BY 4.0): a city saves it with `FEEDS` | 2026-12-26 |
| - | Heights for `ROUTE_HEIGHTS` | the terrain model's WMS | A click gives no height | 2026-12-26 |
