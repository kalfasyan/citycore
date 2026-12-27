# Finland: data sources and checks

Notes for `regions/fi.js`, shared by every city with `REGIONS = [fi]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-27 against the live servers in a browser, at points in Helsinki: the layer is in GetCapabilities (EPSG:3857 is offered by
each service), a map picture (GetMap in EPSG:3857) was looked at, and a click (GetFeatureInfo) was read. **CORS was not checked then**: the
browser opened the services directly, not from the site's own address. If a service sends no CORS header, its layer still draws and
its card links to `LOOKUP`.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `builtheritage` | rules | Museovirasto | `https://geoserver.museovirasto.fi/geoserver/rajapinta_suojellut/wms`, `rky_alue` | `text/plain`: `kohdenimi` | CC BY 4.0 ([publisher's page](https://www.museovirasto.fi/en/services-and-guidelines/data-systems/kulttuuriympaeristoen-tietojaerjestelmae/kulttuuriympaeristoen-paikkatietoaineistot)) |
| `monuments` | rules | Museovirasto | same endpoint, `suojellut_rakennukset_alue,suojellut_rakennukset_piste` | `text/plain`: `kohdenimi`, `rakennusnimi`, `suojelun_tila` | same |
| `remains` | rules | Museovirasto | same endpoint, `muinaisjaannos_alue,muinaisjaannos_piste` | `text/plain`: `kohdenimi`, `tyyppi`, `alatyyppi`, `ajoitus` | same |
| `floodsea` | water | Syke | `https://paikkatiedot.ymparisto.fi/geoserver/inspire_nz/wms`, `NZ.Tulvavaaravyohykkeet_Meritulva_1_100a`, draws from 1:1 000 to 1:300 000 | `text/plain`: `syvsuojluokka` (depth class) | CC BY 4.0 ([Syke's licence page](https://www.syke.fi/en/environmental-data/use-license-and-responsibilities), and the [record](https://avoindata.suomi.fi/data/en_GB/dataset/syke-luonnonriskialueet-wms)) |
| `floodriver` | water | Syke | same endpoint, `NZ.Tulvavaaravyohykkeet_Vesistotulva_1_100a`, same scales | `text/plain`: `syvsuojluokka`, `nimi` | same |
| `groundwater` | water | Syke | `https://paikkatiedot.ymparisto.fi/geoserver/inspire_ge/wms`, `GE.Groundwaterbody`, draws and answers from 1:2 000 outwards, so the click box is 40 m each way | `text/plain`: `nimi`, `alueluokka_selite`, `subtype`, `tilakemia`, `tilamaara` | CC BY 4.0 (Syke's licence page) |
| `reserves` | outdoors | Syke | `https://paikkatiedot.ymparisto.fi/geoserver/inspire_ps/wms`, `PS.ProtectedSitesYksityistenMaillaOlevaLuonnonsuojelualue,PS.ProtectedSitesValtionOmistamaLuonnonsuojelualue` | `text/plain`: `nimi`, `tyyppinimi`, `paatpvm`. State reserves were clicked in Nuuksio ("Nuuksion kansallispuisto") | same |
| `soil` | underground | GTK | `https://gtkdata.gtk.fi/arcgis/services/Rajapinnat/GTK_Maapera_WMS/MapServer/WMSServer`, `maapera_20k_pohjamaalajit` | `application/geo+json`, no outline: `POHJAMAALAJI` | CC BY 4.0 ([GTK open licence](https://www.gtk.fi/en/open-licence/)), "Open licence" in the [price list of 2026-05-27](https://www.gtk.fi/app/uploads/2026/05/gtk_paikkatietoaineistot_hinnasto_price_list_for_digital_data_products_2026_05_27.pdf) |
| `acidsoil` | underground | GTK | same endpoint, `happamat_sulfaattimaat_250k_alueet` | `application/geo+json`: `ESIINTYMISEN_TODENNAKOISYYS` | same |
| `bedrock` | underground | GTK | `https://gtkdata.gtk.fi/arcgis/services/Rajapinnat/GTK_Kalliopera_WMS/MapServer/WMSServer`, `kalliopera_1m_kivilajiseurueet` | `application/geo+json`: `ROCK_NAME_`, `EPOCH_`, `SUITE_`, in English | same |

- **Not every GTK map is open.** The scale-free bedrock map (`Litologiset_yksiköt26405` and its neighbours) is far more detailed, but the price
  list puts it under GTK's **Basic licence**, so the pack uses the 1:1 000 000 map. The group titled "Suomen kallioperä 1:200 000"
  (open licence) held only two tectonic layers in GetCapabilities that day.
- **Scales:** past the last zoom a Syke layer draws, its tiles are enlarged (`maxNativeZoom`).
- **Whole country:** the picture of all of Finland was looked at for `bedrock` (good, offered on the start map) and `reserves` (thousands of
  dots, left out).
- `GLOSSARY`: the values seen in answers and in the publishers' legends, and a few common ones that were not seen in an answer. A value that is not in
  it shows in Finnish.
- The Finnish and Swedish texts were written by an AI and not yet read by a native speaker.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules | Noise maps under the EU directive | Syke, `https://paikkatiedot.ymparisto.fi/geoserver/inspire_hh/wms`, `HH.EU_meluselvitys_kadut_ja_tiet_Lden` | Draws outlines in one blue, without levels, and a click between the lines finds nothing. A city's own noise map is better | 2026-12-27 |
| surface | Aerial photos, terrain, buildings | Maanmittauslaitos (National Land Survey) | Its map image services are open data but its page sends users to "become a user"; this map uses no keys. Not looked into further | 2026-12-27 |
