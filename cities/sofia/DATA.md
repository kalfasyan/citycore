# Sofia: data sources and checks

Notes for `cities/sofia/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- sofia` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 4283101 "София", admin_level 8 (https://www.openstreetmap.org/relation/4283101). It is the
  territory of the city itself. Sofia Municipality (Столична община) is larger, with villages and most of Vitosha, and is not covered.
- `tryHere`, OpenStreetMap, 2026-12-26: Alexander Nevsky (way 155447771), Zhenski Pazar (way 267646679), Borisova Gradina (relation 14376983), from
  Nominatim; the Roman amphitheatre and the Central Station from the first lookup (`npm run new-city`).
- Region pack: `regions/bg.js` (Bulgaria, made for this city).

## Regional layers

From the pack, seen at points in this city on 2026-12-26, in a browser (endpoints and licences in `regions/bg.md`):

| Layer id | Layer | What it showed in Sofia |
|---|---|---|
| `groundwater` | `inspire:AM.WaterBodyForWFD.WFDGroundWaterBody` | South of the National Palace of Culture (42.6827, 23.3212): "Porous water in Neogene of Sofiiska valley" and "Porous water in Neogene-Quaternary of Sofiiska valley" |
| `industry` | `inspire:PF.ProductionSiteIEDInstallations` | seven points in and around the city, among them the district heating plants "Sofia power station" and "Sofia East power station" |

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/sofia/` on 2026-12-26.

## Searched, nothing usable

National services (cadastre, floods, noise, aerial photo, geology, soil, protected areas): see `regions/bg.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules, surface, outdoors | The city's open data: aerial photos 2024, 2020 and 2011 (WMS), cultural monuments, green areas, addresses | GIS Sofia, on https://urbandata.sofia.bg | The city's general terms name CC BY 4.0, but the portal asks visitors to type a code from a picture, so it was not opened. The addresses of the services are not known. **Needs a person**: the best thing to add next | 2026-12-26 |
| rules | Zoning and the general plan (ОУП) | Sofiaplan, https://sofiaplan.bg | Its [terms](https://sofiaplan.bg/en/right-of-use-for-published-materials/) ask for a credit but name no licence, so its data was not used | 2026-12-26 |

So the strata `water` and `outdoors` have no layer of their own yet.

## Local touches

- Transit: Transitous lists the city's own feed (Център за градска мобилност, `gtfs.sofiatraffic.bg`, with live times) and the trains of БДЖ
  (https://transitous.org/sources/, 2026-12-26).
- Languages: English and Bulgarian. The Bulgarian texts (`locales/bg.json`, and the names in `lib/global-names.js`, `regions/bg.js` and `city.js`)
  were written by an AI and not yet read by a native speaker.
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-26 by the GitHub jobs.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 42.55 23.16 42.87 23.63 --out data/worldcover-sofia.tif` and add the line it prints to `CITY`.

## Live check

On https://citycore.dev/sofia/, 2026-12-26, at Alexander Nevsky Cathedral (42.6958, 23.3328), in a browser running in the cloud:

- **CORS: yes** for `groundwater` and `industry`: both cards answered. Groundwater: the two bodies of the Sofia valley. Industry: no site at this spot.
- The three layers draw: buildings by height, groundwater, and the industrial sites with their names.
- Departures nearby came with live times. The Bulgarian version opens with `?lang=bg`.
- Open-Meteo's weather and height did not answer in that browser; its air quality did. The same happened in other cities checked from there.
