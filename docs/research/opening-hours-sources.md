# Opening hours: data sources for CityCore

Research note, 29 November 2026. Findings only: nothing in the app changes with this file.
Scope: regular opening hours, "open now", holiday and exceptional schedules, and pharmacies on duty,
for pharmacies, supermarkets, shops and other everyday services, in a way that scales to any city
set up from `cities/_template/`.

## How each claim was checked

Every source below carries one of these marks. Nothing is marked "works" because a website shows
opening hours.

| Mark | Meaning |
|---|---|
| **LIVE** | Called and the real response examined on 2026-11-29: by [`probe-hours-sources.mjs`](probe-hours-sources.mjs) run three times from a temporary GitHub Actions job (11:28 to 11:45 UTC), and, for OpenStreetMap, also the repo's own Overpass copies in `data/osm/leuven/` written by the weekly Action that morning. |
| **DOC** | The provider's own documentation or catalogue page was read on 2026-11-29. Endpoint shape and terms come from there; the endpoint itself was not called. |
| **REFUSED** | An automated fetch of the endpoint was refused (robots.txt or a client error). |
| **UNTESTED** | Named for completeness; neither called nor documented in a page we read. |

The probe makes one polite request per source (1.2 s apart, backing off on 429/5xx) and prints the
status, the CORS and cache headers and an excerpt. Re-run it any time to see whether a source still
answers: `node docs/research/probe-hours-sources.mjs > probe.log`.

## Summary

1. **OpenStreetMap stays the backbone.** It is the only free, open, worldwide source of regular
   opening hours, and CityCore already fetches it. Pharmacies with `opening_hours` (LIVE): Leuven 28
   of 48, Belgium 1 496 of 3 566 (42 %), the Netherlands 1 113 of 1 760 (63 %), worldwide 28 %. In
   Leuven 79 % of supermarkets have them. Two cheap wins: read the full syntax with
   opening_hours.js (it already knows Belgian and Dutch public holidays) and keep the
   `check_date:opening_hours` tag so the card can say how fresh the hours are.
2. **Public holidays need a calendar.** 63 places in Leuven mention `PH`; today's parser skips
   those rules, so a shop with `PH off` shows "Open now" on Christmas Day. The holiday tables bundled
   in opening_hours.js (Belgium and the Netherlands included), or a keyless holiday API (Nager,
   OpenHolidays), fix this without any city-specific code.
3. **Pharmacies on duty have no open feed in Belgium or the Netherlands.** The official Belgian
   source (APB, apotheek.be "Geowacht") is an HTML search behind CloudFront bot protection: 2 of 3
   automated requests got `403 Request blocked`. In Germany the data is licensed for a fee. A few cities publish duty rosters
   as open data (Madrid, but the file checked covers 2018 only). So duty pharmacies must stay a per-country **link** (as Leuven already
   does), with an optional per-country adapter only where an open feed exists.
4. **All the Places** (brand store-locator scrapes, CC0) is the best second source for chains:
   same `opening_hours` syntax as OSM, one GeoJSON file per brand, refreshed weekly. LIVE: Delhaize
   803 of 803 stores with hours, Albert Heijn NL 1 093 of 1 099, Jumbo NL 753 of 754, Aldi BE 449
   of 462, but Colruyt 0 of 273, and no `PH` rules at all in the Delhaize file. Use it to fill gaps and flag disagreements, not to overwrite OSM.
5. **Commercial APIs (Google, Foursquare, HERE, TomTom, Yelp) all need a key** (LIVE for Google
   403, HERE 401, TomTom 401 without one) **and limit storing results.** They break rule 2 of AGENTS.md (no API keys) on a static site and are listed
   only for comparison.

## Inventory

### A. OpenStreetMap (global, already wired)

**A1. Overpass API** (LIVE)

