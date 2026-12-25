# Liège: data sources and checks

Notes for `cities/liege/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- liege` warns when a WMS layer in `OVERLAYS` is not mentioned here.
Started 2026-12-22.

## City profile

- Boundary: OpenStreetMap relation [1681788](https://www.openstreetmap.org/relation/1681788) "Liège", `admin_level` 8, the
  municipality (Nominatim, 2026-12-22). The province (1407192) and the arrondissement (1407191) have the same name and are not used.
- Box: Nominatim's 50.5610-50.6882 N, 5.5234-5.6753 E, rounded out. Centre: Place Saint-Lambert.
- Only the municipality is covered. Seraing, Herstal, Ans, Saint-Nicolas and the other neighbours are not; they can be
  added with `osmArea.also` and a wider box, as Brussels does. All layers but noise already cover them.
- Written with `--profile`: the `new-city` lookup needs Overpass, which the build environment could not reach.
- Welcome spots (`tryHere`), coordinates from Nominatim (2026-12-22): Place Saint-Lambert (way 1316486783), Montagne de Bueren
  (way 42039297), Gare de Liège-Guillemins (way 549525400), Parc de la Boverie (way 8113193), Sart Tilman (node 469836946).
- Aliases `luik` (Dutch) and `luttich` (German, Lüttich).

## Regional layers

All but the noise map come from the region's pack: endpoints, fields, licences and checks are in
[regions/be-wallonia.md](../../regions/be-wallonia.md), with the answers read at spots in this city on 2026-12-22.
What this city changes is only the explanation of `dtm`, `flood2021`, `oldmines`, `soil` and `natura`.

Its own, checked the same way (from `https://citycore.dev` in a browser, 2026-12-22):

| Layer id | Stratum | Service, layer | Fields and a checked answer | Licence record |
|---|---|---|---|---|
| `noise`, `noisenight` | rules | `INDUSTRIES_SERVICES/BRUITAGGLOMP_2022`, layer `1` (Lden) and `0` (Lnight), all sources | `Valeur de plage du niveau de bruit en dB (Eng)`: 70 to 74 dB (Lden) near Guillemins, 65 to 69 dB at night | [a5803a06](https://geoportail.wallonie.be/catalogue/a5803a06-8298-4d92-baea-8b97eb1a1364.html) |

## Searched, nothing usable

What was looked for in the whole region is in the pack's notes. In this city:

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | Airport noise plan (Liège Airport) | `INDUSTRIES_SERVICES/BRUIT_AEROPORTS` | CC BY 4.0, but no zone at the six spots tried on the city's western side; aircraft noise is part of `noise` | 2026-12-22 |

## Local touches

- `TRANSIT` (from the pack): around Place Saint-Lambert Transitous returns TEC bus stops and seven tram platforms (2026-12-22).
- `ROUTE_HEIGHTS` (from the pack): asked as `lib/route-heights.js` does, 64.15 m at Place Saint-Lambert (2026-12-22).
- `GLOSSARY`: only the noise map's words; the rest is in the pack.
- Not done: `HOUSING` and `BUILDING_AGE` (Statbel covers Liège; its files still have to be fetched), `worldcover`, `SEARCH_WORDS`.

## OpenStreetMap copies

Not saved yet: Overpass cannot be reached from the build environment, so `check-city` warns that `data/osm/liege/` is missing.
The map works without them, only slower. The "Refresh OpenStreetMap copies" workflow fetches them once `city.js` is on `main`.
