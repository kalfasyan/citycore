# Data: what is in, what is next

Licence shorthand: **MLGH** is the Flemish *Modellicentie Gratis Hergebruik* (free reuse with attribution,
compatible with CC BY 4.0).

## In this version (all live, fetched in the browser)

Checked against the live servers on 2026-11-28: GetMap over Leuven, GetFeatureInfo at a point, and the
`Access-Control-Allow-Origin` header the browser needs. "Yes" means all three worked.

| Layer | Publisher | Endpoint and layer | Licence | Verified against live server? |
|---|---|---|---|---|
| Base map: Light, OpenStreetMap | OSM | `tile.openstreetmap.org` (Light is the same tiles with a grey CSS filter; CARTO now needs an API key) | ODbL | yes |
| Base map: GRB | Digitaal Vlaanderen | `geo.api.vlaanderen.be/GRB/wmts`, `grb_bsk` | MLGH | yes |
| Base map: aerial photo | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl` (PNG only; JPEG is refused) | MLGH | yes |
| Weather, hourly rain probability | Open-Meteo | `api.open-meteo.com/v1/forecast` | CC BY 4.0 | yes (answers 429 when called too often from one address) |
| Air quality | Copernicus CAMS via Open-Meteo | `air-quality-api.open-meteo.com` | CC BY 4.0 | yes |
| Elevation | Copernicus DEM via Open-Meteo | `api.open-meteo.com/v1/elevation` | CC BY 4.0 | yes |
| Rain radar | RainViewer | `api.rainviewer.com`, `tilecache.rainviewer.com` | Free, attribution | yes |
| Land cover 10 m | ESA WorldCover (VITO Terrascope) | `services.terrascope.be/wms/v2`, `WORLDCOVER_2021_MAP` | CC BY 4.0 | no: the server did not answer from the test environment |
| Land cover 1 m | Digitaal Vlaanderen | `geo.api.vlaanderen.be/BodemgebruikBodembedekking/wms`, `BBK1_21` (the old `/BBK/wms` service is gone) | MLGH | yes |
| Terrain 1 m | DHM Vlaanderen II | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | MLGH | yes |
| Buildings | GRB | `geo.api.vlaanderen.be/GRB/wms`, `GRB_GBG` | MLGH | yes |
| Flood-prone areas, rivers and heavy rain | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal` and `_pluviaal`, layer `0` (the old `geo.api.vlaanderen.be/Watertoets` service is gone) | MLGH | no: host blocked in the test environment; endpoints from the Flemish metadata catalogue |
| Groundwater level indicator | DOV | `dov.vlaanderen.be/geoserver/wms`, `gw_varia:stand_freatisch` | MLGH | yes |
| Groundwater vulnerability | DOV | same, `gw_bescherming:gwkwb_kwbschaal` | MLGH | yes |
| Soil map | DOV | same, `bodemkaart:bodemtypes` | MLGH | yes |
| Zoning (Gewestplan) | Departement Omgeving (Mercator) | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `lu:lu_gwp_gv` | MLGH | yes |
| Road noise Lden 2021 | Departement Omgeving (Mercator) | same, `hh:hh_weg_aan_lden_2021_c` | MLGH | yes |
| Protected monuments | Onroerend Erfgoed, via Mercator | same, `ps:ps_bes_monument` (`geo.onroerenderfgoed.be/geoserver/wms` answers 404) | MLGH | yes |
| Everyday places, city boundary | OpenStreetMap | Overpass: `overpass-api.de`, fallback `overpass.kumi.systems` | ODbL | no: both timed out from the test environment |
| Address search | OpenStreetMap | `nominatim.openstreetmap.org` | ODbL | yes |

## Next

1. **Check the three unverified sources** (WorldCover, Waterinfo flood maps, Overpass) in a normal browser.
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
