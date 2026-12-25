# Paris: data sources and checks

Notes for `cities/paris/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- paris` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 71525 "Paris" admin_level 6 (https://www.openstreetmap.org/relation/71525). It is the City of Paris with its 20 arrondissements and the two woods, not the suburbs.
- Time zone Europe/Paris from Open-Meteo (timezone=auto).
- Places to try: Hôtel de Ville and Notre-Dame from OpenStreetMap through Overpass; the Eiffel Tower, Sacré-Cœur and Place des Vosges from Nominatim, 2026-12-25.
- Aliases: `parijs` (Dutch), `parigi` (Italian), `parisi` (Greek in Latin letters).

## Regional layers

From the France pack ([regions/fr.md](../../regions/fr.md)), clicked in Paris on 2026-12-25 in a browser (the shell could not reach the servers):

| Layer id | Where | Answer |
|---|---|---|
| `zoning` | Montmartre (48.8867, 2.3431) | UG, "Zone urbaine générale", plan of 2026-06-16 |
| | Jardin des Plantes | UV, "Zone urbaine verte" |
| | around 48.8406, 2.3433 | UGSU, "Zone urbaine des grands services urbains" |
| | Bois de Vincennes | N, "Zone naturelle et forestière" |
| | the Marais (48.8575, 2.3590) | US, "Zone urbaine Sauvegardée": the separate plan of the old quarter (PSMV) |
| `heritage` | City Hall | the monument itself; Montmartre: Sacré-Cœur and four areas around other monuments |
| `sites` | Champ-de-Mars | "Champs-de-Mars" |
| `riskplans` | Quai de la Rapée (48.8447, 2.3745) | flood plan (PPRi) of 2007; Montmartre and the 14th: plan for old quarries of 1991 |
| `buildings` | City Hall | 25.2 m high |

The city's own:

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `noise` | rules | DRIEAT Île-de-France | `https://ogc.geo-ide.developpement-durable.gouv.fr/wxs?map=...fr-120066022-orphan-63989501-bf01-4322-b948-5cd1b8b03e05.internet.map`, `N_BRUIT_ZBR_INFRA_R_A_LD_S_075` (EPSG:3857 listed) | `text/plain`: `legende` is where the 5 dB step starts, `indicetype` LD (day and night), `annee` 2022. By the Seine in the 5th it answers 60 | Licence Ouverte 2.0 (`lov2`), [data.gouv.fr](https://www.data.gouv.fr/datasets/lot-de-donnees-relatives-aux-cartes-de-bruit-strategiques-pour-paris) | yes | 2026-12-25 |

- **CORS: yes** for both servers. Checked on 2026-12-25 on the published site, `https://citycore.dev/paris/`. At City Hall
  (48.85643, 2.35253) all 14 readings came back: zone US, the monument, the protected site, the building's 25.2 m. By
  Notre-Dame (48.85326, 2.34909) road noise said 60 to 65 dB. Risk plans, zones, road noise, building heights and the latest
  aerial photo were also seen drawn on the map. Metro and bus departures were live.
- **Noise:** drawn in one grey with dark outlines, so it shows from zoom 15 and says to click. The whole city in one picture took longer than 6 seconds. The class 60 was seen live; 55, 65, 70 and 75 are filled in from the 5 dB steps of the EU noise directive.
- **Géoportail de l'urbanisme** (the lookup link for zones, monuments and risk plans) showed a maintenance page on 2026-12-25. The map service behind the layers worked.
- **Monument names** have broken accents at the source, see regions/fr.md.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Flood extent and depth of the Seine | Géorisques, `https://www.georisques.gouv.fr/services` | **Try again from 5 January 2027.** Closed on purpose over the holidays (24 to 28 December, 31 December to 4 January). The flood plan's edge is in `riskplans` meanwhile | 2026-12-25 |
| underground | Geology, clay soils | BRGM, `https://geoservices.brgm.fr/geologie` | Rejected the browser's request. Not verified | 2026-12-25 |
| rules | Rail and metro noise | the noise service above, `N_BRUIT_ZBR_INFRA_SNCF_F_A_LD_S_075` and `N_BRUIT_ZBR_INFRA_RATP_F_A_LD_S_075` | Open and it draws, but a click had no answer after 14 seconds. Best next candidate | 2026-12-25 |
| rules | Height limits, protected buildings and trees in the plan | Géoplateforme, `prescription` | Open, but unreadable: dozens of symbols on top of each other | 2026-12-25 |
| outdoors | Nature areas | Géoplateforme, `Patrinat_ZNIEFF1_France` | Exists; licence and clicks not checked | 2026-12-25 |

The city's open data site, opendata.paris.fr, was not searched: the shell could not reach it.

## Local touches

- Transit: `transitous`. Its stop list has the metro and bus stops around Hôtel de Ville from Île-de-France Mobilités (read 2026-12-25).
- French: the shared translation (`locales/fr.json`). The French names of the French layers were written by an AI agent and have not been read by a native speaker.
- Home prices: no provider for France in `js/housing.js`, so none are shown.

## Saved data

Made on 2026-12-25 by the GitHub jobs, and refreshed by them from then on:

- OpenStreetMap: every layer, `data/osm/paris/`. `check-city` warns that `places.json` (6.1 MB) and `graph.json` (6.7 MB)
  are large. Paris is full: the box is already tight around the city limits, and other big cities have files of this
  size too (Brussels' `graph.json` is 8.3 MB, London's 6.7 MB).
- Overture Maps: `data/overture/paris/` (places OpenStreetMap lacks) and `data/buildings/paris/` (building heights).
