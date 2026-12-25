# Sweden: data sources and checks

Notes for `regions/se.js`, shared by every city with `REGIONS = [se]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser, at points in Stockholm: a map picture (GetMap in EPSG:3857) was
looked at and a click (GetFeatureInfo) read for each layer. **CORS was not checked** (the browser
could open the services, but not from the site's own address). If a service sends no CORS header, its layer still draws and its
card links to `LOOKUP`.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `monuments` | rules | Riksantikvarieämbetet (RAÄ) | `https://pub.raa.se/visning/bebyggelse_kulturhistoriskt_inventerad_v1/wms`, `byggnadsminne,statligt_byggnadsminne,kyrkligt_kulturminne`, draws from 1:300 000 | `text/plain`: `namn`, `skyddstyp_namn`, `bebyggelsenummer` | see below |
| `remains` | rules | RAÄ | `https://pub.raa.se/visning/lamningar_v1/wms`, `lamningar_v1:fornlamning`, blank at about 1:325 000, draws at zoom 12 | `text/plain`: `lamningstyp`, `antikvarisk_bedomning`, `raa_nummer` | public domain, credit asked ([product description](https://pub.raa.se/nedladdning/dokumentation/Fornl%c3%a4mningar_och_%c3%b6vriga_kulturhistoriska_l%c3%a4mningar_pb_v1.0.pdf)) |
| `flood100` | water | Myndigheten för civilt försvar (MCF, formerly MSB) | `https://inspire.msb.se/oversvamning/ows`, `NZ_Oversvamning_100` | `text/plain`: `likelihoodofoccurence` (100 years), `typeofhazard` (flood) | see below |
| `floodmax` | water | MCF | same endpoint, `NZ_Oversvamning_BHF` | `text/plain`: `likelihoodofoccurence` (> 10 000 years), `typeofhazard` | see below |
| `waterprotection` | water | Naturvårdsverket | `https://geodata.naturvardsverket.se/naturvardsregistret/wms`, `Vattenskyddsomrade` | `application/geo+json`: `NAMN`, `BESLUTSSTATUS`, `IKRAFTTRADANDEDATUM_FORESKRIFT` | CC0, credit asked ([description of the open data](https://geodata.naturvardsverket.se/nedladdning/naturvardsregistret/Naturvardsregistret_beskrivning_av_oppna_data.pdf), 1.5) |
| `reserves` | outdoors | Naturvårdsverket | same endpoint, `Naturreservat,Kulturreservat` (the first holds the municipal reserves too) | `application/geo+json`: `NAMN`, `SKYDDSTYP`, `URSPR_BESLUTSDATUM`, `FORVALTARE` | same |
| `soil` | underground | Sveriges geologiska undersökning (SGU) | `https://maps3.sgu.se/geoserver/jord/ows`, `jord:SE.GOV.SGU.JORD.GRUNDLAGER.25K`, blank at zoom 12, draws at zoom 13 | `text/plain`: `Jordart` | CC0 ([licence terms](https://www.sgu.se/en/products/geological-data/about-sgus-geological-data/license-terms-for-sgus-geological-data/)) |
| `bedrock` | underground | SGU | `https://maps3.sgu.se/geoserver/berg/ows`, `SE.GOV.SGU.BERG.GEOLOGISK_ENHET.YTA.50K`, draws from 1:510 000 | `text/plain`: `bergart_tx`, `geo_enh_tx` | same |

- **MCF licence: for the keeper to confirm.** The agency's INSPIRE record calls the service open data and says "inga tillämpliga
  villkor" (no applicable conditions) for access and for use. The service's own GetCapabilities says Fees "In accordance with license
  agreement" and AccessConstraints "Basic Authentication", yet it answers without a login. The record was read as an extract in
  search results; the INSPIRE geoportal itself did not open that day. If in doubt, leave out `flood100` and `floodmax`.
- **RAÄ, `monuments`:** the public domain statement was read in the product description of the older data set of protected buildings
  ([Byggnadsminnen, skyddsområden](https://pub.raa.se/nedladdning/dokumentation/Byggnadsminnen_skyddsomr%c3%a5den_pb_v1.0.pdf)) and RAÄ
  puts the text of its buildings register under CC0 ([About BeBR](https://www.raa.se/?p=61824)). The WMS says Fees and AccessConstraints: none.
- **Floods, coverage:** only the main channel of the lakes and rivers MCF has studied. No sea, no cloudbursts. The texts say that no
  colour does not mean no risk: keep it that way.
- **Why `text/plain`:** the JSON of RAÄ, SGU and MCF carries the whole outline of the shape (one flood zone has about 100,000 points).
- SGU's published address, `https://resource.sgu.se/service/wms/130/jordarter-25-100-tusen` (and `berggrund-50-250-tusen`), only hands
  out GetCapabilities; that names `maps3.sgu.se` for maps and clicks, so the pack uses it.
- Colours in the map keys were read from screenshots, so they can be a shade off. The Swedish texts and the English glossary were
  written by an AI and not yet read by a native speaker or a geologist.

**On the start map** (`REGION.overview`): `reserves` was looked at in a browser with all of Sweden in one picture, 2026-12-25. The others
were not tried at that size, or only draw closer in.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| surface | Aerial photos, terrain, topographic map | Lantmäteriet (`api.lantmateriet.se`, `maps.lantmateriet.se`) | The open products are CC0 but every service needs an account and a key | 2026-12-25 |
| surface | National land cover (NMD 2023) | Naturvårdsverket's product description | CC0; it promises a WMS without giving the address. **Worth finding** in geodatakatalogen.naturvardsverket.se | 2026-12-25 |
| surface | Tree heights and slope from laser data | Skogsstyrelsen, `geodata.skogsstyrelsen.se/arcgis/services/Publikt/Tradhojd_3_2/ImageServer/WMSServer` | Not verified: the server did not answer, and no licence was found on the page read. Try again | 2026-12-25 |
