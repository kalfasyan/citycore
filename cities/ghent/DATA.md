# Gent: data sources and checks

Notes for `cities/ghent/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- ghent` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-14.

Licence shorthand: **MLGH** is the Flemish *Modellicentie Gratis Hergebruik* (free reuse with attribution,
compatible with CC BY 4.0).

## City profile

- Region-wide values copied from `cities/leuven/city.js` (Gent is in Flanders, like Leuven): `region`, `crs`
  (Belgian Lambert 72 and Lambert 2008), `languages` (en, nl, fr).
- `weatherFallback`: `https://www.meteo.be/en/ghent` (checked 2026-12-14; `/en/gent` does not answer).
  Checked with a web fetch, not from the work environment's shell.
- `maxBounds` is left out: Leuven's is the box of its own land cover copy, and Gent has none.
- Boundary: OpenStreetMap relation 897671 ("Gent", admin_level 8), resolved by `check-city -- ghent --live`
  in GitHub Actions on 2026-12-14 (the work environment cannot reach Overpass or Nominatim).
- `bounds` and the geocoder box: the saved outline (`data/osm/ghent/boundary.json`, 2026-12-14) runs
  50.980-51.189 N, 3.580-3.849 E (the municipality reaches north to the port), rounded out to 50.97-51.20 N, 3.57-3.86 E.
- Centre and the five `tryHere` spots (Korenmarkt, Sint-Baafsplein, Vrijdagmarkt, the Gent-Sint-Pieters station
  square, Sint-Pietersplein): coordinates from the saved OpenStreetMap street copy (`data/osm/ghent/streets.json`,
  Overpass, 2026-12-14); each OSM way is noted next to it in `city.js`.

## Regional layers

Every row below is a Flanders-wide (or Belgium-wide) service that serves Gent with the same endpoint and
layer name as Leuven. They were ported from `cities/leuven/city.js` without network access. Each was
verified live only at a point in Leuven (on the date in the last column); none has been re-checked at a
point in Gent. Check: GetCapabilities has the layer, GetMap draws over the city, GetFeatureInfo answers at a
known point, and whether the server sends `Access-Control-Allow-Origin`. Do this once with network access
(`npm run check-city -- ghent --live`) and replace the wording in the last column with the date.

