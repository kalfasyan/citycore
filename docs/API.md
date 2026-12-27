# CityCore data for other apps: library and CLI

Give a point around Leuven (GPS lat/lon or Belgian Lambert x/y), a radius and the datasets you want,
and get structured JSON back: land cover, terrain height, buildings, floods, groundwater, soil, zoning,
noise, heritage, public woods, home prices, everyday places and signposted routes within the radius,
and the area you can reach on foot, by bike or by car.

It is the same data and the same polite fetch layer as the map. The library imports the map's own
`js/config.js` (what each source is and where it lives), `js/wms.js` (GetFeatureInfo), `js/data.js`
(Overpass, Open-Meteo, Valhalla) and `js/net.js` (per-host pacing, retries). Add a layer to the map
and the library can answer for it too.

No dependencies. Node 20 or newer, or any modern browser.

## Quick start

```sh
git clone https://github.com/kalfasyan/citycore && cd citycore   # already have a copy? cd into it and git pull instead
node cli/citycore.js query --lat 50.8798 --lon 4.7005 --radius 800
node cli/citycore.js query --x 173347 --y 174434 --datasets water,underground   # Lambert 72
node cli/citycore.js query --address "Naamsestraat 22, Leuven" --travel walk:10 --places playground,bus_stop
node cli/citycore.js datasets      # what you can ask for, with publisher and licence
```

`npm link` (or `npm install -g github:kalfasyan/citycore`) puts it on your path as `citycore` (and `leuven`).

### From code (Node)

```js
// npm install github:kalfasyan/citycore
import { query, geocode, setUserAgent } from 'citycore';

setUserAgent('my-house-app/1.0 (+https://example.org/contact)'); // say who you are
const home = await geocode('Naamsestraat 22, Leuven');
const r = await query(home, { radius: 1000, datasets: ['places', 'flood', 'floodrain', 'noise', 'zoning'] });

r.results.flood.found;                              // false: not in a river flood-prone area
r.results.places.kinds.playground.nearest;           // { name, lat, lon, distance_m, osm, tags }
r.results.places.kinds.bus_stop.count;               // how many within 1 km
```

### From a web page

The site is static, so the library is served with it. Any page can import it straight from GitHub
Pages (or from a copy you host):

```html
<script type="module">
  import { query } from 'https://citycore.dev/lib/index.js';
  const r = await query({ lat: 50.8798, lon: 4.7005 }, { datasets: ['soil', 'zoning'] });
</script>
```

In a browser some Flemish services may refuse cross-origin requests; those datasets then answer
`{ ok: false, error }` and the rest still work. Node has no such limit.

## Input

| | |
|---|---|
| `{ lat, lon }` | WGS84 (GPS), decimal degrees |
| `{ x, y, crs }` | A map grid, in metres. `crs` is an EPSG code (`31370`, `'EPSG:31370'`), a name the city gives its grid (Leuven: `'lambert72'`, `'l72'`, `'lambert2008'`, `'l08'`), or a proj4 definition (`'+proj=...'`). Left out, it is the city's first grid (`CITY.crs`; Leuven: Lambert 72). |

Conversions use proj4 (vendored in `vendor/proj4/`; `toWgs84`, `fromWgs84`, `normalizePoint` in
`lib/coords.js`). Built in: Belgian Lambert 72 (31370) and 2008 (3812), Web Mercator (3857), and
every UTM zone (WGS 84 326zz/327zz, ETRS89 258zz). A city adds its own grids, with their proj4
definitions, in `CITY.crs`; `normalizePoint` answers in each of them. The BD72 datum shift is good
to about a metre.

Options for `query(where, options)`:

| Option | Default | |
|---|---|---|
| `radius` | 500 | Metres around the point for `places`, `routes` and `departures`. At most 5000 (1000 for `departures`). |
| `datasets` | all marked *default* below | Ids or group names (`sky`, `surface`, `place`, `outdoors`, `rules`, `water`, `underground`, `home`, `nearby`), `'all'` or `'default'`. |
| `places` | all kinds | Only these place kinds, e.g. `['playground', 'bus_stop']`. `citycore places` lists them. |
| `limit` | 10 | At most this many items per place or route kind. `count` always covers all of them. |
| `saved` | `false` | `true` answers `places` from the saved OpenStreetMap copy (refreshed about every two weeks) (`data/osm/<id>/`) when it covers the whole circle: instant, with the copy's date in `as_of`. Near the city's edge OpenStreetMap is asked first; if it does not answer in 15 seconds the copy is used, and `partial` says what is missing. |
| `travel` | none | `{ mode, minutes }` with mode `walk`, `slow`, `wheel`, `bike` or `car`. Adds the reachable area (`reach`) and a `reachable` flag on every place. |

## Output

