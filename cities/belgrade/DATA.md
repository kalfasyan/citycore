# Belgrade: data sources and checks

Notes for `cities/belgrade/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- belgrade` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 2728438 "Београд" admin_level unknown (https://www.openstreetmap.org/relation/2728438)
- Landmarks from OpenStreetMap, through Overpass (town hall, station, places with a Wikidata entry): 🏛️ Скупштина града Београда, 🚆 Нови Београд, 🏰 Обелиск подигнут у спомен прве конференције Покрета несврстаних земаља 1961. у Београду, 📍 Делијска чесма, 🖼️ Речни монитор „Сава”

## Regional layers

Checked against the live servers: GetCapabilities has the layer, GetMap draws over the city,
GetFeatureInfo answers at a known point, and whether the server sends `Access-Control-Allow-Origin`.

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| | | | | |

## Local touches

Transit providers, place extras, feeds, lookup links, and where each came from.
