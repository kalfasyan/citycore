# Wallonia: data sources and checks

Notes for `regions/be-wallonia.js`, shared by every city with `REGIONS = [wallonia]`. A city's own `DATA.md`
keeps what was checked at a point in that city.

The layers were found and checked for the first Walloon city on **2026-12-22** and moved here on **2026-12-25**, after
a second check far from it. `geoservices.wallonie.be` cannot be reached from the build environment, so all of it was
done in a browser: GetCapabilities has the layer and lists `EPSG:3857`, GetMap draws, GetFeatureInfo answers at a spot
with data, and the page could read every answer cross-origin (CORS: yes, for all layers below).

Endpoint: `https://geoservices.wallonie.be/arcgis/services/<service>/MapServer/WMSServer`, `INFO_FORMAT=application/geo+json`.
**Layer names are numbers and run the other way round from the REST pages**: take them from the WMS GetCapabilities.

## Layers

| Layer id | Stratum | Service, layer | Fields and a checked answer (2026-12-22, in Liège) | Licence record |
|---|---|---|---|---|
| `dtm` | surface | `RELIEF/WALLONIE_MNT_2021_2022`, layer `0` | `Stretch.Pixel Value`: 64.3 m at Place Saint-Lambert | [a004e570](https://geoportail.wallonie.be/catalogue/a004e570-99d6-4fe5-b83d-49b774409278.html) |
| `hillshade` | surface | `RELIEF/WALLONIE_MNT_2021_2022_HILLSHADE`, layer `0` | draws only, no card | [89b00953](https://geoportail.wallonie.be/catalogue/89b00953-efdb-449b-baec-1c8e7ce483b5.html) |
| `aerial` | surface | `IMAGERIE/ORTHO_LAST`, layer `0` | draws only, no card | [dfc9f3a2](https://geoportail.wallonie.be/catalogue/dfc9f3a2-adff-4b7f-ab77-8a890c4cabbb.html) |
| `flood` | water | `EAU/ALEA_INOND`, layer `6` (raster) | `UniqueValue.Pixel Value`: 110 (low, river) at 50.6283, 5.5755; 101 (very low) at 50.625, 5.585; 130 (high) at 50.600, 5.605; `NoData` where nothing is mapped | [14084108](https://geoportail.wallonie.be/catalogue/14084108-2c7b-4091-b62d-ff0fc235213a.html) |
| `flood2021` | water | `EAU/ZONES_INONDEES_IDW`, layer `0` | `Stretch.Pixel Value`: 1.52 m at 50.605, 5.610 (Angleur); `NoData` elsewhere | [59f97c7e](https://geoportail.wallonie.be/catalogue/59f97c7e-c501-4e92-8c47-047d000f4c13.html) |
| `soilstate` | underground | `SOL_SOUS_SOL/BDES_INVENTAIRE`, layer `0,1` (from zoom 14) | `Catégorie … (Code)`: 1 at 50.64872, 5.53201; 3 at 50.60814, 5.53451 | [88f5f3ce](https://geoportail.wallonie.be/catalogue/88f5f3ce-98f5-4ab3-b226-ad8a9692a339.html) |
| `mineshafts` | underground | `SOL_SOUS_SOL/CONSULT_SSOL`, layer `3` | a shape without text, at 50.59567, 5.52310 | [32a66edf](https://geoportail.wallonie.be/catalogue/32a66edf-329f-4c41-a4f9-5c2fb4944b36.html) |
| `oldmines` | underground | same service, layer `2` | a shape without text, at the Citadelle | same |
| `quarries` | underground | same service, layer `4` | a shape without text, at 50.6535, 5.5700 | same |
| `soil` | underground | `SOL_SOUS_SOL/CNSW`, layer `1` (draws at zoom 15 and 16, then enlarged) | `Définiton du type de sol principal`: "Sols limoneux à drainage naturel modéré ou imparfait" at 50.585, 5.560 | [38c2a87e](https://geoportail.wallonie.be/catalogue/38c2a87e-d38a-4359-9899-9d4a6b9f0c2a.html), see below |
| `trees` | outdoors | `FAUNE_FLORE/AHREM`, layer `2,3` (from zoom 14) | `Nom français`, `Adresse`, `Hauteur`, `Circonférence`: horse chestnut, Place de Bronckart. The service gives no units; metres and centimetres are read from the values (24 and 323) | [d594f5a3](https://geoportail.wallonie.be/catalogue/d594f5a3-34ac-4cc2-a357-aae5d5263f35.html) |
| `natura` | outdoors | `FAUNE_FLORE/NATURA2000`, layer `1,2` (one for each zoom range) | `NOM`, `CODE_SITE`: BE33013 at 50.58759, 5.47626 (just outside the city). BE33014, the Ourthe valley, reaches into Angleur | [80a837d8](https://geoportail.wallonie.be/catalogue/80a837d8-2c0b-4f77-b5d5-824e9780a4ae.html) |
| `zoning` | rules | `AMENAGEMENT_TERRITOIRE/PDS`, layer `2` | `Description affectation`: "Habitat" at Place Saint-Lambert | [7fe2f305](https://geoportail.wallonie.be/catalogue/7fe2f305-1302-4297-b67e-792f55acd834.html) |
| `heritage` | rules | `AMENAGEMENT_TERRITOIRE/BC_PAT`, layer `1,2,3,4` (without layer 0, the protection zones around monuments) | `Libellé`, `Historique dossier`: Palais des Princes-Évêques, Place Saint-Paul | [01491630](https://geoportail.wallonie.be/catalogue/01491630-78ce-49f3-b479-4b30dabc4c69.html) |
| `seveso` | rules | `INDUSTRIES_SERVICES/SEVESO`, layer `0,1,2` | `SOC_NOM`, `SEUIL_DESC`, `STATUT_DESC`, `ZV_INTITULE`: fuel depot at Sclessin | [2b091340](https://geoportail.wallonie.be/catalogue/2b091340-f78a-44dc-bd23-8d377167ff6b.html) |
| `airindex`, `no2`, `pm25`, `soot` | sky | IRCEL-CELINE, `geo.irceline.be/rioifdm/wms`, `belaqi`, `no2_hmean`, `pm25_hmean`, `bc_hmean` (same as the other Belgian cities) | `application/json`, `GRAY_INDEX`: index 4, NO₂ 28.3, PM2.5 3.1, soot 0.73 at Place Saint-Lambert | CC BY 4.0, as recorded for the other Belgian cities |

**Licence.** Each Walloon record says "Licence CC-BY 4.0 : L'utilisateur peut utiliser et modifier les données…" and gives the
credit line. Read in the SPW's metadata catalogue (`metawal.wallonie.be`, same record ids) on 2026-12-22. The map services are free
to use by anyone; the [service conditions](https://geoportail.wallonie.be/files/documents/ConditionsSPW/LicServicesSPW.pdf)
ask not to overload them, hence the `HOSTS` rule.

**Soil map.** Its service points to two records. The dataset it draws (`CNSW__SIGLES_20`, updated 2022) is CC BY 4.0; the older
series record (c5bedf2b-1cac-4231-9d9a-854e0ef2c9ce, 2015) still has restricted terms. The newer one is followed here.

**Flood hazard.** The service has three layers for three zoom ranges. Only layer 6 holds the "very low" class, which covers much of the
Meuse valley floor, so it is used at every zoom and enlarged past zoom 14. Its legend images are blank: the colours come from the layer's `RGB` field.

## Checked across the region, 2026-12-25

Each spot was opened on the start map from a preview of this pack, which asks 13 Walloon layers. All 13 answered at all seven spots
(`flood2021` was too slow once, in Charleroi, and answered on the second visit).

| Spot | Answers worth noting |
|---|---|
| Pepinster, 50.5676, 5.8020 | 3.4 m of water in July 2021; medium flood hazard from a river; zoned as housing |
| Ghlin near Mons, 50.4843, 3.8795 | "band from 100 to 200 m around a Seveso site"; zoned as industry; sand that drains very fast; soil studies on file |
| Mariembourg, 50.0962, 4.5042 | provisional Seveso zone (`ZVP_INTITULE`) |
| Charleroi, 50.4230, 4.4800 | inside the areas of known and of possible old mine shafts |
| Herbeumont, 49.7985, 5.2198 | underground quarry (slate); Natura 2000 site BE34046; zoned as forest; 259.7 m |
| Bouillon, 49.7930, 5.0655 | the castle, protected by a decree of 26 May 1975 |
| Comines, 50.7650, 3.0000 (the enclave in the west) | very low flood hazard from a river; found as Wallonia, not Flanders |

**Every value, not only the ones in one city.** The REST service lists a field's distinct values
(`/arcgis/rest/services/<service>/MapServer/<n>/query?where=1=1&outFields=<field>&returnDistinctValues=true&returnGeometry=false&f=json`).
The glossary holds all of them for the zoning plan (29 codes), the soil map (23 types) and Seveso (class, status, four zone
texts, two provisional ones; `ZVP_INTITULE` is a field of its own).

`natura` asks two layers, one for each zoom range, and both answer: the card shows the same answer once.
No listed tree was looked up outside Liège: where the card was read it said "nothing within about 25 m".

- **Floods of July 2021**: the raster only covers the valleys that were measured, in the centre and the east. Elsewhere the
  service answers nothing at all, inside it `NoData`; both show the layer's `none` text, because neither means "stayed dry".
- **Seveso**: the service says itself that zones are added as each site is studied, and that a site without one is not a
  site without risk. The map key says so: keep it.

## On the start map

`REGION.overview` in `be-wallonia.js`. Each was looked at with all of Belgium in one picture (GetMap, EPSG:3857, 700 px), 2026-12-25:

| Layer | Offered | Why |
|---|---|---|
| `natura`, `oldmines` | yes | Clear shapes at that size |
| `dtm` | no | Draws well, but the pack for Flanders offers its own `dtm` there and the start map has one button per id; the two are different services with their own colours |
| `flood` | no | Every small stream becomes a coloured pixel, so all of Wallonia looks flooded |
| `flood2021` | no | Hardly visible at that size |
| `zoning` | no | Draws from 1:250 000 |
| `soil`, `soilstate`, `trees` | no | Draw from 1:25 000 to 1:65 000 |
| the four air maps | no | The pack for Flanders already offers them for the whole country |

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| underground | Geological map | `SOL_SOUS_SOL/CARTE_GEOLOGIQUE_SIMPLE` | CC BY 4.0, but the vector map has no data at three spots in the city (it does answer at Huy). Only a scan draws, which answers a colour. Look again later | 2026-12-22 |
| underground | Slag heaps (terrils) | `SOL_SOUS_SOL/TERRILS_2018` | Free for public services only, no web publication | 2026-12-22 |
| outdoors | Nature reserves, forest mask | `FAUNE_FLORE/CONSNAT`, `FORET/FORET` | SPW general terms: no publication through a web service | 2026-12-22 |
| rules | Heritage inventory (not protected) | `AMENAGEMENT_TERRITOIRE/IPIC` | SPW type A terms: no redistribution | 2026-12-22 |
| sky | Urban heat islands | `CHGMT_CLIMAT/AWAC_VILLES_ALEAS_CHALEUR_ICU` | Its licence record is not public (HTTP 403) | 2026-12-22 |
| water | Drinking water protection zones | `EAU/PROTECT_CAPT` | Its dataset records are not public (HTTP 403) | 2026-12-22 |
| surface | Aerial photo as a base map | `IMAGERIE/ORTHO_LAST` | Its tiles are in Belgian Lambert only, so it is an overlay | 2026-12-22 |

Not looked into: exceptional heritage (`PAT_EXC`, CC BY 4.0; the palace is in both lists), buildings (`TOPOGRAPHIE/PICC_VDIFF`, CC BY 4.0),
land cover 2023 (`WAL_OCS_IA__2023`, CC BY 4.0).

Kept in a city file: the strategic noise map (`INDUSTRIES_SERVICES/BRUITAGGLOMP_2022`, CC BY 4.0). It covers two cities, Liège and
Charleroi (its extent is 4.35-5.68 E, 50.35-50.69 N), so on most of the region it would say "nothing mapped" where it is not quiet.
A next city in the second one can copy it from `cities/liege/city.js`.

Not taken yet, in the same `CONSULT_SSOL` service and record as the mine shafts: karst (layer `0`) and iron mines (layer `1`).
