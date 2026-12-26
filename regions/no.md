# Norway: data sources and checks

Notes for `regions/no.js`, shared by every city with `REGIONS = [no]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser, at points in Oslo (`flood200`: at Lillestrøm). For each layer a map picture
(GetMap in EPSG:3857) was looked at and a click (GetFeatureInfo) read, except `surge2100`, whose click was read on the live site, 2026-12-26.
**CORS: yes** for every service, checked 2026-12-26 on the live site (https://citycore.dev/oslo/): all cards were filled. `flood200` was not
asked there, but is on the same server as `flood2100`. NLOD is the Norwegian Licence for Open Government Data.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `noise` | rules | Statens vegvesen | `https://www.vegvesen.no/kart/ogc/norstoy_1_0/ows`, `Strategiskstoykart_lden`, draws from 1:40 000 | `text/plain`: `STØYINTERVALL` (55, 60, 65, 70, 75) | NLOD ([service record](https://geonorge.no/geonetworktest/srv/api/records/4bbae38e-4718-481d-9827-237cd5e115c8)) |
| `heritage` | rules | Riksantikvaren | `https://kart.ra.no/wms/kulturminner2`, `Lokaliteter,Lokalitetsikoner`: outlines from 1:25 000, icons from 1:450 000 | `text/plain`: `navn`, `vernetype`, `lokalitetsart`, `vernedato` | NLOD ([Riksantikvaren's own API page](https://api.ra.no/LokaliteterEnkeltminnerOgSikringssoner/collections/lokaliteter)) |
| `quickclay` | underground | NVE | `https://kart.nve.no/enterprise/services/SkredKvikkleire2/MapServer/WMSServer`, `KvikkleireFaregrad`, draws from 1:151 000 | `application/geo+json`: `skrdOmrNvn`, `faregrad`, `konsekvens`, `risiko`, `soneStatus` | NLOD (the service's AccessConstraints) |
| `surge` | water | Kartverket | `https://wms.geonorge.no/skwms1/wms.stormflo_havniva`, `stormflo200ar_klimaarna`, draws from 1:80 000 | `text/plain`: `vannstandovernn2000` | CC BY 4.0 ([data.norge.no](https://data.norge.no/nb/data-services/f214f9f7-3f97-33b6-bc79-2393ecb9f2cc/stormflo-og-havniva-wms)) |
| `surge2100` | water | Kartverket | same endpoint, `stormflo200ar_klimaar2100` | `text/plain`: `vannstandovernn2000` | same |
| `flood200` | water | NVE | `https://kart.nve.no/enterprise/services/Flomsoner2/MapServer/WMSServer`, `Flomsone_200arsflom`, draws from 1:151 000 | read as `text/plain`: `gjentaksinterval` = 200; the pack asks `application/geo+json`, which `flood2100` answered | NLOD (the service's AccessConstraints and the product sheet) |
| `flood2100` | water | NVE | same endpoint, `Flomsone_200arsflom_klima` | `application/geo+json`: `gjentaksinterval` = 2100 (the year, not a return period) | same |
| `reserves` | outdoors | Miljødirektoratet | `https://kart.miljodirektoratet.no/arcgis/services/vern/mapserver/WMSServer`, `naturvern_klasser_omrade` | `application/geo+json`: `offisielt navn`, `verneform`, `vernedato`, `verneplan` | NLOD (the service's AccessConstraints) |
| `soil` | underground | NGU | `https://geo.ngu.no/mapserver/LosmasserWMS3`, `Losmasser_lokal_losmassetyper`: drew at 16.7 m per pixel, blank at 38 | `text/plain`: `løsmassetypeNavn` | NLOD ([product sheet](https://dokument.geonorge.no/produktark/løsmasser/juli%202023/produktark-losmasser-ngu.pdf)) |
| `bedrock` | underground | NGU | `https://geo.ngu.no/mapserver/BerggrunnWMS3`, `Berggrunn_lokal_hovedbergarter`, drew at 63 m per pixel | `text/plain`: `hovedbergart_tekst` and more | NLOD ([INSPIRE record](https://inspire-geoportal.ec.europa.eu/srv/api/records/51243d4e-e86e-474b-baf8-b7ccfb59fe8e)) |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

Base map `topo`: `https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png`, CC BY 4.0
([record](https://geonorge.no/geonetworktest/srv/api/records/8f381180-1a47-4453-bee7-9a3d64843efa)). One tile over Oslo (zoom 13) was looked at;
the deepest zoom (18) was not.

- **NGU:** the service's AccessConstraints says "Copyright The Geological Survey of Norway", Fees "no conditions apply"; the records and the
  product sheet name NLOD, which is what the pack states.
- **Noise:** the answer says it was calculated for 2021 with CNOSSOS, for roads with more than 8 200 vehicles a day and, in the large urban
  areas, municipal roads with more than 500. The publisher asks not to use it to judge a single building; the layer's text says so.
- **Storm surge height:** the unit is not in the answer. 190 in Oslo is read as centimetres above NN2000. For the keeper to confirm.
- **Floods and quick clay:** only studied places. The texts say that no colour does not mean no risk: keep it that way.
- **Old addresses:** NVE's `nve.geodataonline.no` and `gis3.nve.no` and Kartverket's `wms.stormflo` have been replaced by the ones above.
- Colours in the map keys were read from pictures of the legends, so they can be a shade off. The Norwegian texts and the English glossary
  were written by an AI and not yet read by a native speaker or a geologist.

**On the start map** (`REGION.overview`): `reserves` was looked at with all of mainland Norway in one picture, 2026-12-25. The other layers
only draw closer in.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules | Zoning plans | `wms.geonorge.no` (`wms.kommuneplaner`, and a national zoning plans WMS), INSPIRE record c09665da-f82b-4414-b2c2-daf5a54957d3 | The record says both "no conditions apply" and "free access for Norge digitalt parties", and that the copies may be out of date. **Worth another look**: read the licence, then test it | 2026-12-25 |
| surface | Aerial photos, terrain | not searched | Time. Try Kartverket's height services (hoydedata.no) for terrain and for `ROUTE_HEIGHTS` | 2026-12-25 |
