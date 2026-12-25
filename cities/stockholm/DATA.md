# Stockholm: data sources and checks

Notes for `cities/stockholm/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- stockholm` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 398021 "Stockholms kommun" admin_level 7 (https://www.openstreetmap.org/relation/398021)
- Start view: Stortorget in Gamla stan (way 332635708)
- `tryHere`: Stadshuset (coordinates from the lookup of relation 29368), Stortorget (way 332635708), Vasamuseet (way 27288534),
  Monteliusvägen (way 144024295), Skogskyrkogården (way 1349122414), coordinates from Nominatim, 2026-12-25
- Region pack `regions/se.js`: 8 map layers for Sweden

## Regional layers

All from `regions/se.js` (endpoints, licences and open questions in `regions/se.md`). Seen here on 2026-12-25, in a browser; CORS was
not checked:

| Layer id and layer | What it showed in Stockholm |
|---|---|
| `monuments`: `byggnadsminne,statligt_byggnadsminne,kyrkligt_kulturminne` | the palace, Skeppsholmen and many buildings in the centre. Click at 59.3258, 18.0704: "Storkyrkan (Sankt Nikolai kyrka)", Kyrkligt kulturminne |
| `remains`: `lamningar_v1:fornlamning` | the ground under the old town, and dots across the city. Click at 59.3251, 18.0710: "Stadslager", Stockholm 103:1 |
| `flood100`: `NZ_Oversvamning_100` | Bällstaån in the north-west and the Tyresån lakes in the south-east (click at 59.228, 18.108: 100 years, flood). Nothing along Mälaren or the Baltic: they are not in this map, which is not the same as safe |
| `floodmax`: `NZ_Oversvamning_BHF` | the same waters, wider. Click at 59.228, 18.108: > 10 000 years, flood |
| `waterprotection`: `Vattenskyddsomrade` | click at 59.33, 17.85: "Östra Mälaren", in force |
| `reserves`: `Naturreservat,Kulturreservat` | many. Click at 59.3395, 17.915: "Judarskogen", decided 1995-06-21 |
| `soil`: `jord:SE.GOV.SGU.JORD.GRUNDLAGER.25K` | clicks at 59.3275, 18.0549 and 59.3251, 18.0710: "Fyllning" (filled ground) |
| `bedrock`: `SE.GOV.SGU.BERG.GEOLOGISK_ENHET.YTA.50K` | click at 59.3251, 18.0710: "Vacka", 1.92 to 1.87 billion years old |

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Traffic noise (Bullerkartan 2022) | the city's environment department, `https://kartor.miljo.stockholm.se/geoserver/ows`, layer `buller2022vag_tag_leq_24hview` seen in a search result | **First thing to try again.** The server timed out from our browser, twice. Sweden's data portal seems to mark it CC0; ArcGIS Hub says "No License Provided": read the licence too | 2026-12-25 |
| water | Cloudburst floods (skyfallsmodell), 100-year rain | the traffic office's open data, `https://openstreetgs.stockholm.se/home/Data` | A WMS exists, but its address carries an API key, and this map uses none | 2026-12-25 |
| water | High water in Mälaren and the Baltic, new hazard maps of June 2026 | Översvämningsportalen, `https://kartor.mcf.se/oversvamningsportal/` | Published there; the site timed out from our browser, so no map service was found | 2026-12-25 |
| rules | Zoning (detaljplaner) | Lantmäteriet's national service (`api.lantmateriet.se`) | Lantmäteriet's services need an account; the city's own plan service was not looked for | 2026-12-25 |
| surface | Land cover copy (`CITY.worldcover`) | ESA WorldCover on AWS | Open, but the machine used could not reach it. Run `scripts/clip-worldcover.py` | 2026-12-25 |

## Local touches

- Transit: Transitous lists Trafiklab's national timetable for Sweden (transitous.org/sources, 2026-12-25). Its answer for a stop in
  Stockholm was not checked.
- The Swedish texts (`locales/sv.json`, and the names in `lib/global-names.js` and `regions/se.js`) were written by an AI and not yet
  read by a native speaker.
- `CITY.stopWords`: `js/stopwords.js` has no Swedish yet, so the city brings its own.
- `data/osm/stockholm/` was fetched 2026-12-25. `biz_notary` has no file: OpenStreetMap has no notary mapped in the city (Sweden has
  only a few, appointed by the county), so `check-city` keeps one warning about it.
