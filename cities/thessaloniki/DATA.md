# Thessaloniki: data sources and checks

Notes for `cities/thessaloniki/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- thessaloniki` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-08.

## City profile

- Boundary: OpenStreetMap relation 1770680 (Δήμος Θεσσαλονίκης, admin_level 7), looked up in Nominatim.
- Kalamaria, added 2026-12-15: OpenStreetMap relation 2348442 (Δήμος Καλαμαριάς, admin_level 7), in `osmArea.also`.
  Kalamaria is its own municipality, but people in Thessaloniki count it as part of the city. Krini (Nea Krini,
  the seafront neighbourhood) lies inside it: Nominatim places Nea Krini's streets and metro station in
  Kalamaria Municipality. Name, admin_level and id read from openstreetmap.org/api/0.6/relation/2348442 and
  Nominatim on 2026-12-15 (through a browser; Overpass was not reachable from the build environment).
  Kalamaria's box is 40.560-40.593 N, 22.935-22.976 E, so `bounds` and the geocoder box now start at 40.55 N.
  Every OpenStreetMap layer, the outline, the street list and the walking graph (which "Surprise me" snaps to)
  are fetched inside both boundaries; the weekly refresh, which also runs when `cities/` changes on main,
  rebuilds `data/osm/thessaloniki/`. The Overture places and buildings copies follow `bounds` on their next run.
  The municipal SDI layers below are the Municipality of Thessaloniki's own and stop at its border: they show
  nothing over Kalamaria. No equivalent open service from the Municipality of Kalamaria was searched yet.
- `tryHere`: Nea Krini metro station (OpenStreetMap node 5337486504, read in Nominatim 2026-12-15) replaces the
  New Railway Station, to keep five spots.
- Centre, bounds and the five `tryHere` spots: coordinates read from Nominatim / OpenStreetMap (Overpass, maps.mail.ru mirror).
- Map grid: EPSG:2100 (GGRS87 / ΕΓΣΑ87); proj4 definition copied from https://epsg.io/2100.proj4.
- Emergency number 112 (EU-wide) in the defibrillator note.

## Regional layers

Checked against the live servers: GetCapabilities has the layer, GetMap draws over the city,
GetFeatureInfo answers at a known point, and whether the server sends `Access-Control-Allow-Origin`.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| zoning | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `saloniki:gps_pol_chriseis_gis` | application/json: `legend`, `lekt`, `fek` (also `category`, `diagram`). Answered at Aristotelous Square: "Πολεοδομικό Κέντρο Κεντρικές Λειτουργίες Πόλης" | CC BY 4.0 (open data portal, dataset 0a24fff7-8291-4114-bb5b-f5ccf11e8182) | not verified | 2026-12-08 |
| monuments | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `saloniki:clt_poi_diatiritea_ypourgeiou_politismou` | application/json: `namegrk`, `address`, `protection`, `newcat`, `fek` (points) | CC BY 4.0 (open data portal, dataset f8a0ac46-92a7-4891-82a6-cbbded7116cb) | not verified | 2026-12-08 |
| listed | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `saloniki:clt_poi_diatiritea_ymath` | application/json: `namegrk`, `address`, `prostasia`, `kathgoria`, `fek` (points) | CC BY 4.0 (open data portal, dataset f0b789be-8b97-4bf1-8438-2c8d2bb4cf79) | not verified | 2026-12-08 |
| historicsites | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `saloniki:clt_pol_ist_topoi_arc_ch_prost` | application/json: `namegrk`, `kathgoria`, `prostasia`, `foreas`, `fek` | CC BY 4.0 (open data portal, dataset b0eb41d6-dee3-4c2e-b800-4d6314957920) | not verified | 2026-12-08 |
| bikelanes | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `saloniki:ugs_lin_podilatodromoi` | draw only: the features carry no useful attributes | CC BY 4.0 (open data portal, dataset d234ace0-7f88-42c9-9f68-fd2fae3f2749) | not verified | 2026-12-08 |
| parkingzones | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `KOSE:V_ELEGXOMENH_PARKING` | draw only: one integer `TYPE` without labels | CC BY 4.0 (open data portal, dataset 663ff0dd-ca53-59b6-a8f3-8cea0b6fdb23) | not verified | 2026-12-08 |
| parkingspots | rules | Municipality of Thessaloniki | `https://sdi.thessaloniki.gr/geoserver/ows` `KOSE:V_ELEGXOMENH_PARKING_ON_ROAD` | application/json: `NAMEGRK`, `ADDRESS`, `CATEGORY`, `SUBCATEGORY`, `PARK_PL` (points) | CC BY 4.0 (open data portal, dataset 663ff0dd-ca53-59b6-a8f3-8cea0b6fdb23) | not verified | 2026-12-08 |

