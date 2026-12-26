# Ljubljana: data sources and checks

Notes for `cities/ljubljana/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- ljubljana` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1675898 "Ljubljana" admin_level 8 (https://www.openstreetmap.org/relation/1675898)
- Landmarks from OpenStreetMap, through Overpass (town hall, station, places with a Wikidata entry): 🏛️ Mestna občina Ljubljana, 🚆 Ljubljana Rakovnik, 📍 Astronomsko geofizikalni observatorij Golovec, 📍 Zmajski most, 🏰 Fužinski grad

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
