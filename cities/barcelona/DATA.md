# Barcelona: data sources and checks

Notes for `cities/barcelona/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- barcelona` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 347950 "Barcelona" admin_level 8 (https://www.openstreetmap.org/relation/347950)
- Time zone Europe/Madrid from Open-Meteo (timezone=auto)
- `tryHere`: Sagrada Família (relation 9194723), Park Güell (way 66713401), Platja de la Barceloneta (relation 7333373),
  Castell de Montjuïc (relation 19658818), Tibidabo (way 106406397), coordinates from Nominatim, 2026-12-25.
- Region packs, in this order: `regions/es.js` (Spain) and `regions/es-catalonia.js` (Catalonia, made for this city).

## Regional layers

Checked on 2026-12-25 against the live services, in a browser: the layer is in GetCapabilities, draws over the city in
Web Mercator (EPSG:3857), and what a click answers. **CORS was not checked**: the browser used could open the services, but not
from the site's own address. A layer whose service sends no CORS header still draws; its card then links to `LOOKUP`.

The city's own layers:

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| `noise_day` | rules | Ajuntament de Barcelona | `https://w133.bcn.cat/WMSMAPAACUSTIC/service.svc/get`, `Mapa_acústic_de_dia` | answers, but the app cannot read it, see below | CC BY 4.0, [record](https://datos.gob.es/en/catalogo/l01080193-mapa-acustico-de-la-ciudad-de-barcelona) and [legal notice](https://www.barcelona.cat/geoportal/en/legal-notice) | not checked | 2026-12-25 |
| `noise_night` | rules | same | same, `Mapa_acústic_de_nit` | same | same | not checked | 2026-12-25 |
| `heritage` | rules | same | `https://w133.bcn.cat/WMSCATPATRI/service.svc/get`, `Catàleg_de_patrimoni`; draws from 1:6 000 on (zoom 17), letters from 1:3 000 | none: not queryable | CC BY 4.0, [legal notice](https://www.barcelona.cat/geoportal/en/legal-notice) | not checked | 2026-12-25 |
| `archaeology` | rules | same | `https://w133.bcn.cat/WMSCARTAARQ/service.svc/get`, `Carta_Arqueològica` | answers, but the app cannot read it | same | not checked | 2026-12-25 |
| `groundwater` | underground | ICGC | `https://geoserveis.icgc.cat/icgc_geotecnicbcn25m/wms/service`, `INFR_PA`; stops drawing closer than 1:4 725 | `text/plain`: `COTA`. Eixample (41.3917, 2.1649) answers "De 5 a 10 m" | [ICGC legal notice](https://www.icgc.cat/en/Help/Legal-notice): free reuse with credit | not checked | 2026-12-25 |

- **The city's clicks.** `w133.bcn.cat` (GeoMedia) answers GetFeatureInfo as `text/html` with a table inside a table, or as `text/xml`
  with `<Attribute Name="...">`. `parseInfo` in `js/wms.js` reads neither, and shared code is out of scope for a city, so
  these layers have no `query`. **Worth doing**: with a small reader for that XML, a click on the noise map gives the exact figure. A courtyard
  in the Eixample answered `NIVELL_LD` 51.3, `NIVELL_LE` 49.2, `NIVELL_LN` 44.6 and `NIVELL_LDEN` 52.9 dB; the archaeology map gives a name and
  a link to the city's own page about the find (the Roman wall, Carrer de l'Arc de Sant Ramon del Call).
- **Noise, the year.** The service does not say which year its figures are from, so the texts say so. The city has worked on a newer one (its
  transparency site has papers to approve phase 4 of the strategic noise map); not checked whether the service shows it.
- **Noise, the key.** Classes from the service's own legend, overlaps included (0–45 and 44–49 by day). The colours were
  read off a picture of the map and can be a shade off.
- **Heritage and archaeology.** The city's legal notice says most data is CC BY 4.0, and CC BY-ND 4.0 where others contributed. The map only shows
  the pictures as they come, unchanged. The archaeology service names no colours; only the pink areas (`Polígons__UA_`, one
  period each) are explained.
- **Groundwater.** The legend title is "Cota nivell freàtic (1997)" and starts below zero: heights above the sea, not depths.

`buildingheights` (surface): building footprints from Overture Maps (ODbL 1.0), saved in `data/buildings/barcelona/` on 2026-12-25, release 2026-12-16.0:
130,164 buildings, 98,088 with a height or a number of floors.

From the packs, seen at points in this city on 2026-12-25 (endpoints and licences in `regions/es.md` and `regions/es-catalonia.md`):

| Layer id | Layer | What it showed in Barcelona |
|---|---|---|
| `zoning` | `LU.ZoningElement` | the Eixample is `residencialUrbaTradicional`, the old town `residencialNucliAntic`; parks and public buildings share a grey |
| `landcover_cat` | `cobertes_2024` | "342. (22) Eixample" at 41.3917, 2.1649; Collserola in forest greens |
| `nature`, `natura2000` | `PS.ProtectedSite` | Collserola (41.4225, 2.10): "Parc Natural de la Serra de Collserola", and Natura 2000 site ES5110024 |
| `geology` | `GE.GeologicUnit` | Eixample: gravel of river terraces and gentle slopes, Pleistocene. Collserola: mudstone and sandstone, Cambrian to Ordovician |
| `aquifers` | `GE.Aquifer` | Eixample: "Aqüífer detrític quaternari del Pla de Barcelona", unconfined |
| `flood100` | | the Besòs and the Llobregat, and a few dots on the beaches. A click on the Besòs answers 4.95 m |
| `flood10`, `flood500` | | not looked at |
| `earthquakes` | | a scatter of small dots around the city |
| `pnoa` | | sharp photo of the Raval at zoom 16 |

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| underground | national geology (GEODE), `geology` of `regions/es.js` | IGME, asked at the Eixample and at Collserola | draws nothing over Barcelona and answers no feature. `regions/es-catalonia.js` puts the Catalan map in its place | 2026-12-25 |
| rules | the city's own zoning map, in finer colours | `https://w133.bcn.cat/WMSQUALIFICACIONS/service.svc/get`, `Qualificació_urbanística` | works and is open, but cannot be clicked. The Catalan map (`zoning`) can, so that one is used | 2026-12-25 |
| rules | areas with a plan of their own, or where building permits are paused | `https://w133.bcn.cat/WMSSECTORSAMBITS/service.svc/get` | works (from 1:100 000), not clickable. Not added: without a click it says nothing about a spot | 2026-12-25 |
| water | a flood map of the Catalan Water Agency (ACA), wider than the national one | web search only | no open WMS found. **Worth another look**: streams under the city are not on the national map | 2026-12-25 |
| all | the city's open data catalogue | opendata-ajuntament.barcelona.cat | refused the browser used (HTTP 403), so it was not searched. Its noise maps are also there as GeoPackage files | 2026-12-25 |

## Local touches

- Transit: Transitous has the metro and buses of TMB, the AMB and intercity buses and Renfe's trains (stops around Plaça de Catalunya, asked 2026-12-25).
- Overture places (`data/overture/barcelona/`) are not saved yet: its job shares a queue in which a refresh of `main` was waiting, and starting it
  would have cancelled that one. The monthly run makes them after the merge.
- Lookup: the city's urban planning portal (PIU), opened 2026-12-25.
- Languages: English, Catalan and Spanish. The Catalan texts (`locales/ca.json`, and the names in `lib/global-names.js`, `regions/es-catalonia.js`
  and `city.js`) were written by an AI and not yet read by a native speaker.
- `data/osm/barcelona/` saved 2026-12-25. The funicular stops show under Train stations. Paral·lel
  is `railway=station` with `station=funicular` in OpenStreetMap (node 4447955596, read 2026-12-25), and the kind in `js/config.js` leaves out only subway
  and light rail. Peu del Funicular (node 5316650173) is `train=yes`, a real train station of FGC on its network called "Metro del Vallès".
- **One test fails because of it:** `test/places.test.js`, "no saved copy files a metro station under train stations", takes any network or
  operator with "metro" in its name for a metro. It names Paral·lel, Parc de Montjuïc, Peu del Funicular, Les Planes and Baixador de Vallvidrera.
  Test and kind are shared code, so neither was changed here.