```jsonc
{
  "point": { "lat": 50.8798, "lon": 4.7005, "lambert72": { "x": 173347.05, "y": 174434.02 }, "lambert2008": { ... } },
  "query": { "radius_m": 500, "datasets": ["elevation", "flood", "places", ...] },
  "results": {
    "dtm":     { "ok": true, "found": true, "value": 27.88, "unit": "m", "features": [ ... ], "layer": "DHMVII_DTM_1m", "check": "<url>" },
    "flood":   { "ok": true, "found": false, "features": [], ... },
    "zoning":  { "ok": true, "found": true, "value": "woongebieden met cultureel, historische en/of esthetische waarde", "features": [ { ... } ] },
    "places":  { "ok": true, "radius_m": 500, "kinds": {
                   "playground": { "name": "Playgrounds", "count": 4, "nearest": { "name": "...", "distance_m": 120, ... }, "items": [ ... ], "reachable_count": 3 } } },
    "routes":  { "ok": true, "radius_m": 500, "kinds": { "cycle_routes": { "count": 2, "items": [ { "name": "...", "distance_m": 85, "osm": "relation/..." } ] } } },
    "reach":   { "ok": true, "mode": "walk", "minutes": 10, "area": { "type": "MultiPolygon", "coordinates": [ ... ] } },
    "worldcover": { "ok": false, "error": "live lookup HTTP 503" }
  },
  "sources": { "vmm": { "title": "...", "publisher": "...", "licence": "...", "url": "..." }, ... },
  "warnings": [],
  "generated": "2026-11-28T11:38:24.180Z"
}
```

- Every dataset answers on its own: `ok: true` with data, or `ok: false` with `error`. One slow
  source never sinks the whole answer.
- Map layers (WMS) answer `found` (is anything mapped at this spot), `value` (the one field that
  answers the question, where the library knows which field that is), `features` (all attributes,
  bookkeeping fields removed, in the publisher's own Dutch names) and `check` (the publisher's own
  answer, to open in a browser).
- `found: false` is an answer, not a failure: for `flood` it means the spot is outside the
  flood-prone areas.
- `sources` lists the publisher and licence of everything in the answer. Show it in your app.

## Datasets

| id | group | what | publisher (licence) | default |
|---|---|---|---|---|
| `elevation` | surface | Height above sea level (90 m grid) | Open-Meteo.com (CC BY 4.0) | yes |
| `worldcover` | surface | Land cover class, 10 m | ESA, produced by VITO (CC BY 4.0) | yes |
| `bbk` | surface | Land cover 1 m (Flanders) | Digitaal Vlaanderen (Modellicentie Gratis Hergebruik) | yes |
| `dtm` | surface | Terrain height (1 m LiDAR) | Digitaal Vlaanderen | yes |
| `buildings` | surface | Is there a building here (GRB) | Digitaal Vlaanderen | yes |
| `flood` | water | Flood-prone areas, rivers | VMM (Modellicentie Gratis Hergebruik) | yes |
| `floodrain` | water | Flood-prone areas, heavy rain | VMM | yes |
| `gwlevel` | water | Groundwater wells within 400 m vs normal for the season | DOV | yes |
| `gwvuln` | water | Groundwater vulnerability | DOV | yes |
| `soil` | underground | Soil map (texture, drainage) | DOV | yes |
| `shrinkswell` | underground | How much the soil can shrink and swell (class 1 to 5) | DOV, Departement Omgeving | yes |
| `raininfil` | water | Where rain soaks into the ground (Doorgrondkaart: type and score) | DOV, Departement Omgeving | yes |
| `ghg` | water | Average highest groundwater level, m below ground (model) | DOV, VMM | yes |
| `glg` | water | Average lowest groundwater level, m below ground (model) | DOV, VMM | yes |
| `heatcond` | underground | Ground heat conductivity down to 100 m, W/m·K | DOV | yes |
| `forests` | outdoors | Public forests and nature reserves | ANB | yes |
| `playzones` | outdoors | Free-roam and play zones in woods | ANB | yes |
| `zoning` | rules | Zoning: the 1970s regional plan (Gewestplan). Replaced in many places by newer plans: check `plans` too | Departement Omgeving | yes |
| `plans` | rules | Newer zoning plans (BPA and RUP) from DSI, drafts included: read each feature's phase | Departement Omgeving (DSI) | yes |
| `noise` | rules | Road traffic noise (Lden, 2021) | Departement Omgeving | yes |
| `heritage` | rules | Protected monuments within 25 m | Onroerend Erfgoed | yes |
| `housing` | home | Median sale prices in the municipality (only for a city with `HOUSING`) | the city's provider, e.g. Statbel (open data) | yes |
| `places` | nearby | Everyday places within the radius | OpenStreetMap contributors (ODbL) | yes |
| `routes` | nearby | Signposted walking, cycle and MTB routes within the radius | OpenStreetMap contributors (ODbL) | yes |
| `weather` | sky | Weather now and the next 24 hours | Open-Meteo.com (CC BY 4.0) | no |
| `air` | sky | Air quality now (CAMS) | Open-Meteo.com | no |
| `address` | place | Nearest street address | Nominatim, OpenStreetMap (ODbL) | no |
| `reach` | nearby | Area reachable along streets in N minutes | FOSSGIS Valhalla (ODbL data) | no, needs `travel` |
| `departures` | nearby | Next buses, trams and trains from the stops within the radius (max 1000 m), live where the operator shares it. Uses the city's `TRANSIT` providers in order | Transitous (each feed's open licence, non-commercial); iRail for Belgian trains | no |
| `satellite` | surface | Newest Sentinel-2 scene over the point: date, cloud cover, true-colour COG link, Vresto Lite link. Any cloud unless `maxCloud` (CLI `--max-cloud`) | Copernicus Sentinel-2 via Earth Search (free and open) | no |

