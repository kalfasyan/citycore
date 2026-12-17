# Antwerp: data sources and checks

Notes for `cities/antwerp/city.js`. One row per layer or source the city adds to the global core.
Started 2026-12-14. Licence shorthand: **MLGH** is the Flemish *Modellicentie Gratis Hergebruik* (free reuse
with attribution, compatible with CC BY 4.0).

## City profile

- Boundary: OSM relation 59518 *Antwerpen* (admin_level 8, ref:INS 11002, version 129 of 2026-10-29), read
  through the OSM API on 2026-12-14. It has ten district subareas, Borsbeek (59501) included since the 2025 merger.
- `bounds` and `geocoder.viewbox`: rounded outward from the relation's ways (51.1433-51.3776 N, 4.2176-4.5091 E).
- `center`: the relation's admin_centre node 1765433658.
- `tryHere`: Grote Markt (way 26495372), Antwerpen-Centraal (node 348421822), Stadspark (way 4344313),
  MAS (way 25364883), from the OSM API; a way's spot is the mean of its points.
- Nominatim refused this session's requests (HTTP 629), so `new-city` could not do the lookup; the
  values above were read from the OSM API by hand instead.
- Everything below was ported from `cities/leuven/city.js`: only publishers that cover all of Flanders or
  all of Belgium. No endpoint, layer name or class was changed.

## Regional layers

**Check date.** Same Flanders-wide endpoint and layer as Leuven (first checked there on the dates in the last
column). **Re-checked live for Antwerp on 2026-12-14:**

- `npm run check-city -- antwerp --live`: every layer is in its service's GetCapabilities, all but `plans` (see below).
- One GetFeatureInfo click per clickable layer at Grote Markt (51.2212, 4.4000): every service answered HTTP 200
  without an exception. The land cover, groundwater vulnerability, soil and 1970s zoning answers carried the
  expected fields. The others had nothing mapped at that exact spot (no wood, monument or noise class on the square).
- CORS: **yes for every service**, checked by hand with an `Origin: https://citycore.dev` header on 2026-12-14
  (GetFeatureInfo on DOV `bodemkaart:bodemtypes` and Mercator `lu:lu_gwp_gv`, GetCapabilities on AWV: all answer
  `Access-Control-Allow-Origin: *`; the City of Antwerp services echo the origin). `check-city --live` reports
  "no CORS" for DOV, Mercator, AWV and even the City of Antwerp layers because its request sends no `Origin`
  header, and these servers only add the header when asked (shared code, not changed here).
- `plans`: the live check reports its four comma-joined layers as one missing name. Each of `lu:lu_bpa_gv`,
  `lu:lu_gewrup_gv`, `lu:lu_prorup_gv` and `lu:lu_gemrup_gv` is in Mercator's GetCapabilities (checked by hand,
  2026-12-14). It is a limit of the live check's name test (shared code), not of the layer; Leuven has the same list.
- The links to the publishers' pages of `omgeving`, `anb`, `awv` and `irail` (Leuven's, unchanged) and `antwerpen`
  could not be opened from this session's shell (hosts outside its allowlist). The `antwerpen` licence page was read
  through a web fetch on 2026-12-14 (see "City of Antwerp layers").

