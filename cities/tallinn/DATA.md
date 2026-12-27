# Tallinn: data sources and checks

Notes for `cities/tallinn/city.js`. One row per layer or source the city adds to the global core.
`npm run check-city -- tallinn` warns when a WMS layer in `OVERLAYS` is not mentioned here. Layers from a region
pack are written up in `regions/<id>.md`: note here only what you checked at a point in this city.
Started 2026-12-27.

## City profile

- OpenStreetMap boundary, from Nominatim: relation 2164745 "Tallinn" admin_level 8 (https://www.openstreetmap.org/relation/2164745)
- Landmarks (Raekoja plats, Aleksander Nevski katedraal, Kadrioru loss, Lennusadam, Pirita rand) and the start view (Raekoja plats): Nominatim, 2026-12-27.
- Other names (`aliases`): Reval (the old German and Swedish name), Tallin (Spanish), Tallinna (Finnish).

## Regional layers

All layers come from the pack for Estonia (`regions/ee.md` has endpoints, licences and answers). Looked at over Tallinn, 2026-12-27:

| Layer id | Service layer | Checked in Tallinn |
|---|---|---|
| `plans` | `detail_plan_ala` | Draws many plans around the old town. Estonia pst: plan of the block between Estonia pst, Kaubamaja, Rävala pst and Teatri väljak, approved 6 December 2023 |
| `heritage` | `PS.ProtectedSite_malestised` | Raekoja plats: "Tallinna vanalinn" (archaeological) and "Tallinna vanalinna muinsuskaitseala" (UNESCO world heritage) |
| `noise` | `myra22_strat_sum_oopaev` | Loudest along the main roads, the railway and the harbours. Picture only |
| `flood` | `aasta_100_prob,aasta_100_prob_dir` | The Pirita river mouth (level 1.96 m), Paljassaare (2.14 m) and the shore. Picture only |
| `groundwater` | `geol_hydrogeoloogia_pohjaveekaitstus_pvkhinnang` | Not protected on the limestone of Lasnamäe, protected on the clay by the sea. Picture only |
| `nature` | `kr_kaitseala` | Pirita river valley: "Pirita jõeoru maastikukaitseala". Draws Kadriorg park too |
| `deposits` | `geol_pinnakate_pinnakatteeh_stratgen` | Sea sand in the centre, almost no cover on Lasnamäe. Picture only |
| `bedrock` | `geol_aluspohi_aluspohjaehitus_avamus` | Clay and sandstone by the sea, limestone on Lasnamäe, and a small limestone island: Toompea. Picture only |

## Searched, nothing usable

| Stratum | Looked for | Where | Result | Date |
|---|---|---|---|---|
| rules | General plan (zoning) | National plan service, `yld_plan_maakas` | Empty over nearly all of Tallinn: see `regions/ee.md` | 2026-12-27 |
| rules | The city's own map services | tallinn.ee geoportal page, web search | A base map service, and noise and radon as files of 2019. The national noise map of 2022 is newer. The files were not opened | 2026-12-27 |
| home | Home prices | not searched | Outside Belgium this needs shared code first (AGENTS.md section 6) | 2026-12-27 |

## Local touches

- Estonian (`et`): interface, everyday names and layer names were written by an AI and not yet read by a native speaker.
- Public transport: Transitous, the default. To be checked on the live site.
