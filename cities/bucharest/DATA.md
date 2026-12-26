# Bucharest: data sources and checks

Notes for `cities/bucharest/city.js`. Layers from a region pack are written up in `regions/ro.md`: here is only what was checked at a
point in this city. Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 377733 "București", admin_level 4 (https://www.openstreetmap.org/relation/377733).
- `tryHere`: Nominatim, 2026-12-26: Ateneul Român (way 16291602), Parcul Cișmigiu (way 16291869), Palatul Parlamentului (relation 2230391),
  Parcul Natural Văcărești (way 88105780), Muzeul Național al Satului (way 29701978).
- Region pack: `regions/ro.js` (Romania, made for this city).

## Regional layers

From the pack, seen in this city on 2026-12-26 in a browser (endpoints and licences in `regions/ro.md`):

| Layer id | Layer | What it showed in Bucharest |
|---|---|---|
| `protectednature` | `11` | one area in the city's box: "Parcul Natural Văcărești", Hotărârea de guvern nr. 349/2016 (clicked at 44.400, 26.132) |
| `roadnoise` | `1` | the ring road and the ends of the main roads into town, nothing in the centre. DN1 at Băneasa: bands 55 to 70. The ring road in the north: 55 to 75. |

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/bucharest/` on 2026-12-26, release 2026-12-16.0.

**Live check, 2026-12-26**, https://citycore.dev/bucharest/ in a browser:

- **CORS: yes** for `protectednature` and `roadnoise`: their cards answered. Văcărești (44.4000, 26.1320): "Parcul Natural Văcărești". The ring
  road in the north (44.5393, 26.1054): 75 dB, with the noise bands drawn along the road.
- `buildingheights` draws in the centre. Buses at Universitate had live times. Romanian works, also from https://citycore.dev/bucuresti/.
- Open-Meteo's weather and height did not answer in that browser, at any of the spots (air quality did at two of three). It is the worldwide service that
  every city uses, so nothing here to repair.

## Searched, nothing usable

Floods, aerial photos, geology and monuments of the whole country: see `regions/ro.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Noise map of the city (2018, and the newer one) | [hartiacustice.pmb.ro](https://hartiacustice.pmb.ro/docs/Raport_III.pdf), web search | only PDF reports found, no map service and no licence. **Needs a person**: ask the city hall for the data | 2026-12-26 |
| rules | Town plan (PUG) and protected built areas | web search | no open map service found | 2026-12-26 |

So the strata `water` and `underground` have no layer of their own yet, and `surface` has only the worldwide ones.

## Local touches

- Transit: Transitous has the city's buses and metro (`ro-Bucuresti-Ilfov`), seen as stops at Universitate, 2026-12-26.
- Languages: English and Romanian. The Romanian texts (`locales/ro.json`, the names in `lib/global-names.js`, `regions/ro.js`) and the search
  words were written by an AI and not yet read by a native speaker.

## Remaining warning of the city check

- `data/osm/bucharest/: missing routes`: OpenStreetMap's server gave an empty answer for signposted walking and cycling routes in the city's
  box, in the saved-data job and again by hand on 2026-12-26, so no file was written. A separate count to confirm it failed (server busy). The
  weekly refresh asks again.
