# France: data sources and checks

Notes for `regions/fr.js`, shared by every city with `REGIONS = [fr]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser (the shell used could not reach them), at points in Paris.
The WMS is IGN's Géoplateforme, `https://data.geopf.fr/wms-v/ows`, version 1.3.0: every name below is in its
GetCapabilities, `EPSG:3857` is listed on the parent layer, Fees is "none", and it takes at most two layers at once
(LayerLimit 2). **CORS: yes**, checked
the same day on `https://citycore.dev/paris/`: the cards of all five layers showed the server's answers.

| Layer id | Stratum | Layer | Click answer | Licence |
|---|---|---|---|---|
| `zoning` | rules | `zone_secteur,zone_secteur_psmv` | `text/plain`: `libelle`, `libelong`, `typezone`, `datvalid`. Montmartre: "UG", "Zone urbaine générale", plan of 2026-06-16. The Marais: "US", "Zone urbaine Sauvegardée", from the second layer | Licence Ouverte, stated for the Géoportail de l'urbanisme's data at its [API page](https://www.data.gouv.fr/dataservices/672cf67520c9ae9747b4015c) (no version named) |
| `heritage` | rules | `monument_historique` (easement AC1) | `text/plain`: `nomsuplitt`, `typeass` ("Monument historique" or "Périmètre des abords"). At City Hall the monument itself | same |
| `sites` | rules | `monument_naturel_site` (easement AC2) | `text/plain`: `nomsuplitt`. Champ-de-Mars: "Champs-de-Mars" | same |
| `riskplans` | rules | `securite_publique` (easements PM1 to PM8, I1, I7, I10, EL2bis) | `text/plain`: `nomsuplitt`. Quai de la Rapée: "PPRi du département de Paris revisé" | same |
| `buildings` | surface | `BDTOPO-GEOPO-BATI_WLD_WGS84G` | `hauteur`, `nombre_d_etages`, `usage_1`, `date_d_apparition`. City Hall: 25.2 m; a house in the Marais: 15.2 m, 6 floors, "Résidentiel", 1870-01-01. Read as `text/plain`; the map asks `application/json`, which GetCapabilities lists | Licence Ouverte 2.0 (`lov2`), [data.gouv.fr](https://www.data.gouv.fr/datasets/bd-topo-r) |
| `buildingheights` | surface | Overture Maps, saved per city in `data/buildings/<id>/` | | ODbL 1.0 |

Base maps, WMTS `https://data.geopf.fr/wmts`, grid `PM`; a tile of each was looked at over Paris on 2026-12-25:

| Base map | Layer, style | Zoom seen | Licence |
|---|---|---|---|
| `ortho` | `ORTHOIMAGERY.ORTHOPHOTOS`, `normal`, jpeg | 19 | Licence Ouverte 2.0, [data.gouv.fr](https://www.data.gouv.fr/datasets/bd-ortho-r) |
| `ortho1950` | `ORTHOIMAGERY.ORTHOPHOTOS.1950-1965`, `BDORTHOHISTORIQUE`, png | 18 | Licence Ouverte 2.0, [data.gouv.fr](https://www.data.gouv.fr/datasets/bd-ortho-r-historique) |
| `planign` | `GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2`, `normal`, png | 19 | Licence Ouverte 2.0, [data.gouv.fr](https://www.data.gouv.fr/datasets/plan-ign) |

- **Limits:** 50 requests a second from one address, [stated by IGN](https://www.data.gouv.fr/dataservices/api-geoplateforme-diffusion-dimages-wms-vecteur). `HOSTS` stays far below.
- **Broken accents in monument names:** the names in `monument_historique` come damaged from the publisher
  ("HÃ´tel de Ville"), while other fields in the same answer are fine. The card shows them as they are. Mending
  them needs shared code.
- **Risk plans:** the layer mixes flood plans, ground movement plans and other safety zones. In Paris it also draws pink dashed
  corridors, for example along the Seine; two clicks on them on 2026-12-25 did not say what they are. It draws the outer edge of each plan, not its zones or the water depth. Every text says that nothing published does not
  mean no risk: keep it that way.
- **Start map:** `REGION.overview` is not set. None of the layers was looked at with all of France in one picture.

## Searched, not used

| What | Service | Why not | Date |
|---|---|---|---|
| Flood extent and depth, clay soils that swell and shrink, cavities, radon | Géorisques, `https://www.georisques.gouv.fr/services` | **First thing to try again.** The service was closed on purpose over the holidays: its page says 24 to 28 December 2026 and 31 December 2026 to 4 January 2027 | 2026-12-25 |
| Geology | BRGM, `https://geoservices.brgm.fr/geologie`, and `https://mapsref.brgm.fr/wxs/georisques/risques` | Both answered "The requested URL was rejected" to the browser. Not verified; the licence was not read either | 2026-12-25 |
| Extra rules in land use plans | Géoplateforme, `prescription` | Works and is open, but in a big city dozens of symbols lie on top of each other and the map cannot be read | 2026-12-25 |
| Nature inventory | Géoplateforme, `Patrinat_ZNIEFF1_France`, `Patrinat_ZNIEFF2_France` | In GetCapabilities; not clicked, and the licence was not read. Worth a look for a city with more nature | 2026-12-25 |
| Airport noise plans | Géoplateforme, DGAC "Plan d'Exposition au Bruit" | In GetCapabilities; not tried. Worth a look for a city near an airport | 2026-12-25 |