All seven are WMS 1.3.0 on the municipal GeoServer, which lists EPSG:3857 and states AccessConstraints and
Fees as NONE. The licence is not in the service itself: it comes from each layer's entry in the municipal
open data portal catalogue (https://opendata.thessaloniki.gr/data.json, DKAN search
`/api/1/search?fulltext=<layer>`), all CC BY 4.0, issued 2026-05-21.

CORS could not be read from here (the checks went through a browser page, which does not show response
headers). The open data portal's own live map, on another subdomain, loads these layers from the SDI, which
suggests the server allows cross-origin requests. Confirm by opening `?city=thessaloniki` and clicking a
zoning block: a card with the zone means it works.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Forest map (`saloniki:dxk_pol_kyrosi_dasikou_charti_2022`, on the SDI) | opendata.thessaloniki.gr catalogue | the layer works, but it has no catalogue entry and so no licence; left out until one is found | 2026-12-08 |
| surface | Cadastre orthophoto (Ktimatologio `BASEMAP`, gis.ktimanet.gr/wms/wmsopen) | GetCapabilities, GetMap | works over HTTPS, but no licence stated, and it is plain WMS while `BASEMAPS` takes tile templates only | 2026-12-08 |
| water | Flood maps for heavy rain (pluvial) | web search, YPEN geoportal | none found | 2026-12-08 |
| water | Groundwater level | web search, YPEN geoportal | no live service found | 2026-12-08 |
| water | Groundwater vulnerability | YPEN geoportal (Water Framework Directive groundwater bodies) | not located; those give status, not vulnerability | 2026-12-08 |
| surface | Terrain model 1 m or 5 m | web search, Ktimatologio | no open Greek DTM service found; the climb of My routes uses the FOSSGIS 30 m model | 2026-12-08 |
| underground | Soil map | ESDAC record of the Soil Map of Greece (ELGO-Dimitra) | download on request, farmland only, no WMS | 2026-12-08 |
| rules | Road traffic noise (Environmental Noise Directive maps) | EEA noise service (trial.discomap.eea.europa.eu), web search | EEA answered HTTP 503; no Greek WMS found | 2026-12-08 |
| outdoors | Signposted junction networks | OpenStreetMap | none; 10 route relations only | 2026-12-08 |
| home | Rents | web search | no official rents per area | 2026-12-08 |
| home | Crime per neighbourhood | web search | no neighbourhood figures | 2026-12-08 |
| home | Sale prices | SDI `KOSE:prp_pol_antikimenikes_aksies_2021` (tax "objective values", 2021) | a tax value, not a price; needs a housing provider in js/housing.js, left for later | 2026-12-08 |

## Local touches

Transit providers, place extras, feeds, lookup links, and where each came from.

- Transit: Transitous returns OSETH bus departures (checked live 2026-12-08: timetable only, no live delays). Whether it carries Hellenic Train was not checked.
- Place extras: the defibrillator note points to 112.
- Lookup: the municipal map portal, https://maps.thessaloniki.gr (no link to a given spot: it takes no coordinates in the address).
- OpenStreetMap snapshots: first saved 2026-12-08 by the "Refresh OpenStreetMap copies" workflow; the weekly run keeps them fresh.
  Sparse in OpenStreetMap for this city on that day: public toilets (11), defibrillators (4), picnic tables (6),
  bike parking (58), town hall (1); none at all for bike repair stations, shared cars and free book boxes.
- Land cover: data/worldcover-thessaloniki.tif, cut with scripts/clip-worldcover.py --bounds 40.48 22.79 40.76 23.1.

## Welcome card (2026-12-16)

`welcomeLayers`: monuments, zoning, bike lanes, parking zones, from the layers above.
