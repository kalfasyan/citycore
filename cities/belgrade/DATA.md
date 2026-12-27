# Belgrade: data sources and checks

Notes for `cities/belgrade/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- belgrade` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from the region
pack are written up in `regions/rs.md`: here only what was checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: [relation 2728438](https://www.openstreetmap.org/relation/2728438) "Београд", the built-up city
  put together from its official urban settlements (1,197,714 people in 2022). The administrative City of Belgrade is far
  larger, with towns such as Lazarevac and Mladenovac, and is not what this map covers.
- That relation has no `admin_level` tag. `osmArea.adminLevel: 8` only fills the required field; the relation number is what finds the
  boundary, so `check-city --live` may remark on it.
- `tryHere`: coordinates from OpenStreetMap through Nominatim, 2026-12-27; the ids are next to each in `city.js`.
- Aliases: `beograd` (Serbian in Latin letters), `belgrad` (German), `belgrado` (Italian, Spanish, Dutch, Portuguese).
- Emergency number: 194, the ambulance. The police is 192 and the fire brigade 193. 112 was still being set up as one number for all
  according to Serbian news reports, so the note does not name it.
- Region pack: `regions/rs.js` (Serbia, made for this city).

## Regional layers

None of the city's own. From the pack: `buildingheights`, building footprints from Overture Maps (ODbL 1.0), saved in
`data/buildings/belgrade/` on 2026-12-27, release 2026-12-16.0: 287,596 buildings, a height or floors known for 25,603 of them, so most
of the map is grey.

## Searched, nothing usable

National services: see `regions/rs.md`. The strata `rules`, `water`, `outdoors` and `underground` have no layer yet.

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | General regulation plan, land use, plan areas; landslides in the area of the master plan | Beoland (city land agency), [GIS application](https://www.beoland.com/en/plans/gis-beoland/) | A viewer "for information only", no licence stated and no map service listed. **Needs a person**: info@beoland.com | 2026-12-27 |
| all | The city's open data | https://data.gov.rs, searched for "beograd" | price lists of shops only | 2026-12-27 |

## Local touches

- Transit: Transitous has the city's lines (feed `rs-Beograd`), seen as stops on Trg Republike and Studentski trg, 2026-12-27.
- Languages: English and Serbian, in Cyrillic. The Serbian texts (`locales/sr.json`, and the names in `lib/global-names.js` and `regions/rs.js`)
  were written by an AI and not yet read by a native speaker.
- Street search: the saved street list has names in Cyrillic, as OpenStreetMap does, so typing a street in Latin letters ("Kneza Mihaila") gives
  no suggestion from it; the address search (Nominatim) is still there. Matching both alphabets needs shared code (`js/streets.js`).
- OpenStreetMap copies, Overture places and buildings: saved 2026-12-27 by the GitHub jobs.
- Land cover (`CITY.worldcover`): not made, because the build environment could not reach ESA's files on AWS. To add it (needs Python + rasterio), run
  `python scripts/clip-worldcover.py --bounds 44.68 20.22 44.95 20.63 --out data/worldcover-belgrade.tif` and add the line it prints to `CITY`.
