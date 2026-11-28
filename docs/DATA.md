# Data: what is in, what is next

Licence shorthand: **MLGH** is the Flemish *Modellicentie Gratis Hergebruik* (free reuse with attribution,
compatible with CC BY 4.0).

## In this version (all live, fetched in the browser)

| Layer | Publisher | Access | Licence | Verified against live server? |
|---|---|---|---|---|
| Base maps: CARTO light, OSM, GRB, aerial photo | CARTO, OSM, Digitaal Vlaanderen | Tiles, WMTS | CC BY / ODbL / MLGH | CARTO, OSM: standard. GRB/ortho WMTS: no |
| Weather, hourly rain probability | Open-Meteo | JSON API | CC BY 4.0 | API shape yes, live call no |
| Air quality | Copernicus CAMS via Open-Meteo | JSON API | CC BY 4.0 | as above |
| Elevation | Copernicus DEM via Open-Meteo | JSON API | CC BY 4.0 | as above |
| Rain radar | RainViewer | Tiles | Free, attribution | as above |
| Land cover 10 m | ESA WorldCover (VITO Terrascope) | WMS | CC BY 4.0 | no |
| Land cover 1 m | Digitaal Vlaanderen | WMS | MLGH | no |
| Terrain 1 m | DHM Vlaanderen II | WMS | MLGH | no |
| Buildings | GRB | WMS | MLGH | no |
| Flood-prone areas | Watertoets | WMS | MLGH | no |
| Groundwater level indicator, vulnerability | DOV | WMS | MLGH | no |
| Soil map | DOV | WMS | MLGH | no |
| Zoning (Gewestplan), road noise | Departement Omgeving (Mercator) | WMS | MLGH | no |
| Protected monuments | Onroerend Erfgoed | WMS | MLGH | no |
| Everyday places, city boundary | OpenStreetMap | Overpass | ODbL | query syntax yes, live call no |

## Next

1. **Verify and fix layer names** on the first real run (open the Layers panel: anything marked "not available"
   needs its `match` in `js/config.js` adjusted).
2. **KMI/IRM** radar and station observations from opendata.meteo.be in place of RainViewer, and Waterinfo river
   levels and rain gauges for the Dijle and Voer.
3. **Neighbourhood statistics**: Statbel population, age and income per statistical sector, baked into
   `data/` by a small Python pipeline run in a GitHub Action (as in eu-civ), shown as a choropleth and as a
   "Neighbourhood" stratum.
4. **More rules**: RUPs (spatial implementation plans), planning permits from the Omgevingsloket, heritage inventory.
5. **Heat and climate**: Klimaatportaal Vlaanderen heat stress and 2050 projections.
6. **Mobility**: De Lijn GTFS (needs a free key), Telraam counts, Blue-bike.
7. **Then and now**: aerial photo swipe 1971 to today (Digitaal Vlaanderen historical orthophotos).

The full inventory of about 60 candidate datasets is in the plan document shared in the project.
