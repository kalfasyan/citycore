# Catalonia: data sources and checks

Notes for `regions/es-catalonia.js`, shared by every city with `REGIONS = [es, catalonia]`. Keep that order: `geology` here takes the
place of the national layer with the same id. A city's own `DATA.md` keeps what was checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser, at two points: the Eixample (41.3917, 2.1649) and Collserola (41.4225, 2.10) in
Barcelona. All list EPSG:3857 and are queryable. **CORS: yes**, for all six: their cards were filled in on https://citycore.dev/barcelona/, 2026-12-25.
Zoning can be slow: it timed out (12 s) once that day, and answered in about 2 s minutes later.

| Layer id | Stratum | Publisher | Endpoint and layer | `text/plain` answer | Licence |
|---|---|---|---|---|---|
| `zoning` | rules | Generalitat de Catalunya (MUC) | `https://geoserveis.ide.cat/servei/catalunya/inspire-us-sol/wms`, `LU.ZoningElement` | `hilucslanduse`, `specificlanduse`. Edition 2026, `regulationnature = nonBinding` | CC BY 4.0, [record](https://datos.gob.es/en/catalogo/e0dat0002-servicio-de-visualizacion-wms-inspire-de-uso-del-suelo-de-cataluna) |
| `landcover_cat` | surface | ICGC | `https://geoserveis.icgc.cat/servei/catalunya/cobertes-sol/wms`, `cobertes_2024` | `class`, five pixels at once (the same class is shown once) | [ICGC legal notice](https://www.icgc.cat/en/Help/Legal-notice): free reuse with credit |
| `nature` | outdoors | Generalitat / ICGC | `https://geoserveis.ide.cat/servei/catalunya/inspire-espais-naturals-proteccio-especial/wms`, `PS.ProtectedSite` | `name_text`, `enpe_figura`, `foundationdate` | CC BY 4.0, [record](https://datos.gob.es/en/catalogo/e0dat0002-servicio-de-visualizacion-wms-inspire-de-lugares-protegidos-enpe-de-cataluna1) |
| `natura2000` | outdoors | Generalitat / ICGC | `https://geoserveis.ide.cat/servei/catalunya/inspire-natura-2000/wms`, `PS.ProtectedSite` | `name_text`, `nat2000_tipologia`, `designationvalue` | CC BY 4.0, [record](https://datos.gob.es/en/catalogo/e0dat0002-servicio-de-visualizacion-wms-inspire-de-lugares-protegidos-natura-2000-de-cataluna) |
| `geology` | underground | ICGC | `https://geoserveis.ide.cat/servei/catalunya/inspire-geologia/wms`, `GE.GeologicUnit` (1:250 000) | `geologicunit_originaldescription`, `material_principal`, `event_oldernamedage`, `event_youngernamedage` | CC BY 4.0, [record](https://datos.gob.es/en/catalogo/e0dat0002-servicio-de-visualizacion-wms-inspire-de-geologia-de-cataluna) |
| `aquifers` | underground | ICGC | same, `GE.Aquifer` (outlines only) | `name`, `description`, `aquifertype` | same |

- **Land cover, licence.** The service says "copyright" and points to the legal notice, which allows free reuse for everyone with the source and the date of
  the data. No Creative Commons licence is named for it.
- **Zoning, legend.** Classes and colours from the service's own legend. Several classes share a colour there (parks, public services and offices are all grey).
- **Glossary.** Only values the services answered, or that are in their legends, are translated. Others show as they come.

**On the start map:** `REGION.overview` is not set. The layers were not looked at with all of Catalonia in one picture. To do.

## Searched, not used

| What | Service | Why not |
|---|---|---|
| Geology 1:50 000 | `https://geoserveis.icgc.cat/servei/catalunya/geologia-territorial/wms` | finer than the one used, but only EPSG:4326 and EPSG:25831, so it cannot draw on this map |
| Hydrogeology 1:25 000 | `https://geoserveis.icgc.cat/servei/catalunya/hidrogeologia/wms` | `porositat_quaternaris` drew nothing over Barcelona, and clicks gave an error (400) or an empty page |
| Natural risk | `https://geoserveis.ide.cat/servei/catalunya/inspire-zones-riscos-naturals/wms` | snow avalanches only: of use for a town in the Pyrenees |
| Areas of natural interest (PEIN) | `https://geoserveis.ide.cat/servei/catalunya/inspire-pla-espais-interes-natural/wms`, `PS.ProtectedSite` | works. At Collserola it answers the same hills as `nature` and `natura2000`, so left out |
| Floods (Catalan Water Agency) | web search only | no open WMS found yet |
