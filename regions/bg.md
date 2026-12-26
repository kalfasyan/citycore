# Bulgaria: data sources and checks

Notes for `regions/bg.js`, shared by every city with `REGIONS = [bg]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-26 against the live server in a browser: the layer is in GetCapabilities (EPSG:3857 is offered), a map picture (GetMap in
EPSG:3857) was looked at, and a click (GetFeatureInfo) was read. CORS: yes for both, whose cards answered on the published
site on 2026-12-26 (`cities/sofia/DATA.md`, "Live check").

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `industry` | rules | Executive Environment Agency (ИАОС) | `https://inspire.eea.government.bg/geoserver/inspire/ows`, `inspire:PF.ProductionSiteIEDInstallations` | `text/plain`: `NAME` | "no constrains" (sic) under use constraints, in the publisher's [record](https://inspireportal.egov.bg/geonetwork/srv/api/records/d7a5a078-9468-4905-b8e6-95f2cdd7691e), dated 2026-10-14 |
| `groundwater` | underground | the same agency, for the Ministry of Environment and Water | same endpoint, `inspire:AM.WaterBodyForWFD.WFDGroundWaterBody` | `text/plain`: `NAME`, `INSPIREID`; up to several per spot | "No conditions apply to access and use", in the [record](https://inspireportal.egov.bg/geonetwork/srv/api/records/661CD920-97C2-4911-9FDF-3CA81D265775), dated 2026-10-14 |

- Neither names a licence such as CC BY: both are used on the strength of the publisher's own "no conditions".
- **Industrial sites, status:** the answer has a `STATUS` field that lists the district heating plant "Sofia power station" as "disused". That looks
  out of date and was not confirmed either way, so the card shows names only, and the text says closed sites are on the list.
- **Groundwater, format:** the JSON answer carries the outline (4,545 points for one body), so the pack asks for `text/plain`.
- **Groundwater, whole country:** the picture of all of Bulgaria draws well, so the start map offers it (`REGION.overview`).
- The Bulgarian texts were written by an AI and not yet read by a native speaker.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| surface | Buildings (with floors and dwellings) and land parcels | Cadastre agency (АГКК), `https://inspire.cadastre.bg/arcgis/services/Building/MapServer/WMSServer` and `.../Cadastral_Parcel/...` | Both draw and answer clicks, but the agency's [record for buildings](https://inspireportal.egov.bg/geonetwork/srv/api/records/602ad10f-cdd5-49cc-b919-50dc45825bb3) puts their use under its fees (Tariff № 14). The record for parcels was not found. **Needs a person**: ask АГКК | 2026-12-26 |
| surface | Aerial photo and terrain | Ministry of Agriculture, `http://inspire.mzh.government.bg:8080/geoserver/ows` | HTTP 403, `http://` only, and its record limits public access | 2026-12-26 |
| water | Flood hazard and risk, 2nd cycle (2022) | Ministry of Environment and Water, `https://isurn.moew.government.bg/arcgis/services/RiskHazardFloodMap/RiskHazardFloodMap_PU_100/MapServer/WMSServer` | "No conditions apply" in its [record](https://inspire-geoportal.ec.europa.eu/srv/api/records/cf3ffd20-3a69-4736-a151-6245814ffa3e), but HTTP 403 to the browser used. **First thing to try again**, from an ordinary computer | 2026-12-26 |
| water | Drinking water protection areas | the agency's server above, `inspire:AM.DrinkingWaterProtectionArea` | Works, but repeats every groundwater body, so nearly the whole map is coloured: it would mislead | 2026-12-26 |
| rules | Noise maps | national INSPIRE server, `https://inspire-services.egov.bg/geoserver/wms` | connection timed out | 2026-12-26 |
| rules, water, outdoors | EU copies: noise, floods, Natura 2000 | European Environment Agency, `noise.`, `water.` and `bio.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-26 |
| underground | Geological map 1:100 000 | Ministry of Energy, [record](https://inspire-geoportal.ec.europa.eu/srv/api/records/c3b441cc-3d49-4576-a596-6366ded9d1e0) | no map service in the record, and it says "Taxes apply" | 2026-12-26 |
| underground | Soil map | Pushkarov institute, [record](https://inspire-geoportal.ec.europa.eu/srv/api/records/1e7befc1-a2e0-482b-833c-8cb471fe67ee) | a shapefile to download, no map service | 2026-12-26 |
| outdoors | Protected areas | the agency's server above | not among its layers | 2026-12-26 |
