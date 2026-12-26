# Switzerland: data sources and checks

Notes for `regions/ch.js`, shared by every city with `REGIONS = [ch]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

All from one service, `https://wms.geo.admin.ch/`, run by the Federal Spatial Data Infrastructure (geo.admin.ch) for all
federal offices. Checked 2026-12-25 against the live server in a browser, at points in and around Basel: for each layer a
map picture (GetMap in EPSG:3857) was looked at and, where it answers clicks, a GetFeatureInfo answer was read.
**CORS: yes** for every layer that answers a click, checked 2026-12-26 on the published site (see `cities/basel/DATA.md`).

| Layer id | Stratum | Publisher | Layer | Click answer (`text/plain` unless said) | Licence |
|---|---|---|---|---|---|
| `zones` | rules | Spatial Development (ARE), cantons | `ch.are.bauzonen` | `ch.are.bauzonen.ch_bez_d.name`: "Zentrumszonen" | "by" ([dataset](https://ckan.opendata.swiss/dataset/bauzonen-schweiz-harmonisiert)) |
| `noise` | rules | Environment (FOEN) | `ch.bafu.laerm-strassenlaerm_tag` | `…value_0.name`: 67.4 | "by" ([dataset](https://ckan.opendata.swiss/dataset/larmbelastung-durch-strassenverkehr-lr_tag)) |
| `noisenight` | rules | FOEN | `ch.bafu.laerm-strassenlaerm_nacht` | `…value_0.name`: 56.1 (read as JSON, field `value_0`; the plain answer has the same form as by day) | "by" ([record](https://ckan.opendata.swiss/fr/dataset/larmbelastung-durch-strassenverkehr-lr_nacht/resource/bea75f14-c43a-493f-a535-e3e06b08c86e)) |
| `railnoise` | rules | FOEN | `ch.bafu.laerm-bahnlaerm_nacht` | `…value_0.name`: 46.3; nothing away from railways | "by" ([dataset](https://ckan.opendata.swiss/it/dataset/larmbelastung-durch-eisenbahnverkehr-lr_nacht)) |
| `heritage` | rules | Civil Protection (FOCP) | `ch.babs.kulturgueter` | `Bezeichnung`: "Münster mit Kreuzgängen und Pfalz" | "by" ([dataset](https://ckan.opendata.swiss/en/dataset/6fd35e97-db62-4e61-bcce-1f7019f85251)) |
| `relief` | surface | swisstopo | `ch.swisstopo.swissalti3d-reliefschattierung` | not asked: a picture only | [swisstopo OGD terms](https://www.swisstopo.admin.ch/ogd-conditions) |
| `solar` | surface | Energy (SFOE) | `ch.bfe.solarenergie-eignung-daecher` | `Eignung`, a class from 1 to 5, and the yield of the roof | "by" ([dataset](https://ckan.opendata.swiss/dataset/09dce07e-d74e-4278-bcda-2516f89e623b)) |
| `drymeadows` | outdoors | FOEN | `ch.bafu.bundesinventare-trockenwiesen_trockenweiden` | `Objektname`: "Elsässer Bahn" | "by" ([record](https://opendata.swiss/en/dataset/bundesinventar-der-trockenwiesen-und-weiden-von-nationaler-bedeutung-tww/resource/c1570f0f-92f1-46ac-bf8b-fac45856be68)) |
| `amphibians` | outdoors | FOEN | `ch.bafu.bundesinventare-amphibien` | `Objektname`: "Herzogenmatt" | "by", see below |
| `runoff` | water | FOEN with the insurers SVV and VKG | `ch.bafu.gefaehrdungskarte-oberflaechenabfluss` | says only that something is there, the same for a river as for a street: not asked | "open", source required, see below |
| `flood100` | water | FOEN | `ch.bafu.aquaprotect_100` | `application/json`: an area without fields | "by" ([dataset](https://ckan.opendata.swiss/perma/a71453bf-e515-4f70-98cc-c939510dd4b1%40bundesamt-fur-umwelt-bafu)) |
| `geology` | underground | swisstopo | `ch.swisstopo.geologie-geocover` | `…litho_de.name`, `…description_de.name`, `…chrono_de.name` | swisstopo OGD terms |

**Base map** `swissimage` (aerial photo): `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg`,
swisstopo OGD terms. Tiles at zoom 17 and 19 looked at over Basel; closer ones were not tried.

**Buildings** (`buildingheights`): saved per city, see `regions/be-flanders.md`. A city lists it in `WITHOUT` until
`data/buildings/<id>/` is there.

- **"by"** is short for the opendata.swiss terms "Open use. Must provide the source": any use, also commercial, with credit.
- **Layer names.** GetCapabilities is 2.6 MB. Its geology layers were read there; the browser could not show the rest. The other
  names were tried on the service itself: each drew its map and gave its own name back in the answers.
- **Noise licence.** opendata.swiss gives "by" for the road noise and its service, and so does the EU geoportal's record. An older copy
  of the records for day noise, found by a web search, still said that commercial use needs permission. The pack follows the current record.
- **Amphibians licence.** Read on a test copy of opendata.swiss, in the record of this very service layer ("Non-commercial Allowed /
  Commercial Allowed / Reference Required"); the live record did not open. The data server only says "proprietary", as it does by
  default. If in doubt, leave the layer out.
- **Runoff licence.** opendata.swiss says "Open use"; the office's own sheet says free to use with the source named, and sends readers to the
  canton for the data of **Lucerne**. Read the terms at geo.lu.ch before adding a city in that canton.
- **Runoff scale.** The publisher says not to read the map closer than 1:12 500, hence `maxNativeZoom: 15`: closer in, the picture is only enlarged.
- **Floods.** Aquaprotect is a rough overview from 2008 that leaves flood defences out. The cantons' hazard maps are better: add them in a
  city's own file. The texts say that nothing mapped does not mean no risk: keep it that way.
- **Why `text/plain`:** the JSON answers carry the whole outline. For `geology` JSON fails with a server error. `flood100` is the
  exception: its plain answer has no fields, which the app cannot read, so it is asked as JSON (one flood area was about 60 kB).
- **Heritage clicks.** The signs are points, and the server finds one only within a few pixels of the click. The box of 500 m half-width
  makes a pixel about 10 m. A click at Basel Minster found the Minster and the Bishop's Court; with a box of 15 m it found nothing.
- **Solar classes.** The numbers are not explained in the answer. Four were matched to the map's colours by clicking roofs: 1 blue
  (low), 2 yellow (medium), 4 orange-red (very good), 5 dark red (excellent). 3 (good) follows from the order of the legend.
- **Fair use.** The [terms](https://www.geo.admin.ch/en/general-terms-of-use-fsdi) ask for moderate use, hence the `HOSTS` rule.
- Colours in the map keys were read from screenshots of the legends, so they can be a shade off. Of the zone kinds only
  "Zentrumszonen" was seen in an answer; the German names of the others are the usual ones and were not seen live.
- The German, French and Italian texts and the English glossary were written by an AI and not yet read by a native speaker or a geologist.

## Searched, not used

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| rules | Protected townscapes (ISOS), `ch.bak.bundesinventar-schuetzenswerte-ortsbilder` | wms.geo.admin.ch | No answer at Basel's town hall as `text/plain`, a server error as JSON | 2026-12-25 |
| underground | Ground types for earthquakes, `ch.bafu.gefahren-baugrundklassen` | wms.geo.admin.ch | Nothing at Basel's town hall; not looked at elsewhere | 2026-12-25 |

## Not on the start map yet

`REGION.overview` is not set: no layer was looked at with all of Switzerland in one picture.
