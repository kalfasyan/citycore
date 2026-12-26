# Ljubljana: data sources and checks

Notes for `cities/ljubljana/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- ljubljana` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-26.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 1675898 "Ljubljana" admin_level 8 (https://www.openstreetmap.org/relation/1675898)
- Landmarks (Tromostovje, Ljubljanski grad, Zmajski most, Koseški bajer, Šmarna gora) and the start view (Prešernov trg): Nominatim, 2026-12-26.
- Other names (`aliases`): Laibach (German) and Lubiana (Italian).

## Regional layers

All layers come from the pack for Slovenia (`regions/si.md` has endpoints, licences and answers). Looked at over Ljubljana, 2026-12-26:

| Layer id | Checked in Ljubljana |
|---|---|
| `zoning` | Prešernov trg: other traffic areas. Tivoli: parks. Bežigrad and Fužine: homes. Ljubljansko barje: protected farmland. Golovec: forest. BTC: other areas. The plan is in force since 4 August 2026 |
| `heritage` | Draws over the old centre and much of the inner city. Picture only |
| `waterprotection` | Large areas in the north and the south of the city. Picture only |
| `aerial` | The castle hill, sharp |
| `geology` | Prešernov trg and Fužine: river deposits. Barje: lake and marsh deposits. Castle and Rožnik: sandstone and shale. Šmarna gora: dolomite |

**Live check, 2026-12-26**, https://citycore.dev/ljubljana/ in a browser, at the castle, Rožnik and Tromostovje: all six layers draw. The
`zoning` card answers (CORS yes); the `geology` card cannot be read from the site (CORS no) and links to the survey's viewer. Slovene works.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Flood zones | GeoHub-SI, IKPN | Good data over the city, CC BY 4.0, but no WMS: see `regions/si.md` | 2026-12-26 |
| rules | Noise map of Ljubljana | Environment agency (ARSO) map server | An old listing has the layers (`arso:KRT_HRUP_MOL_ALL_RDS_LDVN`), but the server says it is temporarily unavailable | 2026-12-26 |
| outdoors | Protected nature | ARSO map server | Same | 2026-12-26 |
| rules | The city's own map services (Urbinfo) | web search | No open map service found | 2026-12-26 |
| home | Home prices | not searched | Outside Belgium this needs shared code first (AGENTS.md section 6) | 2026-12-26 |

## Local touches

- Slovene (`sl`): interface, everyday names and layer names were written by an AI and not yet read by a native speaker.
- Public transport: Transitous, the default. On the live site it gave city buses (lines 2, 13, 20Z) and regional buses, most with live times, 2026-12-26.
