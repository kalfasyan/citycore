# Budapest: data sources and checks

Notes for `cities/budapest/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- budapest` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1244004 "Budapest", admin_level 8 (https://www.openstreetmap.org/relation/1244004).
- `tryHere`, OpenStreetMap, 2026-12-27: Parliament (relation 3199085), Central Market Hall (way 24323859), City Park (relation 13594890) and Keleti station
  (node 3141893115) from Nominatim; Buda Castle from the first lookup (`npm run new-city`).
- There is no region pack for Hungary yet: no national service passed every check (below).

## Regional layers

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/budapest/`.

## Works, but waits for a licence decision

The geological survey (SZTFH) runs three maps that would suit a Hungarian region pack. The first two were checked on 2026-12-27 in a browser (the boreholes were not tried): GetMap in EPSG:3857
draws over Budapest (although GetCapabilities of the first lists only CRS:84, EPSG:4326 and EPSG:23700) and GetFeatureInfo answers. They were left out
because the publisher contradicts itself on reuse. Its [map portal](https://map.hugeo.hu/) says the maps are its intellectual property and asks to be
contacted before any "official use". Its own catalogue records for the first and third say "no conditions apply". **Needs a person**: ask terkepszerver@sztfh.hu.

| Stratum | Map | Endpoint and layer | Click answer | What the catalogue says |
|---|---|---|---|---|
| underground | Geological map 1:100 000 | `https://map.hugeo.hu/arcgis/services/fdt100/fdt_100/MapServer/WMSServer`, `1` | `application/geo+json`: `Név`, `Litológia` | "no conditions apply" ([record](https://metadata.europe-geology.eu/record/full/68ff6dfe-431c-4272-8659-67520a010e58), dated 2026-05-27) |
| water | Depth of the groundwater | `https://map.hugeo.hu/arcgis/services/tvz/tvz100_all/MapServer/WMSServer`, `0` | `application/geo+json`: `Talajvíz mélysége` ("5 – 10 m" east of the Danube) | no record found for this service |
| underground | Boreholes | `https://map.hugeo.hu/arcgis/services/furas/map_frs_fdt_web_mercator/MapServer/WMSServer` | not tried | "no conditions to access and use" ([record](https://metadata.europe-geology.eu/record/full/8c4af01f-236e-4b92-a4f5-c4975abd4837)) |

CORS was not checked for any of them.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| surface | Aerial photo | Lechner Knowledge Centre, `https://inspire.lechnerkozpont.hu/geoserver` | The photos are no longer served, only their outlines ([noted by others](https://github.com/versatiles-org/orthophotos/issues/90) in November 2026); newer photos are paid | 2026-12-27 |
| surface | Land cover, `LC:LC.LandCoverSurfaces` | the same server | Works and is open (CC BY 4.0 and CC0 both named in its [record](https://inspire-geoportal.ec.europa.eu/srv/api/records/ed80c2d6-242c-4ebe-be04-e90d3068d576)), but it shows 1998-99 and answers with a bare code number: it would mislead | 2026-12-27 |
| surface | Terrain (`EL.DEM25`), contour lines, land parcels | the same server | Terrain draws as a near-black picture of 25 m cells; contour lines and parcels drew nothing over Budapest | 2026-12-27 |
| outdoors | Natura 2000 and protected areas | Ministry of Agriculture, `http://webgis.okir.hu/geoserver/inspireNatura2000/ows` and `.../inspire/ows` | HTTP 502 on both, also when tried again an hour later. **Worth another try** | 2026-12-27 |
| water | Flood hazard and risk | Water Directorate (OVF), `https://geoportal.vizugy.hu/arcgis/rest/services` | The server drops the connection, also an hour later. **Worth another try** | 2026-12-27 |
| rules, water, outdoors | EU copies: noise, floods, Natura 2000 | European Environment Agency, `noise.`, `water.` and `bio.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-27 |
| rules | Noise map 2017 and 2022 | https://zajterkepek.hu | Reports and pictures; no map service or licence found | 2026-12-27 |
| rules, outdoors | Zoning (TSZT, FRSZ), locally protected nature | the city's own [map applications](https://budapest.hu/fejlesztesek/varosfejlesztes-es-varosrendezes/terinformatikai-alkalmazasok) | Viewers "for information"; no open licence found in a search, services not opened | 2026-12-27 |

So the strata `rules`, `water`, `outdoors` and `underground` have no layer of their own yet.

## Local touches

- Transit: Transitous lists the city's operator BKK (with live times), MÁV trains and regional buses
  ([feeds/hu.json](https://github.com/public-transport/transitous/blob/main/feeds/hu.json), a copy of 2026-10-30 read on 2026-12-27).
- Languages: English and Hungarian. The Hungarian texts (`locales/hu.json`, and the names in `lib/global-names.js` and `city.js`) were written by an AI
  and not yet read by a native speaker.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 47.34 18.92 47.62 19.34 --out data/worldcover-budapest.tif` and add the line it prints to `CITY`.
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-27 by the GitHub jobs.

## Remaining warnings of the city check

- `places.json` (5.0 MB) and `graph.json` (6.0 MB) are large: Budapest is a big city, and the bounds already follow the municipality's limits, so
  they were not made tighter.