**Live check 2026-12-14** (`check-city -- ghent --live`, run in GitHub Actions on the `city/gent` branch):
every layer below was found in its service's GetCapabilities, except that the check cannot confirm `plans`:
it looks for the four comma-joined names as one `<Name>`, which never matches (the same holds for Leuven's
identical entry; a limit of `scripts/check-city.mjs`, not of the service). The check saw an
`Access-Control-Allow-Origin` header on the Digitaal Vlaanderen, IRCEL and VMM services (`airindex`, `no2`,
`pm25`, `soot`, `bbk`, `dtm`, `buildings`, `flood`, `floodrain`, `sewer`, `sewerpoints`, `sewerplants`) and
none on Mercator (`zoning`, `plans`, `noise`, `heritage`, `forests`, `playzones`), DOV (`gwlevel`, `gwvuln`,
`soil`) and AWV (`zone30`, `woonerf`, `bikestreet`). Those layers draw; whether their clicks can be read in
the browser was confirmed for Leuven on the dates below and not again for Gent. GetFeatureInfo at a point in
Gent was not tried.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Verified |
|---|---|---|---|---|---|---|---|
| airindex, no2, pm25, soot | sky | IRCEL-CELINE (RIO-IFDM) | `geo.irceline.be/rioifdm/wms`, layers `belaqi`, `no2_hmean`, `pm25_hmean`, `bc_hmean` (hourly `time` dimension, default the latest hour) | `application/json`: one feature, value in `GRAY_INDEX` | CC BY 4.0 (github.com/irceline/open_data) | yes at Leuven (from the published site) | same service and layer as Leuven, verified there on 2026-12-11; not yet re-checked at a point in Gent (no network from the work environment) |
| bbk | surface | Digitaal Vlaanderen | `geo.api.vlaanderen.be/BodemgebruikBodembedekking/wms`, `BBK1_21` | `text/plain`, `text/html`: `LBLBODBED` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| dtm | surface | DHM Vlaanderen II | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | `text/plain`, `text/html`: pixel value | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| buildings | surface | GRB (Digitaal Vlaanderen) | `geo.api.vlaanderen.be/GRB/wms`, `GRB_GBG` (from zoom 15) | `LBLTYPE`, `OPPERVL`, `OPNDATUM` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| flood, floodrain | water | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer` and `..._pluviaal/...`, layer `0`. Drawn only at 1:25 000 or closer (zoom 15) | `text/html` only (JSON refused): a `gridcode` 0 to 3, turned into words by the app | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| gwlevel | water | DOV | `dov.vlaanderen.be/geoserver/wms`, `gw_varia:stand_freatisch` | `Relatief_percentiel`, `Trend`, `Datum` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| gwvuln | water | DOV | same, `gw_bescherming:gwkwb_kwbschaal` | `kwetsbaarheidsschaal`, `watervoerende_laag`, `deklaag`, `dikte_onverzadigde_zone` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| soil | underground | DOV | same, `bodemkaart:bodemtypes` | `Gegeneraliseerde_legende`, `Textuurklasse`, `Drainageklasse`, `Bodemtype` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| sewer | underground | VMM (Rioolinventaris Vlaanderen, edition 03/07/2025) | `geo.api.vlaanderen.be/VMM/wms`, `Rioolstrng`. Drawn only at 1:18 899 or closer (zoom 15) | `text/html`: `LBLWATER`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG`, `STRAATNM` | MLGH (credit "Bron: VMM") | not checked at Leuven either | same service and layer as Leuven, verified there on 2026-12-09; not yet re-checked at a point in Gent (no network from the work environment) |
| sewerpoints | underground | VMM | same, `Rioolpunt`. Drawn at 1:47 247 or closer (zoom 13) | `text/html`: `LBLTYPE`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG` | MLGH | not checked at Leuven either | same service and layer as Leuven, verified there on 2026-12-09; not yet re-checked at a point in Gent (no network from the work environment) |
| sewerplants | underground | VMM | same, `Rioolinsta`. No scale limit | `text/html`: `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER`, `NAAMZVG` | MLGH | not checked at Leuven either | same service and layer as Leuven, verified there on 2026-12-09; not yet re-checked at a point in Gent (no network from the work environment) |
| sewerareas | underground | VMM | Drawn by the app, not a WMS: OGC API Features at `geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections`, areas `Zuivergeb/items` (bbox), treatment plants `Rioolinsta/items` with the CQL2 filter `TYPEINSTAL='wzIn'` (read by `lib/treatment-areas.js`, which holds no city name). Fallback when that API is down: WMS `Zuivergeb` on `geo.api.vlaanderen.be/VMM/wms`, `text/html` (`NAAMZVG`, `CODEZVG`) | GeoJSON (CRS84); properties `NAAMZVG`, `CODEZVG`, `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER` | MLGH ("Bron: VMM") | yes at Leuven (2026-12-10); the OGC API was down on 2026-12-11 | same service and layer as Leuven, verified there on 2026-12-10 (OGC API; the WMS fallback 2026-12-11); not yet re-checked at a point in Gent (no network from the work environment) |
| forests | outdoors | Agentschap Natuur en Bos, via Mercator | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `am:am_patdat` | `domeinnaam`, `regio`, `rechtenanb` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| playzones | outdoors | Agentschap Natuur en Bos, via Mercator | same, `lu:lu_natbos_toegang_anb` | `naam`, `gebied`, `typegebied`, `toegang` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| zoning | rules | Departement Omgeving (Mercator) | same, `lu:lu_gwp_gv` | `svnaam`, `fasedatum` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| plans | rules | Departement Omgeving, DSI platform | same, `lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv` (names from the DSI catalogue records, 2026-12-07). The RUP layers also hold plans still being drafted; municipal RUPs appear only once the municipality has uploaded them | `dossiertype`, `algplanid`, `naam`, `fase`, `svid`, `svnr`; phase codes ST, PV, SP, VV (drafts), DV, BG, NA | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-12-07 (layer names), 2026-12-08 (fields); not yet re-checked at a point in Gent (no network from the work environment) |
| noise | rules | Departement Omgeving (Mercator) | same, `hh:hh_weg_aan_lden_2021_c` | `categorie` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| zone30 | rules | Agentschap Wegen en Verkeer | `opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms`, `Afgeleide_zones_zone30` | draw only (attribute names not checked) | MLGH | not checked (host unreachable from the test environment at Leuven) | same service and layer as Leuven; at Leuven only the request was checked in a headless browser, the host was unreachable; not yet checked live at a point in Gent (no network from the work environment) |
| woonerf | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_woonerf` | draw only | MLGH | not checked | same as `Afgeleide_zones_zone30` above |
| bikestreet | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_fietsstraten` | draw only | MLGH | not checked | same as `Afgeleide_zones_zone30` above |
| heritage | rules | Onroerend Erfgoed, via Mercator | same, `ps:ps_bes_monument` | `naam`, `type_naam`, `locatie`, `geld_start` | MLGH | yes at Leuven | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |

Map keys (`KEYS` in `city.js`): the classes and colours were read from each publisher's own legend on
2026-11-28 for Leuven. Three keys were dropped or trimmed for Gent, as Antwerp did:

- `soil`: Leuven's key lists only the soil classes found there (mostly loam); Gent has sandy and polder soils.
  Left out; the map key shows the explanation. Rebuild it from DOV's `GetLegendGraphic` when reachable.
- `zoning`: same (only the gewestplan classes found in Leuven; Gent also has a large port area). Left out.
- `dtm`: Leuven's colour ramp was sampled at 15 to 100 m; Gent lies mostly under 20 m. Only the lead and a
  note remain, no ramp.

The sewer layers have no key (see `cities/leuven/DATA.md`: the legend could not be read).

Also ported, not an overlay:

| Base map or service | Publisher | Endpoint and layer | Verified |
|---|---|---|---|
| Base map: GRB | Digitaal Vlaanderen | `geo.api.vlaanderen.be/GRB/wmts`, `grb_bsk` (tile matrix set `GoogleMapsVL`) | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| Base map: aerial photo | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl` (PNG only; JPEG is refused) | same service and layer as Leuven, verified there on 2026-11-28; not yet re-checked at a point in Gent (no network from the work environment) |
| Heights along My routes (`ROUTE_HEIGHTS`) | Digitaal Vlaanderen (DHMV II) | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m`, one GetFeatureInfo per point; covers Flanders and Brussels (bounds 50.64-51.51 N, 2.52-5.94 E, from the DHMV WCS capabilities). Request rule for the host in `HOSTS` (4 at a time, 40 ms apart, answers kept a day) | same service and layer as Leuven, verified there on 2026-12-07; not yet re-checked at a point in Gent (no network from the work environment) |

Flood maps (`flood`, `floodrain`): the server draws only at 1:25 000 or closer, so the layers start at zoom 15;
`gridcode` 0 none modelled, 1 small chance under climate change, 2 small chance, 3 medium chance
(`FLOOD_CLASSES`), as Leuven's DATA.md records.

Sewer inventory (VMM, edition 3 July 2025, scale 1:10 000, whole Flemish Region): licence in the metadata is
MLGH with the credit line "Bron: VMM"
([Datavindplaats record](https://www.vlaanderen.be/datavindplaats/catalogus/rioolinventaris-vlaanderen-03-07-2025)).

Buildings by height (`buildingheights`, kind `buildings`, source `overture_buildings`, ODbL 1.0): footprints saved
in `data/buildings/ghent/` by `scripts/fetch-buildings.py` (buildings-snapshot workflow, 2026-12-14, Overture release
2026-11-18.0): 331,155 buildings, 92,859 with a height or number of floors. Also feeds the 3D view.

Building age (`buildingage`, kind `areas`, source `fin_cadastre`): `data/building-age/ghent.json`, saved
2026-12-15 by the building-age workflow (`scripts/fetch-building-age.mjs`): land register figures of 1 January 2026
(FPS Finance, CC BY 4.0) for the 254 statistical sectors inside Gent (121,001 homes), sector outlines from Statbel.

Left out although Leuven has them:

- EV charging feed (`FEEDS`): Stad Gent's `laadpalen-gent` needs `lib/kml.js` to read `<SimpleData>` (see
  LOCAL-DATA.md); OpenStreetMap's charging points are shown instead.
- `TRANSLATIONS`: nl and fr names for every layer and base map, copied from Leuven's.

## Home prices

`HOUSING` (provider `statbel`) is set up like Leuven's, for the Gent arrondissement: be.STAT rows Vlaams Gewest >
Provincie Oost-Vlaanderen > Arrondissement Gent, outlines VRBG2025 RefgemG10 (NIS codes 44xxx, 13 municipalities).
Saved on 2026-12-19 for 2023-Q2 to 2026-Q2; the Flanders rows are the same as in Leuven's file. Blank quarters had too
few sales. Run `CITYCORE_CITY=ghent node scripts/fetch-housing.mjs` by hand about once a quarter: be.STAT is behind bot
protection, so it is not run from GitHub Actions.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| | Flanders-wide layers were ported from Leuven, not searched again. Gent's own data was searched on 2026-12-14: see the end of this file | | | |

## Local touches

- Transit: `TRANSIT` follows Leuven: `transitous` first, `irail` as the Belgian train provider, `trains` asking
  iRail first. [transitous.org/sources](https://transitous.org/sources/) lists De Lijn and NMBS/SNCB, as
  Leuven's DATA.md states (De Lijn there listed as CC BY 4.0); not checked for Gent. iRail
  (`api.irail.be`, NMBS/SNCB open data via iRail): liveboard read at Leuven on 2026-11-29; the station boards and journeys
  on 2026-12-11. Not checked at Gent (no network).
- Place extras: the defibrillator note points to 112 (from the scaffold).
- Recycling parks (`PLACE_EXTRAS.add`, kind `recycling_park`, source `ivago`): IVAGO's five parks in Gent
  (Gaardeniersweg, Proeftuinstraat, Drongen, Oostakker, Gentbrugge). Addresses, hours, entry rules and what each
  park does not take, copied by hand from each park's page on ivago.be (2026-12-14). Positions are the parks'
  OpenStreetMap features (`way/...` ids in `city.js`), from the saved `places` copy of 2026-12-14. Fees are given in
  general words with a link, because a new city regulation changes them on 1 January 2027: **write them in after
  that date.** Destelbergen's park (outside Gent, open to Gent residents) is left out.
- `SEARCH_WORDS`: local names people type (UZ Gent and the other hospitals, UGent, HOGENT, Artevelde, S.M.A.K.,
  MSK, STAM, Design Museum Gent, Visit Gent, IVAGO, Bourgoyen-Ossemeersen, Gentbos). General knowledge, no source.
- `surpriseBounds`: the box around the five `tryHere` spots (OpenStreetMap), widened by about 500 m.
- `welcomeLayers`: noise, heritage, soil, building age, air quality (as Leuven).
- Lookup links (Flanders-wide viewers, keyed by source id): Geopunt map (default), DOV viewer (`dov`), Heritage
  inventory (`erfgoed`). Copied from Leuven; the address patterns were not re-opened.
- `HOSTS`: one rule for `geo.api.vlaanderen.be`, as in Leuven.
- OpenStreetMap snapshots: all layers saved 2026-12-14 in GitHub Actions. `access.json` (the cityScore grid) is
  9.4 MB because the municipality is large (156 km², with the port); `check-city` warns about it.
- Overture places: `data/overture/ghent/places.json`, saved 2026-12-15 by the Overture snapshot workflow.
- Land cover copy (`CITY.worldcover`): not made (its source host is not reachable from the work environment).


## Gent's own data (Stad Gent open data portal)

Added 2026-12-14. Code and research notes in [LOCAL-DATA.md](LOCAL-DATA.md). Four `rules` layers of kind `areas`,
asked live by the visitor's browser from the Opendatasoft GeoJSON export
`https://data.stad.gent/api/explore/v2.1/catalog/datasets/<id>/exports/geojson` (once per visit, via `politeFetch`),
because the portal's KML export keeps its fields in `<SimpleData>`, which `lib/kml.js` does not read, and its
robots.txt asks bots not to fetch `/api/` on a schedule.

