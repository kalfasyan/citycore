# Zagreb: data sources and checks

Notes for `cities/zagreb/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- zagreb` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 226224 "Grad Zagreb" admin_level 4 (https://www.openstreetmap.org/relation/226224):
  the City of Zagreb, with Sesvete, Medvednica's southern slope and the villages to the south.
- `tryHere`: coordinates from OpenStreetMap through Nominatim, 2026-12-26; the ids are next to each in `city.js`. The station was picked by
  `new-city` through Overpass.
- Aliases: `zagabria` (Italian) and `agram` (the older German name).
- Region pack: `regions/hr.js` (Croatia, made for this city).
- `check-city` warns that `data/osm/zagreb/graph.json` (streets and paths, for walking areas and loops) is 5.3 MB. The City of Zagreb is large
  (641 km²) and the whole of it stays on the map. The file is compressed on the way to visitors.

## Regional layers

Checked 2026-12-26 in a browser against the live servers (this session's shell could not reach them): GetCapabilities read, a map picture
(GetMap in EPSG:3857) looked at over the city, and a click (GetFeatureInfo) read where the layer answers. CORS: **no**, see
"Live check". All are from the City of Zagreb; "no conditions" is short for "nema uvjeta za pristup i korištenje" (no conditions for
access and use), the terms given in the national metadata catalogue (NIPP).

| Layer id | Stratum | Endpoint and layer | Click answer (`text/plain`) | Terms |
|---|---|---|---|---|
| `plan` | rules | `https://geoportal.zagreb.hr/Public/GUPZagreb_Public/MapServer/WMSServer`, `Namjena_GUP_Zg_2025` | `layer`: "MJESOVITA NAMJENA GRADSKOG SREDIŠTA" (45.8075, 15.98), "GOSPODARSKA NAMJENA - POSLOVNA - K1" (45.7815, 15.9726) | no conditions ([record](https://geoportal.nipp.hr/geonetwork/srv/hrv/catalog.search#/metadata/083f1948-17be-4fe4-baa8-0ac0c30c7d7c)) |
| `nature` | outdoors | same endpoint, `Zastita_prirode_poligon_GUP_Zg_2025` | `layer`: "SPOMENIK PARKOVNE ARHITEKTURE" (Maksimir, 45.8265, 16.0195), "PARK ŠUMA" | same |
| `wellzones` | water | same endpoint, `Vodozastitno_podrucje_GUP_Zg_2025` | `zona`: "III.", `vodocrpili`: the names of the wells (45.80, 16.00) | same |
| `roadnoise` | rules | `https://geoportal.zagreb.hr/Public/StrategijskoPlaniranje_Public/MapServer/WMSServer`, `R3_Cestovni_promet_Lnight` | none: a picture (`queryable="0"`) | no conditions ([record](https://geoportal.nipp.hr/geonetwork/srv/hrv/catalog.search#/metadata/6a586cec-3432-4dce-aa85-5d13aca4dfb2)) |
| `railnoise` | rules | same endpoint, `R3_Zeljeznicki_promet_Lnight` | `lnight`: 65.0 beside the line west of the main station | same |
| `aerial` | surface | `https://geoportal.zagreb.hr/Public/Ortofoto2018_Public/MapServer/WMSServer`, `ZGCDOF2018` | not asked: a photo | no conditions ([record](https://geoportal.nipp.hr/geonetwork/srv/hrv/catalog.search#/metadata/d65ccc1b-9f5f-4a68-8a9d-63a04fec679c)) |

From the pack: `buildingheights` (surface), building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/zagreb/` on 2026-12-26,
release 2026-12-16.0: 270,556 buildings, a height or floors known for 8,288 of them, so most of the map is grey. And `heritage` answered at the cathedral ("Kompleks Katedrale Uznesenja Marijina", Z-202) and near the main station ("Zelena potkova", Z-1536).

- **EPSG:3857 is not listed** in the GetCapabilities of the city's three services (they list 4326, 3765 and CRS:84), but every layer above
  drew in it and answered clicks in it, 2026-12-26. If a layer goes blank one day, look here first.
- **The city's geoportal was renewed on 2026-11-23.** These addresses, listed in NIPP, still work; the one for "Planirana namjena površina
  2020" now leads to the home page.
- **Plan (GUP):** the version published in the city gazette 28/2025. It covers the built-up city only. Sesvete has a plan of its own on the
  geoportal, not added.
- **Noise:** the third round of the EU noise maps, data of 2017. A report of the fourth round (June 2024) is on eko.zagreb.hr; no map service
  of it was found. The steps are labelled 55, 60, ... 80 or more; whether "55" means 55 to 59 or 50 to 55 is not stated, so the texts
  speak of steps. **For a person to confirm** with the city.
- **Colours** of the keys come from the services' own legends; those of `wellzones` were mixed with white, as the map draws them see-through.
- `aerial` shows the city before the earthquake of 22 March 2020. The city lists a 2022 photo too, but its address could not be read.

## Searched, nothing usable

National services (floods, geology, protected areas, aerial photos of 2022): see `regions/hr.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| underground | Engineering geology of the city, landslides | the city's geoportal has a viewer, "Detaljna inženjerskogeološka karta" | no map service in its list of WMS services. The national geological map states no terms (`regions/hr.md`), so this stratum is empty | 2026-12-26 |
| water | Flood areas | the plan's layer `Akumulacije_Poplave_HE_GUP_Zg_2025` | shows reservoirs, not where it floods. The national flood maps state no licence (`regions/hr.md`) | 2026-12-26 |
| surface | Terrain and surface models | geoportal.zagreb.hr lists both (DMR, DMP) | not tested: time. **Worth another look** | 2026-12-26 |

## Local touches

- Transit: Transitous has the trams and buses of ZET (`hr-zet`), seen as stops on Ban Jelačić Square, 2026-12-26.
- Languages: English and Croatian. The Croatian texts (`locales/hr.json`, and the names in `lib/global-names.js`, `regions/hr.js` and
  `city.js`) and the English glossary were written by an AI and not yet read by a native speaker.

## Live check

Done 2026-12-26 in a browser on https://citycore.dev/zagreb/, after the merge (#233).

- **Drawing: yes.** `plan`, `roadnoise`, `railnoise`, `aerial`, `nature`, `wellzones`, `heritage` and `buildingheights` all draw.
- **Shared cards: yes.** At Zagreb Cathedral (45.81446, 15.97986) the nearby places, cityScore, routes, ZET departures (some of them live),
  weather, air and height answered. The page also works in Croatian.
- **Clicks on the Croatian services: no.** At the cathedral, `plan`, `railnoise`, `nature`, `wellzones` (geoportal.zagreb.hr) and `heritage`
  (geoportal.kulturnadobra.hr) said "Live lookup blocked or unreachable" and showed their look-up link. The same kind of request answers
  when opened directly, so the likely cause is that these servers send no CORS header; the browser's own error text could not be read.
  Checked at one spot. The layers stay on, because the map and its key work without it.

To make the cards answer, the City of Zagreb and the Ministry of Culture and Media would have to allow requests from other websites (CORS).
