# Latvia: data sources and checks

Notes for `regions/lv.js`, shared by every city with `REGIONS = [lv]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-27 against the live servers in a browser, over Riga. For each layer a map picture (GetMap in
EPSG:3857) was looked at and a click (GetFeatureInfo, `text/html`) read. **CORS** is checked on the live site: see the city's `DATA.md`.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `noise` | rules | LVĢMC | `https://geodata.lvgmc.lv/server/services/Atvertie_dati/noise_aglomeration_LKS/MapServer/WMSServer`, `9` (all sources in the agglomeration, Lden) | `category`: `Lden5054` to `Lden7074`, `LdenGreaterThan75` | CC0 1.0 ([dataset](https://data.gov.lv/dati/lv/dataset/stratisks-troku-kartes6)) |
| `floodsea` | water | LVĢMC | `https://geodata.lvgmc.lv/server/services/Atvertie_dati/Juras_pludu_kartes_3_cikls/MapServer/WMSServer`, `1` (once in 100 years) | an outline without details: inside or not | CC0 1.0 ([dataset](https://data.gov.lv/dati/lv/dataset/3-cikla-latvijas-pldu-postjumu-vietu-un-pldu-riska-kartes-wms)) |
| `floodspring` | water | LVĢMC | `https://geodata.lvgmc.lv/server/services/Atvertie_dati/Pavasara_pludu_kartes_3_cikls/MapServer/WMSServer`, `1` (once in 100 years) | the same | CC0 1.0, the same dataset |
| `geology` | underground | LVĢMC | `https://geodata.lvgmc.lv/server/services/Public/KvartaraKarte/MapServer/WMSServer`, `0,1,2,3,4,5,6,7,8` (one layer per map sheet) | `Litoloģija`, `Sastāvs`, `Nodaļa` | CC0 1.0 ([dataset](https://data.gov.lv/dati/lv/dataset/kvartra-q-karte)) |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

- **Web Mercator:** GetCapabilities lists only EPSG:4326 and EPSG:3059 (read for the noise service), but every service here answers
  GetMap and GetFeatureInfo in EPSG:3857, with the picture in the right place. A strict reader of the capabilities will warn.
- **Layer numbers:** the WMS numbers run the other way round from the REST numbers. For noise the click names its source
  (`allSourcesInAgglomeration`, `Lden`). In the spring flood service, layer 2 (the Salaca river only) answered nothing in Riga, as it should.
- **Floods:** each service also has zones of once in 10 and once in 200 years. The map shows once in 100. Depths are sold, not open.
  Floods from ice jams have a service of their own (`Atvertie_dati/ledus_pludu_kartes_3_cikls`), not looked at.
- **Noise:** only the Riga agglomeration is mapped. The classes and colours come from the service's own legend. The sentence about
  health uses the World Health Organization's guideline for road traffic (53 dB Lden, 2018), written from general knowledge, not looked up again.
- **Geology:** colours in the map key were read from the picture and matched by clicking, so they can be a shade off. The glossary has
  the words met at nine spots in and around Riga; other words show in Latvian.
- The Latvian texts and the English glossary were written by an AI and not yet read by a native speaker or a geologist.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules, outdoors, underground | Land-use plans of all municipalities (TAPIS), protected nature, polluted sites, wells' protection zones: all CC0, with WMS | `https://geo-dpps.viss.gov.lv/api/DPPSPackage/client/...`, addresses on data.gov.lv (organisation `geoprodukti`) | **Best next step.** The national geoportal's server did not answer ("connection timeout") from the browser used, which was outside Europe. Not verified: try from Europe | 2026-12-27 |
| surface | Aerial photo | Mapping agency (LĢIA) | The newer photos (2010 to 2024) need an application and a login. The open server (`wms.lgia.gov.lv/open`) has photos up to 2008 | 2026-12-27 |
| surface | Aerial photo and terrain of the State Forests (LVM GEO) | `geoserver.lvmgeo.lv`, listed for OpenStreetMap editors | No licence for the service found on lvmgeo.lv. Not tested | 2026-12-27 |
| rules | Listed monuments | [data.gov.lv](https://data.gov.lv/dati/lv/dataset/valsts-aizsargajamo-nekustamo-piemineklu-saraksts), CC0 | A CSV list, no map service found | 2026-12-27 |
