# Hasselt: data sources and checks

Notes for `cities/hasselt/city.js`. The Flanders-wide and Belgium-wide layers come from the region pack: their
endpoints, licences and fields are in `regions/be-flanders.md`. Here: what was checked at points in Hasselt, and
what the city has of its own. Started 2026-12-25.

## City profile

- Id `hasselt`. The name is the same in Dutch, French and English, so there are no aliases.
- OpenStreetMap boundary: relation 1230716 "Hasselt" admin_level 8 (https://www.openstreetmap.org/relation/1230716),
  looked up by `new-city` through Nominatim on 2026-12-25. Hasselt and Kortessem merged on 1 January 2025. The relation
  is the merged municipality: it carries `ref:INS` 71072, the new code (Hasselt alone was 71022), and its outline
  (50.8078-50.9816 N, 5.2121-5.4501 E) includes Kortessem.
- Map start: Grote Markt (way/557391819). Starting spots: Grote Markt, Jenever Museum, Japanese Garden (way/175506717),
  Herkenrode Abbey (node/6112641196) and the station; all positions from OpenStreetMap through Nominatim, 2026-12-25.
- `surpriseBounds`: the box around the station, Kolonel Dusartplein, Guffenslaan and Quartier Bleu.
- `weatherFallback`: not set. The KMI page for Hasselt could not be opened from the work environment.

## Regional layers

Every map layer comes from `regions/be-flanders.js`. Checked on **2026-12-25** from the work environment:

- `npm run check-city -- hasselt --live`: the boundary resolves to one relation, all 29 WMS layers are in their
  service's GetCapabilities, all send CORS headers.
- GetMap (EPSG:3857, PNG) for every layer at three points: Grote Markt (50.92928, 5.33775), near Herkenrode
  (50.9505, 5.2855) and Kortessem (50.8585, 5.3895). All answered HTTP 200 with an image.
- GetFeatureInfo for every clickable layer at the same points, and at a point where the layer has something if all
  three were empty. All answered HTTP 200 with `Access-Control-Allow-Origin: *`.

| Layer id | Stratum | Answer in Hasselt, 2026-12-25 |
|---|---|---|
| airindex, no2, pm25, soot | sky | Grote Markt: index 2; NO₂ 4.4, PM2.5 5.1, soot 0.13 µg/m³ |
| bbk | surface | Grote Markt: the class for buildings |
| dtm (also `ROUTE_HEIGHTS`) | surface | Grote Markt 38.9 m, near Herkenrode 32.6 m, Kortessem 55.8 m |
| buildings | surface | Grote Markt: `hoofdgebouw`, 166 m² |
| flood | water | 50.94595, 5.30684 (Demer valley): `gridcode` 3. Empty at the three points |
| floodrain | water | Grote Markt: `gridcode` 1 |
| gwlevel | water | Answers, but there is no well inside the municipality. The nearest are just outside, e.g. 50.9488, 5.4602 (above P90, rising, 2026-11-30, read from DOV's WFS) |
| gwvuln | water | Grote Markt `WEINIG KWETSBAAR`, Kortessem `MATIG KWETSBAAR` |
| raininfil | water | Grote Markt `Witte gronden` (21), Kortessem `Oranje gronden` (25) |
| ghg, glg | water | Grote Markt: 2.8 m and 4.5 m below ground |
| soil | underground | Near Herkenrode: `Scgz`, moist sand. The centres of Hasselt and Kortessem are `OB` (built-up, not mapped) |
| shrinkswell | underground | Category 2 (low) at all three points |
| heatcond | underground | Grote Markt: 2.27 W/m·K |
| sewer | underground | 50.93041, 5.33923: answers with a pipe |
| sewerpoints | underground | Draws in the centre and answers; no point was hit by the clicks tried |
| sewerplants | underground | 50.95559, 5.29780: answers with an installation |
| sewerareas | underground | Not a WMS (OGC API, see the pack): not checked at a point here |
| forests | outdoors | 50.96152, 5.26379: "Herkenrode", `Eigendom` |
| playzones | outdoors | 50.96020, 5.26589: "Herkenrode", `Vrij toegankelijke zone` |
| zoning | rules | Grote Markt: housing in an area of cultural, historic or visual value (plan of 1979-04-03) |
| plans | rules | 50.93438, 5.33501: gemRUP "Blauwe Boulevard West"; Kortessem: gemRUP "Centrum" |
| noise | rules | Near Herkenrode `Lden6064`, Kortessem `Lden5559`; Grote Markt: under the mapped level |
| zone30, woonerf, bikestreet | rules | Draw over the city; not clickable |
| heritage | rules | 50.92988, 5.33883: "Kathedraal Sint-Quintinus", protected 1933-12-30 |

Not opened: the pack's base maps (`grb`, `ortho`) as tiles; they are the same for all of Flanders. The licence pages of
`omgeving`, `anb`, `awv` and `irail` could not be reached from the work environment (its network blocks these hosts, so
this says nothing about the links). They are the same links the other Flemish cities use, and the weekly live check covers them.

## Saved data

- **OpenStreetMap copies (`data/osm/hasselt/`): not made.** `overpass-api.de` reset every connection from the work
  environment and the second server is blocked there. That is the one warning `check-city` gives. Until the copies exist
  the map asks Overpass live and loads slower, and the start map draws the city as a box. The OSM snapshot workflow makes
  them: it runs for this city when `cities/hasselt/city.js` reaches `main`, or by hand with `cities: hasselt`.
  After that, `npm run fetch-outlines` puts the real city limits on the start map.
  For the same reason `npm run smoke -- hasselt` failed here for the layers drawn from OpenStreetMap (2026-12-25), while
  `npm run smoke -- hasselt --offline` passes. Bruges with its saved copies taken away fails the same way here, so it is the
  network and not this city's file. Run `smoke` again once the copies are saved.
- **Buildings by height and building age: not made**, so `WITHOUT` leaves `buildingheights` and `buildingage` out. They
  come from the saved buildings and building-age workflows; take a layer out of `WITHOUT` once its file is there.
- **Overture places** (`data/overture/hasselt/`) and **land cover copy** (`CITY.worldcover`): not made.
- **Home prices**: `HOUSING = null`. Statbel can be added as in Leuven and Ghent. Mind the merger: older figures are for
  Hasselt without Kortessem.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| all | An open data portal or map service of the city | metadata.vlaanderen.be (search "Hasselt": 7 records, none published by the city), web search | None found | 2026-12-25 |
| rules | Paid parking, blue zone, resident zones | hasselt.be/nl/parkeren, web search | Web pages and council regulations (PDF) only; no open data or licence found. The rules in the centre changed on 1 February 2026 | 2026-12-25 |
| rules | Low-emission zone | vlaanderen.be, lage-emissiezones-lez | Hasselt has none: Antwerp and Ghent are the only Flemish cities with one | 2026-12-25 |
| rules | Car-free centre, circulation plan | Web search | No open data found | 2026-12-25 |
| outdoors | Small recycling park in Kortessem (Limburg.net) | limburg.net/recyclageparken, OpenStreetMap (Nominatim) | Left out: hasselt.be mentions it, but Limburg.net's list has no address for it and OpenStreetMap has no feature, so its position could not be checked | 2026-12-25 |

## Local touches

- Recycling parks (`PLACE_EXTRAS.add`), kept by hand. Address, phone and hours from the parks' pages on hasselt.be
  ([Kuringen](https://www.hasselt.be/nl/recyclagepark-kuringen), [Sint-Lambrechts-Herk](https://www.hasselt.be/nl/recyclagepark-sint-lambrechts-herk)),
  read 2026-12-25 through a search engine's copy (pages last updated 2026-12-17), because the work environment cannot open
  hasselt.be. Those copies show the week of 21 to 27 December; the normal Friday hours of Sint-Lambrechts-Herk come from
  st-lambrechts-herk.be. An older city page gives hours one hour earlier in July and August for both parks; not confirmed
  for 2027, so the note only says to check. Positions: OpenStreetMap way/828152431 and way/116814417.
- Transit, lookup links, request rules and glossary: from the region pack, nothing of the city's own.
- `TRANSLATIONS`: Dutch and French for the recycling parks, the same words as Ghent.
- `SEARCH_WORDS`: Jessa hospital and its campuses, Hasselt University, PXL, the museums and Herkenrode, all names that
  OpenStreetMap has in Hasselt.
