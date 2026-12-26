# Austria: data sources and checks

Notes for `regions/at.js`, shared by every city with `REGIONS = [austria]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

**Base map** `ortho` (aerial photo): tiles `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg`
(row before column). Checked 2026-12-26 in a browser: tiles at zoom 16 and 19 looked at over Vienna. The publisher says
it covers the whole country at 29 cm. Licence CC BY 4.0, stated on [basemap.at](https://basemap.at/) (read 2026-12-26).

**Buildings** (`buildingheights`): saved per city, see `regions/be-flanders.md`. A city lists it in `WITHOUT` until
`data/buildings/<id>/` is there.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| underground | Geological map 1:500 000 | GeoSphere Austria, `https://gis.geosphere.at/maps/services/geologie/karte_500/MapServer/WMSServer`, CC BY 4.0 | The licence is open, but the site's `robots.txt` shuts out AI agents by name. An AI agent did this port, so it stopped after reading GetCapabilities and did not test the layer. A person can: layer `0`, EPSG:3857 is listed, `application/geo+json` is offered | 2026-12-26 |
| water | River floods for the whole country | Federal water service, `https://inspire.lfrz.gv.at/000801/wms`, CC BY 4.0 in its metadata | The site's `robots.txt` shuts out all automated access, so it was not tested beyond the start of GetCapabilities. A person can test it | 2026-12-26 |

## Not on the start map yet

`REGION.overview` is not set: the pack has no map-service layer.
