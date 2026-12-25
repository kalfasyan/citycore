# The Netherlands: data sources and checks

Notes for `regions/nl.js`, shared by every city with `REGIONS = [nl]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser, at points in and around Amsterdam: for each layer a map
picture (GetMap in EPSG:3857) was looked at and a click (GetFeatureInfo) read, except where a note says otherwise.
**CORS was not checked** then (the browser could open the services, but not from the site's own address); the city's
`DATA.md` says what the live site showed later.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `noise` | rules | RIVM | `https://data.rivm.nl/geo/alo/wms`, `rivm_20250101_Geluid_lden_wegverkeer_2022` | `application/json`: `GRAY_INDEX` (dB) | public domain mark ([data.overheid.nl](https://data.overheid.nl/en/dataset/5589-geluid-in-nederland-van-wegverkeer--lden-)) |
| `railnoise` | rules | RIVM | same endpoint, `rivm_20250101_Geluid_lden_treinverkeer_2023` | same | public domain ([data.overheid.nl](https://data.overheid.nl/dataset/31728-geluid-in-nederland-van-treinverkeer--lden-)) |
| `heritage` | rules | Rijksdienst voor het Cultureel Erfgoed | `https://service.pdok.nl/rce/beschermde-gebieden-cultuurhistorie/wms/v1_0`, `PS.ProtectedSite` | `namespace`, `text`, `legalfoundationdate`, `ciCitation` | CC BY 4.0 (service's AccessConstraints) |
| `flood100` | water | provinces (IPO) | `https://ldo-geoserver.lizard.net/geoserver/ows`, `ror3:t100_maximale_waterdiepte` | `text/plain`: `ror` (class 1 to 6), `legenda` | CC0 ([data.overheid.nl](https://data.overheid.nl/dataset/13224-overstromingsrisicokaarten)) |
| `flood1000` | water | provinces (IPO) | same endpoint, `ror3:t1000_maximale_waterdiepte` | same | same |
| `flood10000` | water | provinces (IPO) | same endpoint, `ror3:t10000_maximale_waterdiepte` | same | same |
| `buildingyear` | surface | Kadaster | `https://service.pdok.nl/kadaster/bag/wms/v2_0`, `pand`, draws from 1:8 000 (zoom 17) | `text/plain`: `bouwjaar`, `gebruiksdoel`, `status`, `aantal_verblijfsobjecten` | CC0 (service's AccessConstraints) |
| `dtm` | surface | Rijkswaterstaat (AHN) | `https://service.pdok.nl/rws/ahn/wms/v1_0`, `dtm_05m` | `application/json`: `value_list` (m, NAP); over water no feature | CC0 (service's AccessConstraints) |
| `geology` | underground | TNO Geological Survey | `https://www.gdngeoservices.nl/inspire/geoserver/geomap_as_is/ows`, `GKNederlandGeolVlak` | `text/plain`: `OMSCHRIJVI`, `OUDERDOM` | CC0 (service's AccessConstraints and [data.overheid.nl](https://data.overheid.nl/en/dataset/74999-oppervlaktegeologie--geologische-kaart-as-is)) |
| `soil` | underground | Wageningen, TNO (BRO) | `https://service.pdok.nl/tno/bro-bodemkaart/wms/v1_0`, `soilarea` | `text/plain`: `first_soilname`, `soilcode`; nothing in built-up areas | CC0 (service's AccessConstraints) |
| `natura2000` | outdoors | Ministry of Agriculture, Nature and Food Quality | `https://service.pdok.nl/rvo/natura2000/wms/v1_0`, `natura2000` | `text/plain`: `naamN2K`, `beschermin`, `status` | public domain mark (service's AccessConstraints) |
| `ortho` (base map) | - | Beeldmateriaal Nederland | `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg`, zoom 0 to 21 | - | CC BY 4.0 ([data.overheid.nl](https://data.overheid.nl/dataset/77581-luchtfoto-beeldmateriaal-2026-5cm---8cm-rgb-open-data)) |

- **Floods, which edition:** the service holds several. `ror:hazardarea_t*` is the 2019 edition; `ror3:*` is the third,
  and the only one with classes of depth, so the pack uses it. risicokaart.nl announced new maps on 18 December 2025. That `ror3`
  is that edition follows from its name, not from a page that says so: **worth confirming**.
- **Floods, chances:** the titles call `t100` "middelgrote kans", `t1000` "kleine kans" and `t10000` "zeer kleine kans".
  The province of Zuid-Holland gives 1:100 and 1:1,000 a year for the first two; no source with a number was read for the last, so its
  text gives none. `t10` (high chance) was not looked at.
- **Floods, what is missing:** the maps for the Floods Directive leave out floods from rain and sewers
  ([handbook](https://iplo.nl/publish/pages/184961/handboek_overstromingsrisicos_op_de_kaart.pdf)). The texts say that no colour does not mean no risk: keep it that way.
- **Floods, speed:** one picture of 42 by 30 km took the server up to 10 seconds, so the layers start at zoom 11.
- **`heritage`:** clicks were read as `text/plain`. The pack asks JSON, because the app would merge two areas at one spot in the plain text; the
  JSON of this layer itself was not read (the same server's JSON for `buildingyear` was). Monuments are points: the click box is 300 m wide, so a tap within about 9 m finds one.
  The state's monuments only; those of cities and provinces are not in it.
- **WHO levels** in the noise texts (53 dB road, 54 dB rail, Lden): [EEA](https://www.eea.europa.eu/en/analysis/publications/sustainability-of-europes-mobility-systems-2026/transport-noise).
- **Why `text/plain`:** the JSON of the floods and the geology carries the whole outline of the shape (thousands of points).
- Colours in the map keys were read from pictures of the publishers' legends, so they can be a shade off. The Dutch texts and the English
  glossary were written by an AI and not yet read by a native speaker or a geologist. The glossary knows the values met around Amsterdam;
  other values show in Dutch.
- **Heights along a route** (`ROUTE_HEIGHTS`): AHN answers one point well, but writes `value_list = '2.57'`, which `lib/route-heights.js` does not read yet.
  One word more in its pattern would give every Dutch city half-metre heights for My routes.

**On the start map** (`REGION.overview`): `dtm`, `geology` and `natura2000` were looked at in a browser with all of the Netherlands in one picture,
2026-12-25. The others were not tried at that size.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| water | Rain floods: depth after 70 mm in 2 hours (Klimaateffectatlas) | `https://geo.rijkswaterstaat.nl/services/ogc/gdr/klimaat_effect_atlas/ows`, `bij_70mm_per_2uur` ([record](https://data.overheid.nl/dataset/70789-bij-70-mm-per-2-uur), CC0) | **First thing to try again.** Not verified: the service was not opened from here | 2026-12-25 |
| water | Areas with a significant flood risk (EU Floods Directive) | `https://service.pdok.nl/rws/overstromingen-risicogebied/wms/v2_0`, `NZ.RiskZone` (CC0) | Works, but has nothing around Amsterdam, where the depth maps show plenty | 2026-12-25 |
| rules | Zoning (bestemmingsplannen, omgevingsplan) | data.overheid.nl | Only an entry with an unknown licence and limited access was found | 2026-12-25 |
| rules | Aircraft noise | RIVM, `vw_rivm_r93_20170912_lg_eham2016lden` | Public domain, but from 2016: too old to show as today's noise. No newer layer found | 2026-12-25 |
| outdoors | Nature network (Natuurnetwerk Nederland) | BIJ12, `https://ogc-geoservices.bij12.nl/geoserver/IMNa_IKN/wms`, `natuur_netwerk_nederland` | Public domain. Not verified: the server timed out, twice. **Try again.** The copy at PDOK (`provincies/natuurnetwerk-nederland`) has an unknown licence | 2026-12-25 |
| rules | National monuments as points | `https://data.geo.cultureelerfgoed.nl/openbaar/wms`, `rijksmonumentpunten` | CC BY 4.0 and draws, but as numbers on top of each other; `heritage` has the same monuments and the townscapes | 2026-12-25 |
