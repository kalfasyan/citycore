# Spain: data sources and checks

Notes for `regions/es.js`, shared by every city with `REGIONS = [es]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-22 against the live servers in a browser, at points in Alicante. **CORS was not checked** (the
browser used could open the services, but not from the site's own address). If a service sends no CORS header, its
layer still draws and its card links to `LOOKUP`.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `pnoa` (base map) | | IGN / SCNE | `https://www.ign.es/wmts/pnoa-ma`, `OI.OrthoimageCoverage`, grid `GoogleMapsCompatible`, tiles seen at zoom 15 and 19 | | CC BY 4.0 scne.es (capabilities and [licence](https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf)) |
| `flood10` | water | MITECO, served by IDEE | `https://servicios.idee.es/wms-inspire/riesgos-naturales/inundaciones`, `NZ.Flood.FluvialT10` | `application/json`: `GRAY_INDEX`, see below | free in any case, crediting the ministry (capabilities, AccessConstraints) |
| `flood100` | water | same | `NZ.Flood.FluvialT100,NZ.Flood.MarinaT100` | same | same |
| `flood500` | water | same | `NZ.Flood.FluvialT500,NZ.Flood.MarinaT500` | same | same |
| `geology` | underground | IGME-CSIC | `https://mapas.igme.es/gis/services/Cartografia_Geologica/IGME_Geode_50/MapServer/WMSServer`, `1` ("Recintos geología"), draws from 1:300 000 | `application/geo+json`: `Descripción Unidad Geológica`, `Edad Inferior`, `Edad Superior` | [IGME licence](https://info.igme.es/media/Pdfs/LicUsoIGME_GENERICA_2022.pdf): free reuse, commercial or not, with credit |
| `earthquakes` | underground | IGN | `https://www.ign.es/wms-inspire/geofisica`, `NZ.ObservedEvent` | answers `application/json` (`fecha`, `magnitud`, `profundidad`), not used: a click only finds a few dots around it, not the nearest or strongest | CC BY 4.0 (IGN licence above) |

- **Floods, clicks:** GetFeatureInfo did not answer within 50 s when the pack was made. Asked again on 2026-12-25 in a
  browser, it answered within a second, as JSON: `GRAY_INDEX` is the depth in metres. Zaragoza, 1 in 100 years: 2.96 on
  the flooded north bank, -3 on dry ground beside it; Madrid, far from a studied stretch: 3.4e38. The last two both mean
  "no flood water mapped", so the layers say `valid: [0, 100]`.
- **Geology, coverage:** draws nothing over Barcelona and answers no feature there (Eixample and Collserola, 2026-12-25).
  `regions/es-catalonia.js` replaces it for cities in Catalonia.
- **Floods, coverage:** only the stretches of the EU Floods Directive (ARPSI). Every text says that no colour does
  not mean no risk: keep it that way.
- The capabilities of `flood10` were read; its picture was not looked at. The two others were.
- Map key of the floods: depth classes from the service's river legend. The sea legend was not compared.

**On the start map** (`REGION.overview`): `flood100` and `earthquakes` were each looked at in a browser with all of
mainland Spain in one picture, 2026-12-24. Both draw; the earthquake dots cover much of the country at that size.
`geology` only draws from 1:300 000, so it is not offered there.

## Searched, not used

| What | Service | Why not |
|---|---|---|
| Land registry (Catastro): parcels, buildings | `https://ovc.catastro.meh.es/cartografia/INSPIRE/spadgcwms.aspx` | It works, but its AccessConstraints forbid "tiled petitions", which is how this map draws. Ask the Catastro before adding it |
| Natura 2000, public coast (DPMT), coastal floods | `https://wms.mapama.gob.es/sig/...` (`PS.ProtectedSite`, `AM.CoastalZoneManagementArea`) | The ministry's WMS server gave an error on every request on 2026-12-22, GetCapabilities included. Licence is fine (CC BY 4.0 on the DPMT record). **First thing to try again** |
| Terrain height | `https://servicios.idee.es/wms-inspire/mdt`, `EL.GridCoverage` | Answers "no data" (-32767) for a click on a hill |
| Noise, land use plans | not looked for yet | Plans are published by the regions, not by the state |
