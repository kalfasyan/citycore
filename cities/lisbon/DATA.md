# Lisbon: data sources and checks

Notes for `cities/lisbon/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- lisbon` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary: relation 5400890 "Lisboa", admin_level 7, the municipality (https://www.openstreetmap.org/relation/5400890),
  read from OpenStreetMap itself. Nominatim answered every request with an error on 2026-12-25 (HTTP 629).
- Box: the extent of that boundary (`data/osm/lisbon/boundary.json`: 38.6914 to 38.7968 N, 9.2298 to 9.0863 W), rounded outwards. Centre:
  the city's own node, 265958490. The municipality takes in part of the Tagus.
- Time zone Europe/Lisbon: the IANA zone of mainland Portugal, also given by Transitous for the city's stops.
- `tryHere`: viewpoints and parks in `data/osm/lisbon/places.json`, 2026-12-25. "Torre de Belém" and "Castelo de São Jorge" are the
  viewpoints there, not the middle of the monuments.
- Region pack: `regions/pt.js` (mainland Portugal, made for this city).

## Regional layers

From the pack, seen at points in this city on 2026-12-25, in a browser (endpoints and licences in `regions/pt.md`):

| Layer id | Layer | What it showed in Lisbon |
|---|---|---|
| `aerial` | `Ortos2025-RGB` | sharp photo of Praça do Comércio and the Baixa |
| `landuse` | `cos2025v1-s2` | Baixa (38.7099, -9.1359): "Áreas edificadas residenciais contínuas predominantemente verticais". Edge of Monsanto (38.7295, -9.1898): "Infraestruturas militares". The airport, Monsanto and the Tagus stand out in the picture |
| `flood` | `6` | the waterfront from Belém to Parque das Nações. Doca de Alcântara (38.7016, -9.1691): 2.53 m once in 20 years, 2.53 m in 100, 2.55 m in 1,000. A dry spot beside it answers nothing |

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/lisbon/` on 2026-12-25, release 2026-12-16.0.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again. Monuments, land use rules, geology and protected areas
of the whole country: see `regions/pt.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Noise map of the city (2020, Lden and Ln) | [dados.gov.pt](https://dados.gov.pt/en/datasets/mapa-do-ruido), CC BY 4.0 | only PDFs and a shapefile (.7z) on dados.cm-lisboa.pt, no map service found. **Needs a person**: that site's security system blocked the browser used, so the file was not opened | 2026-12-25 |
| rules | The city plan (PDM) and heritage of the city | Lisboa Aberta (dadosabertos.cm-lisboa.pt, dados.cm-lisboa.pt) | the first could not be reached, the second blocked the browser. The city's map servers (`sigservices.cm-lisboa.pt`, `gisapps.cm-lisboa.pt`) list public folders, but their licence could not be checked, so no layer of theirs is used | 2026-12-25 |
| rules | Land use rules (CRUS Lisboa) | `https://servicos.dgterritorio.pt/SDISNITWMSCRUS_1106_1/WMService.aspx`, CC BY 4.0 | no answer within 50 s, three times over two hours. **First thing to try again** | 2026-12-25 |

So the strata `rules`, `underground` and `outdoors` have no layer of their own yet.

## Local touches

- Transit: Transitous has the buses and trams of Carris (`pt-Carris`) and the metro (`pt-Metro-Lisboa`), seen as stops in the Baixa,
  2026-12-25.
- Languages: English and Portuguese (European). The Portuguese texts (`locales/pt.json`, and the names in `lib/global-names.js`,
  `regions/pt.js` and `city.js`) were written by an AI and not yet read by a native speaker.

## Live check

On https://citycore.dev/lisbon/, 2026-12-26, at Doca de Alcântara (38.7016, -9.1691) and in the Baixa (38.7099, -9.1359):

- **CORS: yes** for `landuse` and `flood`: their cards answered. The dock: "marinas and fishing docks", and 2.53, 2.53 and 2.55 m deep
  (once in 20, 100 and 1,000 years). The Baixa: "dense housing, mostly apartment blocks", no flood water mapped; all 10 readings answered.
- `aerial`, `landuse`, `flood` and `buildingheights` were seen drawing, and the flood colours match the depths on the card.
- `flood` is slow and unreliable: its card timed out on 2 of 5 page loads, and pieces of the picture stayed blank until the map was
  zoomed. See `regions/pt.md`.
- The land use card called its field "cos25v1 n4 l"; the glossary key was corrected after this check.
- Weather, height and air (Open-Meteo) each failed to answer once and worked on other loads.
- Departures answered, some live. A few buses showed a delay of about 1,440 minutes, a full day, just after midnight: it comes with the
  Transitous answer or how it is read, not from this city's file.
- Portuguese: the interface and layer names are in Portuguese. Some shared texts are still English ("Base map", map keys, explanations).
  In lists of nearby places the last "s" is cut to make a singular, which is wrong in Portuguese ("Vidrõe" for "Vidrão"): shared code.

## Saved data

All made on 2026-12-25 by the repository's own jobs on GitHub:

- `data/osm/lisbon/`: places, routes, streets, the street network and the walking grid from OpenStreetMap (refreshed weekly).
- `data/overture/lisbon/`: 11,585 places from Overture Maps (release 2026-12-16.0) that OpenStreetMap lacks, shown as unverified.
- `data/buildings/lisbon/`: 84,074 building footprints (same release), of which 23,460 (28%) have a height or number of floors; drawn by `buildingheights`.
