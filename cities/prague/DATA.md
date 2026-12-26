# Prague: data sources and checks

Notes for `cities/prague/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- prague` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 435514 "Praha" admin_level 4 (https://www.openstreetmap.org/relation/435514)
- `tryHere`: Pražský hrad (way 1568419131), Karlův most (way 119016167), Staroměstské náměstí (relation 2362716), Petřínská rozhledna
  (way 7645353), Tančící dům (relation 6751056), coordinates from Nominatim, 2026-12-26
- Region pack `regions/cz.js`: base maps and map layers for Czechia

## Regional layers

All but `flood` come from `regions/cz.js` (endpoints, licences and open questions in `regions/cz.md`). Seen here on 2026-12-26, in a browser:

| Layer id and layer | What it showed in Prague |
|---|---|
| `noise`: `Aglomerace_Celek_Ldvn`, `0` | the whole centre: main roads and railways blue and purple, parks without colour. No click answer |
| `relief`: `dmr5g:GrayscaleHillshade` | the castle hill, Petřín and the Vltava's banks |
| `geology`: `geologicka_mapa50`, `0` | the river terraces and the older rock around. Click at 50.0866, 14.4207: "navážka, halda, výsypka, odval" (filled ground), kvartér |
| `radon`: `radon50`, `1` | mostly medium, low in the north-west, high in small areas in the south. Click at 50.0866, 14.4207: index 2 (medium) |
| `ortho`, `topo` (base maps) | one tile each over the Old Town |
| `flood` | see below |

Prague's own layer, `flood` (water): the extent of a 100-year flood. Publisher: VÚV TGM, for the Ministry of the Environment. Endpoint
`https://ags.vuv.cz/arcgis/rest/services/inspire/FD_FA/MapServer/0`, asked as GeoJSON for the river stretch `CZ_5000_PVL-12-13-15` (Vltava and
Berounka) and saved weekly in `cities/prague/feeds/flood.json`. Licence CC BY 4.0
([record](https://inspire-geoportal.ec.europa.eu/srv/api/records/CZ-VUV-MD-FD-FA/formatters/xml)); the source to name is the Ministry of the
Environment of the Czech Republic. The data are from the first round of flood maps, 2013. Checked 2026-12-26: a point on the Vltava by Charles Bridge
(50.0866, 14.4095) is inside. Kampa (50.0845, 14.4078)
and Karlín (50.0925, 14.4500) are outside, on the publisher's server as in our copy, though the flood of 2002 reached both (from general
knowledge, not from this source; perhaps the zone counts on the flood barriers built since: **for the keeper to confirm**). Small streams (Botič,
Rokytka) are not in it. The texts say so: keep it that way.

Saved data, made by the repository's workflows on 2026-12-26: `data/osm/prague/`, `data/overture/prague/`, `data/buildings/prague/`
(`buildingheights`) and `cities/prague/feeds/flood.json`.

## Live check

https://citycore.dev/prague/ on 2026-12-26, in a browser: at the Old Town Square (50.0866, 14.4207) all 11 readings answered, among them
`geology` (filled ground, Quaternary) and `radon` (medium), so CORS works for both. `flood`, `noise`, `relief`, `geology`, `radon`,
`buildingheights` and both base maps were on and drew. Live departures came from Transitous. The Czech interface was looked at.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water, outdoors | The city's own flood zones by category (Q20, Q50, Q100, Q2002) and nature parks (Přírodní parky) | Geoportal Praha (IPR Praha), datasets 7a4bf2d99de44645ac5768f65d8a9692, c9dc5fa395b2478a8db0a7cc5be0e447, 48719ca373c947f99d3fbdcf341c07f2 | **Open, CC BY, and better than what we have**, but the server that hands them out (`mp.iprpraha.cz`) bars automated reading in its robots.txt, so no weekly copy was set up. **Worth asking** IPR Praha (info@geoportalpraha.cz). The WMS (`gs-pub.praha.eu`) dropped every connection from here | 2026-12-26 |
| rules | Zoning (Územní plán, výkres č. 4) | Geoportal Praha, dataset dbf6cdbe75ef4f229ec7b689f06c8bc6: tiles on `gs-pub.praha.eu` | The server dropped every connection from here, and the record names no licence. Its grid is S-JTSK. **Worth another look** | 2026-12-26 |
| rules | Heritage (Památky) | Geoportal Praha, dataset a12329b33b134da0a100842b637a3ab3 | Every dataset in it is marked "Non-open data". The national institute: see `regions/cz.md` | 2026-12-26 |
| outdoors | Protected nature | Geoportal Praha, dataset f455bfa038f04a35a53427ed8e0492fa | Most of it is marked "Non-open data"; the nature parks: see the first row | 2026-12-26 |
| water | Small streams | Geoportal Praha, "Záplavové území - drobné vodní toky" | Marked "Non-open data" | 2026-12-26 |
| surface | Land cover copy (`CITY.worldcover`) | ESA WorldCover on AWS | Not made. Run `scripts/clip-worldcover.py` | 2026-12-26 |

## Local touches

- Emergency number: 112, from `lib/countries.js`.
- Transit: `transitous`, the default. Answered with live times for buses at the Old Town Square, 2026-12-26.
- `CITY.stopWords`: `js/stopwords.js` has no Czech yet, so the city brings its own.
- `LOOKUP.default`: Geoportal Praha, the city's own map portal.
- The Czech texts (`locales/cs.json`, and the names in `lib/global-names.js`, `regions/cz.js` and here) were written by an AI and not yet
  read by a native speaker.

## Warnings that stay

- `data/osm/prague/places.json` (5.9 MB) and `graph.json` (9.8 MB) are large: Prague is a big city, and the box is the municipality's own.
- `npm run finish-city` was run with `--offline`: the shell could not reach the map services, which were checked in a browser instead.
