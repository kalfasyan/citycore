# Gent: data sources and checks

Notes for `cities/gent/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- gent` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-14.

## City profile

- Profile filled in by hand (TODO(new-city): say where each value came from)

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