| Layer id | Dataset | Fields used | Licence | CORS | Checked |
|---|---|---|---|---|---|
| parkingzones | `parkeertariefzones-gent` | `zone` (and `subzone`): "Rode/Oranje/Gele/Groene zone", "Blauwe zone", "Blauwe zone speciaal"; any other value is shown as the city names it | open licence of the portal, checked on data.stad.gent by the keeper 2026-12-14 | to be confirmed in a browser | fields from third-party copies of the export, not seen live |
| residentzones | `bewonerszones-gent` | the first text field that is not an id (field names never seen) | same | same | not seen live |
| lez | `lage-emissie-zone-gent` | none (two polygons) | same | same | not seen live |
| circulation | `sectoren-circulatieplan-gent` | `naam`/`Naam`, `zone`/`Zone` (named in the publisher's description) | same | same | not seen live |

**To confirm (keeper, in a browser):** open `https://citycore.dev/?city=ghent`, switch on each of the four layers and
click a spot inside one. Areas drawn and a card naming the zone means CORS and fields work. "The publisher's service
is down" on every try means no CORS. A parking zone shown with a raw Dutch name means the `zone` values differ
from the copies: adjust `gentParkingZone()`.

Words on the cards, copied by hand 2026-12-14: parking rules from
stad.gent/nl/mobiliteit-openbare-werken/parkeren/parkeren-op-straat/parkeertarieven-op-straat; prices from the
street parking regulation (Retributiereglement straatparkeren, amendments in force 1 April 2026; indexed every year
on the first Wednesday of February, **re-check after 3 February 2027**); resident permits from stad.gent's permit
page; LEZ admission rules from stad.gent's "Toelatingsvoorwaarden 2026" (the Flemish government decides on 2027 and
later). IVAGO's recycling parks: see Local touches.

