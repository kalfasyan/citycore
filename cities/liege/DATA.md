# Liège: data sources and checks

Notes for `cities/liege/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- liege` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-22.

## City profile

- Boundary: OpenStreetMap relation [1681788](https://www.openstreetmap.org/relation/1681788) "Liège", `admin_level` 8, the
  municipality (Nominatim, 2026-12-22). The province (1407192) and the arrondissement (1407191) have the same name and are not used.
- Box: Nominatim's 50.5610-50.6882 N, 5.5234-5.6753 E, rounded out. Centre: Place Saint-Lambert.
- Only the municipality is covered. Seraing, Herstal, Ans, Saint-Nicolas and the other neighbours are not; they can be
  added with `osmArea.also` and a wider box, as Brussels does. All layers but noise already cover them.
- Written with `--profile`: the `new-city` lookup needs Overpass, which the build environment could not reach.
- Welcome spots (`tryHere`), coordinates from Nominatim (2026-12-22): Place Saint-Lambert (way 1316486783), Montagne de Bueren
  (way 42039297), Gare de Liège-Guillemins (way 549525400), Parc de la Boverie (way 8113193), Sart Tilman (node 469836946).
- Aliases `luik` (Dutch) and `luttich` (German, Lüttich).

## Regional layers

Checked against the live servers on **2026-12-22**. `geoservices.wallonie.be` cannot be reached from the build environment, so
it was checked from the published site (`https://citycore.dev`) in a browser: GetCapabilities has the layer and lists
`EPSG:3857`, GetMap draws over the city, GetFeatureInfo answers at a spot with data, and the browser could read every answer
cross-origin (CORS: yes, for all layers below).

Endpoint: `https://geoservices.wallonie.be/arcgis/services/<service>/MapServer/WMSServer`, `INFO_FORMAT=application/geo+json`.
**Layer names are numbers and run the other way round from the REST pages**: take them from the WMS GetCapabilities.

| Layer id | Stratum | Service, layer | Fields and a checked answer | Licence record |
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
| `noise`, `noisenight` | rules | `INDUSTRIES_SERVICES/BRUITAGGLOMP_2022`, layer `1` (Lden) and `0` (Lnight), all sources | `Valeur de plage du niveau de bruit en dB (Eng)`: 70 to 74 dB (Lden) near Guillemins, 65 to 69 dB at night | [a5803a06](https://geoportail.wallonie.be/catalogue/a5803a06-8298-4d92-baea-8b97eb1a1364.html) |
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

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| underground | Geological map | `SOL_SOUS_SOL/CARTE_GEOLOGIQUE_SIMPLE` | CC BY 4.0, but the vector map has no data at three spots in the city (it does answer at Huy). Only a scan draws, which answers a colour. Look again later | 2026-12-22 |
| underground | Slag heaps (terrils) | `SOL_SOUS_SOL/TERRILS_2018` | Free for public services only, no web publication | 2026-12-22 |
| outdoors | Nature reserves, forest mask | `FAUNE_FLORE/CONSNAT`, `FORET/FORET` | SPW general terms: no publication through a web service | 2026-12-22 |
| rules | Heritage inventory (not protected) | `AMENAGEMENT_TERRITOIRE/IPIC` | SPW type A terms: no redistribution | 2026-12-22 |
| rules | Airport noise plan (Liège Airport) | `INDUSTRIES_SERVICES/BRUIT_AEROPORTS` | CC BY 4.0, but no zone at the six spots tried on the city's western side; aircraft noise is part of `noise` | 2026-12-22 |
| sky | Urban heat islands | `CHGMT_CLIMAT/AWAC_VILLES_ALEAS_CHALEUR_ICU` | Its licence record is not public (HTTP 403) | 2026-12-22 |
| water | Drinking water protection zones | `EAU/PROTECT_CAPT` | Its dataset records are not public (HTTP 403) | 2026-12-22 |
| surface | Aerial photo as a base map | `IMAGERIE/ORTHO_LAST` | Its tiles are in Belgian Lambert only, so it is an overlay | 2026-12-22 |

Not looked into: exceptional heritage (`PAT_EXC`, CC BY 4.0; the palace is in both lists), buildings (`TOPOGRAPHIE/PICC_VDIFF`, CC BY 4.0),
land cover 2023 (`WAL_OCS_IA__2023`, CC BY 4.0).

## Local touches

- `TRANSIT`: Transitous, then iRail. transitous.org/sources (read 2026-12-22) lists TEC with live times, De Lijn and NMBS/SNCB.
  Around Place Saint-Lambert it returns TEC bus stops and seven tram platforms.
- `ROUTE_HEIGHTS`: the terrain model above, asked as `lib/route-heights.js` does: 64.15 m at Place Saint-Lambert. The four corners of
  its `bounds` all answer a height.
- `LOOKUP`: WalOnMap and the BDES viewer, without coordinates (their link formats were not checked).
- `GLOSSARY`: translated by hand from the values found in the layers inside the city's box.
- Not done: `HOUSING` and `BUILDING_AGE` (Statbel covers Liège; its files still have to be fetched), `worldcover`, `SEARCH_WORDS`.

## OpenStreetMap copies

Not saved yet: Overpass cannot be reached from the build environment, so `check-city` warns that `data/osm/liege/` is missing.
The map works without them, only slower. The "Refresh OpenStreetMap copies" workflow fetches them once `city.js` is on `main`.
