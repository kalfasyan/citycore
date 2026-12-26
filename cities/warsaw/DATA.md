# Warsaw: data sources and checks

Notes for `cities/warsaw/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- warsaw` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 336075 "Warszawa" admin_level 6 (https://www.openstreetmap.org/relation/336075)
- `tryHere`: Rynek Starego Miasta (relation 6458642), Pałac Kultury i Nauki (relation 1319250), Łazienki Królewskie (relation
  19860651), Centrum Nauki Kopernik (way 504034835), Pałac w Wilanowie (way 8106732), coordinates from Nominatim, 2026-12-26
- Aliases: the city's name in Polish, German (and Dutch), French, Spanish and Italian
- Region pack `regions/pl.js`: map layers for Poland

## Regional layers

All come from `regions/pl.js` (endpoints, licences and open questions in `regions/pl.md`). Seen here on 2026-12-26, in a browser:

| Layer id and layer | What it showed in Warsaw |
|---|---|
| `heritage`: `Immovable_Monuments` | hundreds of buildings, parks and streets in the centre. The publisher's own answer at 52.2318, 21.0058: "Pałac Kultury i Nauki", registered 2007-02-02. No card in the app |
| `flood`: `NZ.Fluvial` | the banks of the Vistula and the Praga harbour, and the once-in-500-years zone far into Praga and Powiśle. Click at 52.2465, 21.0370: once in 10, 100 and 500 years |
| `forest`: `0,1` | the Kabaty forest in the south. Click at 52.1099, 21.0656: `SO` (pine), 109 years, 2012 |
| `geology`: `0` | the valley of the Vistula and the plateau west of it. Click at 52.2318, 21.0058: "Outwash sands and gravels", Middle Polish Glaciations; at 52.2150, 21.0650: "Fluvial sands, gravels, muds, peats and organic silts", Holocene |

Saved data, made by the repository's workflows on 2026-12-26: `data/osm/warsaw/`, `data/overture/warsaw/`, `data/buildings/warsaw/` (`buildingheights`).

## Live check

https://citycore.dev/warsaw/ on 2026-12-26, in a browser. CORS works for all three layers that are asked about a spot:

- `flood`: at the Praga harbour (52.2465, 21.0370) once in 100 and 500 years. The spot is on the very edge of the once-in-10-years zone, which
  the publisher's own answer includes a few centimetres further on. At the Palace of Culture: no zone.
- `forest`: in the Kabaty forest (52.1099, 21.0656) pine, 109 years, 2012.
- `geology`: at the Palace of Culture (52.2318, 21.0058) "Outwash sands and gravels". It timed out on the first tries, see `regions/pl.md`.

`heritage`, `flood`, `forest`, `geology` and `buildingheights` were on without an error. Live departures of buses and trains came from
Transitous. The Polish interface was looked at. The weather forecast did not answer in the test browser; it is the same service as for every city.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again. For national services, see `regions/pl.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Noise: the city's strategic noise map 2022 | `https://eko.um.warszawa.pl/halas`, the city's map portal, `https://wms.um.warszawa.pl/serwis` | **Not verified.** The portal shows it, but the WMS timed out from our browser. A new noise map is being made. Read the city's terms too: its page on reuse asks to be told by e-mail about processed data | 2026-12-26 |
| rules | Zoning (miejscowe plany) | `https://wms.um.warszawa.pl/serwis`, `https://wms2.um.warszawa.pl/geoserver/WMS/wms` | Not verified: both timed out from our browser | 2026-12-26 |
| surface | Land cover copy (`CITY.worldcover`) | ESA WorldCover on AWS | Not made. Run `scripts/clip-worldcover.py` | 2026-12-26 |

## Local touches

- Emergency number: 112, from `lib/countries.js`.
- Transit: `transitous`, the default. Answered with live times for buses and trains, 2026-12-26.
- `CITY.stopWords`: `js/stopwords.js` has no Polish yet, so the city brings its own.
- The Polish texts (`locales/pl.json`, and the names in `lib/global-names.js` and `regions/pl.js`) were written by an AI and not yet read by a
  native speaker.

## Warnings that stay

- `data/osm/warsaw/places.json` (7.0 MB) and `graph.json` (16.6 MB, 5.3 MB compressed) are large: Warsaw is a big city, and the box is the
  municipality's own. `graph.json` is the largest of all cities so far; if phones struggle with it, tighten the bounds.