| | |
|---|---|
| Provider | OpenStreetMap contributors; public instances run by FOSSGIS (`overpass-api.de`), kumi.systems and others |
| Coverage | Worldwide; completeness depends on local mappers |
| Categories | Everything: `amenity=pharmacy`, `shop=supermarket\|convenience\|chemist\|bakery\|…`, `healthcare=*`, `amenity=doctors\|dentist`, post offices, banks, fuel, … |
| Access | `POST https://overpass-api.de/api/interpreter` with `data=<query>`; by area name, bbox or `around:radius,lat,lon` |
| Hours fields | `opening_hours` (full OSM syntax, incl. `PH`, `SH`, dates, months, `off`, comments), `opening_hours:pharmacy`, `opening_hours:covid19` (stale), `check_date:opening_hours`, `check_date`, `lastcheck`; plus `dispensing=yes/no` for pharmacies, `brand`, `brand:wikidata`, `website`, `phone` |
| Format | JSON (`[out:json]`), XML, CSV |
| Auth / price | None, free |
| Limits | Fair use: a couple of slots per IP, timeouts. LIVE: 3 of 8 probe calls to `overpass-api.de` got `502` "This Overpass API server is currently at capacity … retry using exponential backoff"; one call failed outright. Retrying after 20 s worked each time. Country-wide counts take 45 to 55 s. Already handled by the `overpass-api.de` rule in `js/net.js` and by the weekly copies |
| Licence | ODbL 1.0, attribution "© OpenStreetMap contributors" |
| Update | Minutely diffs; the repo snapshots weekly |
| Automation | Yes (already used by `scripts/fetch-osm.mjs`) |
| Limits in practice | Coverage gaps; hours go stale with no signal unless `check_date:opening_hours` is set; no "on duty" concept; holiday exceptions only as `PH off` or explicit dates |

Example request (this is the shape `js/data.js` already sends):

```
[out:json][timeout:90];
area["name"="Leuven"]["admin_level"="8"]->.a;
( nwr(area.a)["amenity"="pharmacy"];
  nwr(area.a)["shop"~"^(supermarket|convenience|chemist)$"]; );
out tags center;
```

A live answer for the same pharmacy, with the tags the app currently drops (probe, 2026-11-29):

```json
{"id":"node/452587818","amenity":"pharmacy","healthcare":"pharmacy","dispensing":"yes",
 "name":"Apotheek Medi-Market","addr:street":"Bondgenotenlaan","addr:housenumber":"88","addr:postcode":"3000",
 "opening_hours":"Mo-Fr 09:00-18:30; Sa 10:00-18:00","check_date:opening_hours":"2025-06-01",
 "phone":"+32 16 22 23 37","operator":"Medi-Market Group"}
```

Representative records from `data/osm/leuven/places.json` (fetched 2026-11-29, trimmed to what the
copy keeps):

```json
{"lat":50.880355,"lon":4.7102871,"osm":"node/452587818","name":"Apotheek Medi-Market",
 "tags":{"opening_hours":"Mo-Fr 09:00-18:30; Sa 10:00-18:00",
         "website":"https://stores.medi-market.be/nl/apotheek-pharmacy-medi-market-leuven","operator":"Medi-Market Group"}}
{"lat":50.8640854,"lon":4.695751,"osm":"node/609977007","name":"Kerre",
 "tags":{"opening_hours":"Mo-Fr 08:30-12:30,13:30-18:30; Sa 08:30-12:30"}}
{"lat":50.8819049,"lon":4.7119064,"osm":"node/443058677","name":"Apotheek Davidts","tags":{}}
```

Measured coverage in Leuven (repo copies, 2026-11-29):

| Kind | With `opening_hours` |
|---|---|
| Pharmacies (`places.json`, `pharmacy`) | 28 of 48 (58 %) |
| Supermarkets | 33 of 42 (79 %) |
| Convenience stores | 30 of 52 (58 %) |
| Bakeries | 18 of 33 (55 %) |
| Doctors | 12 of 53 (23 %) |
| Clothes shops | 44 of 120 (37 %) |
| Hotels | 0 of 24 |
| All business and place layers | 1 044 of 8 994 objects; 955 of those 1 044 (91 %) are read by `js/hours.js` |

Pharmacies country-wide (LIVE, Overpass `out count`, 2026-11-29):

| Area | Pharmacies | With `opening_hours` | With `check_date:opening_hours` |
|---|---|---|---|
| Leuven | 48 | 28 | 6 |
| Belgium | 3 566 | 1 496 (42 %) | 116 |
| Netherlands | 1 760 | 1 113 (63 %) | 115 |
| World (taginfo) | ≈ 445 000 | 28 % | — |

What `js/hours.js` cannot read today (89 values in Leuven), for example:

