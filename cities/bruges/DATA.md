# Bruges: data sources and checks

Notes for `cities/bruges/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- bruges` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-16.

## City profile

- Id `bruges` (the English name), alias `brugge` (Dutch). The French name is also Bruges.
- OpenStreetMap boundary: relation 562654 "Brugge" admin_level 8 (https://www.openstreetmap.org/relation/562654),
  looked up by `new-city` on 2026-12-16. The municipality includes Zeebrugge and the port, so the box runs
  north to the coast (51.15-51.37 N, 3.13-3.31 E).
- Starting spots: Belfry, Basilica of the Holy Blood, Beguinage, station and Assebroek, picked from
  OpenStreetMap by `new-city` (2026-12-16). `surpriseBounds`: the box around the four centre spots, widened by about 1 km.

## Regional layers

Every row below is a Flanders-wide (or Belgium-wide) service, copied from `cities/ghent/city.js` (which copied
Leuven's). Each was checked again on **2026-12-16** from the work environment:

- `npm run check-city -- bruges --live`: every layer is in its service's GetCapabilities, 0 errors. The check
  first flagged `plans`, because it looked for the four comma-joined names as one `<Name>`. That was a limit of
  `scripts/check-city.mjs`, fixed in the same change (it now checks each name). All four names were also
  found by hand in Mercator's capabilities.
- GetFeatureInfo at the Markt (51.20823 N, 3.22479 E) for every clickable layer: all answered with HTTP 200.
  Heritage named the Belfry ("Belfort-Hal"); soil, zoning and groundwater vulnerability gave their classes.
- CORS as reported by the live check.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| airindex, no2, pm25, soot | sky | IRCEL-CELINE (RIO-IFDM) | `geo.irceline.be/rioifdm/wms`, layers `belaqi`, `no2_hmean`, `pm25_hmean`, `bc_hmean` (hourly `time` dimension, default the latest hour) | `application/json`: one feature, value in `GRAY_INDEX` | CC BY 4.0 (github.com/irceline/open_data) | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); not clicked here (hourly, Belgium-wide) |
| bbk | surface | Digitaal Vlaanderen | `geo.api.vlaanderen.be/BodemgebruikBodembedekking/wms`, `BBK1_21` | `text/plain`, `text/html`: `LBLBODBED` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (`text/plain`) |
| dtm | surface | DHM Vlaanderen II | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | `text/plain`, `text/html`: pixel value | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers a height |
| buildings | surface | GRB (Digitaal Vlaanderen) | `geo.api.vlaanderen.be/GRB/wms`, `GRB_GBG` (from zoom 15) | `LBLTYPE`, `OPPERVL`, `OPNDATUM` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty, the point is the open square) |
| flood, floodrain | water | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer` and `..._pluviaal/...`, layer `0`. Drawn only at 1:25 000 or closer (zoom 15) | `text/html` only (JSON refused): a `gridcode` 0 to 3, turned into words by the app | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: both answer (`text/html`) |
| gwlevel | water | DOV | `dov.vlaanderen.be/geoserver/wms`, `gw_varia:stand_freatisch` | `Relatief_percentiel`, `Trend`, `Datum` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (no well there) |
| gwvuln | water | DOV | same, `gw_bescherming:gwkwb_kwbschaal` | `kwetsbaarheidsschaal`, `watervoerende_laag`, `deklaag`, `dikte_onverzadigde_zone` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers with its class |
| soil | underground | DOV | same, `bodemkaart:bodemtypes` | `Gegeneraliseerde_legende`, `Textuurklasse`, `Drainageklasse`, `Bodemtype` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers with the soil type |
| sewer | underground | VMM (Rioolinventaris Vlaanderen, edition 03/07/2025) | `geo.api.vlaanderen.be/VMM/wms`, `Rioolstrng`. Drawn only at 1:18 899 or closer (zoom 15) | `text/html`: `LBLWATER`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG`, `STRAATNM` | MLGH (credit "Bron: VMM") | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers |
| sewerpoints | underground | VMM | same, `Rioolpunt`. Drawn at 1:47 247 or closer (zoom 13) | `text/html`: `LBLTYPE`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers |
| sewerplants | underground | VMM | same, `Rioolinsta`. No scale limit | `text/html`: `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER`, `NAAMZVG` | MLGH | yes | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers |
| sewerareas | underground | VMM | Drawn by the app, not a WMS: OGC API Features at `geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections`, areas `Zuivergeb/items` (bbox), treatment plants `Rioolinsta/items` with the CQL2 filter `TYPEINSTAL='wzIn'` (read by `lib/treatment-areas.js`, which holds no city name). Fallback when that API is down: WMS `Zuivergeb` on `geo.api.vlaanderen.be/VMM/wms`, `text/html` (`NAAMZVG`, `CODEZVG`) | GeoJSON (CRS84); properties `NAAMZVG`, `CODEZVG`, `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER` | MLGH ("Bron: VMM") | not checked | 2026-12-16: not a WMS, so not in the live check; same OGC API as Ghent |
| forests | outdoors | Agentschap Natuur en Bos, via Mercator | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `am:am_patdat` | `domeinnaam`, `regio`, `rechtenanb` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty: no forest in the centre) |
| playzones | outdoors | Agentschap Natuur en Bos, via Mercator | same, `lu:lu_natbos_toegang_anb` | `naam`, `gebied`, `typegebied`, `toegang` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty) |
| zoning | rules | Departement Omgeving (Mercator) | same, `lu:lu_gwp_gv` | `svnaam`, `fasedatum` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers with the zone |
| plans | rules | Departement Omgeving, DSI platform | same, `lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv` (names from the DSI catalogue records, 2026-12-07). The RUP layers also hold plans still being drafted; municipal RUPs appear only once the municipality has uploaded them | `dossiertype`, `algplanid`, `naam`, `fase`, `svid`, `svnr`; phase codes ST, PV, SP, VV (drafts), DV, BG, NA | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty there); all four layer names in GetCapabilities |
| noise | rules | Departement Omgeving (Mercator) | same, `hh:hh_weg_aan_lden_2021_c` | `categorie` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers (empty on the square) |
| zone30 | rules | Agentschap Wegen en Verkeer | `opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms`, `Afgeleide_zones_zone30` | draw only (attribute names not checked) | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); draw only, not clicked |
| woonerf | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_woonerf` | draw only | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); draw only, not clicked |
| bikestreet | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_fietsstraten` | draw only | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); draw only, not clicked |
| heritage | rules | Onroerend Erfgoed, via Mercator | same, `ps:ps_bes_monument` | `naam`, `type_naam`, `locatie`, `geld_start` | MLGH | no (card links to the viewer instead) | 2026-12-16: in GetCapabilities (`check-city -- bruges --live`); clicked at the Markt: answers "Belfort-Hal" |

