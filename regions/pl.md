# Poland: data sources and checks

Notes for `regions/pl.js`, shared by every city with `REGIONS = [pl]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-26 against the live servers in a browser, at points in Warsaw. For each layer a map picture (GetMap in EPSG:3857) was
looked at and a click (GetFeatureInfo) read. **CORS: yes** for
`flood`, `forest` and `geology`, checked 2026-12-26 on the live site (https://citycore.dev/warsaw/): their cards were filled.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `heritage` | rules | Narodowy Instytut Dziedzictwa (NID) | `https://usluga.zabytek.gov.pl/INSPIRE_IMD/service.svc/get`, `Immovable_Monuments` | not used, see below | Free of charge and for any use ([NID's rules](https://nid.pl/en/zasoby/)) |
| `flood` | water | PGW Wody Polskie | `https://wody.isok.gov.pl/wss/INSPIRE/INSPIRE_NZ_HY_MZPMRP_WMS`, `NZ.Fluvial`, draws from 1:50 000 | `text/plain`: `loo_qualitativelikelihood`, one answer per scenario | CC BY 4.0 ([dane.gov.pl](https://dane.gov.pl/pl/dataset/2178,mapa-zagrozenia-powodziowego-mzp)) |
| `forest` | outdoors | Lasy Państwowe, Bank Danych o Lasach | `https://mapserver.bdl.lasy.gov.pl/arcgis/services/WMS_BDL_mapa_drzewostanow/MapServer/WMSServer`, `0,1` (0: other owners, 1: State Forests), draws from 1:70 870 | `application/geo+json`: `species_cd`, `species_age`, `a_year` | CC BY 4.0 ([dane.gov.pl](https://dane.gov.pl/pl/dataset/629,bank-danych-o-lasach)) |
| `geology` | underground | Państwowy Instytut Geologiczny (PIG-PIB) | `https://cbdgmapa.pgi.gov.pl/arcgis/services/kartografia/mgp500k/MapServer/WMSServer`, `0`, draws only at 1:236 235 or wider | `application/geo+json`: `Lithology`, `Litologia`, `Stratigraphy_from`, `Stratigraphy_to` | CC BY 4.0 ([PIG-PIB's record](https://metadane.pgi.gov.pl/geonetwork/inspire/api/records/5585aa0e-a146-4402-9883-52cc44da75e9)) |
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

- **Licences of `flood` and `forest`:** dane.gov.pl did not answer our browser, so its CC BY 4.0 was read in a search engine's copy of the two
  pages, not on the pages. For the flood maps the service itself also says "Brak warunków dostępu i użytkowania" (no conditions on access and
  use). The Forest Data Bank's [own rules](https://www.bdl.lasy.gov.pl/portal/regulamin) ask to name the source and the time of the data. **For
  the keeper to confirm** on the pages.
- **Heritage, no click:** the service answers GetFeatureInfo in HTML with a table inside a table, or in XML/GML; `parseInfo()` in `js/wms.js` reads
  neither. The name is in there (`SITENAME`, `LEGALFOUNDATIONDATE`), so a small change to that shared code would give every Polish city
  named monuments. The outlines are illustrative, says NID.
- **Flood, text only:** the JSON answer holds the whole outline of the zone, 14 MB for one click; `text/plain` leaves it out. The answer gave
  a `validityperiod_end` of 2025-12-21, the end of the EU's planning cycle: look for newer maps. The service only knows studied rivers, and the
  layer's texts say so: keep it that way.
- **Forest:** the codes are the Polish foresters' tree codes; those in the legend are translated in `GLOSSARY`. Codes outside it (lime, maple, ...)
  show as they are. `a_year` was read as the survey year. For the keeper to confirm.
- **Geology is slow to wake up:** the first questions after a quiet time took 30 seconds or more, longer than the 12 seconds a card waits, so
  the card then says that the lookup timed out. After that it answers in 2 seconds. `Stratigraphy_to` was a blank (a space) at every spot asked,
  so it is not shown.
- **Geology:** GetCapabilities does not list EPSG:3857, but the server draws in it, and the Vistula valley was in the right place. The map stops
  drawing close in (`maxNativeZoom: 11`), but a click answers at every zoom. That `mgp500k` is the 2006 edition is taken from the institute's
  list, which has the 2022 edition apart; the licence is that of the institute's INSPIRE service of the same map.
- Colours in the map keys were read from pictures of the legends, so they can be a shade off. The Polish texts and the English glossary were
  written by an AI and not yet read by a native speaker, a forester or a geologist.

**On the start map** (`REGION.overview`): `geology` was looked at with all of Poland in one picture, 2026-12-26. `flood` and `forest` only draw
closer in; `heritage` was not looked at so far out.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| surface, rules | Aerial photos, terrain, zoning plans, topographic map | `mapy.geoportal.gov.pl` (GUGiK) | **Not verified.** The connection timed out from our browser, and the portal's website refused it (Imperva). The services are well known and the data is free by law: **the first thing to try** from a connection in Poland | 2026-12-26 |
| outdoors | Protected nature | GDOŚ, `https://sdi.gdos.gov.pl/wms` | Not verified: refused our browser (Imperva, "Access denied"). Try again from another connection, and check that visitors' browsers get through | 2026-12-26 |
| underground | Detailed geology, 1:50 000 | PIG-PIB, `.../kartografia/smgp50k/MapServer/WMSServer` | Layer `0` gave an empty picture, and a click an error 400. GetCapabilities was not read, so the layer name may be wrong. Worth another look | 2026-12-26 |
| underground | Geology 1:500 000, Quaternary (INSPIRE) | `https://inspire.pgi.gov.pl/ows/services/org.2.beef93f6-b8cb-4086-952a-19d7d0f28acb_wms`, `GE.GeologicUnit` | Draws at every zoom, but a click only answers an identifier | 2026-12-26 |
| water | Preliminary flood risk assessment (WORP) | `https://wody.isok.gov.pl/wss/INSPIRE/INSPIRE_NZ_HY_WORP_WMS` | Works, but is coarser than the flood hazard maps | 2026-12-26 |
| rules | Noise | web search for a national service | None found: the cities publish their own | 2026-12-26 |