```
Mo-Fr 08:00-24:00, Sa 11:30-24:00               rules split by "," instead of ";"
Mo-Fr 11:00-02:00; Sa-Su 14:00-02:00; Jul-Aug off   month ranges
PH,Mo-Su 09:00-21:00                              PH first in the selector
Tu-Th, Sa 09:00-18:00; Fr 09:00-22:00             space after a comma
```

And what it reads but gets wrong: it skips every `PH` rule, so `Mo-Sa 08:30-18:00; PH off` (Kruidvat,
Jodenstraat) shows "Open now" on 25 December. 63 places in Leuven say something about public holidays.

Two notes on the repo: `pickTags()` and `businessTags()` in `js/data.js` drop `check_date:opening_hours`
(present on 6 Leuven pharmacies) and `opening_hours:pharmacy` (none in Leuven), so the freshness signal is lost before the
card sees it. And a request from a desktop-app browser page got `HTTP 406` from `overpass-api.de`
the same morning; with the `502 at capacity` answers above, this is one more reason the weekly
copies and the second instance (`overpass.kumi.systems`, already in `HOSTS`) matter.

**A2. Nominatim `lookup` with `extratags=1`** (DOC)

`https://nominatim.openstreetmap.org/lookup?osm_ids=N452587818&format=jsonv2&extratags=1` returns one
object with `extratags.opening_hours`. Useful for one place at a time (a search result), never for
bulk; 1 request per second (already in `HOSTS`). ODbL.

**A3. taginfo** (LIVE: `200`, CORS `*`, cached about 20 h) `https://taginfo.openstreetmap.org/api/4/tag/combinations?key=amenity&value=pharmacy&filter=all`
gives worldwide shares of tag combinations: of all `amenity=pharmacy` objects, 28 % have
`opening_hours`, 34 % `dispensing`, 74 % `healthcare=pharmacy` (data of 2026-11-29). For research
and for an agent deciding whether OSM is good enough in a new country; not for the app.

### B. Holiday calendars (global, needed to read `PH` and `SH`)

**B1. OpenHolidays API** (LIVE)

| | |
|---|---|
| Provider | OpenHolidays project (non-profit, openholidaysapi.org) |
| Coverage | About 35 countries, mostly Europe, with subdivisions (regions, Länder, Belgian communities) |
| Endpoints | `GET https://openholidaysapi.org/PublicHolidays?countryIsoCode=BE&languageIsoCode=NL&validFrom=2026-01-01&validTo=2026-12-31`; `GET /SchoolHolidays?...&subdivisionCode=…`; `GET /Countries`, `/Subdivisions?countryIsoCode=BE` |
| Fields | `id`, `startDate`, `endDate`, `type` (Public, School, …), `name[{language,text}]`, `regionalScope`, `temporalScope`, `nationwide`, `subdivisions[{code,shortName}]` |
| Format | JSON (also iCal) |
| Auth / limits | None; no published rate limit, no cache headers (stay at the mild default, cache for a day) |
| Example | `GET /PublicHolidays?countryIsoCode=BE&languageIsoCode=NL&validFrom=2026-12-01&validTo=2027-01-31` → `200`: `[{"startDate":"2026-12-25","endDate":"2026-12-25","type":"Public","name":[{"language":"NL","text":"Kerstmis"}],"regionalScope":"National","temporalScope":"FullDay","nationwide":true}, {… "Nieuwjaarsdag" …}]`. `SchoolHolidays` for NL returns `Kerstvakantie` 2026-12-19 to 2027-01-03 with the regions it applies to |
| Licence | Stated as open data; exact licence not confirmed in this research |
| Note | opening_hours.js takes its school holidays from this API |

**B2. Nager.Date** (LIVE: `200`, `Cache-Control: public,max-age=604800`) Now served at `https://nagerholidays.com/api/v4/Holidays/{CountryCode}/{Year}`
(the old `https://date.nager.at/api/v3/PublicHolidays/{year}/{country}` redirects there). Fields
`date`, `name`, `countryCode`, `subdivisionCodes`, `nationalHoliday`, `holidayTypes`. Keyless, CORS
enabled, "no rate limits" per the page; open-source project (nager/Nager.Date); the API's terms page was not read. 100+ countries.
Public holidays only; school holidays are not covered for most countries. Sample from
`/api/v4/Holidays/BE/2026`: `{"date":"2026-05-14","name":"Ascension Day","countryCode":"BE","nationalHoliday":true,"subdivisionCodes":null,"holidayTypes":["Public"]}`.
Note that it lists Good Friday as `Bank`, not `Public`, in Belgium: filter on `holidayTypes`.