Map keys (`KEYS` in `city.js`): copied from Ghent. Ghent left out Leuven's `soil` and `zoning` keys and the `dtm`
colour ramp because their classes were sampled in Leuven; the same holds for Bruges (polder and dune soils, port
area, land mostly under 10 m). The map key shows the explanation instead.

Also copied, not an overlay:

| Base map or service | Publisher | Endpoint and layer | Checked |
|---|---|---|---|
| Base map: GRB | Digitaal Vlaanderen | `geo.api.vlaanderen.be/GRB/wmts`, `grb_bsk` (tile matrix set `GoogleMapsVL`) | as Ghent; not re-opened |
| Base map: aerial photo | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl` | as Ghent; not re-opened |
| Heights along My routes (`ROUTE_HEIGHTS`) | Digitaal Vlaanderen (DHMV II) | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | 2026-12-16: answers a height at the Markt |

Flood maps (`flood`, `floodrain`): the server draws only at 1:25 000 or closer, so the layers start at zoom 15
(see `cities/leuven/DATA.md`).

Source links not reachable from the work environment on 2026-12-16 (its network blocks these hosts, so this
says nothing about the links): `omgeving`, `anb`, `awv`, `irail`, `overture_buildings`, `fin_cadastre`. They are
the same links Ghent and Leuven use, and the weekly live check in GitHub Actions covers them.

Saved data, made in GitHub Actions on 2026-12-16:

- OpenStreetMap copies (`data/osm/bruges/`, 57 files): OSM snapshot workflow, `cities: bruges`. The first try
  failed for every layer with an error from the Overpass server's own database ("open64 ... /opt/osm/db"); the
  second try worked. From now on the weekly refresh includes Bruges.
  `check-city` warns that `access.json` is 8.5 MB (Ghent's is about the same size). The municipality is large
  because it includes the port of Zeebrugge, and the bounds follow the municipality, so this file stays.
- Buildings by height (`buildingheights`): `data/buildings/bruges/`, saved buildings workflow (Overture).
- Overture places: `data/overture/bruges/places.json`, Overture places workflow.
- Building age (`buildingage`, `BUILDING_AGE`): `data/building-age/bruges.json`, land register figures of
  1 January 2026 for 133 statistical sectors, building-age workflow.
- `HOUSING = null`: Statbel home prices need `scripts/fetch-housing.mjs` run by hand (see Leuven).

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Paid parking, blue zones, resident zones | brugge.be/open-data, brugge.be/doorendoor, Vlaanderen Datavindplaats (publisher Stad Brugge), metadata.vlaanderen.be | Only PDF maps; datasets on request from gis@brugge.be, no licence stated. New parking rules start 16 February 2027 | 2026-12-16 |
| rules | Low-emission zone | vlaanderen.be/lage-emissiezones-lez | Bruges has none: only Antwerp and Ghent | 2026-12-16 |
| rules | Car-free area, pedestrian zone, circulation | brugge.be/doorendoor/autoluw-gebied | A PDF map and a Google map; no open data or licence. The zone changes on 16 February 2027 | 2026-12-16 |
| outdoors | Recycling parks | brugge.be/open-data | A dataset exists, on request only (gis@brugge.be). Operator not confirmed (ivbo.be not reachable from the work environment) | 2026-12-16 |
| rules | EV charging points | Datavindplaats "Laadpunten voor elektrische voertuigen" (Departement MOW) | Flanders-wide WMS exists, but its licence is not named and the server refused the work environment (HTTP 403). OpenStreetMap's charging points are shown instead | 2026-12-16 |

Next step for the city's own layers: ask gis@brugge.be for parking, car-free zone and recycling park data with
an open licence (after 16 February 2027, when the new rules are in force).

## Local touches

- Transit: `TRANSIT` as Ghent: `transitous` first, `irail` for Belgian trains
  ([transitous.org/sources](https://transitous.org/sources/) lists De Lijn and NMBS/SNCB, as Leuven's DATA.md states).
- Place extras: the defibrillator note points to 112 (from the scaffold).
- Lookup links (Flanders-wide viewers): Geopunt map (default), DOV viewer, FPS Finance figures, Heritage inventory, as Ghent.
- `HOSTS`: the rule for `geo.api.vlaanderen.be`, as Ghent.
- `TRANSLATIONS`: nl and fr names for every layer and base map, copied from Ghent.
- `SEARCH_WORDS`: local names people type (AZ Sint-Jan, AZ Sint-Lucas, College of Europe, Howest, VIVES, KU Leuven
  Bruges campus, Groeninge and Gruuthuse museums, Sint-Janshospitaal, Historium, Visit Bruges, Tillegembos, Beisbroek). General knowledge, no source.
- Land cover copy (`CITY.worldcover`): not made.
