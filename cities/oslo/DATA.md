# Oslo: data sources and checks

Notes for `cities/oslo/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- oslo` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-25.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 2775550 "Oslo" admin_level 7 (https://www.openstreetmap.org/relation/2775550)
- Start view: Karl Johans gate (way 977640112). The middle of the municipality is in the forest, so it was not used.
- `tryHere`: Oslo rådhus (way 24900009), Operahuset (way 810259696), Akershus festning (relation 12391390), Frognerparken
  (way 4334023), Holmenkollbakken (way 173145217), coordinates from Nominatim, 2026-12-25
- Region pack `regions/no.js`: map layers and a topographic base map for Norway

## Regional layers

All but `marka` come from `regions/no.js` (endpoints, licences and open questions in `regions/no.md`). Seen here on 2026-12-25, in a
browser; the live site was checked on 2026-12-26 (below):

| Layer id and layer | What it showed in Oslo |
|---|---|
| `noise`: `Strategiskstoykart_lden` | the main streets in the centre. Click at 59.9128, 10.7372: 55 and 60 dB bands |
| `heritage`: `Lokaliteter,Lokalitetsikoner` | hundreds of sites in the centre. Click at 59.9076, 10.7372: "Akershus Festning - ytre festning/forterreng", Forskriftsfredet |
| `marka`: `Markagrensen` | see below |
| `quickclay`: `KvikkleireFaregrad` | zones in the east and north-west. Click at 59.9061, 10.7744: "Lodalen", faregrad Lav, risikoklasse 4 |
| `surge`: `stormflo200ar_klimaarna` | the harbour. Click at 59.905, 10.728 (in the fjord): 190 |
| `surge2100`: `stormflo200ar_klimaar2100` | the harbour and parts of Bjørvika. Click at 59.905, 10.728: 240 |
| `flood2100`: `Flomsone_200arsflom_klima` | two small zones in the east, near 59.923, 10.844 and 59.950, 10.854. Click at the first: gjentaksinterval 2100, in force |
| `reserves`: `naturvern_klasser_omrade` | the islands, and areas in the south and west. Click on the islands: "Gressholmen-Rambergøya naturreservat", 02.10.1992 |
| `soil`: `Losmasser_lokal_losmassetyper` | filled ground in the centre, sea clay and thin soil around it. Click at 59.9128, 10.7372: "Fyllmasse (antropogent materiale)" |
| `bedrock`: `Berggrunn_lokal_hovedbergarter` | click at 59.9128, 10.7372: "Leirskifer", with Kalkstein |

Oslo's own layer, `marka` (rules): the area where the Marka Act applies. Publisher: Klima- og miljødepartementet, served by Kartverket.
Endpoint `https://wms.geonorge.no/skwms1/wms.markagrensen`, layer `Markagrensen`, `text/plain`: `lovkortnavn`, `lovikrafttredelsesdato`,
`geografiskvirkeomrade`. Licence CC BY 4.0 ([record](https://www.geonorge.no/geonetworktest/srv/api/records/4d0fd462-aa69-4d49-b773-52382dc0e450)).
Drew around the whole city; click at 60.02, 10.70: "Markaloven". Checked 2026-12-25.

Saved data, made by the repository's workflows on 2026-12-25: `data/osm/oslo/`, `data/overture/oslo/`, `data/buildings/oslo/` (`buildingheights`).

## Live check

https://citycore.dev/oslo/ on 2026-12-26, in a browser: at Akershus festning (59.9076, 10.7372), Lodalen (59.9061, 10.7744) and the harbour
(59.905, 10.728) every regional card was filled, so CORS works for all services (the weather forecast missed one of the three, and answered
at the others). The Topographic map, `quickclay`, `noise`, `soil`, `surge2100` and `bedrock` were on and drew; the Norwegian interface was looked at.

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | River flood zones of today's climate | NVE's `Flomsone_200arsflom` | Drew nothing in the city, so the pack's `flood200` is left out (`WITHOUT`); `flood2100` has two small zones | 2026-12-25 |
| water | Cloudburst floods | not searched beyond NVE | Try the city's water agency (Vann- og avløpsetaten) | 2026-12-25 |
| rules | Zoning (reguleringsplaner) | web search for the Planning and Building Agency's open map services | Only its own viewer, `https://od2.pbe.oslo.kommune.no/kart/`, was found, without an open licence. The national service: see `regions/no.md` | 2026-12-25 |
| rules | Tram, metro and train noise | the city's noise action plan 2024-2029 | A PDF, no map service found | 2026-12-25 |
| surface | Land cover copy (`CITY.worldcover`) | ESA WorldCover on AWS | Not made. Run `scripts/clip-worldcover.py` | 2026-12-25 |

## Local touches

- Emergency number: 113 is the number for an ambulance in Norway (112 is the police), so the note on defibrillators says 113.
- Transit: `transitous`, the default. Answered with live times for trams and buses in Oslo, 2026-12-26.
- The Norwegian (bokmål) texts (`locales/no.json`, and the names in `lib/global-names.js` and `regions/no.js`) were written by an AI and not
  yet read by a native speaker.
- `CITY.stopWords`: `js/stopwords.js` has no Norwegian yet, so the city brings its own.

## Warnings that stay

- `data/osm/oslo/` has no `biz_notary`: OpenStreetMap has none mapped in the city, and Norway has no separate profession of notaries.
- `data/osm/oslo/graph.json` is large (7.7 MB) because the municipality includes the forests of Nordmarka and Østmarka with their paths.