| Layer id | Stratum | Publisher | Endpoint and layer | Licence | Checked (in Leuven) |
|---|---|---|---|---|---|
| Base map `grb` | base map | Digitaal Vlaanderen | `geo.api.vlaanderen.be/GRB/wmts`, `grb_bsk` | MLGH | 2026-11-28 |
| Base map `ortho` | base map | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl` (PNG only) | MLGH | 2026-11-28 |
| `airindex` | sky | IRCEL-CELINE | `geo.irceline.be/rioifdm/wms`, `belaqi` (hourly, JSON GetFeatureInfo, `GRAY_INDEX`) | CC BY 4.0 | 2026-12-11 |
| `no2` | sky | IRCEL-CELINE | same, `no2_hmean` | CC BY 4.0 | 2026-12-11 |
| `pm25` | sky | IRCEL-CELINE | same, `pm25_hmean` | CC BY 4.0 | 2026-12-11 |
| `soot` | sky | IRCEL-CELINE | same, `bc_hmean` | CC BY 4.0 | 2026-12-11 |
| `bbk` | surface | Digitaal Vlaanderen | `geo.api.vlaanderen.be/BodemgebruikBodembedekking/wms`, `BBK1_21` | MLGH | 2026-11-28 |
| `dtm` | surface | Digitaal Vlaanderen (DHMV II) | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | MLGH | 2026-11-28 |
| `buildings` | surface | Digitaal Vlaanderen (GRB) | `geo.api.vlaanderen.be/GRB/wms`, `GRB_GBG`, from zoom 15 | MLGH | 2026-11-28 |
| `flood` | water | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal/MapServer/WMSServer`, layer `0`, from zoom 15; click as `text/html` gives a `gridcode` | MLGH | 2026-11-28 |
| `floodrain` | water | VMM (Waterinfo) | same folder, `overstromingsgevoelige_gebieden_pluviaal`, layer `0` | MLGH | 2026-11-28 |
| `gwlevel` | water | DOV | `dov.vlaanderen.be/geoserver/wms`, `gw_varia:stand_freatisch` | MLGH | 2026-11-28 |
| `gwvuln` | water | DOV | same, `gw_bescherming:gwkwb_kwbschaal` | MLGH | 2026-11-28 |
| `soil` | underground | DOV | same, `bodemkaart:bodemtypes` | MLGH | 2026-11-28 |
| `sewer` | underground | VMM (Rioolinventaris Vlaanderen, edition 3 July 2025) | `geo.api.vlaanderen.be/VMM/wms`, `Rioolstrng`, from zoom 15 | MLGH ("Bron: VMM") | 2026-12-09 |
| `sewerpoints` | underground | VMM | same, `Rioolpunt`, from zoom 13 | MLGH | 2026-12-09 |
| `sewerplants` | underground | VMM | same, `Rioolinsta` | MLGH | 2026-12-09 |
| `sewerareas` | underground | VMM | Drawn by the app from the OGC API `geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections` (`Zuivergeb`, `Rioolinsta` with CQL2 `TYPEINSTAL='wzIn'`) through `lib/treatment-areas.js`; fallback WMS `Zuivergeb`. The code asks for the city's `CITY.bounds`, so it follows Antwerp's box once that is set. That API was down on 2026-12-11 in Leuven's session | MLGH | 2026-12-10 (down 2026-12-11) |
| `forests` | outdoors | ANB, via Mercator | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `am:am_patdat` | MLGH | 2026-11-28 |
| `playzones` | outdoors | ANB, via Mercator | same, `lu:lu_natbos_toegang_anb` | MLGH | 2026-11-28 |
| `zoning` | rules | Departement Omgeving (Mercator) | same, `lu:lu_gwp_gv` | MLGH | 2026-11-28 |
| `plans` | rules | Departement Omgeving, DSI platform | same, `lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv` (also holds drafts; municipal RUPs only once uploaded by the municipality) | MLGH | 2026-12-07 |
| `noise` | rules | Departement Omgeving (Mercator) | same, `hh:hh_weg_aan_lden_2021_c` | MLGH | 2026-11-28 |
| `zone30` | rules | Agentschap Wegen en Verkeer | `opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms`, `Afgeleide_zones_zone30` | MLGH | not reachable from Leuven's session either; names from metadata.vlaanderen.be. Drawn only, not read on click |
| `woonerf` | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_woonerf` | MLGH | same as above |
| `bikestreet` | rules | Agentschap Wegen en Verkeer | same, `Afgeleide_zones_fietsstraten` | MLGH | same as above |
| `heritage` | rules | Onroerend Erfgoed, via Mercator | same Mercator endpoint, `ps:ps_bes_monument` | MLGH | 2026-11-28 |

## Public transport and heights

- `TRANSIT`: Transitous (`api.transitous.org`, keyless, credit to transitous.org/sources) and iRail
  (`api.irail.be`, NMBS/SNCB open data, at most 3 requests a second); trains ask iRail first. Same setup as
  Leuven, checked there 2026-12-11. Not checked live for Antwerp.
- `ROUTE_HEIGHTS`: Flemish LiDAR terrain model, `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m`
  (answered in Leuven on 2026-12-07). Its `bounds` `[[50.64, 2.52], [51.51, 5.94]]` are from the DHMV WCS
  capabilities and cover all of Flanders and Brussels, not just Leuven, so they include Antwerp and were kept.
  Not tested with an Antwerp point: add one to `test/route-heights.test.js` once the service is reachable.
- `HOSTS`: `geo.api.vlaanderen.be` allows 4 requests at a time, 40 ms apart, cached a day (many small
  GetFeatureInfo calls for the climb of a route). The publisher states no limit.

## Map keys (legends)

The keys for `bbk`, `buildings`, `flood`, `floodrain`, `gwlevel`, `gwvuln`, `forests`, `playzones`, `noise` and
`heritage` are the publishers' classes as read in Leuven's session (2026-11-28). Three were changed because
they were built from what occurs in Leuven:

- `soil`: Leuven's key lists only the soil classes found there (mostly loam). Antwerp is mostly sandy, so the
  key was left out; the map key shows the explanation. Rebuild it from DOV's `GetLegendGraphic` when reachable.
- `zoning`: same (only the gewestplan classes found in Leuven; Antwerp also has port areas). Left out for now.
- `dtm`: Leuven's colour ramp was sampled at heights of 15 to 100 m; Antwerp lies mostly under 20 m. Only the
  lead and a note remain, no ramp.
- The sewer layers have no key (as in Leuven: the service's legend could not be read).

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| Home | Home prices (Statbel) | not tried | `HOUSING = null`. Statbel prices work for any Belgian city with `scripts/fetch-housing.mjs`, but that needs network access (be.STAT and the VRBG outlines) | |

## Buildings by height

Buildings by height (`buildingheights`, kind `buildings`, source `overture_buildings`, ODbL 1.0): footprints saved
in `data/buildings/antwerp/` by `scripts/fetch-buildings.py` (buildings-snapshot workflow, 2026-12-15, Overture release
2026-11-18.0): 356,927 buildings, 72,410 with a height or number of floors. Also feeds the 3D view.

## Building age

Building age (`buildingage`, kind `areas`, source `fin_cadastre`): `data/building-age/antwerp.json`, written by the
building-age workflow (`scripts/fetch-building-age.mjs`, land register figures of FPS Finance, CC BY 4.0, sector
outlines from Statbel), as for Leuven and Gent. Saved 2026-12-16 by the workflow: land register figures of 1 January 2026 for the
313 statistical sectors inside Antwerp (210,093 homes).

## City of Antwerp layers

Publisher: Stad Antwerpen, open geodata portal (ArcGIS 11.5 MapServers under
`https://geodata.antwerpen.be/arcgissql/services/P_Portal/<service>/MapServer/WMSServer`).
Licence: Gratis Open Data Licentie stad Antwerpen (based on Gratis Open Data Licentie Vlaanderen v1.0):
reuse for any lawful purpose, commercial included, free of charge, credit "bron stad Antwerpen"
(https://www.antwerpen.be/info/gratis-open-data-licentie, read 2026-12-14 through a web fetch: the shell cannot reach www.antwerpen.be).
Where a zone has no such fare, the parking service answers the text `Null`; the glossary words it "not applicable".

In these services the WMS `<Name>` is the layer's index (`9`), not its ArcGIS REST id (`283`). Each layer was
checked live on 2026-12-14: name in GetCapabilities, EPSG:3857 listed, a GetFeatureInfo click in
`application/geo+json`, and CORS (the services echo the page's origin in `Access-Control-Allow-Origin`).

| Layer id | Stratum | Service, WMS Name (Title) | Click checked at | Fields shown | CORS |
|---|---|---|---|---|---|
| `lez` | rules | `portal_publiek4`, `9` (lage-emissiezone) | Grote Markt: `NAAM` "Lage-emissiezone (LEZ)" | `NAAM` | yes |
| `paidparking` | rules | `portal_publiek3`, `14` (parkeertariefzone) | Antwerpen-Centraal: zone Rood, € 2,60 first hour, 9-22 h, 3 h max; Grote Markt: permit-only (`vergunning`) | `TARIEFKLEUR_en`, `Starttarief_en`, `Extra_SNA_en`, `Uurregeling_en`, `Maximum_parkeerduur_en`, `Dagticket_en` (the service's own English) | yes |
| `residentzones` | rules | `portal_publiek5`, `1` (bewonerskaartzones_gebruik) | Grote Markt: "Historisch centrum", Zone 03 | `ZONENAAM`, `ZONENUMMER` | yes |
| `districts` | rules | `portal_publiek2`, `11` (district) | Stadspark: `NAMK` "ANTWERPEN" | `NAMK` | yes |

Found and left out for now:

- EV charging (`portal_publiek5`, `7`, points): OpenStreetMap's charging stations are already on the map.
- Recycling parks (`portal_publiek2`, `13`, outlines): better as places with addresses, as Leuven does.
- The city's own zone 30 (`portal_publiek4`, `25` and `24`): the Flanders-wide AWV zone 30 layer is on the map already.
- Also seen: flaneerzone (`portal_publiek8`, `15`), trees (`portal_publiek6`, `10`), schools (`portal_publiek4`, `22`, `23`),
  park and ride (`portal_publiek5`, `10`).

## Not ported from Leuven (city-specific)

- `leuven_parking`, `PARKING_ZONES`, the `parkingzones` overlay and its feed: the City of Leuven's own map.
- EV charging map (`leuven_ev`, `FEEDS`, `cities/leuven/feeds/`): Leuven's own map; Antwerp uses OpenStreetMap.
- Recycling (`ecowerf`, `RECYCLING_PARKS`, `PLACE_EXTRAS` additions and Leuven notes on glass, town hall, second hand, pharmacy,
  bike rental): Leuven's waste authority and addresses. Only the generic defibrillator note is kept.
- `HOUSING` and the sources `statbel`, `flanders` (rent page) and `police`: the Home stratum is Leuven's
  (arrondissement rows, outlines, Leuven's city monitor). Possible later with `scripts/fetch-housing.mjs`.
- Leuven's `SEARCH_WORDS` (gasthuisberg, ku leuven, ecowerf...), `weatherFallback`, `surpriseBounds`, `maxBounds`
  and `osmArea.also`: Leuven's area and places. Antwerp has its own `SEARCH_WORDS` (2026-12-16): hospitals (ZNA, GZA,
  Stuivenberg, Sint-Augustinus, Sint-Erasmus), universities (UAntwerpen, Karel de Grote, AP), museums (MAS, M HKA, KMSKA,
  Rubenshuis, Plantin-Moretus, Middelheimmuseum), Visit Antwerpen and recycling parks; the place names are in the saved
  OpenStreetMap copy.
- `worldcover` (10 m land cover): not made yet. `scripts/clip-worldcover.py --bounds 51.04 4.11 51.48 4.61 --out
  data/worldcover-antwerp.tif`; this session could not reach the ESA bucket.
- The Leuven map key for soil and zoning, and the terrain colour ramp (see Map keys).
- Translations of the Leuven-only names (parking zones, container parks, shared bikes `Velo, Blue-bike`). Building age and moving buses were added on 2026-12-16. `nl` and `fr` entries for the ported names were copied from Leuven.

## Local touches

- `CITY.crs`: Lambert 72 and Lambert 2008, as in Leuven.
- Glossary (Dutch to English for the Flemish services' answers) copied whole from Leuven; it is not specific to a city.
- `LOOKUP`: Geopunt map (default), DOV viewer, Heritage inventory, all Flanders-wide.
- Wording that named Leuven's rivers and woods in `explain` and in the terrain key was made general.

## Saved OpenStreetMap copies

Overpass did not answer from this session's shell on 2026-12-14 (connections accepted, then no reply; HTTP 503
to `new-city`). The copies in `data/osm/antwerp/` are made by the repository's own workflow
(`osm-snapshot.yml`, run by hand on the `city/antwerp` branch with `cities=antwerp`), which commits them to the
branch. Until they are there, `check-city` warns that they are missing and the map asks Overpass live.

They landed on 2026-12-14. `check-city` warns that `access.json` (the saved grid of the everyday-access score map, `js/everyday.js`) is 12.4 MB. The bounds
already hug the municipality, which reaches 26 km north through the port to Zandvliet and Berendrecht, so
tighter bounds would cut off districts. The file is fetched only when the score map is used, not on page load.

## DOV layers added 2026-12-17

Five more layers from the DOV service (`https://www.dov.vlaanderen.be/geoserver/wms`), all under the MLGH
(each dataset's metadata record in the DOV GeoNetwork says "Modellicentie voor gratis hergebruik"). Checked live
on 2026-12-17: the exact name in GetCapabilities, `EPSG:3857` listed, a GetMap tile drawn, GetFeatureInfo as
`application/json` at the city centre (51.2211 N, 4.3997 E) using the radius each layer uses, and `Access-Control-Allow-Origin: *` on the answer.
DOV sends that header only when the request carries an `Origin` (browsers always do); `check-city --live` sends
none, so it reports "no CORS" for every DOV layer, the older ones too. With `Origin: https://citycore.dev` all five answer `*`.

| id | group | Endpoint and layer | Fields | Answer at the centre | Metadata (licence) |
|---|---|---|---|---|---|
| `shrinkswell` | underground | DOV, `plastische_gronden:krimp_zwel` | `Categorie_gevoeligheid` (1 to 5; 0 not classified, -9999 outside the map) | 4 (high) | [12e8bedc](https://www.dov.vlaanderen.be/geonetwork#/metadata/12e8bedc-821d-44b2-8dab-0baf59791e6e) (Departement Omgeving, 2024) |
| `raininfil` | water | DOV, `klimaat:klimaat_doorgrondkaart` | `type`, `score` (5 to 30) | Oranje gronden, score 26 | [f93d5b98](https://www.dov.vlaanderen.be/geonetwork#/metadata/f93d5b98-532c-440a-b783-d27d166a9a5a) (Departement Omgeving, Joris et al. 2025) |
| `ghg` | water | DOV, `gxg:ghg_mmv_main` | `GHG-waarde_m-mv` (m below ground) | 3.0 m | [d091f3de](https://www.dov.vlaanderen.be/geonetwork#/metadata/d091f3de-0b4f-4113-863d-d2722c9b6e21) (VMM, 2025) |
| `glg` | water | DOV, `gxg:glg_mmv_main` | `GLG-waarde_m-mv` (m below ground) | 4.2 m | same record as `ghg` |
| `heatcond` | underground | DOV, `geothermie:geothermie_lambda` | `Lambda_W_per_mK` | 2.19 W/m·K | [a263e7b4](https://www.dov.vlaanderen.be/geonetwork#/metadata/a263e7b4-5790-490b-9753-f4093145f2f3) (asks to cite Robeyn and Hoes, 2011; done in the legend) |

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
