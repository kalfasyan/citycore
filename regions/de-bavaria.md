# Bavaria: data sources and checks

Notes for `regions/de-bavaria.js`, shared by every city with `REGIONS = [bavaria]`. A city's own `DATA.md` keeps
what was checked at a point in that city.

## Layers

Checked 2026-12-25 against the live servers in a browser, at points in Munich (the sandbox shell could not reach
them): the name is in GetCapabilities, `EPSG:3857` is listed, a map picture (GetMap) was looked at and a click
(GetFeatureInfo, the request `js/wms.js` builds) was read. **CORS was not checked** (the browser could open the
services, but not from the site's own address). If a service sends no CORS header, its layer still draws and its
card links to `LOOKUP`.

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `monuments` | rules | Bayerisches Landesamt für Denkmalpflege (BLfD) | `https://geoservices.bayern.de/od/wms/gdi/v1/denkmal`, `einzeldenkmalO` | `text/plain`: `funktion`, `adresse`, `aktennummer`, `beschreibung` (long). New Town Hall: "Rathaus", "Marienplatz 8", D-1-62-000-4288. 48.1200, 11.6650: "Search returned no results" | CC BY-ND 4.0, see below |
| `ensembles` | rules | BLfD | same endpoint, `bauensembleO` | `text/plain`: `bezeichnung`, `aktennummer`, `beschreibung` (several pages). New Town Hall: "Altstadt München nach dem Wiederaufbau", E-1-62-000-1 | same |
| `relief` | surface | Bayerische Vermessungsverwaltung | `https://geoservices.bayern.de/od/wms/dgm/v1/relief`, `by_relief_schraeglicht` (draws up to 1:3 500 000) | not asked: a picture only | CC BY 4.0, in the service's AccessConstraints |
| `reserves` | outdoors | Bayerisches Landesamt für Umwelt (LfU) | `https://www.lfu.bayern.de/gdi/wms/natur/schutzgebiete`, `naturschutzgebiet` | `application/geo+json`: `Name`, `ID`, `Fläche [ha]`, `Schutzstatus`. At 48.2200, 11.5760: "Panzerwiese und Hartelholz" | CC BY 4.0, in the service's Fees |
| `landscape` | outdoors | LfU | same endpoint, `landschaftsschutzgebiet` | same fields. At 48.1090, 11.5560: "Isarauen (...)" | same |
| `natura` | outdoors | LfU | same endpoint, `fauna_flora_habitat_gebiet,vogelschutzgebiet` | `Name`, `ID-Code EU`. At 48.1566, 11.4988: "Nymphenburger Park mit Allee und Kapuzinerhölzl", DE7834301. No bird area was clicked | same |
| `flood100` | water | LfU | `https://www.lfu.bayern.de/gdi/wms/wasser/ueberschwemmungsgebiete`, `hwgf_hq100` | `application/geojson`: `Gewässername`, `Jährlichkeit`, `Ermittlungsdatum`. At 48.1090, 11.5560: Isar, HQ 100, 30.09.2016. Marienplatz: empty list. Only its clicks were read; the map picture looked at was that of `hwgf_hqextrem` | CC BY 4.0, in the service's Fees |
| `floodmax` | water | LfU | same endpoint, `hwgf_hqextrem` | same fields. Same point: Isar, HQ extrem, 25.05.2019 | same |
| `geology` | underground | LfU | `https://www.lfu.bayern.de/gdi/wms/geologie/dgk25`, `geoleinheit_dgk25`; blank with a whole city in one picture, draws at zoom 13, 14 and 15 | `application/geo+json`: `Geologische Einheit`, `Gesteinsbeschreibung`, `Serie`. Marienplatz: "Schmelzwasserschotter, spätwürmzeitlich (Spätglazialterrasse 2)" | CC BY 4.0, in the service's Fees |

**Base map** `dop` (aerial photo): tiles `https://wmtsod1.bayernwolke.de/wmts/by_dop/smerc/{z}/{x}/{y}`, from the
service list `https://geoservices.bayern.de/od/wmts/geobasis/v1/1.0.0/WMTSCapabilities.xml` (Web Mercator, zoom 0
to 19, free, credit asked). Tiles at zoom 15 and 19 looked at over Munich. The CC BY 4.0 licence is the one the
agency's aerial photos carry in its WMS (`https://geoservices.bayern.de/od/wms/dop/v1/dop20`, AccessConstraints);
the tile service itself only asks for the credit.

**Buildings** (`buildingheights`): saved per city, see `regions/be-flanders.md`. A city lists it in `WITHOUT` until
`data/buildings/<id>/` is there.

- **Heritage licence, CC BY-ND 4.0.** Reuse is allowed with credit, changed versions are not. The keeper chose on 2026-12-25 to
  show it. The licence and the wording of the credit are in the [catalogue record](https://gdk.gdi-de.org/geonetwork/srv/api/records/2968f426-ca62-4d43-adb6-706cc3c8c317)
  of the list of monuments; the state's guide (below) gives the same licence for this map service, and the service itself says only "© BLfD". So: draw the
  agency's own picture at full opacity, show its German values as they are, and never save a copy, recolour or simplify it. Asking live also means that details an owner has had
  taken out of the state's atlas ([its rules](https://geoportal.bayern.de/denkmalatlas/userhint.html)) are gone here too.
- **Not listed does not mean not protected**: the agency says so, and the cards repeat it. White outline: the town was consulted; blue: not yet.
- **Two formats at LfU.** The flood service offers `application/geojson`, the nature and geology services
  `application/geo+json`. Away from the rivers the flood service answers `text/plain` with HTTP 400, and GeoJSON
  with a tidy empty list, so the pack asks for GeoJSON.
- **Flood licence.** A guide of the state (digitale.planung.bayern.de, "Hilfestellung für den Einsatz von
  Geodaten") lists the flood service as CC BY-SA 4.0. The service itself said CC BY 4.0 on 2026-12-25; the pack
  follows the service.
- **Floods, coverage:** only rivers and streams that have been studied. No heavy rain and no groundwater. The
  texts say that nothing mapped does not mean no risk: keep it that way.
- The German texts and the English glossary were written by an AI and not yet read by a native speaker or a geologist.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules | Road noise 2022 in the big cities (`aggroadlden2022`) | LfU, `https://www.lfu.bayern.de/gdi/wms/laerm/ballungsraeume`, CC BY 4.0 | **Best next candidate.** Clicks are reliable (`text/plain`, `Classify.Pixel Value`: 70.6 dB every time at 48.1392, 11.5660), but the map is not: the same tile came back full once and empty or nearly empty another time, at zoom 14 and 16, and a picture of the whole city was blank. An empty tile would show a loud street as quiet. Look again; if it draws steadily, add it with `value: { field: 'Classify.Pixel Value', unit: 'dB', digits: 0, valid: [40, 100] }` | 2026-12-25 |
| rules | Archaeology (`bodendenkmalO`) | the same heritage service as `monuments` | In GetCapabilities, not looked at: the keeper asked for protected buildings | 2026-12-25 |
| water | Drinking water protection areas | LfU, `https://www.lfu.bayern.de/gdi/wms/wasser/wsg` | Not tried. The state's guide lists it as CC BY-SA 4.0 | 2026-12-25 |
| underground | Soil map 1:25 000 | LfU, `https://www.lfu.bayern.de/gdi/wms/boden/uebk25` | Not tried: the geology map covers the stratum | 2026-12-25 |

## Not on the start map yet

`REGION.overview` is not set: no layer was looked at with all of Germany in one picture.
