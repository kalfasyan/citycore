# Alicante: data sources and checks

Notes for `cities/alicante/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- alicante` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-22.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 342792 "Alacant / Alicante" admin_level 8 (https://www.openstreetmap.org/relation/342792)
- Time zone Europe/Madrid from Open-Meteo (timezone=auto)
- `tryHere`: Castillo de Santa Bárbara (way 20490181), Playa del Postiguet (relation 2150096), Explanada de España
  (way 20490190), Plaza de los Luceros and Alicante Terminal (way 20987191), coordinates from Nominatim, 2026-12-22.
- Region pack regions/es.js: 5 map layers for Spain

## Regional layers

Checked against the live servers: GetCapabilities has the layer, GetMap draws over the city,
GetFeatureInfo answers at a known point, and whether the server sends `Access-Control-Allow-Origin`.

All from `regions/es.js` (endpoints and licences in `regions/es.md`). Seen here on 2026-12-22, in a browser;
CORS was not checked:

| Layer id | What it showed in Alicante |
|---|---|
| `pnoa` | sharp photo of the castle and the Postiguet beach (zoom 15), street level at zoom 19 |
| `geology` | click at 38.344, -0.488: "Manto de arroyada", HOLOCENO |
| `flood100`, `flood500` | the Barranco de las Ovejas and the plain north-west of town. Nothing on the coast, and nothing at the Albufereta or Playa de San Juan: those are not studied stretches, which is not the same as safe |
| `flood10` | not looked at |
| `earthquakes` | many small ones, among them magnitude 3.8 on 1960-11-01 at the city |

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | the region's own flood map (PATRICOVA), wider than the national one | the list of services of the Valencian mapping institute (ICV), idev.gva.es/servicios-web | not in that list; not searched further. **Worth finding**: it would fill the gaps of the national map | 2026-12-22 |
| rules | land use plans of the region | datos.gob.es, "Planeamiento urbanístico: clasificación" | the dataset exists; its map service was not tested | 2026-12-22 |

## Local touches

- Transit: Transitous has the city buses, the TRAM and the regional buses (stops around Luceros, asked 2026-12-22).
- The Spanish texts (`locales/es.json`, and the names in `lib/global-names.js` and `regions/es.js`) were written by an
  AI and not yet read by a native speaker. There is no Valencian yet.
- `data/osm/alicante/` is not there yet: Overpass could not be reached. The refresh Action makes it after the merge.
