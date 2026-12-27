# Albania: data sources and checks

Notes for `regions/al.js`, shared by every city with `REGIONS = [al]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Licence

The National Geoportal's map viewer (https://geoportal.asig.gov.al/map/) has a "Kushtet e përdorimit" (terms of use) button. On 2026-12-27 it
said, in full: "Të dhënat licencohen sipas Creative Commons Attribution 4.0 International (CC BY 4.0)" (the data are licensed under CC BY 4.0).
The services' GetCapabilities also say `Fees: NONE` and `AccessConstraints: NONE`.

- Copies of older terms are still around (one on academia.edu) that allow non-commercial use only. The notice above is the current, official one.
- The Albanian Geological Survey's 1:200 000 map on the OneGeology network is for non-commercial use only. That is another service, and is not used.

## Layers

Checked 2026-12-27 against the live server in a browser: a map picture (GetMap in EPSG:3857) was looked at, and a click (GetFeatureInfo) was read.
GetCapabilities lists EPSG:900913, the older name of the same projection, and the server draws EPSG:3857 as asked. CORS: yes for all, whose
cards answered on the published site on 2026-12-27 (`cities/tirana/DATA.md`, "Live check"). All ask for `text/plain`, as the JSON answers carry whole outlines.

| Layer id | Stratum | Publisher | Endpoint and layer | Fields used | Licence |
|---|---|---|---|---|---|
| `landuseplan` | rules | National Territorial Planning Agency (AKPT) | `https://geoportal.asig.gov.al/service/akpt/wms`, `kategorite_propozuara_perdorimit_te_tokes` | `label` | CC BY 4.0 |
| `heritage` | rules | National Institute of Cultural Heritage (IKTK) | `https://geoportal.asig.gov.al/service/iktk/wms`, `zonatembrojturatetrashegimisekulturore22_07_2026` | `emertimi`, `emertimii`, `referencas` | CC BY 4.0 |
| `protectednature` | outdoors | National Agency of Protected Areas (AKZM) | `https://geoportal.asig.gov.al/service/akzm/wms`, `zonat_mbrojtura_081124` | `emertimi_`, `klasifikim`, `referencas` | CC BY 4.0 |
| `geology` | underground | Albanian Geological Survey | `https://geoportal.asig.gov.al/service/gjeologjia/wms`, `harta_gjeologjike_100k` | `english`, `shqip` | CC BY 4.0 |
| `soil` | underground | Agricultural Technology Transfer Centre (QTTB) | `https://geoportal.asig.gov.al/service/qttb/wms`, `pedologjia_23042024` | `wrb` | CC BY 4.0 |

- **Layer names carry dates.** ASIG puts the date of an update in the name of some layers (`..._22_07_2026`, `..._081124`), so an update can rename them. If one
  goes blank, look up its new name on https://geoportal.asig.gov.al/en/services ("view on map" has it after `fc_name=`).
- **Land use letters.** The publisher's legend spells out single uses (`A.Banim`, `S.Sherbime`); mixed blocks only have letters (`S+IS+AR+A`). `AR` is not
  spelled out there: it is read as leisure, from `NAR.Natyre dhe Argetim` (nature and leisure). `IN` is infrastructure, as the plan units say in full.
- **Legend colours** of `landuseplan` were read from the publisher's own legend picture (GetLegendGraphic).
- **Geology, whole country:** the picture of all of Albania draws well, so the start map offers it (`REGION.overview`).
- Publisher names of the agencies are from their short names in the service addresses and from ASIG's own pages.
- The Albanian texts were written by an AI and not yet read by a native speaker.

## Searched, not used

All 2026-12-27, on the same geoportal unless said otherwise.

| Stratum | What | Where | Why not |
|---|---|---|---|
| water | Flood hazard maps (depth and speed, 1 in 50, 100 and 200 years) | service `ambu`, such as `Ishem_River_WaterDepth_100` | One layer per river stretch: Drin-Bunë, Erzen, Ishëm, Shkumbin, Seman, Vjosë. A city on one of them should add it in its own file. None covers Tirana |
| water | Ecological state of rivers | service `ambu`, `trupa_ujore_siperfaqesore_<basin>` | One layer per basin, so it goes in the city's file (see `cities/tirana/city.js`) |
| surface | Aerial photos (2015, 2018), terrain | `https://geoportal.asig.gov.al/service/wmts` | The layers seen are only offered in EPSG:6870 and EPSG:4326 tiles, which the map cannot draw. The list was read only in part |
| surface | Buildings of the 2023 census | service `instat` (name guessed), `ndertesa_cens_2023` | Drew nothing over the centre of Tirana |
| rules | Noise maps | service `akmjedis` and the list of services | None found. The list of `akmjedis` was read only in part |
| underground | Geological hazard, groundwater and building-ground maps per region | `5_Tirana_Rreziku Gjeologjik`, `3_Tirane_Hidrogjeologjia`, `4_Tirana_Gjeologjia - Inxhinierike` | Scanned paper maps, one per region, not tried. Worth a look later |
| outdoors | Natural monuments | service `akzm`, `monumentet_natyrore_07032023` | Works as a service, but nothing showed in or near Tirana. A city with some can add it |
