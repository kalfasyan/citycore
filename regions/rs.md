# Serbia: data sources and checks

Notes for `regions/rs.js`, shared by every city with `REGIONS = [rs]`. A city's own `DATA.md` keeps what was
checked at a point in that city.

## Layers

| Layer id | Stratum | Publisher | Endpoint and layer | Click answer | Licence |
|---|---|---|---|---|---|
| `buildingheights` | surface | Overture Maps | `data/buildings/<id>/`, saved buildings workflow | saved file | ODbL 1.0 |

- **No national map service is used.** The country has them, but the terms they state do not allow reuse here: see below.
- `LOOKUP` links to GeoSrbija, the national viewer. That is a link only; none of its data is shown or copied.
- The Serbian texts were written by an AI and not yet read by a native speaker. They are in Cyrillic, like the names on the map
  in OpenStreetMap; the search words are in both alphabets.

## Searched, not used

Looked at on 2026-12-27 in a browser. "Catalogue" is the national metadata catalogue, https://metakatalog.geosrbija.rs.

| Stratum | What | Where | Why not | Date |
|---|---|---|---|---|
| all | Everything on GeoSrbija, the national geoportal | https://geosrbija.rs, Republic Geodetic Authority (РГЗ) | Its [terms](https://geosrbija.rs/geosrbija-wp/%d1%83%d1%81%d0%bb%d0%be%d0%b2%d0%b8-%d0%ba%d0%be%d1%80%d0%b8%d1%88%d1%9b%d0%b5%d1%9a%d0%b0/) (version of August 2023) give a permit for the visitor's own use only, and ask for written approval to copy or pass on. The map application itself (`a3.geosrbija.rs`) and `opendata.geosrbija.rs` timed out | 2026-12-27 |
| surface | Buildings, land cover, terrain (30 m), INSPIRE map services | Republic Geodetic Authority, `https://inspire.geosrbija.rs/inspire-wms/` (`bu`, `lc`, `el-cov`) | The catalogue puts their use under the Law on Republic Administrative Fees. The services themselves were not tested. The record of the aerial photo service was only partly read | 2026-12-27 |
| water | Flood zones for 50, 100 and 1000 year floods (SoFPAS 1 and 2), and the floods of 2014 to 2020 | Srbijavode, catalogue records `0422973a-77d8-4fa5-bcd1-6efb58c59767` and `07194625-7472-4470-8483-3f7bcd8a6094` | **Needs a person, and the best thing to ask for.** Use has "no limitations", but access is marked "confidentiality of public authority procedures", no map service is listed, and the portal it links to (`geoportal.srbijavode.rs/visios/JavniPortal`) answers 404. Ask office@srbijavode.rs | 2026-12-27 |
| outdoors | Protected natural areas | Institute for Nature Conservation of Serbia, catalogue record `0694bd85-2877-4b22-84dc-b86788b4e235` | "Use limitations", without saying which, and no map service listed. **Needs a person**: beograd@zzps.rs | 2026-12-27 |
| outdoors | Protected areas, European copy | European Environment Agency, `bio.discomap.eea.europa.eu` | HTTP 403 to the browser used | 2026-12-27 |
| underground | Landslides and unstable slopes | Geological Survey of Serbia, catalogue record `03442878-df1d-4b38-8387-7a18c789d792` | "Publicly available" and "use limitations" together, no map service listed. **Needs a person**: office@gzs.gov.rs | 2026-12-27 |
| underground | Engineering geological map 1:300 000 | the same survey, record `1599b2c6-d0cb-4cb7-98a9-1e8e9b27eb40` | under the Law on Republic Administrative Fees, no map service listed | 2026-12-27 |
| underground | Geological map 1:2 000 000 (OneGeology) | `http://pektolit.geo-zs.si/cgi-bin/1gg-memsprs`, [record](https://hosted-metadata.bgs.ac.uk/geonetwork/srv/api/records/2a8c6ac9b5db5310154e2f7cf374d1f0b67f1c4f) | listed over `http://` only; `https://` did not connect. No licence in the record, and too coarse for a city | 2026-12-27 |
| underground | Earthquake hazard | Faculty of Civil Engineering, Belgrade, `https://osgl.grf.bg.ac.rs/geoserver/ows` | The server answers, but no licence is stated for the data ("NONE" under fees and constraints is GeoServer's own default text). Its layers were not tested | 2026-12-27 |
| rules | Noise maps | web search and data.gov.rs | reports in PDF only, no map service found | 2026-12-27 |
| all | Open map data | National open data portal, https://data.gov.rs, searched for "geojson" | only a road network taken from OpenStreetMap | 2026-12-27 |
