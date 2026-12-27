# Lithuania: data sources and checks

Notes for `regions/lt.js`, shared by every city with `REGIONS = [lt]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-27 against the live server in a browser, over Vilnius: the layer is in GetCapabilities (EPSG:3857 listed for the
service), a map picture (GetMap in EPSG:3857) was looked at and a click (GetFeatureInfo) was read. All are on the national INSPIRE server,
`https://www.inspire-geoportal.lt/geoserver`, run by the Construction Sector Development Agency (SSVA, geoportal.lt).

| Layer id | Stratum | Data from | Endpoint and layer | Click answer (`text/plain`) | Licence |
|---|---|---|---|---|---|
| `noise` | rules | strategic noise maps, valid 2023-12-30 to 2028-12-29 | `/hh/wms`, `HH.HealthDeterminantMeasure.Noise` | `measure` (dB, bottom of a 5 dB band), several per click | CC BY 4.0 ([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/b56af818-89f6-47c4-997c-f3501a4bb552)); service: Fees "no conditions apply", AccessConstraints "None" |
| `flood` | water | Environmental Protection Agency (AAA), version 2022-12-08 | `/nz/wms`, `NZ.Flood` | `qualitativelikelihood`, `description` | CC BY 4.0 ([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/a72edbdc-7c24-428c-a085-b3b4b7c4d28d)); service: "no conditions apply", "None" |
| `unstableground` | underground | Lithuanian Geological Survey (LGT), version 2018-11-28 | `/nz/wms`, `NZ.NaturalGroundInstability,NZ.NaturalGroundMovement,NZ.AnthropogenicGroundInstability` | `specifichazardtype_title`, `hazardcategory_title` | as `flood` |

- **CORS: no** (2026-12-27, from https://citycore.dev), for the whole server: the layers draw, but a card can only link to the national map viewer
  (`LOOKUP`) and to the raw answer. **Needs a person**: ask SSVA (pagalba@geoportal.lt) to send `Access-Control-Allow-Origin`; the
  cards then work without a change here.
- **Zoom:** GetCapabilities says `noise` draws at 1:10 000 or closer, so from zoom 16 (`minZoom: 16`). `flood` states no limit but was blank at
  zoom 14 and drew at zoom 15 (`minZoom: 15`).
- **Why `text/plain`:** the JSON answer carries whole outlines. One flood area over Vilnius has 481 149 points.
- **Noise, stacked bands:** a click answers whole-day (Lden) and night (Lnight) bands together, and the card shows the highest. The
  app asks for five answers. The publisher's key (34-49, 49-54, 54-59, 59-69, 69+) does not match the colours seen, because bands lie on top of each
  other, so the map key describes them in words.
- **Flood colours** are the publisher's own key: green 10, orange 100, red 1000 years.
- **Unstable ground** covers only the areas that were studied, around Vilnius and Kaunas among others. `NZ.SubsidenceAndCollapse` (northern
  Lithuania) is left out: not looked at.
- The English glossary and the Lithuanian texts were written by an AI and not yet read by a native speaker.

## Searched, not used

All on 2026-12-27.

| Stratum | What | Where | Why not |
|---|---|---|---|
| outdoors | Protected areas, Natura 2000 | `/ps/wms` | the service says "For non commercial use only" and its [record](https://www.inspire-geoportal.lt/geonetwork/srv/api/records/b51242b8-79e8-4902-9cd7-d0fb2bf5f774) (revised 2026-12-17) "Not for commercial use". **Needs a person**: [data.gov.lt](https://data.gov.lt/datasets/789/) offers the same register under CC BY 4.0, so ask SSVA (pagalba@geoportal.lt) which holds |
| rules | Heritage | same service, `PS.ProtectedSitesCultural` | same |
| underground | Geology, groundwater | `/ge/wms`, `/ge_hg/wms` | "For non commercial use only" |
| surface | Aerial photos 2019 to 2021 | `/oi/wms` | "For non commercial use only" |
| rules | Noise restriction, air quality and drinking water zones | `/am/wms` | "For non commercial use only" |
| rules | Land use | `/lu/wms` | the address did not answer |
| underground | Soil types, CC BY 4.0 ([record](https://www.inspire-geoportal.lt/geonetwork/srv/api/records/fd071af5-3753-4c51-a625-01b0c0cee9da)) | `/so/wms`, `SO.SoilBody` | draws thin outlines without colour or label, from zoom 16; the soil code (`soilbodylabel`) only comes with a click, which CORS blocks. **Worth adding** once CORS works |
