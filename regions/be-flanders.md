# Flanders: data sources and checks

Notes for `regions/be-flanders.js`, shared by every city with `REGIONS = [flanders]`. A city's own `DATA.md`
keeps what was checked at a point in that city.

These tables are the ones made for Bruges, the last city whose copy was checked in full: "clicked at the
Markt" means there. MLGH: Modellicentie Gratis Hergebruik (free reuse with attribution).

## Layers

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| airindex, no2, pm25, soot | sky | IRCEL-CELINE (RIO-IFDM) | `geo.irceline.be/rioifdm/wms`, layers `belaqi`, `no2_hmean`, `pm25_hmean`, `bc_hmean` (hourly `time` dimension, default the latest hour) | `application/json`: one feature, value in `GRAY_INDEX` | CC BY 4.0 (github.com/irceline/open_data) | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); not clicked here (hourly, Belgium-wide) |
| bbk | surface | Digitaal Vlaanderen | `geo.api.vlaanderen.be/BodemgebruikBodembedekking/wms`, `BBK1_21` | `text/plain`, `text/html`: `LBLBODBED` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (`text/plain`) |
| dtm | surface | DHM Vlaanderen II | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | `text/plain`, `text/html`: pixel value | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers a height |
| buildings | surface | GRB (Digitaal Vlaanderen) | `geo.api.vlaanderen.be/GRB/wms`, `GRB_GBG` (from zoom 15) | `LBLTYPE`, `OPPERVL`, `OPNDATUM` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty, the point is the open square) |
| flood, floodrain | water | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer` and `..._pluviaal/...`, layer `0`. Drawn only at 1:25 000 or closer (zoom 15) | `text/html` only (JSON refused): a `gridcode` 0 to 3, turned into words by the app | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: both answer (`text/html`) |
| gwlevel | water | DOV | `dov.vlaanderen.be/geoserver/wms`, `gw_varia:stand_freatisch` | `Relatief_percentiel`, `Trend`, `Datum` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (no well there) |
| gwvuln | water | DOV | same, `gw_bescherming:gwkwb_kwbschaal` | `kwetsbaarheidsschaal`, `watervoerende_laag`, `deklaag`, `dikte_onverzadigde_zone` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers with its class |
| soil | underground | DOV | same, `bodemkaart:bodemtypes` | `Gegeneraliseerde_legende`, `Textuurklasse`, `Drainageklasse`, `Bodemtype` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers with the soil type |
| sewer | underground | VMM (Rioolinventaris Vlaanderen, edition 03/07/2025) | `geo.api.vlaanderen.be/VMM/wms`, `Rioolstrng`. Drawn only at 1:18 899 or closer (zoom 15) | `text/html`: `LBLWATER`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG`, `STRAATNM` | MLGH (credit "Bron: VMM") | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers |
| sewerpoints | underground | VMM | same, `Rioolpunt`. Drawn at 1:47 247 or closer (zoom 13) | `text/html`: `LBLTYPE`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers |
| sewerplants | underground | VMM | same, `Rioolinsta`. No scale limit | `text/html`: `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER`, `NAAMZVG` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers |
| sewerareas | underground | VMM | Drawn by the app, not a WMS: OGC API Features at `geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections`, areas `Zuivergeb/items` (bbox), treatment plants `Rioolinsta/items` with the CQL2 filter `TYPEINSTAL='wzIn'` (read by `lib/treatment-areas.js`, which holds no city name). Fallback when that API is down: WMS `Zuivergeb` on `geo.api.vlaanderen.be/VMM/wms`, `text/html` (`NAAMZVG`, `CODEZVG`) | GeoJSON (CRS84); properties `NAAMZVG`, `CODEZVG`, `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER` | MLGH ("Bron: VMM") | not checked | 2026-12-16: not a WMS, so not in the live check; same OGC API as Ghent |
| forests | outdoors | Agentschap Natuur en Bos, via Mercator | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `am:am_patdat` | `domeinnaam`, `regio`, `rechtenanb` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty: no forest in the centre) |
| playzones | outdoors | Agentschap Natuur en Bos, via Mercator | same, `lu:lu_natbos_toegang_anb` | `naam`, `gebied`, `typegebied`, `toegang` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty) |
| zoning | rules | Departement Omgeving (Mercator) | same, `lu:lu_gwp_gv` | `svnaam`, `fasedatum` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers with the zone |
| plans | rules | Departement Omgeving, DSI platform | same, `lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv` (names from the DSI catalogue records, 2026-12-07). The RUP layers also hold plans still being drafted; municipal RUPs appear only once the municipality has uploaded them | `dossiertype`, `algplanid`, `naam`, `fase`, `svid`, `svnr`; phase codes ST, PV, SP, VV (drafts), DV, BG, NA | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty there); all four layer names in GetCapabilities |
| noise | rules | Departement Omgeving (Mercator) | same, `hh:hh_weg_aan_lden_2021_c` | `categorie` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty on the square) |
| zone30 | rules | Agentschap Wegen en Verkeer | `opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms`, `Afgeleide_zones_zone30` | draw only (attribute names not checked) | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); draw only, not clicked |
| woonerf | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_woonerf` | draw only | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); draw only, not clicked |
| bikestreet | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_fietsstraten` | draw only | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); draw only, not clicked |
| heritage | rules | Onroerend Erfgoed, via Mercator | same, `ps:ps_bes_monument` | `naam`, `type_naam`, `locatie`, `geld_start` | MLGH | yes (`*` when the request has an Origin, as from a browser; checked 2026-12-17) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers "Belfort-Hal" |