**B3. Bundled holiday tables in opening_hours.js** (DOC) The library ships public-holiday
definitions for Belgium, the Netherlands, Germany, France, Switzerland, Poland and others, and
school holidays for 33 countries (sourced from OpenHolidays). With it, no holiday request is needed
at run time at all. See section F.

### C. Brand store locators

**C1. All the Places (ATP)** (LIVE)

| | |
|---|---|
| Provider | alltheplaces.xyz, open-source spiders (MIT) that read each chain's own store locator |
| Coverage | Worldwide chains only (supermarkets, drugstores, pharmacy chains, banks, fuel, fast food). Run of 2026-11-14: 5 843 spiders (5 413 with data), 41.7 million records, 3.0 GB |
| Endpoints | `GET https://data.alltheplaces.xyz/runs/latest.json` (fields `run_id`, `output_url`, `pmtiles_url`, `parquet_url`, `stats_url`, `insights_url`, `start_time`, `end_time`, `size_bytes`, `spiders`, `total_lines`); `GET https://data.alltheplaces.xyz/runs/latest/output/{spider}.geojson` (redirects to the newest non-empty file, here from the 2026-11-21 run); `stats_url` lists every spider with its feature count |
| Fields | GeoJSON `properties` use OSM keys: `name`, `branch`, `brand`, `brand:wikidata`, `shop`, `addr:*`, `phone`, `website`, `opening_hours` (OSM syntax), `ref`, `@spider`, `@source_uri`, `nsi_id` |
| Auth / price | None, free |
| Licence | Data CC0 1.0; code MIT |
| Update | Weekly run (files served with `max-age=432000`, 5 days) |
| Reliability | Matches the chain's website, which is usually current for regular hours but often omits `PH off` and exceptional days; parsing errors happen (OSM community review, 2024). Spider names change; files can be empty for a week when a site changes |
| Automation | Easy: one file per brand, filter by the city bbox in a save script |

Measured per spider (LIVE, 2026-11-29):

| Spider | Stores | With `opening_hours` |
|---|---|---|
| `delhaize` | 803 (735 in BE) | 803 |
| `aldi_nord_be` | 462 | 449 |
| `albert_heijn_be` | 90 | 89 |
| `albert_heijn_nl` | 1 099 | 1 093 |
| `jumbo_nl` | 754 | 753 |
| `colruyt` | 273 | 0 |

Sample feature (Delhaize, Leuven):

```json
{"type":"Feature","geometry":{"type":"Point","coordinates":[4.7130358,50.8819134]},
 "properties":{"@spider":"delhaize","shop":"convenience","brand":"Delhaize","brand:wikidata":"Q1184173",
  "name":"Shop & Go","branch":"Leuven Diestsestraat","addr:street_address":"Diestsestraat, 228",
  "addr:postcode":"3000","addr:city":"Leuven","addr:country":"BE","phone":"+32 16 90 85 70",
  "opening_hours":"Mo-Fr 08:00-20:00; Sa 09:00-19:00; Su 08:00-19:00",
  "website":"https://stores.delhaize.be/fr/shop-and-go-delhaize-leuven-diestsestraat"}}
```

Spider names are not uniform (`delhaize` and `colruyt` without a country suffix, `aldi_nord_be`,
`albert_heijn_nl`), so a city should list them explicitly after reading `stats_url`.

**C2. Chains' own locator APIs** (UNTESTED, by design) Delhaize, Colruyt, Albert Heijn and others run
JSON endpoints behind their store finders. They are undocumented, often behind bot protection, and
their terms rarely allow reuse. AGENTS.md rule 4 rules them out; ATP is the open, legal layer over
the same data.

### D. Pharmacies on duty

Duty rotas are organised per country (often per region or "wachtzone") by the pharmacists'
association, and they are almost never open data.

