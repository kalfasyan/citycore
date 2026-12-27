# North Macedonia: data sources and checks

Notes for `regions/mk.js`, shared by every city with `REGIONS = [mk]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-27 against the live servers, in a browser running in the cloud: a map picture (GetMap in EPSG:3857) was looked at and a click
(GetFeatureInfo) was read. CORS could not be seen that way: it is recorded per city once the site is live ("Live check" in its `DATA.md`).

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `flood` | water | Copernicus Emergency Management Service, GloFAS | `https://ows.globalfloods.eu/glofas-ows/ows.py`, `FloodHazard100y` | none: "No feature selected" also at a coloured spot, so it draws only | [CEMS-FLOODS datasets licence](https://ecds.ecmwf.int/licences/cems-floods): reproduce, distribute and adapt, with the credit line in the source's note |
| `earthquake` | underground | EFEHR, Swiss Seismological Service (ETH Zurich) | `https://efehr-services.ethz.ch/cgi-bin/mapserv/eshm20-output/`, `hmap1846` | `text/plain`: `value_0`, in g | CC BY 4.0, in GetCapabilities and on [EFEHR's page](https://efehr.org/earthquake-hazard/data-access) |

- **Earthquake, which map:** the service has 2,006 maps named by number. That `hmap1846` is ESHM20 (model 81), PGA, a chance of 0.002103 a year (about once in
  475 years, so about 10% in 50 years) comes from the publisher's own API: `/hazard/api/v1/maps/reference?modelid=81&imt=PGA&poe=0.002103&timespan=1`.
  Its ground type is rock (`rock_vs30_800ms-1`). If the layer ever goes missing, ask that address for the new number.
- **Earthquake, click box:** the values are points about 0.1° apart, found only within 3 pixels of the click, so `radius` is 160 km
  (101 pixels wide). Two points can answer; the higher value is shown.
- **Flood:** GetCapabilities could not be read by the tools at hand (the layer name was confirmed by asking for its picture). The legend did not answer, so the colours are not
  explained. The publisher's page on the data ([JRC](https://data.jrc.ec.europa.eu/dataset/da4d7f64-a5c3-403f-bd2b-11a97176031e)) was closed until 3 January 2027.
- **Earthquake, whole country:** the picture of all of North Macedonia draws well, so the start map offers it (`REGION.overview`).
- The Macedonian texts were written by an AI and not yet read by a native speaker.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| underground | Geological map 1:500 000 | Geological Survey, `http://gis.geol.gov.mk:8080/geoserver/GSRM_EN_Geological_Formation/ows` (address from [OneGeology's record](https://hosted-metadata.bgs.ac.uk/geonetwork/srv/api/records/c469d9c0fcf0d629f4625a5be0a4e714ab5c4c41)) | HTTP 403 to the browser used, and `http://` only | 2026-12-27 |
| underground | Hydrogeological map of Europe 1:1 500 000 | BGR, `https://services.bgr.de/wms/grundwasser/ihme1500/` | Draws and answers, but its access constraints say the right to make it publicly available is not passed on | 2026-12-27 |
| rules, surface | Cadastre, orthophoto, spatial plans | Agency for Real Estate Cadastre and the national geoportal (web search) | no address of an open map service and no open licence found; the national open data portal lists nothing for "wms" | 2026-12-27 |
