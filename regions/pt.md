# Portugal: data sources and checks

Notes for `regions/pt.js`, shared by every city with `REGIONS = [pt]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser, at points in Lisbon: the layer is in GetCapabilities, a map picture
(GetMap in EPSG:3857) was looked at and, where the layer answers clicks, a click (GetFeatureInfo) was read.
CORS: yes for `landuse` and `flood`, whose cards answered on the published site on 2026-12-26 (`cities/lisbon/DATA.md`, "Live check");
`aerial` is only drawn, so it does not need it.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `aerial` | surface | DGT | `https://geo.dgterritorio.gov.pt/wms/ortos2025`, `Ortos2025-RGB` | not asked | CC BY 4.0 ([record](https://snig.dgterritorio.gov.pt/rndg/srv/api/records/96d83932-f957-40d6-a2ea-3a25751c4b2d)); credit "Fonte: Direção-Geral do Território (DGT)" |
| `landuse` | surface | DGT | `https://geo2.dgterritorio.gov.pt/geoserver/COS-S2/wms`, `cos2025v1-s2` | `text/plain`: `cos25v1_n4_l` (class name; `_n1_l` to `_n3_l` are its parents) | CC BY 4.0 ([dados.gov.pt](https://dados.gov.pt/en/datasets/carta-de-uso-e-ocupacao-do-solo-cos-serie-2-2018v4-2025v1)); same credit |
| `flood` | water | APA | `https://sniambgeoogc.apambiente.pt/getogc/services/SNIAmb/Diretiva200760CE_2c/MapServer/WMSServer`, `6` ("Profundidade (m)") | `text/html`: `pretorno` (T0020, T0100, T1000), `Profundidade` (m, decimal comma) | no named licence; the record says "Acesso público sem restrições" and "Sem restrições" ([dados.gov.pt](https://dados.gov.pt/en/datasets/carta-de-zonas-inundaveis-portugal-continental-profundidade-da-inundacao-1)), and that it is a High-Value Dataset under Regulation (EU) 2023/138 |

- **Floods, licence:** dados.gov.pt lists the licence as "not specified". The layer is used on the strength of the agency's own
  "no restrictions" on access and use. **Worth asking** APA for a named licence.
- **Floods, projection:** GetCapabilities lists only CRS:84 and EPSG:4326. The server draws EPSG:3857 all the same: the pictures were
  compared with the ones in EPSG:4326 and with the river.
- **Floods, scale:** blank with the whole country in view, draws at zoom 12 and closer. The sibling layers state a
  MinScaleDenominator of 4 724.7, so past zoom 16 the last tiles are enlarged. Clicks answer closer than that too (30 m box).
- **Floods, speed:** the server is slow and drops pictures when many are asked for at once. On the published site, 2026-12-26, a page
  opened at a spot stayed without flood colours for two and a half minutes, then drew them within 30 seconds of zooming out and in. A click
  timed out on 2 of 5 page loads. The map key says so, because a blank map could be read as "no flood".
- **Floods, `text/plain`** gives HTTP 400, so the pack asks for `text/html`. One layer holds the three scenarios, drawn over each other.
- **Floods, coverage:** only the stretches of the EU Floods Directive, 2nd cycle, river bed included. The texts say that no colour does
  not mean no risk: keep it that way. Colours in the map key were read off a picture of the legend and can be a shade off.
- **Land use, speed:** one picture of the whole country took more than 50 seconds, so the layer starts at zoom 11 and is not
  offered on the start map (`REGION.overview` is left out for this reason).
- **Land use, classes:** names from the [COS specification](https://geo2.dgterritorio.gov.pt/cos/ET/COS-Serie2-EspecificacoesTecnicas.pdf).
  Orchards, olive groves and mixed farm and forest classes are not translated yet and show in Portuguese.
- **Aerial photo:** a WMS only. DGT's OGC API has a map endpoint for it, but no `{z}/{x}/{y}` tiles, so it cannot be a base map.
- The English glossary and the Portuguese texts were written by an AI and not yet read by a native speaker.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules | Protected monuments and their protection zones (SRUP Imóveis Classificados) | `https://servicos.dgterritorio.pt/SDISNITWMSSRUP_IC_PT1/WMService.aspx`, CC BY 4.0 ([record](https://dados.gov.pt/en/datasets/srup-imoveis-classificados)) | **First thing to try again.** Not verified: no answer within 50 s, twice. dados.gov.pt's own check of it timed out as well | 2026-12-25 |
| rules | Land use rules per municipality (CRUS) | `https://servicos.dgterritorio.pt/SDISNITWMSCRUS_<DICOFRE>_1/WMService.aspx`, CC BY 4.0 (e.g. [Lisbon](https://dados.gov.pt/en/datasets/carta-do-regime-de-uso-do-solo-lisboa)) | same server, no answer either | 2026-12-25 |
| rules | Protected monuments, from the heritage agency | `https://geo.patrimoniocultural.gov.pt/arcgis/services/PatrimonioClassificadoEmViasClassificacao/Atlas_Patrimonio_Servicos/MapServer/WMSServer` | Works and answers clicks, but no licence was found. **Needs a person**: ask Património Cultural, I.P. | 2026-12-25 |
| underground | Geological map, 1:50 000 and 1:500 000 | LNEG, `https://inspire.lneg.pt/arcgis/services/CartografiaGeologica/CGP50k/MapServer/WMSServer` and `https://sig.lneg.pt/server/services/CGP500k/MapServer/WMSServer` | Not verified: neither server could be reached from the browser used. **Try again from elsewhere** | 2026-12-25 |
| outdoors | Protected areas (SRUP Áreas Protegidas) | `https://servicos.dgterritorio.pt/SDISNITWMSSRUP_AP_PT1/WMService.aspx`, CC BY 4.0 | same server as the monuments; not opened | 2026-12-25 |
| water | Flood maps, INSPIRE edition | `https://inspire.apambiente.pt/getogc/services/INSPIRE/NZ_Diretiva200760CE_ptcont_100/MapServer/WMSServer` | error on every request; the agency's own service above has the newer 2nd cycle | 2026-12-25 |
| surface | Satellite mosaic 2023 (OrtoSat, 30 cm) | DGT | has an Airbus end-user licence of its own, not CC BY | 2026-12-25 |