| Source | Coverage | Access | Status | Verdict |
|---|---|---|---|---|
| **apotheek.be / pharmacie.be "Geowacht"** (APB, Algemene Pharmaceutische Bond) | Belgium, all zones | HTML search `https://www.apotheek.be/PharmacySearch?Query=3000&OnDuty=true`, POST with an anti-forgery token; phone 0903 99 000 (€1.50/min) | REFUSED: CloudFront `403 Request blocked` on 2 of 3 automated requests (and on `robots.txt`), an HTML search page on the third; no documented API; no reuse licence | **Link only** (Leuven already does this). A commercial scraper on Apify exists, which shows it is technically possible but not allowed by rule 4 |
| wachtdienst.be, apothekenvanwacht.be | Belgium | HTML; both just send people to apotheek.be | DOC | No data of their own |
| **AFMPS / FAMHP pharmacy register** | Belgium | Excel list of all public pharmacies (authorisation number, name, address, municipality, status, Lambert-2008 X/Y); daily JSON mirror at github.com/jy95/pharmacies_BE (CC BY-NC-SA, non-commercial) | DOC | Good for **completeness checks** of OSM pharmacies; no hours, no duty |
| **apotheek.nl** (KNMP) | Netherlands | HTML profile per pharmacy, regular hours shown (e.g. Zuilense Apotheek, Utrecht: Mon–Fri 08:00–17:30) | DOC | No duty data, no API, no reuse terms. Dutch evening/night service is mostly a fixed "dienstapotheek" per region (often at a hospital), which is stable enough to add by hand in `PLACE_EXTRAS.add` with a source and check date |
| **aponet.de Notdienstsuche** (Avoxa, data from the Bundesapothekerkammer) | Germany | HTML search by PLZ, 14 days ahead; "Download service" and "Premium" at apotheken-notdienstdaten.de | DOC | Licensed for a fee (ABDA in 2017: no free use; €250 one-off plus monthly fees). A few chambers (Westfalen-Lippe, Nordrhein, Schleswig-Holstein, now Bavaria/BLAK with an XML API after registration) offered free interfaces; terms need checking per chamber |
| apotheken-notdienst-api.netlify.app | Bavaria | `?lat=&lon=&date=` | DOC | Archived April 2026, upstream gone; do not use |
| **Madrid "Farmacias de guardia"** (Ayuntamiento de Madrid, data from the Colegio Oficial de Farmacéuticos) | Madrid | Catalogue API `https://datos.gob.es/apidata/catalog/dataset/l01280796-farmacias-de-guardia1.json` (CORS `*`) lists XLSX and CSV files on `datos.madrid.es`, `accrualPeriodicity` MONTHLY. CSV columns `Localidad;Barrio;Fecha;Farmacia;Direccion;Duración;Teléfono`, e.g. `Madrid;ARAVACA;01/01/2018;1295;CL BLANCA DE CASTILLA, 11;SERVICIO 24 HORAS (DE 9'30 A 9'30);…` | LIVE | The one real open duty roster found, with day-by-day duty and hours. But the CSV checked (`214440-15-…csv`, 28 157 rows) covers 2018 only; a current file was not found. A shape to copy, not a source to rely on |
| Barcelona pharmacies (Ajuntament de Barcelona) | Barcelona | JSON/CSV downloads, CC BY 4.0 | DOC | Directory, last updated 2023; no duty data confirmed |
| France: FINESS-based pharmacy maps on data.gouv.fr (Région Île-de-France, Licence Ouverte) | France by département | CSV/JSON | DOC | Directory only; duty is the paid 3237 service |
| Phone/URL per country | Any | Static text | — | Always available, always correct |

Conclusion: for Belgium and the Netherlands there is no open, programmatic duty source today. The
correct, honest card is the one Leuven already has: a note and a link to the official finder,
ideally deep-linked with the postcode (`https://www.apotheek.be/PharmacySearch?Query=<postcode>&OnDuty=true`),
which opens the right zone without CityCore fetching anything.

### E. Government and open-data portals

| Portal | Result |
|---|---|
| data.europa.eu (`https://data.europa.eu/api/hub/search/search?q=...`) | Search API, keyless, CORS `*` (LIVE: 124 datasets for `"farmacias de guardia" OR wachtdienst OR notdienst`, mostly Spanish). Useful for an agent setting up a new city to look for local duty rosters or municipal service hours |
| data.gov.be, metadata.vlaanderen.be | Web searches found no opening-hours or duty datasets for pharmacies or shops (catalogue APIs not queried) |
| data.overheid.nl | Web searches found only pharmacy statistics (CBS), no hours |
| opendata.swiss: SBB "Öffnungszeiten Shops" | GeoJSON export `https://data.sbb.ch/api/v2/catalog/datasets/offnungszeiten-shops/exports/geojson`, shops in Swiss stations, commercial use allowed with attribution (DOC). A pattern worth searching for: transport operators publish shop hours for stations |
| City portals (Madrid, Barcelona, Paris region) | Directories; occasionally duty rosters (section D) |
| Wikidata | Opening-hours properties exist but are rarely filled for shops (not measured); not worth a source |

