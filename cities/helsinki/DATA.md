# Helsinki: data sources and checks

Notes for `cities/helsinki/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- helsinki` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 34914 "Helsinki" admin_level 8 (https://www.openstreetmap.org/relation/34914). It takes in the sea
  and the outer islands, so the box is large.
- Start view and `tryHere`, coordinates from Nominatim, 2026-12-27: Senaatintori (way 4253114), Kauppatori (way 457948795), Oodi (way 596937289),
  Temppeliaukion kirkko (way 124143121), Suomenlinna (relation 187351)
- Region pack `regions/fi.js`: 10 map layers for Finland
- `CITY.stopWords`: `js/stopwords.js` has no Finnish or Swedish yet, so the city brings its own.

## The city's own layers

One server, `https://kartta.hel.fi/ws/geoserver/avoindata/wms`. Checked 2026-12-27 in a browser: in GetCapabilities (EPSG:3857 is offered), a map
picture looked at, a click read. CORS was not checked then.

| Layer id | Stratum | Layer | Click answer | Licence |
|---|---|---|---|---|
| `aerial` | surface | `avoindata:Ortoilmakuva_2026_5cm` | not asked: a photo | CC BY 4.0 ([the city's open geodata page](https://www.hel.fi/en/decision-making/information-on-helsinki/maps-and-geospatial-data/make-better-use-of-geospatial-data/open-geographic-data)) |
| `townplans` | rules | `avoindata:Kaavahakemisto_alue_kaava_voimassa` | `text/plain`: `kaavatunnus`, `luokka`, `voimaantulopvm`. At 60.1695, 24.9522: plan 8980, in force since 1988-02-12 | CC BY 4.0 (same page) |
| `newplans` | rules | `avoindata:Kaavahakemisto_alue_kaava_vireilla` | `text/plain`: `kaavatunnus`, `luokka`. Plan 13003 in the east of the city | same |
| `planmap` | rules | `avoindata:Ajantasa_asemakaava_maanpaallinen_varillinen` | not asked: a scanned picture of the plans | CC BY 4.0 ([HRI record](https://hri.fi/data/en/dataset/helsingin-ajantasa-asemakaava)) |
| `noise` | rules | `avoindata:Meluselvitys_2022_Helsinki_kadut_ja_maantiet_LAeq_7-22_NPM` | `text/plain`: `db_lo`, `db_hi`. By Itäväylä: 65 to 70 dB. Its JSON answer holds an outline of over 100,000 points, so it is not asked for | CC BY 4.0 ([HRI record](https://hri.fi/data/en/dataset/8f79e3bf-57b5-4512-9902-0d5a519e9760)) |

- **For the keeper: write to the city.** Its [open geodata page](https://www.hel.fi/fi/paatoksenteko-ja-hallinto/tietoa-helsingista/kartat-ja-paikkatieto/paikkatiedot-tehokayttoon/avoimet-paikkatiedot)
  asks anyone who builds its map service into a website to get in touch (paikkatieto@hel.fi), and makes a customer agreement when the use is
  constant and large. The data itself is CC BY 4.0. Not done yet.
- **Noise legend:** the publisher's picture labels its sixth class "55"; the answers and the order say 65, so the map key says 65–70 dB.
- **Aerial photo:** dated, so it needs a new layer name when the next photo comes (`Ortoilmakuva_2027_5cm`, most likely).

## Layers from the region pack, seen in Helsinki

Endpoints and licences in `regions/fi.md`. Seen 2026-12-27, in a browser:

| Layer id and layer | What it showed in Helsinki |
|---|---|
| `builtheritage`: `rky_alue` | many areas. Click at 60.1695, 24.9522: "Senaatintori ympäristöineen" |
| `monuments`: `suojellut_rakennukset_alue,suojellut_rakennukset_piste` | mostly points in the centre. By 60.1704, 24.9522: "Helsingin tuomiokirkko", Suojeltu |
| `remains`: `muinaisjaannos_alue,muinaisjaannos_piste` | the old town, and hundreds of points across the city. Click at 60.1695, 24.9522: "Vironniemen Helsingin vanha asemakaava-alue" |
| `floodsea`: `NZ.Tulvavaaravyohykkeet_Meritulva_1_100a` | the shores, above all Vanhankaupunginlahti. Click at 60.1672, 24.9533 (Kauppatori): 0 to 0.5 m |
| `floodriver`: `NZ.Tulvavaaravyohykkeet_Vesistotulva_1_100a` | the Vantaanjoki in the north, "Vantaanjoen ja Keravanjoen tulvakartta" |
| `groundwater`: `GE.Groundwaterbody` | a few areas. Click in Vuosaari: "Vuosaari", important for drinking water, chemical state poor |
| `reserves`: `PS.ProtectedSitesYksityistenMaillaOlevaLuonnonsuojelualue,PS.ProtectedSitesValtionOmistamaLuonnonsuojelualue` | many. Click at 60.21, 24.99: Viikki-Vanhankaupunginlahti, since 1962 |
| `soil`: `maapera_20k_pohjamaalajit` | clay and rock in the north, but **much of the inner city is not mapped** (click at 60.1695, 24.9522: "Kartoittamaton"). In the north-west: "Savi (Sa) RT" |
| `acidsoil`: `happamat_sulfaattimaat_250k_alueet` | likely around Vanhankaupunginlahti. Click in the north: "Pieni" (unlikely) |
| `bedrock`: `kalliopera_1m_kivilajiseurueet` | click at 60.1695, 24.9522: microcline granite, 1820 to 1800 million years old |

## Searched, nothing usable

Strata or kinds of data that were looked for and not found (or found without an open licence), with
where you looked, so the next person does not search again.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| water | Cloudburst floods | the city's layer list, `https://kartta.hel.fi/avoindata/dokumentit/Aineistolista_wms_avoindata.html` | nothing with "tulva" (flood) in its name | 2026-12-27 |
| underground | A soil map for the inner city | the same list | nothing with "maaperä" (soil) in its name | 2026-12-27 |
| surface | Land cover copy (`CITY.worldcover`) | ESA WorldCover on AWS | Open, but the machine used could not reach it. Run `scripts/clip-worldcover.py` | 2026-12-27 |

## Local touches

- Transit: [transitous.org/sources](https://transitous.org/sources/) has a section for Finland (seen 2026-12-27). Its answer for a stop in Helsinki was not checked.
- `data/osm/helsinki/` was fetched 2026-12-27. Two warnings of `check-city` stay: `biz_notary` has no file, as OpenStreetMap has no notary mapped in the city
  (in Finland notaries are officials of a state agency, not offices of their own); and `graph.json`, the street network, is 9.4 MB, because the city is
  large. It is read only for loops and exact distances.
- The Finnish texts (`locales/fi.json`, `fi` in `lib/global-names.js`, and the names in `regions/fi.js` and `city.js`) were written by an AI and not
  yet read by a native speaker.
