# Vienna: data sources and checks

Notes for `cities/vienna/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- vienna` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 109166 "Wien" admin_level 4 (https://www.openstreetmap.org/relation/109166)
- Starting points: coordinates from Nominatim, 2026-12-26; the object ids are next to them in `city.js`.
- Aliases: `wien` (German, Danish, Swedish), `wenen` (Dutch), `vienne` (French), `viena` (Spanish, Portuguese).

- **Remaining check-city warnings:** `places.json` (7.8 MB) and `graph.json` (8.9 MB) are large to download. The box already fits the municipality tightly; Vienna is simply a big city, so they stay.

## Regional layers

The aerial photo comes from `regions/at.js`. The rest are the city's own, all from one service of the City of Vienna,
`https://data.wien.gv.at/daten/wms`, checked 2026-12-26 in a browser because the sandbox shell could not reach it.
For each one a map picture (GetMap, WMS 1.3.0, EPSG:3857) was looked at. Licence: CC BY 4.0, which the
city's [open data page](https://digitales.wien.gv.at/open-data/) gives as its usual licence (read the same day).
The catalogue entry of each single data set was not opened.

| Layer id | Stratum | Layer | Click answer (`text/plain`), at x, y in EPSG:3857 |
|---|---|---|---|
| `landuse` | rules | `GENFLWIDMUNGOGD` | `widmungsklasse_txt`, `WIDMUNG_TXT`. 1825640, 6141687 (Prater): "Erholungsgebiet Sport- und Spielplätze" |
| `zones` | rules | `SCHUTZZONEOGD` | `SLANG`. 1822000, 6141625: "1. Innere Stadt" |
| `worldheritage` | rules | `WELTKULTERBEOGD` | `BEZEICHNUNG`. Same point: "Kernzone Innere Stadt" |
| `floods` | water | `HWASSERFLUTOGD` | not asked by the app, see below. 1841875, 6130750 (Lobau): three records, HQ30, HQ100 and HQ300, Donau |
| `waterprotection` | water | `WASSERSCHUTZOGD` | not asked by the app, see below. 1821250, 6131500: "Heilquelle Wien Oberlaa" |
| `landscape` | outdoors | `LANDSCHUTZGEBOGD` | `BEZEICHNUNG`. 1815625, 6137125: "LSG Hietzing, Teil C, ... Schönbrunn" |
| `reserves` | outdoors | `NATURSCHUTZGEBOGD` | `BEZEICHNUNG`. 1805500, 6136000: "Naturschutzgebiet Lainzer Tiergarten" |
| `natura` | outdoors | `NATURA2TOGD` | `BEZEICHNUNG`. 1805500, 6136000: "Naturschutzgebiet Lainzer Tiergarten" |
| `groundheat` | underground | `ERDWAERMEPOTOGD` | `WLF_200m`, `TYP`. 1822000, 6141625: 1,85, "Bewilligungspflicht" |

- **CORS**: yes. Checked 2026-12-26 on the published site, `https://citycore.dev/vienna/`, by drilling the Stephansdom (48.20849, 16.37313) and
  the Lainzer Tiergarten (48.1748, 16.2193). The cards that ask showed the server's answers, and "Nothing mapped at this spot" where that is so.
  Seen drawing: the aerial photo, `floods` with its key, `landuse` and the nature layers. 13 of 15 readings came back each time; the
  weather and the height, both from Open-Meteo, had not answered after about 15 seconds. The Water part of the core sample is empty, as both its layers are map only.
- **Layer names.** GetCapabilities downloads as a file, which the browser could not show. The names were read in the search
  engine's copy of it and in the [Spatineo directory](https://directory.spatineo.com/service/1904/), and each one used here then answered live.
- **Two addresses.** The newer address, `https://data.wien.gv.at/daten/geo`, gave HTTP 500 for most requests that day. `daten/wms` was steady.
- **Empty spots.** Where nothing is mapped, `text/plain` answers HTTP 400 and `text/xml` an empty list. `text/html` never loaded.
- **To do, needs shared code: several records in one answer.** `js/wms.js` reads this server's `text/plain` as one record. With two or
  more it shows the wrong values or "nothing mapped". Flood areas lie on top of each other, and water protection areas can, so
  those two layers are map only. The others are asked in a 3 m box, so that this can only happen right at a border. Once
  `parseInfo` reads several records, set `query: true` on both.

## Searched, nothing usable

National geology and flood maps are in `regions/at.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Noise | City of Vienna, same service | Only noise walls (`LAERMSCHUTZOGD`), no noise map | 2026-12-26 |
| outdoors | National park (`NATIONALPARKOGD_B`) | same service | Answers clicks ("Naturzone" in the Lobau) but draws an empty picture | 2026-12-26 |
| surface | Heat map of the city (`STADTKLIMAANALYSEOGD`) | same service | It draws, but its legend has only "Red, Green, Blue", so its colours cannot be explained | 2026-12-26 |
| surface | Age of buildings (`BAUPERIODEDETAILOGD`, `GEBAEUDEINFOOGD`) | same service | Both drew an empty picture | 2026-12-26 |
| water | Danger zones along the streams (`HWGEFAHRZOGD`) | same service | Draws (Liesing and western streams). Left out: its legend and clicks were not read, and `floods` covers the stratum | 2026-12-26 |
| underground | Soil, geology | same service | No such layer; `groundheat` is there instead | 2026-12-26 |

## Saved data

OpenStreetMap copies, Overture places and Overture buildings were saved by the GitHub jobs on 2026-12-26. `buildingheights` (from `regions/at.js`) draws the last one.

## Local touches

- Transit: `transitous`. [transitous.org/sources](https://transitous.org/sources/) has a section for Austria (seen 2026-12-26); the operators in it were not read. On the published site U-Bahn, S-Bahn, trams and buses showed departures at Stephansplatz and Praterstern (same day).
- Lookup link: ViennaGIS, https://www.wien.gv.at/viennagis/. Found through a web search (2026-12-26); `www.wien.gv.at` would not open in the browser used here, so the page itself was not looked at.