Municipal opening hours of **public services** (town hall, libraries, container parks, swimming
pools) are a separate, more promising track: many cities publish them on their own site or portal.
They belong in a city's `PLACE_EXTRAS.add` or `FEEDS`, like Leuven's container parks.

### F. Libraries for reading `opening_hours`

| Library | Licence | Holidays | Fit |
|---|---|---|---|
| **opening_hours.js** (npm `opening_hours`, v3.13) | LGPL-3.0-only (BSD-2 before 3.4) | Built-in PH for BE, NL, DE, FR, CH, PL, …; SH for 33 countries; needs `{lat, lon, address:{country_code, state}}` | The reference evaluator used across OSM tools. API: `getState(date)`, `getUnknown(date)`, `getNextChange(date)`, `getOpenIntervals(from, to)`, `getComment(date)`, `getWarnings()`. Can be vendored as one file in `vendor/` (keeps "no build step"; LGPL is fine for an unmodified vendored file with its licence) |
| opening-hours-rs (Rust, Python bindings) | MIT / Apache-2.0 | PH from Nager.Date | For a Python save script, not the browser |
| @stadtkatalog/openinghours | ISC | Own format | Not OSM syntax; not useful here |

### G. Commercial APIs (comparison only; all keyed)

Google's pricing is DOC (pricing and SKU pages read). Without a key, Google answered `403 PERMISSION_DENIED`, HERE `401 "No credentials found"` and TomTom `401 "missing valid authentication credentials"` (LIVE). Field names and terms for Foursquare, HERE, TomTom and Yelp are from prior knowledge of their public docs, not re-read in this research.

| API | Hours fields | Exceptional days | Price | Storage terms | Fit with CityCore |
|---|---|---|---|---|---|
| Google Places API (New) | `regularOpeningHours`, `currentOpeningHours` (next 7 days incl. `specialDays`), `currentSecondaryOpeningHours` (pharmacy counter, drive-through) | Yes | Place Details **Enterprise** SKU: 1 000 free per month, then $20 per 1 000; Nearby Search Enterprise $35 per 1 000; any hours field bills the whole request at Enterprise | Caching restricted (place ID only) | No: key, cost, no storage |
| Foursquare Places | `hours`, `hours_popular`, `open_now` | Partial | Key; free tier then paid | Restricted | No |
| HERE Geocoding & Search | `openingHours[{text, isOpen, structured}]` | No | Key; freemium | Restricted | No |
| TomTom Search | `openingHours` (with `openingHours=nextSevenDays`) | Next 7 days | Key; freemium | Restricted | No |
| Yelp Fusion | `hours[{open, is_open_now}]`, `special_hours` | Yes | Key; paid plans since 2024 | 24 h cache | No |
| Overture Maps Places | Schema has an `opening_hours` (OSM syntax) property | — | Free, open licences | Open | Not populated in releases we could confirm; recheck later, it would be the open "Google-like" layer if filled |

These are the most complete sources for "open right now, including today's exception", which is why
they are listed. None fits a static, keyless site; a proxy holding a key would add a server and a
bill.

## Comparison

