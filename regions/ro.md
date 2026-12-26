# Romania: data sources and checks

Notes for `regions/ro.js`, shared by every city with `REGIONS = [ro]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-26 against the live servers in a browser, over Bucharest: the layer is in GetCapabilities, a map picture (GetMap in
EPSG:3857) was looked at and a click (GetFeatureInfo) was read. CORS: yes for both, their cards
answered on the published site on 2026-12-26 (`cities/bucharest/DATA.md`, "Live check").

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `protectednature` | outdoors | Ministry of Environment, Waters and Forests | `https://inspire.mmap.ro/server/services/INSPIRE/PS_view/MapServer/WMSServer`, `11` ("Protected Sites - Nature Conservation [Surface]") | `application/geo+json`: `siteName`, `designation`, `legalFoundationDocument` | no named licence; the INSPIRE edition of the same service says Fees "no conditions apply", AccessConstraints "None" ([capabilities](https://inspire.mmap.ro/server/rest/services/INSPIRE/PS_view/MapServer/exts/InspireView/service?VERSION=1.3.0&SERVICE=WMS&REQUEST=GetCapabilities)) |
| `roadnoise` | rules | CNAIR, CESTRIN | `https://gis.cestrin.ro/inspire/services/AM_Noise_View_LZSN/MapServer/WMSServer`, `1` ("Noise Restriction Zone [Surface]") | `application/geo+json`: `NoiseMeasure` (dB), several per click | no named licence; the INSPIRE record says use constraints "no conditions apply" ([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/%7B959FACD9-2626-448C-B982-D1B6A05475C5%7D)) |

- **Projection:** GetCapabilities of both lists only CRS:84, EPSG:4326 and EPSG:4258. The servers draw EPSG:3857 all the same: the pictures
  were compared with the ring road and with the outline of Văcărești.
- **Licence wording:** both rest on "no conditions apply". The noise record also has the standard INSPIRE line "public access limited
  according to Article 13(1)(a)", although the service is open to everyone. **Worth asking** CESTRIN for a named licence.
- **Protected nature, two editions:** the INSPIRE address (`.../exts/InspireView/service`, layer `PS.ProtectedSite`) lists EPSG:3857 but draws
  everything grey and a click gives no name, so the pack uses the plain WMS address of the same service.
- **Noise, stacked bands:** the areas lie on top of each other, so one click answers 55, 60, 65 and so on. The card shows the highest. In
  the service's legend a value is the top of its band ("70 - 75" is 75). The app asks for five answers and the lowest comes first, so
  a spot above 75 dB reads 75: the card says that 75 can mean more. For the same reason the map's colours add up and do not match the legend's,
  so the map key describes them in words.
- **Noise, meaning:** LZSN is the Romanian for Lden (day, evening, night). The areas carry the version date 2020-01-08; the year of the
  traffic behind them was not found.
- The English glossary and the Romanian texts were written by an AI and not yet read by a native speaker.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| water | Flood hazard and risk maps, 2nd cycle | [harticiclul2.inundatii.ro](https://harticiclul2.inundatii.ro) (Apele Române) | opens and covers the country, but its [terms](https://harticiclul2.inundatii.ro/terms) forbid copying. **Needs a person**: ask for an open licence | 2026-12-26 |
| water | Flood zones, INSPIRE edition | `https://portal-gis.rowater.ro/inspire/rest/services/INSPIRE/NZ_View/MapServer/exts/InspireView/service`, "no conditions apply" ([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/%7BE4DF63CC-854E-4E64-B869-69687C24D51D%7D)) | HTTP 404, the whole INSPIRE folder too. **First thing to try again** | 2026-12-26 |
| surface | Aerial photo 1:5000 and other INSPIRE themes | ANCPI, `https://geoportal.ancpi.ro/inspireview/rest/services/OI/OI_View/MapServer/exts/InspireView/service` | the server blocked the browser used ("Your request was blocked"); licence not read | 2026-12-26 |
| surface | Aerial photo | APIA, `https://inspire.apia.org.ro/network/rest/services/INSPIRE/OI_View/MapServer` | not opened: its [record](https://inspire-geoportal.ec.europa.eu/srv/api/records/1603273940777r532906846262465) calls the data the agency's property | 2026-12-26 |
| underground | Geological map 1:1 000 000 | IGR, `https://inspire.igr.ro/geoserver/geolro1M/wms` | the server could not be reached | 2026-12-26 |
| rules | Main roads as sources of noise | `https://geonoise.mmap.ro/ows/services/org.3.006ca820-42dd-414c-8e14-75d0c9f74376_wms` | only the road lines, no noise levels | 2026-12-26 |
| rules | Listed monuments (LMI) | web search | no open map service found | 2026-12-26 |
| rules | Noise in cities, European copy | EEA, `image.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-26 |
