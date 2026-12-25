# Amsterdam: data sources and checks

Notes for `cities/amsterdam/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- amsterdam` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 47811 "Amsterdam" admin_level 8 (https://www.openstreetmap.org/relation/47811)
- That is the municipality, with Weesp and Zuidoost. The lookup first gave the place Amsterdam (relation 271110, level 10), which leaves out Weesp
- Start view: Dam (way 94756489)
- `tryHere`: Dam (way 94756489), Rijksmuseum (way 29989787), Westerkerk (way 99205257), Vondelpark (relation 17080648),
  NDSM (way 177431282), coordinates from Nominatim, 2026-12-25
- Region pack `regions/nl.js`: map layers for the Netherlands

## Regional layers

All from `regions/nl.js` (endpoints, licences and open questions in `regions/nl.md`). Seen here on 2026-12-25, in a browser:

| Layer id and layer | What it showed in Amsterdam |
|---|---|
| `noise`: `rivm_20250101_Geluid_lden_wegverkeer_2022` | the ring road and main streets. Click at Dam: 63 dB |
| `railnoise`: `rivm_20250101_Geluid_lden_treinverkeer_2023` | the lines through Centraal. Click at Amsterdam Centraal: 69 dB |
| `heritage`: `PS.ProtectedSite` | thousands of monuments, the old town, Noord and Zuid. Click at Westerkerk: "Amsterdam - Binnen de Singelgracht" (1999) and the world heritage canal ring (2010). Click next to Dam: a national monument from 1970 |
| `flood100`: `ror3:t100_maximale_waterdiepte` | mostly shallow, deeper in some polders of Noord. Click in a polder in Waterland: 2 to 5 m |
| `flood1000`: `ror3:t1000_maximale_waterdiepte` | polders in Noord, Watergraafsmeer and Zuidoost. Click in Watergraafsmeer: 1.5 to 2 m. The old town stays dry |
| `flood10000`: `ror3:t10000_maximale_waterdiepte` | wider. Click in Watergraafsmeer: 2 to 5 m. Dam: nothing |
| `buildingyear`: `pand` | every building, from zoom 17. Click on the Royal Palace: 1655, meeting place |
| `dtm`: `dtm_05m` | Dam 2.6 m above NAP; Watergraafsmeer and the south-west are darkest. Nothing over the IJ |
| `geology`: `GKNederlandGeolVlak` | the whole city. Dam: sand and clay from an old tidal channel; west: coastal peat; Watergraafsmeer: old tidal clay and sand |
| `soil`: `soilarea` | only around the city: peat soils in Landelijk Noord (click: "Vlierveengronden op veenmosveen"). Blank in town, as the publisher says |
| `natura2000`: `natura2000` | only the water in the east. Click on the IJmeer: "Markermeer & IJmeer", for its birds |

## Searched, nothing usable

What was looked for in the whole country is in `regions/nl.md`. For the city itself:

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | The city's own monuments | `https://map.data.amsterdam.nl/maps/monumenten` | The city's WMS works and draws in EPSG:3857, but this map does not answer clicks (`queryable="0"`), and no licence was read for it | 2026-12-25 |
| rules | Zoning | data.overheid.nl, "Bestemmingsplannen Amsterdam" | Unknown licence, limited access | 2026-12-25 |
| surface | Land cover copy (`CITY.worldcover`) | ESA WorldCover on AWS | Open, but the machine used could not reach it. Run `scripts/clip-worldcover.py` | 2026-12-25 |

The city's map server (`https://map.data.amsterdam.nl/maps/<name>`) has more maps, such as street parking: worth a look.

## Local touches

- Transit: `transitous`, the default. On the live site GVB's trams, buses and metro answer, most with live times (2026-12-25).
- `HOUSING`: none. Home prices need a provider for the Netherlands in shared code.

## Saved data

- `data/osm/amsterdam/`: fetched 2026-12-25 by the "Refresh OpenStreetMap copies" job
- `data/buildings/amsterdam/`: footprints and heights, 2026-12-25 by the "Refresh saved buildings" job; drawn by `buildingheights`
- `data/overture/amsterdam/` (places OpenStreetMap lacks): made 2026-12-25 by the "Refresh Overture places" job

## Live check

On https://citycore.dev/amsterdam/, 2026-12-25, at Dam and at 52.35373, 4.94165 (Watergraafsmeer):

- **CORS: yes** for every service in `regions/nl.js`: all their cards answered, also the JSON of `heritage`. Watergraafsmeer: 3.6 m below
  NAP, water 1 to 1.5 m deep (`flood1000`) and 1.5 to 2 m (`flood10000`).
- `noise`, `flood1000` and the aerial photo were seen drawing. The other layers were only seen drawing when opened directly, before the merge.
- Open-Meteo's weather and height cards did not answer in the browser used ("The forecast service did not answer"); its air card did. That is a worldwide
  service, not something of this city.
