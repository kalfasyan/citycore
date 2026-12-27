# Estonia: data sources and checks

Notes for `regions/ee.js`, shared by every city with `REGIONS = [ee]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-27 against the live servers in a browser, over Tallinn. For each layer a map picture (GetMap in
EPSG:3857, the app's own request) was looked at and a click (GetFeatureInfo) read. **CORS: not checked yet**: a browser tab does not show it. It
shows on the live site.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `plans` | rules | Land and Spatial Development Board (Maa- ja Ruumiamet), from the municipalities | `https://gsavalik.envir.ee/geoserver/planeeringud/wms`, `detail_plan_ala` | `text/plain`: `plannim`, `planeesm`, `kehtestkp`, `planviide` | Board's open data licence, "equivalent to CC BY 4.0" ([record](https://metadata.geoportaal.ee/geonetwork/srv/api/records/72ac2070-90b6-421f-b52d-31e7d964f53d)) |
| `heritage` | rules | National Heritage Board (Muinsuskaitseamet) | `https://inspire.geoportaal.ee/geoserver/PS_malestised/wms`, `PS.ProtectedSite_malestised` | `text/plain`: `sitename_…_text`, `siteprotectionclassification`, `gml_name` (register number). JSON works too, but carries whole outlines | The service names the board's open data licence; the [record](https://metadata.geoportaal.ee/geonetwork/srv/api/records/0315d899-05e5-4635-bb2b-26f7fe6e03d1) says "tingimusi ei rakendata" (no conditions apply) |
| `noise` | rules | Ministry of Climate | `https://teenus.maaamet.ee/ows/myrakaart`, `myra22_strat_sum_oopaev` | a feature number without fields | "Tingimusi ei rakendata", no conditions apply ([record](https://metadata.geoportaal.ee/geonetwork/srv/api/records/057efc0c-ac89-440a-9701-fb9399745155)) |
| `flood` | water | Ministry of Climate, Environment Agency | `https://teenus.maaamet.ee/ows/yleujutusalad`, `aasta_100_prob,aasta_100_prob_dir` | a feature number without fields; `text/html` is an error | "Tingimusi ei rakendata", no conditions apply ([record](https://metadata.geoportaal.ee/geonetwork/srv/api/records/e2d8796a-5f13-4856-aa0e-c368e7767f8d)) |
| `groundwater` | water | Geological Survey of Estonia | `https://teenus.maaamet.ee/ows/wms-geoloogia`, `geol_hydrogeoloogia_pohjaveekaitstus_pvkhinnang` | not queryable | Board's open data licence ([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/f258273a-377e-4cb7-8987-de06fde25b0a)) |
| `nature` | outdoors | Estonian Environment Agency (EELIS) | `https://gsavalik.envir.ee/geoserver/eelis/wms`, `kr_kaitseala` | `text/html` table: `nimi`, `tyyp`, `kr_kood`, `valitseja`. `text/plain` is refused | CC BY 4.0, in the service's own description |
| `deposits` | underground | Geological Survey of Estonia | the same geology service, `geol_pinnakate_pinnakatteeh_stratgen` | not queryable | as `groundwater` |
| `bedrock` | underground | Geological Survey of Estonia | the same geology service, `geol_aluspohi_aluspohjaehitus_avamus` | not queryable | as `groundwater` |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |
| base map `ortho` | | Land and Spatial Development Board | `https://tiles.maaamet.ee/tm/wmts/1.0.0/foto/default/GMC/{z}/{y}/{x}.jpg`, zoom 18 at most (19 is refused) | | Board's [open data licence](https://geoportaal.maaruum.ee/docs/Avaandmed/ETAK_open_data_licence.pdf) and [terms of the map services](https://geoportaal.maaruum.ee/est/Teenused/WMS-teenused/Maa-ameti-kaarditeenuste-kasutustingimused-p24.html) |
| base map `topo` | | the same | `…/kaart/default/GMC/{z}/{y}/{x}.png` | | the same |

- **EPSG:3857** is listed for the noise, flood and geology services. It is not in the GetCapabilities of `heritage`, and was not seen in the part
  read of `plans` and `nature` (they list 3301, 4326 and CRS:84), but all three draw in it, and in the right place.
- **Scale limits:** noise draws at 1:300 000 or closer, floods 1:200 000, deposits 1:600 000, groundwater 1:500 000; `minZoom` follows them.
- **Colours** in the map keys were read from pictures of the publishers' own legends, over grey, so they can be a shade off. The two flood
  colours, and those of `bedrock` and `nature`, were read from the maps themselves.
- **Meaning of the geology codes:** the survey's own guides, [bedrock units](https://geoportaal.maaruum.ee/docs/geoloogia/Maapoue_stratigraafiline_liigestus.pdf) and the
  [data model](https://gis.egt.ee/geoportaal/juhendid/Andmemudel_v1.3.pdf) (thin cover is less than 1 m). The `bedrock` key names only some layers.
- **Limits:** the terms ask not to download in bulk, and the board may block an address that disturbs others. `HOSTS` asks two at a time, with a pause.
- The Estonian texts and the English glossary were written by an AI and not yet read by a native speaker, a planner or a geologist.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules | Land use in general plans (zoning) | `gsavalik.envir.ee/geoserver/planeeringud/wms`, `yld_plan_maakas` | Nearly empty over Tallinn; only plans that municipalities sent in digitally. May be worth it for another city | 2026-12-27 |
| rules | Heritage zones from the restrictions register | `gsavalik.envir.ee/geoserver/kpokitsendused/wms`, `kpo_avalik_muinsuskaitse` | The layer's own note forbids downloading the data; the heritage register above has no such limit | 2026-12-27 |
| surface | Terrain and relief | `kaart.maaamet.ee/wms/fotokaart` | Lists only the Estonian grid (EPSG:3301) at its sister service `alus`; not tested. Try it for `ROUTE_HEIGHTS` too | 2026-12-27 |
| underground | Soil map | `kaart.maaamet.ee/wms/alus`, `mullaraster` | Says itself that it has no data for towns | 2026-12-27 |