| Source | Coverage | Free & keyless | Licence allows reuse | Regular hours | Holidays / exceptions | Duty pharmacy | Query by | Integration effort |
|---|---|---|---|---|---|---|---|---|
| OSM / Overpass | World, uneven | ✓ | ✓ ODbL | ✓ (55–80 % for shops and pharmacies in Leuven) | `PH off`, explicit dates when mapped | ✗ | area, bbox, radius | **Done**; small changes |
| opening_hours.js | — | ✓ | ✓ LGPL | evaluator | ✓ PH/SH built in | — | — | Low (vendor one file) |
| OpenHolidays / Nager | Europe / world | ✓ | ✓ | — | ✓ calendars | — | country, region | Low |
| All the Places | World, chains | ✓ | ✓ CC0 | ✓ | rarely | ✗ | brand file → bbox filter | Medium (save script) |
| National pharmacy register (AFMPS) | Belgium | ✓ | partly (NC mirror) | ✗ | ✗ | ✗ | postcode | Low; checks only |
| apotheek.be Geowacht | Belgium | HTML only | ✗ | partly | — | ✓ | postcode | **Link only** |
| aponet / chambers | Germany | ✗ (fee) | ✗ | — | — | ✓ | PLZ | Not without a licence |
| City duty rosters (Madrid) | One city | ✓ | ✓ | — | — | ✓ | city | Per-city adapter |
| Google / Foursquare / HERE / TomTom / Yelp | World | ✗ | ✗ (no storage) | ✓ | ✓ | ✗ | radius | Not allowed (keys) |

## Recommendations for CityCore

In order of value for effort. None of this needs a city name outside `cities/`.

1. **Read the whole `opening_hours` syntax, with holidays.** Vendor opening_hours.js into
   `vendor/opening_hours/` and let `js/hours.js` call it with
   `{lat, lon, address: {country_code: CITY.country}}`. That fixes the 89 unread values in Leuven and
   the wrong "Open now" on public holidays, everywhere at once. Keep the current small parser as
   the fallback if the vendored file fails to load. Answer "unknown" (blank) when the library says
   so, per rule 5.
2. **Keep the freshness tags.** Add `check_date:opening_hours`, `check_date` and
   `opening_hours:pharmacy` to the keep lists in `pickTags()` and `businessTags()`. The card can then
   say "hours checked March 2026" or "hours not checked for 3 years", which is the honest answer to
   "how reliable is this".
3. **Show today's exception.** With a holiday calendar the card can say "Closed today (Christmas
   Day)" instead of the normal hours. opening_hours.js does this from its own tables; for countries
   it does not cover, add OpenHolidays as a global source (one request per country per year, cached
   in `data/` by a save script).
4. **Pharmacies on duty as a per-country link with a postcode template.** Move the Leuven note into a
   small country-level table, e.g. `DUTY_PHARMACY = { url: 'https://www.apotheek.be/PharmacySearch?Query={postcode}&OnDuty=true', phone: '0903 99 000' }`
   in the city file (or in a shared `countries/be.js` if the restructuring thread adds country
   profiles). The card fills `{postcode}` from the clicked place's `addr:postcode`. No fetching,
   no scraping, always current.
5. **Optional second source for chains.** A save script (like `fetch-osm.mjs`) that downloads the
   ATP GeoJSON for the brands a city lists, clips to `CITY.bounds`, and writes
   `data/atp/<id>/*.json`. At display time, match ATP to OSM by `brand:wikidata` plus distance
   (< 50 m) and use ATP hours only when OSM has none, labelled "hours from the shop's website".
   Disagreements can feed a list for local mappers. Needs a `SOURCES.atp` entry (CC0).
6. **Optional duty feeds where they are genuinely open.** A `DUTY` provider list in the city file,
   like `TRANSIT.providers`, with adapters in one module (`js/duty.js`) keyed by provider id
   (`'madrid-cofm'`, `'blak-xml'` …). Empty by default; Leuven and Utrecht stay on the link.

## Reusable data-acquisition strategy

The same layering as transit: global sources that work anywhere, then optional providers a city
names in its config, with honest fallbacks.

```yaml
layer_1_regular_hours:           # global, every city, already in place
  source: OpenStreetMap opening_hours (+ check_date:opening_hours)
  fetched_by: scripts/fetch-osm.mjs weekly, Overpass live as fallback
layer_2_calendar:                # global, keyed by CITY.country (+ region)
  source: opening_hours.js holiday tables; OpenHolidays API for countries it lacks
  gives: PH / SH evaluation, "closed today: <holiday>"
layer_3_chain_hours:             # optional, per city: list of ATP spider names
  source: All the Places GeoJSON, CC0
  fetched_by: a save script, weekly, clipped to CITY.bounds
  rule: fills gaps only; never overrides OSM; labelled with its source
layer_4_duty_pharmacy:           # per country, config only
  default: link + phone with {postcode} template
  optional: DUTY providers where an open feed exists (adapter per provider, not per city)
merge_rules:
  - one place = OSM id; ATP joined by brand:wikidata + distance
  - prefer the source with the newer check date; show which source answered
  - unknown stays blank (rule 5); never infer hours from a category
```

