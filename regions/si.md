# Slovenia: data sources and checks

Notes for `regions/si.js`, shared by every city with `REGIONS = [si]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-26 against the live servers in a browser, over Ljubljana. For each layer a map picture (GetMap in
EPSG:3857) was looked at and a click (GetFeatureInfo) read. **CORS**, checked 2026-12-26 on the live site
(https://citycore.dev/ljubljana/): **yes** for `zoning`, whose card was filled; **no** for `geology`, which draws, and whose card links to the
survey's viewer. The other layers have no card. All six layers drew on the live site.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `zoning` | rules | Ministry of Natural Resources and Spatial Planning | `https://ipi.eprostor.gov.si/wms-si-mnvp-pa/wms`, `SI.MNVP.PA:NRP_OPN` | `text/plain`: `NRP_OPIS`, `NRP_OZN`, `EUP_OZN`, `NAZIV_PA` | CC BY 4.0 ([dataset](https://podatki.gov.si/dataset/namenska-raba-prostora)) |
| `heritage` | rules | Ministry of Culture | `https://ipi.eprostor.gov.si/wms-si-gurs-ins/SI.MK.eVRD/wms`, `PS.ProtectedSitesCultural` | none: "no features were found" inside drawn areas (`text/plain`, `application/json`) | "Ni omejitev uporabe", no restrictions on use ([record](https://eprostor.gov.si/imps/srv/api/records/61334f60-5737-4616-b812-07b48bf359c8)) |
| `waterprotection` | water | Slovenian Water Agency (DRSV) | `https://ipi.eprostor.gov.si/wms-si-gurs-ins/SI.DRSV.VVO/wms`, `AM.DrinkingWaterProtectionArea` | none, as above | CC BY 4.0 ([dataset](https://podatki.gov.si/dataset/vodovarstvena-obmocja/resource/8a6ff4c4-704e-43ad-9fd9-65dc98245e69)); the service says "no conditions apply" |
| `aerial` | surface | Surveying and Mapping Authority (GURS) | `https://ipi.eprostor.gov.si/wms-si-gurs-dts/wms`, `SI.GURS.ZPDZ:DOF025_3857` | not asked (a photo) | CC BY 4.0 ([general terms](https://www.e-prostor.gov.si/fileadmin/struktura/Preberi_me.docx)) |
| `geology` | underground | Geological Survey (GeoZS) | `https://mapserver.geo-zs.si/cgi-bin/ogk100`, `OGK_slopoly` | `text/html` table: `ID`, `Opis`, `Starost`. `text/plain` names the feature without its fields | CC BY 4.0 ([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/2d6837af-90a4-46c4-bed7-87a2ebf41d0e?language=eng)) |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

- **Grey areas:** the national INSPIRE server draws everything in its default grey with black lines. A blue style exists for
  drinking water (`inspire_vodovarstvena_obmocja`), but the app does not send a style name.
- **Aerial photo:** the service is uneven. One direct request ran into "Gateway Timeout", and on the live site some squares were still missing
  after 15 seconds at zoom 14 and after 7 at zoom 16. It starts at zoom 15, and its text says so.
- **Geology:** an old service entry elsewhere calls the map "restricted"; the publisher's own INSPIRE record says CC BY 4.0, which the
  pack states. The `GetCapabilities` of this server was not read; the layer name is from a public listing of the service and was confirmed by its
  picture, its click answer and its legend.
- **Zoning:** draws from zoom 14 (blank at 19 m per pixel, drawn at 9.6). The colours in the map key were read by eye from the publisher's
  legend (GetLegendGraphic), so they can be a shade off.
- The Slovene texts and the English glossary were written by an AI and not yet read by a native speaker, a planner or a geologist. Several
  land-use names in the glossary are the usual names in Slovenian plans, not values seen in an answer.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| water | Flood zones (IKPN: floods of 1 in 10, 100 and 500 years), CC BY 4.0 | `https://geohub.gov.si/ags/rest/services/DRSV/IKPN/MapServer`, layers 4005 to 4008 | **Best next step.** The data is there and good, but ArcGIS REST only: no WMS. As live areas it is about 1.5 MB per flood size for one city, even simplified to about 20 m, too heavy and too coarse for a safety map. Needs an ArcGIS layer kind in shared code | 2026-12-26 |
| rules | Noise maps (roads, railways, Ljubljana, Maribor) | `gis.arso.gov.si/geoserver` | The environment agency's map server says parts of it are temporarily unavailable. Try again | 2026-12-26 |
| outdoors | Protected areas, Natura 2000, natural features | `gis.arso.gov.si/geoserver-beta` (`SI.ARSO.ZAV_OBM_POLI`, `SI.ARSO.NATURA`) | Same server, same message. The open data portal gives Natura 2000 no defined licence: read the terms first | 2026-12-26 |
| outdoors | Forests by fire risk | `https://ipi.eprostor.gov.si/wms-si-gurs-ins/SI.ZGS.POZAR/wms`, `PS.ProtectedSitesNatureConservation` | Draws all forest plots in one grey, without the risk class | 2026-12-26 |
| surface | Terrain | GURS and GeoHub have LiDAR | Not tested, for lack of time. Try it for `ROUTE_HEIGHTS` too | 2026-12-26 |
