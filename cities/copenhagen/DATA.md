# Copenhagen: data sources and checks

Notes for `cities/copenhagen/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- copenhagen` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 2192363 "Københavns Kommune" admin_level 7 (https://www.openstreetmap.org/relation/2192363)
- Landmarks from OpenStreetMap, through Nominatim (town hall, station, places with a Wikidata entry): 🏛️ Københavns Rådhus, 🚆 Nørreport, 🏰 Rosenborg Slot, 🏰 Amagertorv, 🖼️ Statens Naturhistoriske Museum

- The municipality has a hole in it: Frederiksberg is its own municipality and is not part of this map.
- Aliases: `kobenhavn` and `koebenhavn` (København without the ø), `kopenhagen` (German, Dutch), `copenhague` (French, Spanish).

## Regional layers

Checked live on 2026-12-25 in a browser (the sandbox shell could not reach the server): the name is in
GetCapabilities, `EPSG:3857` is listed on the parent layer, GetMap draws over the city, and GetFeatureInfo
answers the request `js/wms.js` builds. All seven are WMS 1.3.0 on the city's GeoServer,
`https://wfs-kbhkort.kk.dk/k101/ows`, which states Fees and AccessConstraints as NONE. The licence is
not in the service: it is in each dataset's catalogue record (`license_id`), read at
`https://admin.opendata.dk/api/3/action/package_show?id=<dataset>` or in the list of all the city's
datasets there. The public dataset pages often do not show it.

| Layer id | Stratum | Layer | INFO_FORMAT, fields, answer | Dataset and licence | CORS | Checked |
|---|---|---|---|---|---|---|
| `localplans` | rules | `lokalplaner_kk` | `text/plain`: `plannavn`, `plannr`, `lp_status`, `anvendelse`, `lp_vedtaget_br`, `link`. Near Bella Center: "Kvarteret ved Bella Center II", 571, "Vedtaget i BR", and the cancelled plan 508 ("Aflyst") under it | `lokalplaner`, CC BY 4.0; its files use the same layer | yes | 2026-12-25 |
| `listed` | rules | `fredede_bygninger_save` | `text/plain`: `adresse`, `fredet`, `bevaringsvaerdi`, `bevarings_beskriv`, `opfoerelse_aar`. City Hall: "Rådhuspladsen 1", "Fredet", 1, 1898 | `fredede-og-bevaringsvaerdige-bygninger-save`, CC BY 4.0; it links to the city's map viewer (theme `fredede_bygning_save`), not to the WMS layer by name | yes | 2026-12-25 |
| `noise` | rules | `vejstoej_2022_cnossos` | `text/plain`: `kategori` (Lden, Lnight), `isov1`, `isov2`. At 55.6745, 12.5700: Lden 70 to 75 | `vejstoej_2022`, CC0 1.0; its files use the same layer | yes | 2026-12-25 |
| `parkingzones` | rules | `p_zoner_kbh` | `text/plain`: `kategori`, `navn`, `beskrivelse`. City Hall: "Betalingszone", "Rød betalingszone", and two resident zones "Indre By" | `parkeringszoner-information`, CC BY 4.0; its files use the same layer | yes | 2026-12-25 |
| `cloudburst` | water | `f_skp_skybrudsoplande_kk` | `text/plain`: `opland`. City Hall: "Indre By" | `skybrudsplan-skybrudsoplande`, CC BY 4.0; its files use the same layer | yes | 2026-12-25 |
| `greenareas` | outdoors | `park_groent_omr_oversigtskort` | `text/plain`: `objekt_type`. City centre: "Park" | `gronne-omrader`, CC BY 4.0; its files use the same layer | yes | 2026-12-25 |
| `groundwater` | underground | `grundvand_potentialelinjer_2021` | `text/plain`: `kote` (metres). City centre, 2 km half-width box: 1.0 | `grundvand-potentialelinjer-og-pejlinger`, CC BY 4.0; its files use the same layer | yes | 2026-12-25 |

**CORS**: yes. Checked on 2026-12-25 on the published site, `https://citycore.dev/copenhagen/`, by clicking City
Hall (55.67526, 12.56979): all 15 readings came back. The cards for listed buildings, parking zones, cloudburst
areas and groundwater showed the server's answers; local plans, noise and green areas answered that nothing is
mapped at that spot. All seven are on the same server.

**Colours.** The server's default style paints every area grey with a black outline, whatever its class.
That is why the noise and building layers only show from zoom 15 and say to click. Coloured
styles would need shared code (a `STYLES` or SLD option on overlays).

**Noise.** Lden and Lnight areas overlap in one layer. The card shows the highest `isov1`, which is the Lden
one, since Lden counts evenings and nights extra. The steps seen live are 55, 65, 70 and 75; 50 and 60
are filled in from the 5 dB steps of the EU noise directive.

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Soil contamination: lightly polluted urban soil (`dai:omr_klassificering`) | Danmarks Miljøportal, `https://arealeditering-dist-geo.miljoeportal.dk/geoserver/wms`, CC0 | **Best next candidate for the whole country.** Draws over Copenhagen and answers a click in EPSG:3857 when asked, but GetCapabilities lists only EPSG:25832 and CRS:84, so it fails check 2 and `probe-wms`. Left out by that rule; the keeper may want to allow it | 2026-12-25 |
| underground | Mapped polluted sites V1, V2 (`DKJord:View_V1Flader` and others) | Danmarks Miljøportal, `https://jord.miljoeportal.dk/geo/wms`, CC0 | Same: only EPSG:25832 and CRS:84 listed | 2026-12-25 |
| outdoors | Protected nature (`dai:bes_naturtyper`) | Danmarks Miljøportal, same server as the first row, CC0 | Same | 2026-12-25 |
| rules | National plan register, local plans and municipal plan (`theme_pdk_...`) | Plandata.dk, `https://geoserver.plandata.dk/geoserver/wms`, CC BY 4.0 ([terms](https://www.plandata.dk/webservices)) | Not verified: the server timed out twice from the browser. The city's own local plans are used. Worth trying for a Denmark region pack | 2026-12-25 |
| rules | Listed buildings, national register; ancient monuments | [Slots- og Kulturstyrelsen](https://slks.dk/omraader/kulturarv/databaserne/rettigheder-til-data/) | Not open: Creative Commons with no commercial use and no changes | 2026-12-25 |
| underground | Soil types 1:25 000 | GEUS, [terms](https://data.geus.dk/geusmap/terms_20140620.pdf) | Not open: passing it on needs GEUS's written consent | 2026-12-25 |
| water | Storm surge, once in 100 years (`100-ars-stormflod`) | opendata.dk, City of Copenhagen | The catalogue record has no licence | 2026-12-25 |
| water | Cloudburst flood scenarios (`oversvm_scen_amager` and others) | the city's GeoServer; dataset `oversvommelsesscenarier-for-vandoplande`, CC BY 4.0 | The licensed dataset holds PDF maps only and does not mention these layers, so their licence is not certain. Ask bydata@kk.dk | 2026-12-25 |
| surface | Height contours (`hojdekurver`) | opendata.dk, City of Copenhagen, CC BY 4.0 | CAD downloads only, no map service | 2026-12-25 |
| surface | Aerial photos, terrain model, buildings | Dataforsyningen (Denmark's national map agency) | Not tried: as far as we know its services need a personal token, and this site takes no keys. Not checked live | 2026-12-25 |
| rules | Municipal plan 2019, zones (`kommuneplanramme_kp19`) | the city's GeoServer, CC BY 4.0 | Left out: the 2024 plan has replaced it. No dataset for the 2024 zones in the catalogue | 2026-12-25 |

## Local touches

- Lookup link: Københavnerkortet, the city's map viewer, which the catalogue links to.
- Transit: `transitous`. [transitous.org/sources](https://transitous.org/sources/) lists Rejseplanen for Denmark, with Movia, DSB, S-tog, the Metro and the light rail among its operators and live times (read 2026-12-25).
- Danish: `locales/da.json` and the Danish names were written by an AI agent and have not been read by a native speaker.
- OpenStreetMap copies saved 2026-12-25. `biz_notary` has no file because OpenStreetMap has no notaries mapped in the city; `check-city` keeps a warning for it.
- Stop words for Danish are in `CITY.stopWords`, since `js/stopwords.js` has no Danish list.