## Being a good API citizen

The library calls the publishers directly, so it follows the same rules as the map (see the
README). Concretely:

- **Pacing per host**, shared by everything in the process: Nominatim and Valhalla one request at a
  time, at least 1.1 s apart; Overpass one at a time, 1 s apart; Open-Meteo two at a time; Flemish
  services two at a time, 0.15 s apart. `429` and `5xx` answers are retried at most twice,
  honouring `Retry-After`. You can fire many queries at once; they queue.
- **A disk cache** in `~/.cache/citycore` (or `$CITYCORE_CACHE_DIR`; `off` disables it):
  addresses and elevation 30 days, routes and travel areas 7 days, places 1 day, map layers 1 hour,
  weather and air 15 minutes. Points are rounded to about 10 m for OpenStreetMap, Valhalla and
  Open-Meteo so neighbouring houses share answers. In a browser it uses `localStorage`.
- **A User-Agent** naming this project. If your app makes more than a handful of requests, set your
  own with `setUserAgent()` or `--user-agent`, with a way to contact you (Nominatim asks for this).
- **Opt-in for the costly or volunteer-run sources**: the address (Nominatim) and travel areas
  (Valhalla) are only asked when you ask for them. FOSSGIS's Valhalla is for low-traffic,
  non-commercial use; Open-Meteo's free tier is non-commercial and under 10 000 calls a day.
  A commercial app needs its own keys or servers for those.
- `geocode()` is for looking up an address someone typed, not for autocomplete or bulk geocoding
  (Nominatim's policy forbids both).

Rating every house in Leuven this way would be bulk use. For that, see the next section.

## Why a library and not a hosted API (yet)

| | Library + CLI (this) | Hosted API (e.g. a small server or edge function) | Precomputed static JSON |
|---|---|---|---|
| Cost | Free: the caller's machine does the work | Needs a server; free tiers exist but have limits | Free on GitHub Pages |
| Freshness | Live from the publishers | Live, with a shared cache | As old as the last build |
| Load on publishers | One caller at a time, paced and cached | One shared, well-cached client: the politest at scale | Lowest: fetched once per build |
| Works from any language | Node and browsers; others via the CLI's JSON | Yes, plain HTTP | Yes, plain HTTP |
| Point-exact answers | Yes | Yes | Only on the grid it was built on |

The library is the base for all three. A hosted API is a thin HTTP wrapper around `query()`, and a
precomputed grid (say every 100 m over Leuven for the slow-changing layers: soil, zoning, flood
zones, nearest places) is a script that calls `queryMany()` once, slowly, and writes JSON next to
the site. Both are easy to add when an app needs them.

## Building on it: rating a house

[`examples/rate-house.js`](../examples/rate-house.js) is a 90-line toy that rates a spot by what is
within reach and what it is exposed to:

```sh
node examples/rate-house.js --address "Naamsestraat 22, Leuven" --radius 800
node examples/rate-house.js --lat 50.8740 --lon 4.7050 --travel walk:15 --json
```

It asks for `places` (bus stops, stations, playgrounds, parks, libraries, ...), `flood`,
`floodrain`, `noise`, `zoning` and `housing`, gives each nearby kind points that fade with
distance, takes points off for flood zones, and prints the breakdown with sources. The weights are
made up; a real app should let people set their own.

## Batch

```sh
printf '{"id":"a","lat":50.8798,"lon":4.7005}\n{"id":"b","x":173347,"y":174434}\n' | citycore query --batch - --datasets flood,soil
citycore query --batch houses.csv --datasets places --places bus_stop,playground --compact   # CSV header: id,lat,lon or id,x,y,crs or id,address
```

One JSON answer per line, as each is ready. Points are asked one after another.

## Tests

```sh
npm test
```

The tests run offline: the coordinate conversions against proj4 reference values, the WMS answer
parsers, and the whole `query()` path with canned answers in place of the network.
