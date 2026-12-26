# Croatia: data sources and checks

Notes for `regions/hr.js`, shared by every city with `REGIONS = [hr]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-26 against the live server in a browser, at points in Zagreb: GetCapabilities read, a map picture (GetMap in
EPSG:3857) looked at, a click (GetFeatureInfo) read. CORS: no (2026-12-26, from
https://citycore.dev): the layer draws, but its card can only link to the register. See the live check in `cities/zagreb/DATA.md`.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer (`text/plain`) | Licence |
|---|---|---|---|---|---|
| `heritage` | rules | Ministry of Culture and Media | `https://geoportal.kulturnadobra.hr/servisi/grafika/ProtectedSites/wms`, `PS.ProtectedSite`, lists EPSG:3857 | `naziv`, `vrsta`, `klasifikacija`, `datacija`, `status_zastite`, `registarski_broj`: "Povijesna urbana cjelina grad Zagreb", Z-1525 | "nema uvjeta za pristup i korištenje" (no conditions for access and use), [NIPP record](https://geoportal.nipp.hr/geonetwork/srv/hrv/catalog.search#/metadata/23f75624-030f-4159-a9e7-e53f29f4d748) |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

- **"No conditions".** Croatia's national catalogue of spatial data (NIPP) gives each service its terms. "Nema uvjeta za pristup i
  korištenje" is the INSPIRE wording for no conditions on access or use. It is not a named licence; the pack credits the publisher anyway.
- The same service also has `PS.ProtectedSitesArchaeological`, `PS.ProtectedSitesCultural` and a landscape layer: parts of `PS.ProtectedSite`.
- The answer's long text (`opis`) is left out of the card. Of the glossary, "preventivno zaštićeno dobro" was not seen in an answer.
- The Croatian texts and the English glossary were written by an AI and not yet read by a native speaker.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| water | Flood hazard maps, three likelihoods | Hrvatske vode, `https://servisi.voda.hr/poplave_opasnosti/wms`, `hr.fd.opasnost-od-poplave-srednja-vjerojatnost` and two more | **Needs a person.** The service works, but no licence is stated: the NIPP register (sources 169 and 935) says available on request without charge, not suited to other purposes, use at your own risk. Ask Hrvatske vode. The layers do not answer clicks and draw from 1:20 000 outwards | 2026-12-26 |
| underground | Geological map 1:300 000 | Croatian Geological Survey, `https://transformiraj.nipp.hr/ows/services/org.2.abf7ddc6-7578-4070-a9db-c291a42e55c6_wms` | **Needs a person.** Its [NIPP record](https://geoportal.nipp.hr/geonetwork/srv/api/records/b1b899f8-54dc-4382-b818-5cec03843ccf/formatters/xml) says "conditions to access and use unknown". Ask the survey (HGI). Not tested further | 2026-12-26 |
| outdoors | Protected areas and Natura 2000 | Ministry of Environmental Protection, `https://services.bioportal.hr/wms` ("no conditions" in the NIPP register, source 1657) | The server's security system refused the browser ("Request Rejected") | 2026-12-26 |
| rules | National noise maps | same ministry, `https://servisi.azo.hr/zdravlje/wms` | The same refusal | 2026-12-26 |
| surface | Aerial photos 2022, western half of the country | State Geodetic Administration (DGU), `https://geoportal.dgu.hr/services/inspire/orthophoto_2022/wms`, `OI.OrthoimageCoverage`, Croatian open licence (otvorena dozvola) | Works, but the version for anonymous users has a large "GEOPORTAL" watermark on every picture, so on every map tile. The clean version needs a login | 2026-12-26 |

## Not on the start map yet

`REGION.overview` is not set: the layer was not looked at with all of Croatia in one picture.
