# Vilnius: data sources and checks

Notes for `cities/vilnius/city.js`. Layers from a region pack are written up in `regions/lt.md`: here is only what was checked at a
point in this city. Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1529146 "Vilnius", admin_level 8 (https://www.openstreetmap.org/relation/1529146).
- `tryHere`: Nominatim, 2026-12-27: Vilniaus aukštutinė pilis (Gediminas castle), the cathedral (way 4870323), Halės turgus (way 26282639),
  Vingio parkas (relation 3662657), TV bokštas (node 4515277514).
- Region pack: `regions/lt.js` (Lithuania, made for this city).

## Regional layers

From the pack, seen in this city on 2026-12-27 in a browser (endpoints and licences in `regions/lt.md`):

| Layer id | Layer | What it showed in Vilnius |
|---|---|---|
| `noise` | `HH.HealthDeterminantMeasure.Noise` | bands along the streets of the centre; at 54.6801, 25.2818 whole-day bands 70 and 75 dB, night bands 60 and 65 |
| `flood` | `NZ.Flood` | the Neris with a narrow strip of its banks; in the river near the centre all three chances (10, 100, 1000 years). 56 areas touch the city's box |
| `unstableground` | the three layers | about ten areas: a landslide slope and soft ground beside the Neris in the west, ground affected by pumping groundwater in the south-west |

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), in `data/buildings/vilnius/`.

**Live check, 2026-12-27**, https://citycore.dev/vilnius/?lang=lt in a browser, at Kalvarijų g. 11 (54.6942, 25.2817):

- `noise` draws along the streets, `flood` along the Neris at Žaliasis tiltas, and `buildingheights` around it. **CORS: no** for the national server, so its cards say so and link out (`regions/lt.md`).
- Weather, air quality, everyday places, cityScore and signposted routes answered. Bus stops had live times (Lvivo st., Žaliasis tiltas, Europos aikštė).
- Lithuanian works.

## Searched, nothing usable

What covers the whole country (nature, heritage, geology, aerial photos): see `regions/lt.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | General plan 2021 (functional zones) | `atviras.vplanas.lt` and `gis.vplanas.lt`, ArcGIS REST | the map exists ("BP 2021 funkcinės zonos") but no WMS and no licence was found for this edition; one server gave an error. **Needs a person**: ask SĮ "Vilniaus planas" | 2026-12-27 |
| rules | The city's own noise map | [data.gov.lt/datasets/3789](https://data.gov.lt/datasets/3789/) | CC BY-ND 4.0, which does not allow adaptations; the national noise map covers the city | 2026-12-27 |
| rules | Older city noise map (2011), quiet zones | [data-vplanas.opendata.arcgis.com](https://data-vplanas.opendata.arcgis.com) | reuse allowed, but old, and no WMS | 2026-12-27 |

So the stratum `outdoors` has no layer of its own yet, and `surface` has only the worldwide ones.

## Local touches

- Transit: Transitous has the city's operators (`vilnius` in its [feed list](https://github.com/public-transport/transitous/blob/main/feeds/lt.json)), 2026-12-27.
- Languages: English and Lithuanian. The Lithuanian texts (`locales/lt.json`, the names in `lib/global-names.js`, `regions/lt.js`) and the search
  words were written by an AI and not yet read by a native speaker.

Saved data, made by the repository's workflows on 2026-12-27: `data/osm/vilnius/`, `data/overture/vilnius/`, `data/buildings/vilnius/` (`buildingheights`).

## Remaining warning of the city check

- `data/osm/vilnius/: missing biz_physio`: OpenStreetMap's server gave an empty answer for physiotherapists in the city, in the saved-data job and
  again by hand on 2026-12-27, so no file was written. The next refresh of the saved copies asks again (the weekly one is paused since #244).

The browser check (`npm run smoke`) was run with `--offline` on 2026-12-27 and passes. Online, in a workspace that cannot reach outside services, it fails on radar,
satellite and dog parks for this city and for Bucharest alike.