Added 2026-12-17, checked at the centre of Bruges:

| id | group | Endpoint and layer | Fields | Answer at the centre | Metadata (licence) |
|---|---|---|---|---|---|
| `shrinkswell` | underground | DOV, `plastische_gronden:krimp_zwel` | `Categorie_gevoeligheid` (1 to 5; 0 not classified, -9999 outside the map) | 3 (moderate) | [12e8bedc](https://www.dov.vlaanderen.be/geonetwork#/metadata/12e8bedc-821d-44b2-8dab-0baf59791e6e) (Departement Omgeving, 2024) |
| `raininfil` | water | DOV, `klimaat:klimaat_doorgrondkaart` | `type`, `score` (5 to 30) | Oranje gronden, score 26 | [f93d5b98](https://www.dov.vlaanderen.be/geonetwork#/metadata/f93d5b98-532c-440a-b783-d27d166a9a5a) (Departement Omgeving, Joris et al. 2025) |
| `ghg` | water | DOV, `gxg:ghg_mmv_main` | `GHG-waarde_m-mv` (m below ground) | 3.0 m | [d091f3de](https://www.dov.vlaanderen.be/geonetwork#/metadata/d091f3de-0b4f-4113-863d-d2722c9b6e21) (VMM, 2025) |
| `glg` | water | DOV, `gxg:glg_mmv_main` | `GLG-waarde_m-mv` (m below ground) | 3.7 m | same record as `ghg` |
| `heatcond` | underground | DOV, `geothermie:geothermie_lambda` | `Lambda_W_per_mK` | 2.53 W/m·K | [a263e7b4](https://www.dov.vlaanderen.be/geonetwork#/metadata/a263e7b4-5790-490b-9753-f4093145f2f3) (asks to cite Robeyn and Hoes, 2011; done in the legend) |

## Base maps and services

| Base map or service | Publisher | Endpoint and layer | Checked |
|---|---|---|---|
| Base map: GRB | Digitaal Vlaanderen | `geo.api.vlaanderen.be/GRB/wmts`, `grb_bsk` (tile matrix set `GoogleMapsVL`) | in use since the first Flemish city; not re-opened for this table |
| Base map: aerial photo | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl` | in use since the first Flemish city; not re-opened for this table |
| Heights along My routes (`ROUTE_HEIGHTS`) | Digitaal Vlaanderen (DHMV II) | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | 2026-12-16: answers a height at the Markt |

`buildingheights` and `buildingage` draw files saved per city (`scripts/fetch-buildings.py`,
`scripts/fetch-building-age.mjs`).

## On the start map

`REGION.overview` in `be-flanders.js`. Each layer was looked at with all of Belgium in one picture (GetMap, EPSG:3857,
512 px), 2026-12-24: `airindex`, `no2`, `pm25` and `soot` cover the whole country; `dtm`, `soil` and `gwvuln` cover
Flanders and are marked "only Flanders". The flood maps draw only from 1:25 000, so they are not offered there.

## Not here

Brussels keeps its own file: its region has its own publishers, and it takes only some of these layers.