### Searched, nothing usable (Gent's own data)

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Stad Gent licence for its open data portal | data.stad.gent dataset pages, metadata.vlaanderen.be (empty dct:license), stad.gent open-data pages | no licence readable without a browser; must be read by hand before the parking/LEZ/circulation layers ship | 2026-12-14 |
| rules | Blue zone as its own dataset | data.stad.gent (search engines), metadata.vlaanderen.be | none; blue zones are inside `parkeertariefzones-gent` | 2026-12-14 |
| rules | Hourly street parking prices as text on stad.gent | parkeertarieven-op-straat (NL), street-parking (EN) | NL page has prices only as an image; EN page has no prices and misses the 2026 Sunday rule; prices taken from the regulation | 2026-12-14 |
| nearby (EV) | `laadpalen-gent` as a city feed | data.stad.gent | exists, but needs a shared change (lib/kml.js does not read Opendatasoft's SimpleData fields) and the portal's robots.txt bars bots from export paths; global OSM charging kind kept | 2026-12-14 |
| nearby (EV) | Flemish MOW `laadpunten_public` (MGH v1.0, verified in its metadata) | geoserver.gis.cloud.mow.vlaanderen.be WMS/WFS/KML | service did not answer the checker (client_error); not verified | 2026-12-14 |
| surface/outdoors/rules | A Stad Gent WMS/WFS or geoportal (trees, green, bike parking) | stad.gent map pages, web search for ArcGIS/GeoServer hosts | none found; park and bike-parking datasets exist on data.stad.gent but OSM already covers them | 2026-12-14 |

## Translations (2026-12-16)

The `nl` and `fr` names of the map features every city shares (everyday places, signposted routes, the live layers)
were missing, so they showed in English; they were copied from Leuven's `TRANSLATIONS`. `worldcover` (10 m land cover) is
still to make: `scripts/clip-worldcover.py --bounds 50.87 3.47 51.3 3.96 --out data/worldcover-gent.tif` (this session
could not reach the ESA bucket).

## DOV layers added 2026-12-17

Five more layers from the DOV service (`https://www.dov.vlaanderen.be/geoserver/wms`), all under the MLGH
(each dataset's metadata record in the DOV GeoNetwork says "Modellicentie voor gratis hergebruik"). Checked live
on 2026-12-17: the exact name in GetCapabilities, `EPSG:3857` listed, a GetMap tile drawn, GetFeatureInfo as
`application/json` at the city centre (51.0546 N, 3.7222 E) using the radius each layer uses, and `Access-Control-Allow-Origin: *` on the answer.
DOV sends that header only when the request carries an `Origin`, as browsers always do; `check-city --live` now
sends one too (`Origin: https://citycore.dev`) and reports "CORS ok" for all DOV layers.

| id | group | Endpoint and layer | Fields | Answer at the centre | Metadata (licence) |
|---|---|---|---|---|---|
| `shrinkswell` | underground | DOV, `plastische_gronden:krimp_zwel` | `Categorie_gevoeligheid` (1 to 5; 0 not classified, -9999 outside the map) | 3 (moderate) | [12e8bedc](https://www.dov.vlaanderen.be/geonetwork#/metadata/12e8bedc-821d-44b2-8dab-0baf59791e6e) (Departement Omgeving, 2024) |
| `raininfil` | water | DOV, `klimaat:klimaat_doorgrondkaart` | `type`, `score` (5 to 30) | Oranje gronden, score 23 | [f93d5b98](https://www.dov.vlaanderen.be/geonetwork#/metadata/f93d5b98-532c-440a-b783-d27d166a9a5a) (Departement Omgeving, Joris et al. 2025) |
| `ghg` | water | DOV, `gxg:ghg_mmv_main` | `GHG-waarde_m-mv` (m below ground) | 1.7 m | [d091f3de](https://www.dov.vlaanderen.be/geonetwork#/metadata/d091f3de-0b4f-4113-863d-d2722c9b6e21) (VMM, 2025) |
| `glg` | water | DOV, `gxg:glg_mmv_main` | `GLG-waarde_m-mv` (m below ground) | 2.3 m | same record as `ghg` |
| `heatcond` | underground | DOV, `geothermie:geothermie_lambda` | `Lambda_W_per_mK` | 2.21 W/m·K | [a263e7b4](https://www.dov.vlaanderen.be/geonetwork#/metadata/a263e7b4-5790-490b-9753-f4093145f2f3) (asks to cite Robeyn and Hoes, 2011; done in the legend) |

**Scale limits.** `krimp_zwel` has `MinScaleDenominator` 9999 and `klimaat_doorgrondkaart` 4999 in GetCapabilities:
the service draws and answers them only when zoomed out that far. A 30 m click box (the default) gets an empty
answer, so both ask with `radius: 150` (about 1:10 600; the answer is still for the clicked point). On the map,
`maxNativeZoom` (15 and 16) enlarges the last tiles drawn: a GetMap tile at zoom 15 is fully drawn, at zoom 16 empty.

**Outside the maps.** `gxg` answers an empty value outside Flanders (checked in Brussels); the card says
"Nothing mapped at this spot" (`js/card-format.js`) instead of 0 m. `krimp_zwel` answers -9999 there, shown as
"Not mapped here". The legends' colours are the service's own (GetLegendGraphic as JSON).

**Looked at, not added:** `grondverschuivingen:grndversch_gevoeligh` (landslide sensitivity: nothing drawn around the
four Flemish cities), `gw_bescherming:beschermingszones` (drinking-water protection zones: only on Leuven's edge),
`ovam:antropogene_radonrisicozones` (a handful of polluted sites across Flanders; not checked inside each city), `quartair:quartair_200k` (works, same scale
limit as above; left for a later round), `pfas:no_regret_huidig` (works; PFAS zones are a sensitive, changing topic and
are run by another agency, so left for the keeper to decide), `dsm:*_2026_*` (new soil models, work; left for later).
