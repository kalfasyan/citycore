# Gent: city-specific open data for CityCore (research notes, checked 2026-12-14)

Scope: Gent's own sources only (Stad Gent, IVAGO, KMI page), plus the Flemish EV charging
dataset (MOW). Flanders-wide layers (Digitaal Vlaanderen, Mercator, VMM, DOV, ANB, AWV, IRCEL,
Onroerend Erfgoed) are left to the other agent.

## 0. What limited the checks (read this first)

- The sandbox shell cannot reach the internet (`data.stad.gent` → proxy `connect_rejected 403`).
  Everything below was seen through WebFetch (a summary of the page, sometimes a stored copy) or
  WebSearch.
- **The data.stad.gent API cannot be read by the fetch tool.** Its `robots.txt` (stored copy
  2026-10-22) bars every bot except Googlebot from `/api/` and from the export/download paths. So
  every call to `https://data.stad.gent/api/...` (dataset metadata, records, exports, the DCAT
  catalogue) answered `robots_disallowed`. The same is true of the Opendatasoft hub copy
  (`data.opendatasoft.com`) and of data.europa.eu's API. data.gov.be shows a captcha.
  **Result: for the Stad Gent datasets I could NOT see on the publisher's own pages the licence,
  the field list, record counts or sample values.** What I could see:
  - the dataset pages `https://data.stad.gent/explore/dataset/<id>/information/` (title,
    description, keywords; the licence box is drawn by JavaScript and did not appear);
  - the Flemish catalogue records on `metadata.vlaanderen.be` (dataset ids, export URLs, dates;
    `dct:license` is an **empty** `<dct:LicenseDocument />` there);
  - third-party copies on GitHub (schemas, code that reads the data). These are marked
    "third-party, not verified".
- **Licence of Stad Gent datasets: not verified.** Two third-party catalogues name the Modellicentie
  Gratis Hergebruik v1.0 (bewonerszones-gent: an AI-made catalogue JSON on GitHub; lage-emissie-zone-gent:
  `dct:license <https://data.vlaanderen.be/id/licentie/modellicentie-gratis-hergebruik/v1.0>` in a
  research project's catalog.ttl). One listing (dataportals.org) says "Non-open license: commercial
  use banned" for the whole portal. Stad Gent's own open-data pages (stad.gent/en/city-governance-organisation/open-data,
  stad.gent/nl/.../kaarten-cijfers-en-data/open-data) name no licence.
  **Before any Stad Gent layer below is merged, a human must open
  `https://data.stad.gent/explore/dataset/<id>/information/` in a browser, read the "Licentie" line,
  and fill it into SOURCES and DATA.md.** If it is not an open licence, drop the layer (rule 4).
- **CORS of data.stad.gent: not verified** (the fetch tool shows no response headers).
  Opendatasoft portals are commonly called from browser apps (e.g. third-party apps on GitHub call
  `data.stad.gent/api/explore/v2.1/.../records` from frontend code), but I did not see the header myself.
  Check once in a browser console on the published site:
  `fetch('https://data.stad.gent/api/explore/v2.1/catalog/datasets/lage-emissie-zone-gent/exports/geojson').then(r => console.log(r.headers.get('access-control-allow-origin')))`.
- **OpenStreetMap positions: not looked up.** Nominatim and Overpass were `robots_disallowed` /
  unreachable for the fetch tool; there is no `data/osm/ghent/` copy with recycling places. The
  recycling-park positions are TODO (query given in section 4).

### Which way the Stad Gent area layers should load (and why)

`scripts/fetch-feeds.mjs` + `lib/kml.js` know two feed kinds: `kml` (points) and `kml-areas`
(polygons). `lib/kml.js` reads fields only from `<ExtendedData><Data name="..."><value>`.
Opendatasoft's KML export (`/exports/kml`) puts the fields in
`<ExtendedData><SchemaData><SimpleData name="...">` instead, and the `<name>` is the value of the
dataset's first field (seen in an Opendatasoft KML export saved on GitHub, `podusowski/walkers`
demo/assets/utegym-umea.kml, and in PHP code parsing `<SimpleData name="sp95_prix">` from a
data.economie.gouv.fr KML export; I could not fetch a data.stad.gent KML myself). With today's
`lib/kml.js` a Stad Gent KML feed would therefore arrive **without its fields** (no zone name).