Recipe step for `AGENTS.md` / `NEW-CITY.md` (proposed, not added here):

```yaml
step_x_hours:
  find:
    country_code: "ISO code for the holiday calendar (CITY.country)"
    duty_pharmacy: "the national or regional on-duty finder: URL (with a postcode parameter if it has one) and phone"
    duty_feed: "only if the city or region publishes the duty roster as open data (search data.europa.eu, the national portal)"
    chains: "ATP spider names for the main supermarket and pharmacy chains (runs/latest.json → stats)"
  check:
    - "a pharmacy card on a public holiday says closed when OSM has 'PH off'"
    - "the duty link opens the right zone for a postcode in the city"
```

## Open questions and what to test next

- Check the Overpass `406` seen from a desktop browser page against the app as served on GitHub Pages.
- Confirm OpenHolidays' licence wording and whether BE and NL school holidays are among the 33
  countries opening_hours.js bundles.
- Look for a current Madrid duty file (the probe found only 2018) and for other cities' rosters via data.europa.eu.
- Ask APB (apotheek.be) whether a reuse licence or feed for Geowacht exists; the same for KNMP.
- Recheck Overture Places for populated `opening_hours` in its next release.

## Sources read

- OpenStreetMap: [Key:opening_hours](https://wiki.openstreetmap.org/wiki/Key:opening_hours), repo copies in `data/osm/leuven/`
- [All the Places on the OSM wiki](https://wiki.openstreetmap.org/wiki/All_the_Places), [alltheplaces on GitHub](https://github.com/alltheplaces/alltheplaces), [ATP API.md (mirror)](https://github.meowingcats01.workers.dev/rjw62/alltheplaces/blob/master/API.md), [Mark Litwintschik on ATP](https://tech.marksblogg.com/alltheplaces.html), [OSM forum on importing ATP hours](https://community.openstreetmap.org/t/what-you-think-about-importing-opening-hours-data-from-alltheplaces/120608/1)
- [opening_hours.js README](https://unpkg.com/opening_hours@3.13.0/README.md), [opening-hours-rs](https://github.com/remi-dupre/opening-hours-rs), [@stadtkatalog/openinghours](https://www.npmjs.com/package/@stadtkatalog/openinghours)
- [Nager.Holidays API](https://nagerholidays.com/api), [Nager.Date on GitHub](https://github.com/nager/Nager.Date)
- [Overture opening_hours schema](https://docs.overturemaps.org/schema/reference/core/scoping/opening_hours/)
- Belgium: [apothekenvanwacht.be](https://apothekenvanwacht.be/?lang=en), [wachtdienst.be](https://wachtdienst.be/apotheek/brussel/), [Apify apotheek.be scraper](https://apify.com/studio-amba/apotheek-scraper), [jy95/pharmacies_BE](https://github.com/jy95/pharmacies_BE)
- Netherlands: [apotheek.nl profile, Zuilense Apotheek](https://www.apotheek.nl/apothekers/zuilense-apotheek)
- Germany: [aponet.de Notdienstsuche](https://www.aponet.de/notdienstsuche), [apotheke adhoc on ABDA duty-data fees (2017)](https://www.apotheke-adhoc.de/nachrichten/detail/politik/abda-keine-gratis-notdienstdaten-fuer-amazon-alexa-skill-echo/), [areindl/notdienst_api](https://github.com/areindl/notdienst_api)
- Spain: [Madrid farmacias de guardia](https://datos.gob.es/en/catalogo/l01280796-farmacias-de-guardia), [Barcelona pharmacies](https://datos.gob.es/en/catalogo/l01080193-farmacias-de-la-ciudad-de-barcelona1)
- France: [Hauts-de-Seine pharmacies](https://www.data.gouv.fr/en/datasets/carte-des-pharmacies-des-hauts-de-seine-idf/)
- Switzerland: [SBB shop opening hours](https://ckan.opendata.swiss/dataset/offnungszeiten-shops1/resource/4f7f3053-144a-4d56-ade1-6c6c72e10988)
- Google: [Places pricing](https://developers.google.com/maps/billing-and-pricing/pricing), [Places SKU details](https://developers.google.com/maps/billing-and-pricing/sku-details/places)
