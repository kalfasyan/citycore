# Rome: data sources and checks

Notes for `cities/rome/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- rome` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 41485 "Roma" admin_level 8 (https://www.openstreetmap.org/relation/41485)
- `tryHere`: Colosseo (way 215801333, the square around it), Pantheon (relation 3374342), Villa Borghese (relation 2985896),
  Mausoleo di Cecilia Metella (relation 5267846), Pontile di Ostia (way 48440890), coordinates from Nominatim, 2026-12-25.
- Region pack `regions/it-lazio.js`: 10 map layers for Lazio, and buildings by height

## Regional layers

All from `regions/it-lazio.js` (endpoints, licences and what was not checked in `regions/it-lazio.md`). Seen here on
2026-12-25, in a browser. **CORS: yes**, see the live check below:

| Layer id | What it showed in Rome |
|---|---|
| `landscape` | the whole municipality but the Appia Antica park. Near the Pantheon: historic town centre; Villa Ada: historic parks, villas and gardens |
| `historic_centres` | the old centre outlined; a click at the Forum answers Roma |
| `archaeology` | hundreds of outlined areas outside the centre. Nothing at the Forum: inside the old centre this layer is empty |
| `protected_areas` | Cecilia Metella: Appia Antica, regional nature park, since 1988 |
| `natura2000` | Castel Porziano: protected for birds |
| `forests` | Castel Porziano: stone pine wood |
| `monumental_trees` | about 35 dots in the box; Villa Celimontana: a cedar of Lebanon, 28 m |
| `aerial1954` | the centre, the river and the Colosseum clearly visible; the photos differ in brightness |
| `geology` | Forum: gravel, sand and clay; EUR and Cecilia Metella: volcanic ash (pozzolana) |
| `soil` | grey (changed by people) in the built-up city; volcanic soils to the south |

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again. Floods: see `regions/it-lazio.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Zoning plan (PRG: Sistemi e Regole, Carta per la Qualità, Rete Ecologica) | the city's map server, `https://geoportale.comune.roma.it/geoserver/ows`, listed as public in its [catalogue](https://geoportale.comune.roma.it/catalogo/) | **Needs a person.** No licence found for the map server: the city's CC BY 4.0 [statement](https://dati.comune.roma.it/od/it/legal.page) is about dati.comune.roma.it only, and the legal notes the geoportal links to did not load. Ask Roma Capitale; the layers themselves were not tested | 2026-12-25 |
| rules | Noise zones (zonizzazione acustica) | the same catalogue | listed as not public | 2026-12-25 |
| surface | Recent aerial photos (2012, 2014, 2020) | the same catalogue | listed as not public | 2026-12-25 |

## Local touches

- Transit: Transitous has the city's buses and metro (feed `it-Lazio-Rome`) and the regional coaches (`it-Lazio-Cotral`),
  seen as stops around Termini, 2026-12-25.
- The Italian texts (`locales/it.json`, and the names in `lib/global-names.js` and `regions/it-lazio.js`) were written
  by an AI and not yet read by a native speaker.

## Saved data

All made on 2026-12-25 by the repository's own jobs on GitHub:

- `data/osm/rome/`: places, routes, streets, the street network and the walking grid from OpenStreetMap (refreshed weekly). The
  municipality is large, so this is about 100 MB, most of it the walking grid (`access/`), loaded in small tiles.
  The city check warns that the street network (`graph.json`) is 10.2 MB. That is the whole municipality, the
  largest in Italy, and tighter bounds would cut off places like Ostia, so it stays.
- `data/overture/rome/`: 59,846 places from Overture Maps (release 2026-12-16.0) that OpenStreetMap lacks, shown as unverified.
- `data/buildings/rome/`: 469,291 building footprints (same release), of which 294,649 (63%) have a height or number of
  floors; drawn by `buildingheights`.

## Live check

2026-12-25, on https://citycore.dev/rome/ in a browser:

- Pantheon and Colosseum: the cards of the Lazio layers answered (historic town centre; gravel, sand and clay). Cecilia Metella:
  Appia Antica, regional nature park. So the region's server sends CORS headers.
- `landscape`, `protected_areas`, `aerial1954` and `buildingheights` were switched on and draw. The other layers' pictures were
  only looked at on the region's own server.
- Places, routes, walking area, cityScore and departures (buses, metro, trams) work. The weather and height cards had
  not answered when the page was left; they come from Open-Meteo and are the same for every city.
- In Italian the interface switches; the explanations of the layers and the map keys stay in English, as in every city.