So the code below uses what the core already supports without shared changes: an overlay of kind
`'areas'` with **`loadAreas({ getJson })`**, which asks the Opendatasoft GeoJSON export live
through `politeFetch()` (like Leuven's sewage treatment areas). This needs CORS on data.stad.gent
(see above). It also avoids a weekly scheduled script hitting `/api/`, which data.stad.gent's
robots.txt asks bots not to do; a visitor's own browser asking once per session is not a crawler.

Export URL pattern (seen in third-party code: niels-tack/parkeergarages_gent uses
`https://data.stad.gent/api/explore/v2.1/catalog/datasets/parkeertariefzones-gent/exports/geojson?lang=nl&timezone=Europe%2FBrussels`;
metadata.vlaanderen.be lists `https://data.stad.gent/api/v2/catalog/datasets/<id>/exports/geojson`):

```
https://data.stad.gent/api/explore/v2.1/catalog/datasets/<id>/exports/geojson
```

---

## 1. Street parking: tariff zones, blue zone, resident zones

### Found

| What | Dataset id | Where seen | Notes |
|---|---|---|---|
| Parking tariff zones | `parkeertariefzones-gent` | https://data.stad.gent/explore/dataset/parkeertariefzones-gent/information/ | Description (verbatim): "Deze dataset geeft de begrenzing weer van de huidige parkeertariefzones in Gent." "Binnen een parkeertariefzone is het tarief voor het parkeren (m.u.v. lokale regimes)" "overal gelijk." Keyword "Parkeren". |
| Resident zones | `bewonerszones-gent` | https://data.stad.gent/explore/dataset/bewonerszones-gent/information/ | "Deze dataset geeft de grenzen van de huidige bewonerszones in Gent weer." "Een houder van een bewonersvergunning kan enkel parkeren in de eigen bewonerszone" "en dus niet in de rest van de stad." |
| (points, not used) Parking meters | `locaties-parkeerautomaten-gent` | https://metadata.vlaanderen.be/srv/api/records/36c7ddf2-c4fc-352b-b8a6-f2ff1fcb6cfa | exports shp/json/geojson/csv; record modified 2026-10-14 |

- **Fields of `parkeertariefzones-gent`** (third-party, not verified: JSON schema in GitHub
  `clairey-zx81/yac` corpus/ODS/…/parkeertariefzones-gent@gent.json): `geometry`, `url`, `gentid`,
  `id`, `zone`, `globalid`, `subzone`, `geo_point_2d`.
- **Values of `zone`** (third-party, not verified, from code in `niels-tack/parkeergarages_gent`,
  about 2024): `Rode zone`, `Oranje zone`, `Gele zone`, `Groene zone`, `Blauwe zone`,
  `Blauwe zone speciaal`, `Groene zone uitbreiding`. The blue zone is therefore in this dataset;
  there is no separate blue-zone dataset that I found. `subzone` values: never seen.
- **Fields of `bewonerszones-gent`**: never seen (no schema found). The code below picks the zone
  name generically and must be checked against one real record.
- Formats: the Flemish catalogue lists shp, json, geojson, csv exports; a third-party catalogue lists
  also KML and spreadsheet for bewonerszones-gent.
- Licence: **not verified** (see section 0). CORS: **not verified**.
- Update: catalogue says "Last updated 2025-12-31" for bewonerszones-gent (third-party catalogue).

### Rules and prices (copied by hand, checked 2026-12-14)

From https://stad.gent/nl/mobiliteit-openbare-werken/parkeren/parkeren-op-straat/parkeertarieven-op-straat
(stored copy 2026-12-14; verbatim):

- Rode zone: "Betalend parkeren maandag t.e.m. zondag van 9 - 23 uur"; "Maximaal 3 uur parkeren tussen 9 en 19 uur"; "Gratis parkeren van 23 - 9 uur"; "Gratis parkeren met ticket 2 x 20 minuten per dag"
- Oranje zone: same, but "Maximaal 5 uur parkeren tussen 9 en 19 uur"
- Gele zone: "Betalend parkeren maandag t.e.m. zaterdag van 9 - 19 uur"; "Maximaal 5 uur parkeren tussen 9 en 19 uur"; "Gratis parkeren van 19 - 9 uur en op zon- en feestdagen"; "Gratis parkeren met ticket 2 x 20 minuten per dag"
- Groene zone: "Betalend parkeren maandag t.e.m. zaterdag van 9 - 19 uur"; "Gratis parkeren van 19 - 9 uur en op zon- en feestdagen"; "Gratis parkeren met ticket 2 x 30 minuten per dag"
- Blauwe zone: "Geen betalend parkeren"; "Maximaal 2 uur parkeren met parkeerschijf van 9-18 uur, tenzij anders aangegeven op een onderbord"; "Onbeperkt parkeren van 18 - 9 uur en op zon- en feestdagen". Residents too, unless a sign says "uitgezonderd bewoners".
- Blauwe zone speciaal: "Parking aan Aldi/Dreamland in Brugse Poort: overdag regime blauwe zone en 's avonds mogen bewoners er parkeren."
- Shop & go: free up to 30 minutes with a blue disc, Monday to Saturday 9 to 19 h.
- The hourly prices on that page are only in an image ("Parkeertarieven op straat vanaf 1 april 2026"), not readable.

Prices from the regulation itself, "Retributiereglement met betrekking tot het straatparkeren"
(approved 24 Oct 2023, last amended 17 Dec 2025, amendments in force 1 April 2026):
https://apidg.gent.be/supporting/dss-public/v1/sharedfiles/dbe32448-c033-4421-9870-8d8be70eee41
(stored copy 2026-12-14), Artikel 6 §2 "Tarief 2 – Kortparkeren":

- Rood 9–19 h (max 3 h): "0,07666 euro / minuut"; 19–23 h: "0,03667euro / minuut"
- Oranje 9–19 h (max 5 h): "0,03667 euro / minuut"; 19–23 h (max 4 h): "0,03 euro / minuut"
- Geel 9–19 h (max 5 h): "0,03667 euro / minuut"
- Groen 9–19 h: "0,02 euro / minuut"; day ticket: "Het tarief voor dit dagticket bedraagt 4,20 euro."
- Commercial variants (oranje commercieel, groene commercieel) with max 3 h exist in the regulation.
- Sundays/holidays free in green and yellow: Artikel 18, "het parkeren op zon- en feestdagen en op 11 juli in de groene en gele tariefzone".
- Indexation (Art. 3bis): "De tarieven in dit reglement worden jaarlijks geïndexeerd op de eerste woensdag van februari"; Artikel 6 prices rounded "tot op 0,10 euro per uur". **Re-check the prices after the first Wednesday of February 2027.**
- Per-hour figures below are my arithmetic (minute price × 60): red €4.60 / €2.20, orange €2.20 / €1.80, yellow €2.20, green €1.20.
- Fines (news page, see below): €48 for not following the regime in paid or blue-zone streets; €108 in reserved places without a permit.

Resident permits (https://stad.gent/nl/mobiliteit-openbare-werken/parkeren/parkeren-op-straat/parkeervergunningen/bewonersvergunningen-voor-parkeren/eerste-en-tweede-bewonersvergunning-voor-parkeren, checked 2026-12-14):
first permit free (valid 2 years), second "300 euro per jaar"; you may park "in je eigen bewonerszone parkeren, dus niet enkel in je eigen straat"; no right to drive into the car-free area; in Dampoortstraat, Gentbruggeplein and Wondelgemstraat permit holders still pay 9–19 h, max 3 h. Also confirmed in the news item
https://stad.gent/nl/mobiliteit-openbare-werken/nieuws-evenementen/nieuwe-parkeertarieven-op-straat-en-de-parkings-vanaf-1-april-2026
(published 4 Dec 2025, "Laatst gewijzigd: 1 april 2026"): "Nieuw: betalend parkeren op zondag en feestdagen in de oranje en rode tariefzone"; "Het gratis ticket blijft bestaan. 2x30 minuten in de groene zone, 2x20 minuten in de andere zones."

Note: the English page https://stad.gent/en/mobility-ghent/street-parking still says red/orange are paid only until Sunday is excluded — it is out of date (no Sunday rule); use the Dutch page.

### Ready-to-paste code (cities/ghent/city.js)

Put the helpers once, near the top of section 2/3:

```js
// ---------- Stad Gent open data (Opendatasoft), asked live as GeoJSON ----------
// The portal's KML export keeps its fields in <SimpleData>, which lib/kml.js does not read, so the
// areas are asked live from the GeoJSON export instead (politeFetch, once per visit), like Leuven's
// sewage treatment areas. Needs CORS on data.stad.gent (check in DATA.md).
const ODS = 'https://data.stad.gent/api/explore/v2.1/catalog/datasets';
const odsGeojson = (id) => `${ODS}/${id}/exports/geojson`;
// GeoJSON rings are [lon, lat]; the app wants polygons as [outer, ...holes] with [lat, lon] points.
export function geojsonPolygons(g) {
  if (!g) return [];
  const flip = (ring) => ring.map(([lon, lat]) => [lat, lon]);
  if (g.type === 'Polygon') return [g.coordinates.map(flip)];
  if (g.type === 'MultiPolygon') return g.coordinates.map((p) => p.map(flip));
  if (g.type === 'GeometryCollection') return g.geometries.flatMap(geojsonPolygons);
  return [];
}
// An overlay's loadAreas: every feature of a Stad Gent dataset, turned into an area by toArea(properties, polygons).
const odsAreas = (id, toArea) => async ({ getJson }) => {
  const fc = await getJson(odsGeojson(id));
  return (fc.features || []).map((f) => toArea(f.properties || {}, geojsonPolygons(f.geometry))).filter((a) => a && a.polygons.length);
};
// The map pages of the portal, for LOOKUP. Opendatasoft's usual "?location=zoom,lat,lon" (not verified).
const odsMap = (id) => (lat, lon) => `https://data.stad.gent/explore/dataset/${id}/map/?location=17,${lat},${lon}`;
```

SOURCES:

```js
  gent_parking: {
    title: 'Parking tariff zones and resident zones in Gent', publisher: 'City of Ghent (Stad Gent, Mobiliteitsbedrijf)',
    licence: 'TODO: read on https://data.stad.gent/explore/dataset/parkeertariefzones-gent/information/ (not verified 2026-12-14)',
    url: 'https://data.stad.gent/explore/dataset/parkeertariefzones-gent/information/',
    via: 'Open Data Portaal Stad Gent (Opendatasoft), GeoJSON export, asked live; prices copied by hand from the street parking regulation and stad.gent (checked 2026-12-14)',
    note: 'The red, orange, yellow and green paid zones and the blue (parking disc) zones, and the resident zones a resident permit is valid in. Signs on the street always win.',
  },
  gent_lez: {
    title: 'Low-emission zone Gent (LEZ)', publisher: 'City of Ghent (Stad Gent)',
    licence: 'TODO: read on https://data.stad.gent/explore/dataset/lage-emissie-zone-gent/information/ (not verified 2026-12-14)',
    url: 'https://stad.gent/nl/mobiliteit-openbare-werken/lage-emissiezone',
    via: 'Open Data Portaal Stad Gent (Opendatasoft), GeoJSON export, asked live; admission rules copied by hand from stad.gent (checked 2026-12-14)',
    note: 'The outline of the low-emission zone in the city centre, and which cars may enter it in 2026.',
  },
  gent_circulation: {
    title: 'Circulation plan: sectors, pedestrian streets and car-free area', publisher: 'City of Ghent (Stad Gent)',
    licence: 'TODO: read on https://data.stad.gent/explore/dataset/sectoren-circulatieplan-gent/information/ (not verified 2026-12-14)',
    url: 'https://data.stad.gent/explore/dataset/sectoren-circulatieplan-gent/information/',
    via: 'Open Data Portaal Stad Gent (Opendatasoft), GeoJSON export, asked live',
    note: 'Since the 2017 circulation plan the centre inside the ring road is split into sectors; cars go from one sector to another only by way of the ring road. Also the car-free area and pedestrian streets.',
  },
  ivago: {
    title: 'Recycling parks (recyclageparken) in Gent', publisher: 'IVAGO (waste authority for Gent and Destelbergen)',
    licence: 'Public information, linked to its source',
    url: 'https://www.ivago.be/nl/particulier/recyclageparken',
    via: 'Addresses, opening hours, who may enter and what each park takes, copied by hand from ivago.be (checked 2026-12-14); positions from OpenStreetMap',
    note: 'The five IVAGO recycling parks in Gent. Hours, fees and accepted waste change now and then: the popup links to each park\'s IVAGO page.',
  },
```

Zone-to-words function (analogue of Leuven's `parkingZone()`), and the overlays:

```js
// Parking tariff zones from Stad Gent's open data (parkeertariefzones-gent). Field `zone` holds the
// zone's Dutch name ("Rode zone", "Oranje zone", "Gele zone", "Groene zone", "Groene zone uitbreiding",
// "Blauwe zone", "Blauwe zone speciaal": seen in third-party code, check against a live record).
// Rules from stad.gent/nl/.../parkeertarieven-op-straat and prices from the street parking
// regulation (Retributiereglement straatparkeren, amendments in force 1 April 2026), both checked
// 2026-12-14. Prices are indexed every year on the first Wednesday of February: re-check then.
const GENT_PARKING_PAGE = 'https://stad.gent/nl/mobiliteit-openbare-werken/parkeren/parkeren-op-straat/parkeertarieven-op-straat';
const FREE_TICKET = (n) => `Twice a day ${n} minutes free: start a free session at the machine or in a parking app.`;
const GENT_ZONES = {
  red: { label: 'Paid parking: red zone (most expensive)', color: '#dc2626',
    info: `Pay every day, Sundays and public holidays too, 9:00 to 23:00: about €4.60 an hour until 19:00 (at most 3 hours), about €2.20 an hour from 19:00 to 23:00. Free from 23:00 to 9:00. ${FREE_TICKET(20)}` },
  orange: { label: 'Paid parking: orange zone', color: '#f97316',
    info: `Pay every day, Sundays and public holidays too, 9:00 to 23:00: about €2.20 an hour until 19:00 (at most 5 hours), about €1.80 an hour from 19:00 to 23:00. Free from 23:00 to 9:00. ${FREE_TICKET(20)}` },
  yellow: { label: 'Paid parking: yellow zone', color: '#eab308',
    info: `Pay Monday to Saturday, 9:00 to 19:00: about €2.20 an hour, at most 5 hours. Free from 19:00 to 9:00 and on Sundays and public holidays. ${FREE_TICKET(20)}` },
  green: { label: 'Paid parking: green zone (cheapest)', color: '#16a34a',
    info: `Pay Monday to Saturday, 9:00 to 19:00: about €1.20 an hour, or a day ticket for €4.20. Free from 19:00 to 9:00 and on Sundays and public holidays. ${FREE_TICKET(30)}` },
  blue: { label: 'Blue zone: parking disc, 2 hours at most', color: '#2563eb',
    info: 'Free, but put a blue parking disc behind the windscreen: at most 2 hours between 9:00 and 18:00, unless a sign says otherwise. No limit from 18:00 to 9:00 and on Sundays and public holidays. Residents too, unless the sign says "uitgezonderd bewoners".' },
  bluespecial: { label: 'Blue zone by day, residents in the evening', color: '#60a5fa',
    info: 'The car park at Aldi/Dreamland in Brugse Poort: a blue zone (parking disc) by day; in the evening residents may park there.' },
};
const GENT_PARKING_KEY = ['red', 'orange', 'yellow', 'green', 'blue', 'bluespecial'];
export function gentParkingZone(p, polygons) {
  const z = `${p.zone || ''} ${p.subzone || ''}`;
  const key = /\bblauwe?\s+zone\s+speciaal\b/i.test(z) ? 'bluespecial' : /\bblauwe?\b/i.test(z) ? 'blue'
    : /\b(rode|rood)\b/i.test(z) ? 'red' : /\boranje\b/i.test(z) ? 'orange' : /\b(gele|geel)\b/i.test(z) ? 'yellow' : /\b(groene|groen)\b/i.test(z) ? 'green' : null;
  if (!key) return { key: 'other', label: p.zone || 'Other parking zone', color: '#6b7280', polygons, info: 'See the city\'s parking page for the rules here.' };
  const commercial = /commerc/i.test(z) ? ' In a shopping street: at most 3 hours.' : '';
  return { key, ...GENT_ZONES[key], info: GENT_ZONES[key].info + commercial, polygons };
}
// Resident zones (bewonerszones-gent): the field names were NOT seen; this takes the first text field
// that is not an id. Check one record and replace `name` with the real field.
export function gentResidentZone(p, polygons) {
  const [, name] = Object.entries(p).find(([k, v]) => typeof v === 'string' && v && !/^(geo_|url$|urid$|gentid$|globalid$|id$|objectid$)/i.test(k)) || [];
  return { label: `Resident zone${name ? ` ${name}` : ''}`, color: '#7c3aed', polygons,
    info: 'With a resident permit you may park anywhere in your own resident zone, not only in your own street, and not in other zones. First permit free, a second €300 a year (2026).' };
}
```

```js
  // OVERLAYS (group 'rules')
  { id: 'parkingzones', group: 'rules', name: 'Parking zones (paid, blue zone)', kind: 'areas', source: 'gent_parking',
    loadAreas: odsAreas('parkeertariefzones-gent', gentParkingZone), opacity: 0.3, query: true,
    none: 'Not in a paid or blue zone on the city\'s map: street parking here is free, unless signs say otherwise.',
    legend: {
      lead: 'Where you pay or need a parking disc to park on the street. Red is the most expensive, green the cheapest.',
      items: GENT_PARKING_KEY.map((k) => ({ c: GENT_ZONES[k].color, label: GENT_ZONES[k].label })),
      note: 'Prices of 1 April 2026, indexed every February. The city\'s map is for information only: the signs on the street always win.',
    },
    explain: 'From the city\'s open data on parking tariff zones; prices from the city\'s parking regulation. Signs on the street always win.' },
  { id: 'residentzones', group: 'rules', name: 'Resident parking zones', kind: 'areas', source: 'gent_parking',
    loadAreas: odsAreas('bewonerszones-gent', gentResidentZone), opacity: 0.15, query: true,
    none: 'Not in a resident zone on the city\'s map.',
    explain: 'The zone a resident parking permit is valid in. A permit lets you park in your own zone only.' },
```

LOOKUP:

```js
  gent_parking: { text: "The city's parking zone map", url: odsMap('parkeertariefzones-gent') },
```

---

## 2. Low-emission zone (LEZ) and circulation plan sectors

### Found

| What | Dataset id | Where seen | Notes |
|---|---|---|---|
| LEZ outline | `lage-emissie-zone-gent` | https://data.stad.gent/explore/dataset/lage-emissie-zone-gent/ | "Deze GIS laag bevat de afbakening van de Lage Emissie Zone in Gent." Keyword "Wegen". |
| Circulation plan | `sectoren-circulatieplan-gent` | https://data.stad.gent/explore/dataset/sectoren-circulatieplan-gent/information/ ; https://metadata.vlaanderen.be/srv/api/records/1a05bc8d-5957-3bf4-8f16-2464870bd548 (title "Sectoren/voetgangersstraten/autovrij gebied Gent", record modified 2026-10-15) | Description: "Deze dataset geeft een overzicht van de verschillende sectoren waarin de stad is opgedeeld." Attributes as the description lists them: "Naam" = "naam gebied"; "Zone" = "type gebied (voetgangersstraat/voetgangersstraat (juni-september)/autovrij gebied) of naam sector". |

- Fields of `lage-emissie-zone-gent` (third-party schema, not verified): `geometry`, `gentid`, `urid`,
  `geo_point_2d`. A third-party README (ighade/City-Portal-Gent) says: "twee vlakken die samen de LEZ vormen" (two polygons).
- Fields of `sectoren-circulatieplan-gent` (third-party schema, not verified): `geometry`, `naam`,
  `zone`, `urid`, `autovrijgebied`, `autovrijgebied_codedvalue`, `geo_point_2d`. Matches the
  publisher's description (Naam, Zone).
- Licence: **not verified** (third-party catalog.ttl says MGH v1.0 for the LEZ). CORS: not verified.

LEZ rules, https://stad.gent/nl/mobiliteit-openbare-werken/lage-emissiezone/toelatingsvoorwaarden-voor-de-lage-emissiezone
(stored copy 2026-12-14), table "Toelatingsvoorwaarden 2026" (vehicles of categories M, N, T):
Euro 6 and 5: diesel and petrol "Vrije toegang"; Euro 4: diesel "Toegang na betaling", petrol free;
Euro 3, 2: diesel "Toegang met LEZ-dagpas", petrol free; Euro 1 and older: both only with a day pass.
LPG/CNG/LNG count as petrol only if converted from a petrol engine. 2027+: "De Vlaamse regering zal in
2027 de luchtkwaliteit evalueren en beslissen of er al dan niet een verstrenging komt."
From https://stad.gent/nl/mobiliteit-openbare-werken/lage-emissiezone (stored copy 2026-12-12): "de Gentse
binnenstad is een lage-emissiezone (LEZ)"; day pass "tot maximaal 12 keer per jaar"; foreign vehicles must
register "ten laatste 1 dag nadat je de LEZ inreed". Hours of operation and fine amounts: not on these pages (not verified).

Circulation plan words: European Commission Urban Mobility Observatory case study
(https://urban-mobility-observatory.transport.ec.europa.eu/resources/case-studies/gents-traffic-circulation-plan-belgium_en,
stored copy 2026-09-24): six sectors plus a car-free zone; "Direct journeys between the areas are not allowed";
cars use the inner ring road; cameras at the entries of the pedestrian zone. stad.gent mobiliteitsplan page:
introduced 3 April 2017, "Het is niet langer mogelijk om de binnenstad als doorsteek te gebruiken."
Resident permit page: a resident permit gives "geen recht om het autovrij gebied in te rijden".

### Ready-to-paste code

```js
// Low-emission zone (lage-emissie-zone-gent: two polygons, no descriptive fields) and the circulation
// plan (sectoren-circulatieplan-gent: `naam` and `zone`, where zone is "voetgangersstraat",
// "voetgangersstraat (juni-september)", "autovrij gebied" or the sector's name). Rules from stad.gent,
// checked 2026-12-14.
const LEZ_INFO = 'In 2026: diesel cars Euro 5 or newer and petrol cars Euro 2 or newer drive in freely; diesel Euro 4 only after paying; older cars only with a LEZ day pass (at most 12 a year). Foreign cars must be registered, at the latest one day after entering. Check your car on stad.gent before you go.';
export const gentLezArea = (p, polygons) => ({ key: 'lez', label: 'Low-emission zone (LEZ)', color: '#0d9488', polygons, info: LEZ_INFO });

const SECTOR_COLORS = ['#2563eb', '#16a34a', '#d97706', '#db2777', '#0891b2', '#65a30d', '#9333ea'];
const sectorColor = (name) => SECTOR_COLORS[[...String(name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % SECTOR_COLORS.length];
export function gentCirculationArea(p, polygons) {
  const zone = String(p.zone ?? p.Zone ?? '').trim();
  const name = String(p.naam ?? p.Naam ?? '').trim();
  if (/^autovrij/i.test(zone)) {
    return { key: 'carfree', label: `Car-free area${name ? ` (${name})` : ''}`, color: '#7c3aed', polygons,
      info: 'No cars without a permit; cameras at the entries. A resident parking permit does not let you drive in.' };
  }
  if (/voetgangersstraat/i.test(zone)) {
    const season = /juni|september/i.test(zone);
    return { key: season ? 'pedestrian-summer' : 'pedestrian', label: `Pedestrian street${season ? ', June to September' : ''}${name ? ` (${name})` : ''}`,
      color: season ? '#a78bfa' : '#6d28d9', dash: season, polygons, info: 'For people on foot; cars only where signs allow.' };
  }
  const sector = zone || name;
  return { key: `sector:${sector}`, label: `Circulation sector${sector ? `: ${sector}` : ''}`, color: sectorColor(sector), polygons,
    info: 'By car you cannot drive straight into another sector: go back out to the ring road (R40) and in again. On foot, by bike and by bus you can.' };
}
```

```js
  // OVERLAYS (group 'rules')
  { id: 'lez', group: 'rules', name: 'Low-emission zone (LEZ)', kind: 'areas', source: 'gent_lez',
    loadAreas: odsAreas('lage-emissie-zone-gent', gentLezArea), opacity: 0.2, query: true,
    none: 'Outside the low-emission zone: any car may drive here.',
    legend: { lead: 'The city centre is a low-emission zone: older, more polluting cars may not enter without a pass.', items: [{ c: '#0d9488', label: 'Low-emission zone (LEZ)' }] },
    explain: 'The outline of Gent\'s low-emission zone, from the city\'s open data. Admission rules from stad.gent (2026).' },
  { id: 'circulation', group: 'rules', name: 'Circulation plan: sectors and car-free area', kind: 'areas', source: 'gent_circulation',
    loadAreas: odsAreas('sectoren-circulatieplan-gent', gentCirculationArea), opacity: 0.25, query: true,
    none: 'Outside the circulation plan\'s sectors.',
    legend: {
      lead: 'Since 2017 the centre is split into sectors. By car you go from one sector to another only by way of the ring road (R40).',
      items: [{ c: '#7c3aed', label: 'Car-free area' }, { c: '#6d28d9', label: 'Pedestrian street' }, { c: '#a78bfa', kind: 'hatch', label: 'Pedestrian street, June to September' }, { c: '#2563eb', label: 'A sector (each has its own colour)' }],
    },
    explain: 'The sectors, car-free area and pedestrian streets of the 2017 circulation plan, from the city\'s open data.' },
```

LOOKUP:

```js
  gent_lez: { text: 'Where is the LEZ (stad.gent)', url: () => 'https://stad.gent/nl/mobiliteit-openbare-werken/lage-emissiezone/waar-ligt-de-lage-emissiezone-precies' },
  gent_circulation: { text: "The city's circulation plan map", url: odsMap('sectoren-circulatieplan-gent') },
```

(`waar-ligt-de-lage-emissiezone-precies` was seen as a link on the LEZ page, not opened.)

---

## 3. Public EV charging points

### Found

| Candidate | Where seen | Licence | Usable now? |
|---|---|---|---|
| Stad Gent `laadpalen-gent` | https://data.stad.gent/explore/dataset/laadpalen-gent/information/ ; https://www.vlaanderen.be/datavindplaats/catalogus/laadpalen-wagens-gent (modified 14.12.2026) | not verified | Only with a shared change (see below) |
| Flanders MOW "Laadpunten voor elektrische voertuigen" | https://metadata.vlaanderen.be/srv/api/records/d46516ca-c159-41bc-9c54-aa256c337228 (stored copy 2026-10-12) | **Modellicentie Gratis Hergebruik v1.0**, verified in the publisher's metadata record; attribution "Bron: Departement Mobiliteit en Openbare Werken" | Service not reachable from here (not verified) |
| City page https://stad.gent/nl/mobiliteit-openbare-werken/laadpalen-gent | embeds a map; CPOs TotalEnergies and Allego; rotation fee €0,06/min after 4 h between 10 and 22 h, max €60 | information page | no machine-readable link found |

- `laadpalen-gent` description (verbatim): "Dataset van de (semi-)publieke laadpalen voor het opladen van
  wagens in Gent." "Deze dataset bevat ENKEL de laadpalen waar stad Gent verantwoordelijk is voor de
  plaatsing." "Deze dataset geeft enkel weer of er een laadpaal staat of niet," "dit geeft niet weer of
  deze laadpaal op dit moment operationeel is." "sommige laadpalen zijn voorbehouden voor autodelers".
  Fields (third-party code, not verified: ighade/City-Portal-Gent, detono/stroppark): `urid`,
  `straatnaam`, `huisnummer`, `cpo`, `type`, `kw`, `ligging`, `url`, `status` (value `In dienst`
  used in a filter), `geo_point_2d`. A third-party note counts 1112 records (not verified).
- MOW dataset: layer `laadpunten_public`; WMS `https://geoserver.gis.cloud.mow.vlaanderen.be/geoserver/beleid/wms`,
  WFS `.../beleid/wfs` (typeName `beleid:laadpunten_public`), KML `.../beleid/wms/kml?layers=laadpunten_public`,
  owner of the data Eco-Movement, monthly updates, covers all of Flanders. GetCapabilities, WFS
  GetFeature and the KML link all answered `client_error` to the fetch tool: **layer existence,
  EPSG:3857, fields and CORS are not verified.**

### Recommendation and code

**Keep the global OpenStreetMap charging kind for now** (no `PLACE_EXTRAS.patch.charging`). Neither
source can be wired without either a shared change or an unverified service:

- `laadpalen-gent` needs points saved in the city file (place kinds take only static `points`). The
  Opendatasoft KML export would save the positions, but its fields sit in `<SimpleData>` and
  lib/kml.js would drop them → **shared code change needed** (out of scope): either make
  `lib/kml.js` also read `<SchemaData><SimpleData name="x">v</SimpleData>` into `data`, or add a FEEDS
  kind `geojson` to `scripts/fetch-feeds.mjs`. Also: data.stad.gent's robots.txt asks bots not to
  use `/api/` export paths, which a weekly scheduled fetch is; ask Stad Gent or use a browser-only path.
- Once lib/kml.js reads SimpleData, this is ready to paste (field names unverified):

```js
import chargingFeed from './feeds/charging.js'; // create as: export default { fetched: '', url: '', placemarks: [] };
// FEEDS
  { id: 'charging', kind: 'kml', url: 'https://data.stad.gent/api/explore/v2.1/catalog/datasets/laadpalen-gent/exports/kml', file: 'cities/ghent/feeds/charging.js' },
// Stad Gent's charging points; only those "In dienst" (in service). Field names from third-party code: check.
export function gentEvPoint(pm) {
  const d = pm.data || {};
  if (d.status && !/in dienst/i.test(d.status)) return null;
  const street = [d.straatnaam, d.huisnummer].filter(Boolean).join(' ');
  const tags = { access: 'public or semi-public charging point placed by the city' };
  if (d.kw) tags.power = `${d.kw} kW`;
  if (d.cpo) tags.operator = d.cpo;
  if (d.type) tags.kind = d.type;
  return { name: street || pm.name || 'Charging point', lat: pm.lat, lon: pm.lon, tags };
}
const EV_CHARGERS = chargingFeed.placemarks.map(gentEvPoint).filter(Boolean);
// PLACE_EXTRAS.patch
    charging: { source: 'gent_ev', points: EV_CHARGERS,
      note: 'Only the charging points Stad Gent placed (operators TotalEnergies and Allego); some are for shared cars only. After 4 hours a rotation fee of €0.06 a minute applies between 10:00 and 22:00 (max €60).',
      link: { text: 'Charging in Gent (stad.gent)', href: 'https://stad.gent/nl/mobiliteit-openbare-werken/laadpalen-gent' } },
// SOURCES
  gent_ev: {
    title: 'Charging points for electric cars in Gent', publisher: 'City of Ghent (Stad Gent)',
    licence: 'TODO: read on https://data.stad.gent/explore/dataset/laadpalen-gent/information/',
    url: 'https://data.stad.gent/explore/dataset/laadpalen-gent/information/',
    via: 'Open Data Portaal Stad Gent, KML export, saved weekly by scripts/fetch-feeds.mjs',
    note: 'Only the public and semi-public charging points the city placed. Whether a point works right now is not in the data.',
  },
```

---

## 4. IVAGO recycling parks

### Found (ivago.be, checked 2026-12-14)

Overview https://www.ivago.be/nl/particulier/recyclageparken (stored copy 2026-12-09): "In ons
werkingsgebied hebben we zes recyclageparken." General hours "Dinsdag tot zaterdag: 9u30 - 17u10".
Residents enter with their e-ID; businesses and non-domiciled residents of Gent or Destelbergen need a
Recyclageparkkaart. Stad Gent (https://stad.gent/nl/groen-milieu/afval-sorteren-en-recycleren/recyclageparken-en-ophaalkalender):
"In Gent krijg je toegang tot de recyclageparken met je e-ID"; all household waste except restafval and GFT.

| Park | Address (as on the park's page) | Takes / does not take | Page |
|---|---|---|---|
| Gaardeniersweg | Gaardeniersweg 21, 9000 Gent | "geen cellenbeton" | https://www.ivago.be/nl/particulier/afval/wegbrengen/gent-gaardeniersweg |
| Proeftuinstraat | Proeftuinstraat 43, 9000 Gent | everything listed, incl. cellenbeton and heating-oil tanks (stookolietank) | https://www.ivago.be/nl/particulier/afval/wegbrengen/gent-proeftuinstraat |
| Drongen | Koninginnelaan 1Z, 9031 Drongen | everything listed, incl. cellenbeton | https://www.ivago.be/nl/particulier/afval/wegbrengen/drongen-koninginnelaan |
| Oostakker | Lourdesstraat, 9041 Oostakker (no house number on the page) | "geen cellenbeton" | https://www.ivago.be/nl/particulier/afval/wegbrengen/oostakker-lourdesstraat (stored copy 2026-09-15) |
| Gentbrugge | Jan Samijnstraat, 9050 Gentbrugge (no house number on the page) | no cellular concrete, roofing or asbestos | https://www.ivago.be/nl/particulier/afval/wegbrengen/gentbrugge-jan-samijnstraat (stored copy 2026-11-27) |
| (Destelbergen, Stapsteenweg) | outside Gent; Gent residents may use it | not copied | https://www.ivago.be/nl/particulier/afval/wegbrengen/destelbergen-stapsteenweg (not opened) |

All five Gent park pages: "Het recyclagepark is open van 9u30 tot 17u30. Je rijdt ten laatste binnen om
17u10."; "Op maan- en feestdagen is dit park niet open" (bridge days open); "Op 24 en 31 december
sluiten we een uur vroeger, om 16.10 uur."; "Voorspelt het KMI temperaturen boven de 30°C, dan sluiten
we om 16.10 uur." Each has a free zone and a paying (weighing) zone, billed to your IVAGO account.
(The Drongen page showed Thursday 10 Dec 2026 closed: a one-off, not copied.)

Fees: Proeftuinstraat page: "Vanaf je 13e bezoek betaal je wél € 2 om toegang te krijgen" (first 12
visits a year free for Gent/Destelbergen residents); non-domiciled €2 per visit, businesses €20 per
visit; extra fee per waste type in the paid zone. **A new city fee regulation applies from 1 January
2027** (https://stad.gent/nl/reglementen/retributie-en-tegemoetkoming-voor-het-aanbieden-van-huishoudelijk-afval-ivago,
approved 23 Nov 2026; PDF https://apidg.gent.be/supporting/dss-public/v1/sharedfiles/8412ac88-9e99-4cf3-a237-0dbb9e1cd033):
weighing zone with colour groups (groen 0,00; geel 0,00 up to 500 kg then 0,03; rood 0,24 up to 500 kg
then 0,36; grijs 0,00 up to 200 kg then 0,11 — unit per kg implied, not stated), Recyclageparkkaart €15,
and no 12-visit rule in the text I could see. Because the fee rules change in under three weeks and
the per-fraction lists live on ivago.be, the code below gives fees in general words plus the link.

Positions: **TODO from OpenStreetMap** (not looked up: Nominatim/Overpass unreachable). Run, e.g. on
overpass-turbo.eu:

```
[out:json];
area["ref:INS"="44021"]["admin_level"="8"]->.g;
nwr(area.g)["amenity"="recycling"]["recycling_type"="centre"];
out center tags;
```

and copy each park's `type/id` and centre lat/lon (round to 5 decimals).

### Ready-to-paste code

```js
// Gent's five recycling parks, run by IVAGO, kept by hand from ivago.be (checked 2026-12-14).
// Positions: the parks' OpenStreetMap features (TODO: fill lat, lon and osm from Overpass, then
// uncomment). Destelbergen's park (Stapsteenweg) is open to Gent residents too but lies outside Gent.
const IVAGO_PARK = {
  'open': 'Tue to Sat 09:30 to 17:30, last car in at 17:10 (closed Sun, Mon and public holidays; on 24 and 31 December, and on days the KMI forecasts over 30°C, it closes at 16:10)',
  'who': 'Gent and Destelbergen residents with their eID; others living here and businesses need a recycling park card from IVAGO',
  'fee': 'a free zone and a weighing zone: some waste is charged by weight, billed to your IVAGO account. The fee rules change on 1 January 2027: see IVAGO',
  'not taken': 'rubbish bags (restafval) and food and garden waste (GFT)',
};
const ivagoPage = (slug) => ({ text: 'Hours, waste and fees at IVAGO', href: `https://www.ivago.be/nl/particulier/afval/wegbrengen/${slug}` });
export const RECYCLING_PARKS = [
  // { name: 'Recycling park Gaardeniersweg', address: 'Gaardeniersweg 21, 9000 Gent', lat: TODO, lon: TODO, osm: 'TODO', slug: 'gent-gaardeniersweg', extra: { 'not here': 'cellular concrete' } },
  // { name: 'Recycling park Proeftuinstraat', address: 'Proeftuinstraat 43, 9000 Gent', lat: TODO, lon: TODO, osm: 'TODO', slug: 'gent-proeftuinstraat', extra: { 'also takes': 'cellular concrete, heating-oil tanks' } },
  // { name: 'Recycling park Drongen', address: 'Koninginnelaan 1Z, 9031 Drongen', lat: TODO, lon: TODO, osm: 'TODO', slug: 'drongen-koninginnelaan', extra: { 'also takes': 'cellular concrete' } },
  // { name: 'Recycling park Oostakker', address: 'Lourdesstraat, 9041 Oostakker', lat: TODO, lon: TODO, osm: 'TODO', slug: 'oostakker-lourdesstraat', extra: { 'not here': 'cellular concrete' } },
  // { name: 'Recycling park Gentbrugge', address: 'Jan Samijnstraat, 9050 Gentbrugge', lat: TODO, lon: TODO, osm: 'TODO', slug: 'gentbrugge-jan-samijnstraat', extra: { 'not here': 'cellular concrete, roofing, asbestos' } },
].map(({ address, slug, extra, ...p }) => ({ ...p, tags: { address, ...IVAGO_PARK, ...extra }, link: ivagoPage(slug) }));

// PLACE_EXTRAS.add (only once RECYCLING_PARKS has positions)
    { after: 'waste_basket', id: 'recycling_park', name: 'Container parks (recycling parks)', icon: '🏗️', color: '#166534', source: 'ivago', points: RECYCLING_PARKS,
      note: 'Gent residents enter with their eID.', link: { text: 'IVAGO recycling parks', href: 'https://www.ivago.be/nl/particulier/recyclageparken' } },

// SEARCH_WORDS
  recycling_park: ['ivago', 'recyclagepark', 'containerpark'],
```

The `'Container parks (recycling parks)'` name already has nl/fr translations in Leuven's TRANSLATIONS
(copy them).

---

## 5. Gent's own WMS / geoportal layers

Nothing usable found. stad.gent's map pages (https://stad.gent/nl/over-gent-stadsbestuur/over-gent/data-cijfers-en-kaarten,
…/gent-kaart) link only to a JavaScript city map ("Stadsplan"), a cycle route planner and the open
data portal; no WMS/WFS endpoint, no geo/gis host. Web searches for a Stad Gent ArcGIS/GeoServer
service found none. The open data portal has point/area datasets that OpenStreetMap already covers
in the global layers (`fietsenstallingen-gent`, record 7e6ff031-64c7-37be-ab1d-f13095d51bd6;
"Parken Gent", record 522e7b70-6868-372e-be05-c7c559bf5e23): not worth a city layer.

---

## 6. Weather fallback (KMI)

`https://www.meteo.be/en/ghent` → title "Weather Ghent - RMI" (checked 2026-12-14).
`https://www.meteo.be/nl/gent` → "Het weerbericht voor Gent - KMI" (stored copy 2026-12-14).
`https://www.meteo.be/en/gent` did not answer (client_error): use `ghent` in English.

```js
  weatherFallback: { text: 'KMI forecast for Gent', href: 'https://www.meteo.be/en/ghent' },
```

---

## Other ready-to-paste bits

```js
// GLOSSARY (lowercase keys): values the Stad Gent datasets answer in, if ever shown raw
  'rode zone': 'red zone (paid)', 'oranje zone': 'orange zone (paid)', 'gele zone': 'yellow zone (paid)', 'groene zone': 'green zone (paid, cheapest)',
  'blauwe zone': 'blue zone (parking disc)', bewonerszone: 'resident zone', voetgangersstraat: 'pedestrian street',
  'voetgangersstraat (juni-september)': 'pedestrian street (June to September)', 'autovrij gebied': 'car-free area', zone: 'zone', subzone: 'sub-zone',

// TRANSLATIONS.nl / .fr for the new layer names
  'Parking zones (paid, blue zone)': 'Parkeerzones (betalend, blauwe zone)' / 'Zones de stationnement (payant, zone bleue)',
  'Resident parking zones': 'Bewonerszones' / 'Zones riverains',
  'Low-emission zone (LEZ)': 'Lage-emissiezone (LEZ)' / 'Zone de basses émissions (LEZ)',
  'Circulation plan: sectors and car-free area': 'Circulatieplan: sectoren en autovrij gebied' / 'Plan de circulation : secteurs et zone sans voitures',

// HOSTS (optional): the areas change a few times a year, so keep the answers a day.
// data.stad.gent states no limit that I could read (its API terms were not reachable).
  'data.stad.gent': { concurrency: 2, gap: 150, ttl: 24 * 3600e3 },
```

---

## DATA.md rows (ready to paste into cities/ghent/DATA.md)

Regional layers table:

| Layer id | Stratum | Publisher | Endpoint and layer | INFO_FORMAT, fields | Licence | CORS | Checked |
|---|---|---|---|---|---|---|---|
| parkingzones | rules | Stad Gent | `https://data.stad.gent/api/explore/v2.1/catalog/datasets/parkeertariefzones-gent/exports/geojson` (areas, asked live) | GeoJSON; `zone` (e.g. "Rode zone"), `subzone`, `gentid`, `globalid`, `url` (fields from a third-party schema, not seen live) | not verified (portal licence box is JavaScript; API robots-blocked for the checker) | not verified | 2026-12-14 (description only) |
| residentzones | rules | Stad Gent | `.../datasets/bewonerszones-gent/exports/geojson` (areas, asked live) | GeoJSON; field names not seen | not verified (third-party catalogue: Modellicentie Gratis Hergebruik) | not verified | 2026-12-14 (description only) |
| lez | rules | Stad Gent | `.../datasets/lage-emissie-zone-gent/exports/geojson` (areas, asked live) | GeoJSON; `gentid`, `urid` (third-party schema) | not verified (third-party: MGH v1.0) | not verified | 2026-12-14 (description only) |
| circulation | rules | Stad Gent | `.../datasets/sectoren-circulatieplan-gent/exports/geojson` (areas, asked live) | GeoJSON; `naam`, `zone` (publisher's description: "Naam", "Zone"); also `autovrijgebied`, `urid` (third-party schema) | not verified | not verified | 2026-12-14 (description only) |

Local touches:

| Touch | Source | Checked |
|---|---|---|
| Parking prices and rules (parkingzones info) | stad.gent parkeertarieven-op-straat page; Retributiereglement straatparkeren (apidg.gent.be sharedfiles/dbe32448-…, in force 1 April 2026, indexed each February) | 2026-12-14 |
| Resident permit words | stad.gent eerste-en-tweede-bewonersvergunning-voor-parkeren | 2026-12-14 |
| LEZ admission words | stad.gent toelatingsvoorwaarden-voor-de-lage-emissiezone (table 2026) | 2026-12-14 |
| Recycling parks (PLACE_EXTRAS.add, positions TODO from OSM) | ivago.be park pages (5 parks) | 2026-12-14 |
| weatherFallback | meteo.be/en/ghent | 2026-12-14 |

Searched, nothing usable:

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Stad Gent licence for its open data portal | data.stad.gent dataset pages, metadata.vlaanderen.be (empty dct:license), stad.gent open-data pages | no licence readable without a browser; must be read by hand before the parking/LEZ/circulation layers ship | 2026-12-14 |
| rules | Blue zone as its own dataset | data.stad.gent (search engines), metadata.vlaanderen.be | none; blue zones are inside `parkeertariefzones-gent` | 2026-12-14 |
| rules | Hourly street parking prices as text on stad.gent | parkeertarieven-op-straat (NL), street-parking (EN) | NL page has prices only as an image; EN page has no prices and misses the 2026 Sunday rule; prices taken from the regulation | 2026-12-14 |
| nearby (EV) | `laadpalen-gent` as a city feed | data.stad.gent | exists, but needs a shared change (lib/kml.js does not read Opendatasoft's SimpleData fields) and the portal's robots.txt bars bots from export paths; global OSM charging kind kept | 2026-12-14 |
| nearby (EV) | Flemish MOW `laadpunten_public` (MGH v1.0, verified in its metadata) | geoserver.gis.cloud.mow.vlaanderen.be WMS/WFS/KML | service did not answer the checker (client_error); not verified | 2026-12-14 |
| surface/outdoors/rules | A Stad Gent WMS/WFS or geoportal (trees, green, bike parking) | stad.gent map pages, web search for ArcGIS/GeoServer hosts | none found; park and bike-parking datasets exist on data.stad.gent but OSM already covers them | 2026-12-14 |

---

## Shared code changes (out of scope, described only)

1. **lib/kml.js: read `<SchemaData><SimpleData name="...">`** into `data` (next to `<Data><value>`).
   Needed to use any Opendatasoft KML export (Stad Gent, and many other European cities) as a FEEDS
   file with its fields. Small and generic. Alternative: a FEEDS kind `geojson` / `geojson-areas`
   in scripts/fetch-feeds.mjs.
2. Nothing else: the area layers above use the existing `kind: 'areas'` + `loadAreas` path.

## Summary

- **Ready to paste (but blocked on one human check each):** four `rules` area layers from Stad Gent
  (parking tariff zones incl. blue zone, resident zones, LEZ, circulation sectors/car-free area),
  with zone-to-words functions, legends, LOOKUP, glossary, translations; prices and rules copied from
  stad.gent and the parking regulation (checked 2026-12-14). Blocking checks: the dataset **licence**
  (must be read in a browser on data.stad.gent) and **CORS** on data.stad.gent (one console line).
  Field names are from third-party copies; the code is written to tolerate small differences
  (regex on `zone`, `naam`/`Naam`), and `gentResidentZone` must be pointed at the real name field.
- **Ready:** KMI fallback link (`meteo.be/en/ghent`), verified.
- **Half ready:** IVAGO recycling parks: addresses, hours, entry rules, per-park exceptions verified
  on ivago.be; positions TODO from OpenStreetMap (query given); fees in general words because a new
  fee regulation starts 1 January 2027.
- **Not usable without a shared change:** Gent's own EV charging dataset (Opendatasoft KML fields in
  SimpleData). The Flemish MOW charging dataset has a verified open licence but its service did not
  answer here. Keep the global OpenStreetMap charging points for now.
- **Nothing found:** a Gent-own WMS/geoportal.
- **Why so much is unverified:** data.stad.gent's robots.txt blocks the fetch tool from `/api/`
  (metadata, records, exports), the sandbox has no direct internet, and OSM lookups were blocked too.
