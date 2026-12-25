# Munich: data sources and checks

Notes for `cities/munich/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- munich` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 62428 "München" admin_level 6 (https://www.openstreetmap.org/relation/62428)
- Starting points: coordinates from Nominatim, 2026-12-25; the object ids are next to them in `city.js`.
- Aliases: `muenchen` and `munchen`, two ways to write München without the ü.

## Regional layers

Nine layers and the aerial photo come from `regions/de-bavaria.js`; endpoints, fields and licences are in
`regions/de-bavaria.md`. All were checked live at points in Munich on 2026-12-25, in a browser, because the sandbox
shell could not reach the servers:

| Layer | Point | Answer |
|---|---|---|
| `monuments` (`einzeldenkmalO`) | New Town Hall; 48.1093, 11.5590 | "Rathaus", Marienplatz 8; "Park", Isarauen 2 (the Flaucher) |
| `ensembles` (`bauensembleO`) | New Town Hall | "Altstadt München nach dem Wiederaufbau" |
| `relief` (`by_relief_schraeglicht`) | map of the Isar valley | the river banks and railway cuttings show |
| `reserves` (`naturschutzgebiet`) | 48.2200, 11.5760 | "Panzerwiese und Hartelholz" |
| `landscape` (`landschaftsschutzgebiet`) | 48.1090, 11.5560 | "Isarauen (...)" |
| `natura` (`fauna_flora_habitat_gebiet,vogelschutzgebiet`) | 48.1566, 11.4988 | "Nymphenburger Park mit Allee und Kapuzinerhölzl" |
| `flood100` (`hwgf_hq100`) | 48.1090, 11.5560 and Marienplatz | Isar, HQ 100; nothing at Marienplatz |
| `floodmax` (`hwgf_hqextrem`) | 48.1090, 11.5560 | Isar, HQ extrem |
| `geology` (`geoleinheit_dgk25`) | Marienplatz and six other places | gravel from the last ice age or younger; loess loam at 48.1280, 11.6050 |

The city's own layer:

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `landuse` | rules | City of Munich | `https://geoportal.muenchen.de/geoserver/plan/g_fnp/ows`, `g_fnp` | `text/plain`: `nutzung` (a code), `flaeche_qm`. Marienplatz: FUSS (pedestrian area); 48.1600, 11.5000: AG (public green) | Data licence Germany, attribution 2.0 (dl-de/by-2-0), in the [open data catalogue](https://opendata.muenchen.de/en/dataset/g_fnp/resource/8946e461-e82b-4751-94b3-f4db01e5fb22) | yes | 2026-12-25 |

- **Codes.** What each `nutzung` code means was read from the plan's own legend, `REQUEST=GetLegendGraphic&FORMAT=application/json`,
  which names every code. The English words are ours. All codes that start with `SO` (but `SOGR`) share one legend entry, "Sondergebiet" (special use).
- **Scale.** The layer has a `MinScaleDenominator` of 10 021 in GetCapabilities. Closer in, the service draws a scanned
  1:10 000 plan instead of the coloured areas (looked at in zoom 16). Clicks were read with a box of 150 m half-width, which
  keeps the scale above that limit: hence `radius` with `radiusForScale`.

**CORS**: yes, for all of them. Checked on 2026-12-25 on the published site, `https://citycore.dev/munich/`, by drilling the New Town Hall
(48.13779, 11.57536) and the Flaucher (48.10937, 11.55897). All nine clickable layers showed the servers' answers at the New Town Hall. Each time 16
of 17 readings came back; the missing one was the weather once and the air once, both from Open-Meteo. Seen drawing on the live map: the aerial photo,
`monuments`, `landuse`, `flood100` and `landscape`. The other layers were not switched on there.

- **To do, needs shared code:** where the landscape plan's stripes cover a spot, the `landuse` card ends with "Mapped here (no details returned)".
  The service then answers a second area that has only a number (`typ`), and that number means something else for stripes than for lines, so it is not shown.

## Searched, nothing usable

Bavaria-wide searches (noise, archaeology, drinking water, soil) are in `regions/de-bavaria.md`.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Detailed local plans (Bebauungspläne) | City of Munich, open data catalogue, through a web search | No map service found. The land-use plan is there instead | 2026-12-25 |

## Local touches

- Lookup links: GeoPortal München for the land-use plan, UmweltAtlas Bayern and BayernAtlas for the rest.
- Transit: `transitous`. [transitous.org/sources](https://transitous.org/sources/) lists Munich's buses, trams, U-Bahn and S-Bahn in the German timetable published by DELFI e.V. (read 2026-12-25). On the published site the S-Bahn, U-Bahn and trams around Marienplatz showed live times (2026-12-25).
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-25 by the repository's own jobs. City limits on the start map: from the saved boundary.
- `check-city` warns that `graph.json` (9.0 MB, about 3.0 MB compressed) and `places.json` (5.3 MB) are large. That is the size of the whole municipality, about 1.5 million
  people; the box is the municipality's own, so there is nothing to cut without leaving out a part of the city.
- German: `locales/de.json` and the German names in `lib/global-names.js` were written by an AI and have not been read by a native speaker.
