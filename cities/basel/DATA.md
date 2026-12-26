# Basel: data sources and checks

Notes for `cities/basel/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- basel` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1683619 "Basel" admin_level 8 (https://www.openstreetmap.org/relation/1683619).
  The municipality only: Riehen and Bettingen, the canton's other two, are not in it.
- Starting points: coordinates from OpenStreetMap, through Overpass and Nominatim, 2026-12-25; the object ids are next to them in `city.js`.
- Aliases: `basle`, `bale` (Bâle) and `basilea`, the city's names in English, French and Italian.

## Regional layers

Twelve layers and the aerial photo come from `regions/ch.js`; endpoints, fields and licences are in `regions/ch.md`.
Checked live on 2026-12-25, in a browser, because the sandbox shell could not reach the server:

| Layer | Point | Answer |
|---|---|---|
| `zones` (`ch.are.bauzonen`) | town hall | "Zentrumszonen" |
| `noise` (`ch.bafu.laerm-strassenlaerm_tag`) | 47.5516, 7.5953; town hall | 67.4 dB; 28.4 dB |
| `noisenight` (`ch.bafu.laerm-strassenlaerm_nacht`) | 47.5516, 7.5953 | 56.1 dB |
| `railnoise` (`ch.bafu.laerm-bahnlaerm_nacht`) | 47.5657, 7.6110 | 46.3 dB; no figure at Basel SBB station's front |
| `heritage` (`ch.babs.kulturgueter`) | Minster | "Münster mit Kreuzgängen und Pfalz", "Bischofshof mit Stift" |
| `relief` (`ch.swisstopo.swissalti3d-reliefschattierung`) | map of the city | the river terraces and the Bruderholz show |
| `solar` (`ch.bfe.solarenergie-eignung-daecher`) | roofs around the Minster | classes 1, 2, 4 and 5, as coloured on the map |
| `drymeadows` (`ch.bafu.bundesinventare-trockenwiesen_trockenweiden`) | 47.5560, 7.5660, a railway bank | "Elsässer Bahn" |
| `amphibians` (`ch.bafu.bundesinventare-amphibien`) | 47.5338, 7.5547, just south-west of the city | "Herzogenmatt" (in the next canton) |
| `runoff` (`ch.bafu.gefaehrdungskarte-oberflaechenabfluss`) | map of the city | deepest in the streets behind the SBB station |
| `flood100` (`ch.bafu.aquaprotect_100`) | 47.5745, 7.6190 (Lange Erlen) | inside the area |
| `geology` (`ch.swisstopo.geologie-geocover`) | town hall; Basel SBB; 47.5270, 7.5819 | river deposits; meltwater gravel; loess |

**CORS**: yes, for every layer that answers clicks. Checked on 2026-12-26 on the published site, `https://citycore.dev/basel/`, by drilling the Minster
(47.55642, 7.59224), Aeschenplatz (47.55160, 7.59530; road noise 67 dB by day, 56 dB at night) and the Lange Erlen (47.57450, 7.61900; inside the flood
area). All ten clickable layers gave the server's own answers at each. Only Open-Meteo missed a few readings (weather, air or height, a different one each time).
Seen drawing on the live map: the aerial photo, `noisenight`, `railnoise`, `heritage`, `solar`, `runoff`, `flood100`, `zones` and `geology`. The others were
not switched on there. The Minster has no noise figure: the noise map has gaps, there and at some other buildings.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules, water, outdoors, underground | The canton's own maps: zoning plan, listed buildings, hazard maps, trees, nature inventory | Canton of Basel-Stadt, `https://wms.geo.bs.ch/` | **Not verified: best next step.** The server timed out three times, over two hours, from a cloud browser, and the sandbox shell may not reach it. The licence is fine: public geodata with a download is CC BY 4.0 ([terms](https://www.bs.ch/en/node/29871)). Look again from another network | 2026-12-25 |

Country-wide searches (townscapes, earthquakes) are in `regions/ch.md`.

## Local touches

- Lookup links: map.geo.admin.ch and sonnendach.ch, from the region pack.
- Transit: `transitous`. On the published site the trams around the Minster and Aeschenplatz showed their departures (2026-12-26, in the night, so no
  live times were seen). The list at [transitous.org/sources](https://transitous.org/sources/) was too long to read whole from here.
- Languages: English, German, French and Italian. The local language is German; Swiss spelling (ss, not ß) is used only in the pack's own names.
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-25 by the repository's own jobs. City limits on the start map: from the saved boundary.
- `check-city` warns that `biz_fish`, `biz_notary` and `biz_funeral` are missing: OpenStreetMap had no fishmonger, notary or funeral director inside the
  city limits on 2026-12-25 (Overpass answered with an empty list), so there is no file to save.
