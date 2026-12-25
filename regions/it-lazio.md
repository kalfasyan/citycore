# Lazio: data sources and checks

Notes for `regions/it-lazio.js`, shared by every city with `REGIONS = [lazio]`. A city's own `DATA.md` keeps
what was checked at a point in that city.

## Layers

All from the region's GeoServer, `https://geoportale.regione.lazio.it/geoserver/ows`. Checked 2026-12-25 against
the live server in a browser, at points in Rome: the layer is in the geoportal's catalogue
(`/api/v2/datasets`), it draws in EPSG:3857, and the click answers. **CORS was not checked**: the browser used
could open the service, but not from the site's own address. If the server sends no CORS header, the layers still
draw and their cards link to `LOOKUP`.

| Layer id | Stratum | Layer | Click answer (`application/json`) | Licence as the catalogue states it |
|---|---|---|---|---|
| `landscape` | rules | `geonode:verificato_paesaggi_dgr_228` (PTPR, table A) | `paesaggi`. Near the Pantheon: Paesaggio dei Centri e Nuclei Storici; Villa Ada: Parchi, ville e giardini storici | not specified, see below |
| `historic_centres` | rules | `geonode:centri_storici` (PTPR, table B) | `TOPONIMO_M`, `COMUNE`. Forum: Roma, Roma | "only condition: name the source" |
| `archaeology` | rules | `geonode:aree_archeologiche` (PTPR, table B) | `NOME` (often empty), `VINCOLO`. EPSG:3857 1387837, 5156884: Aree rispetto Roma | not specified, see below |
| `protected_areas` | outdoors | `geonode:aree_naturali_protette1` | `nome`, `vincolo`, `categoria`, `ente_gest`, `anno_istit`. Cecilia Metella: Appia Antica, Parco Naturale Regionale, 1988 | Creative Commons |
| `natura2000` | outdoors | `geonode:rete_natura200000` | `denominazi`, `type`, `codice`. Castel Porziano: ZPS, IT6030084 | Creative Commons |
| `forests` | outdoors | `geonode:tipi_forestali2` | `tipologia`, `categoria`. Castel Porziano: Pineta di pino domestico | Creative Commons |
| `monumental_trees` | outdoors | `geonode:alberi_monumentali` | `nome_volga`, `SPECIE`, `altezza_st` (m), `CIRCONFE_2` (cm), `localita_s`. Villa Celimontana (41.88519, 12.49435), box of 40 m: Cedro del Libano, 28, 440 | Creative Commons |
| `aerial1954` | surface | `geonode:1954_VOLO_GAI_COG` | none (a photo) | Creative Commons; "acquired from ARSIAL, source IGM" |
| `geology` | underground | `geonode:carta_geologica_wgs84` | `litologia`, `descriz_1`. Forum: Ghiaia/sabbia/argilla; EUR: Pozzolana | Creative Commons |
| `soil` | underground | `geonode:arsial_ssp_250K_suoli_lazio` | `SR_DESCR`, `SS_Descr` (`SSS_Descr` is too long and technical for a card) | not specified, see below |

`buildingheights` (surface) is not a map service: it draws the footprints and heights saved per city in `data/buildings/<id>/`
(Overture Maps, ODbL 1.0). `REGION.saved` keeps it off in a city without that file.

- **Licence.** The geoportal's [About page](https://geoportale.regione.lazio.it/about/) says that everything
  published there for the public carries CC BY 4.0, for any use, with credit to the region (read 2026-12-25). The
  region's [archive page](https://regione.lazio.it/cittadini/urbanistica/sistema-informativo-territoriale-regionale/consultazione-archivi)
  says the same, citing regional law 12/2016 (seen in a search result only). Some catalogue records leave
  the licence field empty ("not specified"); the general statement was taken to cover them.
- **Layer names** were read in GetCapabilities, layer by layer (`/geoserver/geonode/<layer>/ows`), because the whole
  list repeats every coordinate system and is over 5 MB. The one for `aerial1954` came from a stored copy of 2026-12-07.
- **Gaps in `landscape`:** the Appia Antica area is blank, because it has a plan of its own (PTP 15/12). The card says so.
- **Geology:** the age field's name has a broken accented letter in the database, so it is not used.
- **Aerial photo:** the server's tile cache (WMTS) has no Web Mercator grid for it, so it is a layer, not a base map.

**On the start map:** `REGION.overview` is not set. The layers were only looked at with Rome in the picture, not all of Lazio.

## Searched, not used

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Flood hazard, national map (ISPRA mosaic 2020, CC BY-SA 4.0) | `https://sdi.isprambiente.it/geoserver/nz1/wms` (from the INSPIRE Geoportal) | HTTP 503 on every request (`nz1`, `nz2` and the server's home page). **First thing to try again**: the licence is fine | 2026-12-25 |
| water | The same map on ISPRA's ArcGIS server | `https://sinacloud.isprambiente.it/arcgisina/rest/services/Alluvioni/Aree_pericolosita_idraulica_/MapServer` | Works, but without WMS (`supportedExtensions` is empty), and this app draws WMS | 2026-12-25 |
| water | Flood extents, Ministry of the Environment (CC BY 4.0) | `wms.pcn.minambiente.it`, `Alluvioni_Estensione.map` | "Access Denied" over https; published as http only, which a web page on https cannot load | 2026-12-25 |
| water | Flood layers of the region | the geoportal's catalogue, all 259 datasets | none; river and lake water quality is there (2015-2020), not tested | 2026-12-25 |
| surface | Land use 2016 (`geonode:cus_2016`) | the geoportal | works, but a click at Villa Ada found nothing; not looked at further | 2026-12-25 |
| rules | Land under landscape orders (`geonode:ex_1497_ab`) | the geoportal | draws, but none of three clicks hit an area | 2026-12-25 |
| surface | Aerial photos of 2005 to 2023 (`geonode:2023_AGEA_25833_COG`, `geonode:2020_AGEA_25833_COG`, ...) | GetCapabilities of the same server | **Needs a person.** They are on the server but not among the catalogue's 259 public datasets, so no licence is stated for them. AGEA is a state agency: ask the region whether they may be reused. Not tested | 2026-12-25 |
