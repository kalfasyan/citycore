# Leuven: data sources, what is in and what is next

Licence shorthand: **MLGH** is the Flemish *Modellicentie Gratis Hergebruik* (free reuse with attribution,
compatible with CC BY 4.0).

## Area covered

Leuven (municipality, admin_level 8) plus Herent (municipality, admin_level 8), Korbeek-Lo (section of
Bierbeek, admin_level 9) and Linden (section of Lubbeek, admin_level 9), added 2026-12-01 (`osmArea.also`
in `cities/leuven/city.js`). Every OpenStreetMap layer, the outline, the street list, the walking-distance
grid and the Overture places are fetched inside these four boundaries. The three were added by name and
admin_level without checking the relations live (no Overpass access from the test environment); the weekly
refresh fails loudly if any of them matches no relation or more than one. The first refresh (2026-12-01) matched each name
to exactly one relation. `CITY.bounds` is the saved outline's box (50.824-50.947 N, 4.598-4.798 E), rounded out.
`npm run check-city -- leuven` warns, with the exact box, if the outline ever reaches outside it. It also warns
that `data/osm/leuven/access.json` is 5.9 MB: that is the walking-distance grid for the larger area (39,688
squares of 50 m, up from 20,854); it is 1.2 MB gzipped as served.

## In this version (all live, fetched in the browser)

Checked against the live servers on 2026-11-28: GetMap over Leuven, GetFeatureInfo at a point, and the
`Access-Control-Allow-Origin` header the browser needs. "Yes" means all three worked.

| Layer | Publisher | Endpoint and layer | Licence | Verified against live server? |
|---|---|---|---|---|
| Base map: Light, OpenStreetMap | OSM | `tile.openstreetmap.org` (Light is the same tiles with a grey CSS filter; CARTO now needs an API key) | ODbL | yes |
| Base map: GRB | Digitaal Vlaanderen | `geo.api.vlaanderen.be/GRB/wmts`, `grb_bsk` | MLGH | yes |
| Base map: aerial photo | Digitaal Vlaanderen | `geo.api.vlaanderen.be/OMWRGBMRVL/wmts`, `omwrgbmrvl` (PNG only; JPEG is refused) | MLGH | yes |
| Weather, hourly rain probability | Open-Meteo | `api.open-meteo.com/v1/forecast` | CC BY 4.0 | yes (answers 429 when called too often from one address) |
| Air quality | Copernicus CAMS via Open-Meteo | `air-quality-api.open-meteo.com` | CC BY 4.0 | yes |
| Elevation | Copernicus DEM via Open-Meteo | `api.open-meteo.com/v1/elevation` | CC BY 4.0 | yes |
| Rain radar | RainViewer | `api.rainviewer.com`, `tilecache.rainviewer.com` | Free, attribution | yes |
| Land cover 10 m | ESA WorldCover (VITO Terrascope) | `services.terrascope.be/wms/v2`, `WORLDCOVER_2021_MAP` | CC BY 4.0 | no: the host is now allowed, but every request (even the root page) is cut off before the server answers, so this looks like the server refusing cloud addresses rather than a wrong layer name. Rechecked 2026-11-28 |
| Land cover 1 m | Digitaal Vlaanderen | `geo.api.vlaanderen.be/BodemgebruikBodembedekking/wms`, `BBK1_21` (the old `/BBK/wms` service is gone) | MLGH | yes |
| Terrain 1 m | DHM Vlaanderen II | `geo.api.vlaanderen.be/DHMV/wms`, `DHMVII_DTM_1m` | MLGH | yes |
| Buildings | GRB | `geo.api.vlaanderen.be/GRB/wms`, `GRB_GBG` | MLGH | yes |
| Flood-prone areas, rivers and heavy rain | VMM (Waterinfo) | `inspirepub.waterinfo.be/arcgis/services/informatieplicht/overstromingsgevoelige_gebieden_fluviaal` and `_pluviaal`, layer `0` (the old `geo.api.vlaanderen.be/Watertoets` service is gone). The server only draws at 1:25 000 or closer, so the layers start at zoom 15. GetFeatureInfo refuses JSON; `text/html` works and returns only a `gridcode` (0 none modelled, 1 small chance under climate change, 2 small chance, 3 medium chance, from the service legend), which the app turns into words | MLGH | yes (2026-11-28) |
| Public forests and nature reserves | Agentschap Natuur en Bos, via Mercator | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `am:am_patdat` (the app shows name, region and ownership, not the manager's name or email) | MLGH | yes |
| Free-roam and play zones in woods | Agentschap Natuur en Bos, via Mercator | same, `lu:lu_natbos_toegang_anb` | MLGH | yes |
| Groundwater level indicator | DOV | `dov.vlaanderen.be/geoserver/wms`, `gw_varia:stand_freatisch` | MLGH | yes |
| Groundwater vulnerability | DOV | same, `gw_bescherming:gwkwb_kwbschaal` | MLGH | yes |
| Soil map | DOV | same, `bodemkaart:bodemtypes` | MLGH | yes |
| Sewer pipes | VMM (Rioolinventaris Vlaanderen, edition 03/07/2025) | `geo.api.vlaanderen.be/VMM/wms`, `Rioolstrng`. Drawn only at 1:18 899 or closer, so from zoom 15. Click: `text/html` works (the exact request `js/wms.js` builds, checked 2026-12-09 on a pipe in the centre); the card shows `LBLWATER`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG`, `STRAATNM`. No legend colours (see Map key) | MLGH | EPSG:3857: listed on the service's parent layer, so inherited. CORS: not checked (response headers cannot be read from the test environment) |
| Sewer key points | VMM | same, `Rioolpunt`. Drawn at 1:47 247 or closer (zoom 13). Click: `text/html` works (checked 2026-12-09 on an inspection chamber); fields `LBLTYPE`, `LBLSTATUS`, `NAAMBEHEER`, `NAAMZVG` | MLGH | CORS: not checked |
| Sewer installations | VMM | same, `Rioolinsta` (types seen 2026-12-10: Zuiveringsinstallatie, Pomp-installatie, Overstort-installatie, Bekken-installatie, Andere installatie). No scale limit. Click: `text/html` works (checked 2026-12-09 at the edge of a treatment plant polygon); fields `NAAMINSTAL`, `LBLTYPE`, `NAAMBEHEER`, `NAAMZVG` | MLGH | CORS: not checked |
| Sewage treatment areas | VMM (Rioolinventaris Vlaanderen) | **Drawn by the app, not a WMS** (the WMS `Zuivergeb` draws pale mint with thin olive outlines, practically invisible). OGC API Features at `geo.api.vlaanderen.be/Rioolinventaris/ogc/features/collections`: areas `Zuivergeb/items?f=json&limit=50&bbox=<minLon,minLat,maxLon,maxLat>` (MultiPolygons; properties `NAAMZVG`, `CODEZVG`, `IDZVG`, `OIDN`, `UIDN`, `DATWIJZ`; 8 areas in 161 KB for `4.66,50.85,4.74,50.91`, 16 in 338 KB for `4.62,50.82,4.80,50.94`); treatment plants `Rioolinsta/items?f=json&limit=100&bbox=…&filter-lang=cql2-text&filter=TYPEINSTAL%3D%27wzIn%27` (the CQL2 filter `TYPEINSTAL='wzIn'`; 18 plants in 14 KB, each a small Polygon; properties `NAAMINSTAL`, `LBLTYPE`, `OMSTYPE`, `NAAMBEHEER`, `CODEZVG`, `NAAMZVG`). A plain `TYPEINSTAL=wzIn` parameter is ignored: only the CQL2 filter works. The plant's `CODEZVG` equals its area's (Leuven is 89, "RWZI Leuven"); one area can have several plants (Bierbeek, 233, has two). `NAAMINSTAL` is sometimes a single space: the map then says "Treatment plant (operator)" from `NAAMBEHEER`. The app asks for the city's bounds (areas) and the bounds plus 0.1 degree (plants, since a plant can lie outside the city while its area reaches in), only when the layer is turned on or a spot is drilled, and keeps the answers for the session. Answers are GeoJSON in CRS84 (lon, lat). The card names the plant of the spot's area with its distance and compass direction (straight line, not along the pipes) | MLGH ("Bron: VMM") | CORS: yes (fetch from kalfasyan.github.io, 2026-12-10). The 0.1 degree plant box was not tried live (only the exact boxes above were). **2026-12-11: the OGC API was down** (HTTP 400 "Bad Request" from its Azure gateway for every path, also opened directly in a browser, from any site), while the WMS `VMM/wms` answered. The card then says the service is not answering and names the spot's area from WMS GetFeatureInfo on `Zuivergeb` (`text/html`: `NAAMZVG`, `CODEZVG`; checked that day: Leuven, 89), without the plant's place and distance; the map layer stays off with "the publisher's service is down right now". There is no WFS on that host (404) |
| Zoning: 1970s regional plan (Gewestplan) | Departement Omgeving (Mercator) | `mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms`, `lu:lu_gwp_gv`. Replaced in many places by BPAs and RUPs (next row): the card warns when one covers the spot | MLGH | yes |
| Newer zoning plans (BPA and RUP) | Departement Omgeving, DSI platform (municipal RUPs uploaded by each municipality) | same, `lu:lu_bpa_gv,lu:lu_gewrup_gv,lu:lu_prorup_gv,lu:lu_gemrup_gv` (ground plans; names from the DSI catalogue records, 2026-12-07). The RUP layers also hold plans still being drafted. Fields as DSI answered in a core sample on 2026-12-08: `dossiertype`, `algplanid`, `naam`, `fase`, `svid`, `svnr`; the card shows each plan's name, kind, phase in words (codes from the Flemish code list for plan status: ST, PV, SP, VV are drafts; DV definitively adopted; BG approved; NA after-track) and article, drafts last. The gewestplan card's warning counts only plans past drafting | MLGH | yes |
| Road noise Lden 2021 | Departement Omgeving (Mercator) | same, `hh:hh_weg_aan_lden_2021_c` | MLGH | yes |
| Protected monuments | Onroerend Erfgoed, via Mercator | same, `ps:ps_bes_monument` (`geo.onroerenderfgoed.be/geoserver/wms` answers 404) | MLGH | yes |
| Zone 30, home zones (woonerf), bike streets | Agentschap Wegen en Verkeer | `opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wms`, `Afgeleide_zones_zone30`, `Afgeleide_zones_woonerf`, `Afgeleide_zones_fietsstraten` (names from the dataset records on metadata.vlaanderen.be). Drawn only, not read on click: the attribute names have not been checked yet | MLGH | no: the host is not reachable from the test environment; the map was checked to ask for the right layer in a headless browser |
| EV charging points (saved weekly) | City of Leuven | Its Google My Maps map linked from `leuven.be/waar-vind-je-een-laadpunt-voor-je-elektrische-auto`, read as KML (`google.com/maps/d/kml?mid=1fhKUnBuydbwIPL3sMEiwBbRvzHQpXJ0&forcekml=1`) by `scripts/fetch-feeds.mjs` into `cities/leuven/feeds/charging.js`. Three folders: public (156), semi-public (119), planned (3, left out). Each placemark has an address and a line like "2 publieke laadpunten", turned into plain English in `cities/leuven/city.js`. Replaces the OpenStreetMap charging stations. No licence is stated; the city publishes it for citizens, so it is linked like EcoWerf's pages | Public information, linked | yes (read 2026-11-29: 278 placemarks; the KML has no CORS header, so it is saved, not read live) |
| Parking zones (saved weekly) | City of Leuven | Its Google My Maps map "Parkeerzones", linked as "Bekijk zones op kaart" from `leuven.be/straatparkeren`, read as KML (`google.com/maps/d/kml?mid=1T9apMes3-Apy6Zqh2o1oc3aNWZs5PYs&forcekml=1`) by `scripts/fetch-feeds.mjs` (kind `kml-areas`) into `cities/leuven/feeds/parking-zones.js`. Four folders, 8 areas: paid parking LEU1 (inside and on the ring, Mon-Sat 9-21) and LEU3 (outside the ring, Mon-Sat 9-19); blue zone with a parking disc, 2 or 4 hours (Mon-Sat 9-18) and 10 hours (Mon-Sat 7-19); permit holders only (the low-traffic centre); parking-free zone. Days and hours come from each area's `Tijdsvenst` field; the prices (per started quarter, EUR 2.50 / +3.40 / +4.50 / +5 an hour, twice a day 15 min free) were copied by hand from `leuven.be/straatparkeren` (checked 2026-12-01). Drawn by the app itself (overlay kind `areas`) in our own colours; a click says which zone the spot is in, by point-in-polygon on the saved copy. Streets outside every area have no paid or disc parking ("free"). The city calls the map informative, not binding, and so does the card. No licence is stated; linked like the charging map. The city has two related maps not used yet: resident permit zones 3 to 14 (`mid=11ac_3eTE5vuLjeNH35hJaXeo1EhH2kE`, from `leuven.be/en/where-can-you-park-your-digital-parking-permit-residents`) and paid tariff zones with 168 parking machines and 180 zone signs (`mid=1L4aRKsaLWTlq4Nf3_PHQ0JFCwm5M3Es`) | Public information, linked | yes (read in a browser 2026-12-01: 8 areas, 29 polygons, all names recognised; Google's KML host is not reachable from the test environment, so the first copy is saved by the weekly Action, and the layer stays hidden until it is) |
| Container parks (saved by hand) | EcoWerf | `ecowerf.be/recyclagepark-leuven` and its opening-hours and fees pages: the three parks Leuven residents may use (Wilsele, Heverlee Grauwmeer, Kessel-Lo), hours, what is free, the fees per vehicle and for bulky waste, who may enter. Kept in `js/config.js` (`RECYCLING_PARKS`), positions from the parks' OpenStreetMap features. Recheck now and then: fees change | Public information, linked | yes (read 2026-11-28) |
| Everyday places, city boundary | OpenStreetMap | Overpass: `overpass-api.de`, fallback `overpass.kumi.systems`. Places: dog parks, playgrounds, parks, drinking fountains, toilets, litter bins, glass banks (`recycling:glass_bottles` or `recycling:glass`), clothes and shoe containers (`recycling:clothes`, `shoes`, `textiles`), all recycling points (with what each takes, from its `recycling:*=yes` tags; 156 of the 173 in Leuven say), shared bikes, shared cars (`amenity=car_sharing`: Cambio stations and other car-sharing spots), free book and give-away boxes, second-hand shops and repair cafés, community centres, pharmacies, benches, picnic tables, outdoor fitness, viewpoints, bike repair stations, bike parking, bus stops, stations, libraries, AEDs, supermarkets, hospitals, schools, nurseries and childcare, sports centres, pools and public pitches, post offices and parcel points, the town hall. The Stadskantoor by the station (the main city office, OSM way/80194312) is not tagged `amenity=townhall` in OpenStreetMap (checked 2026-12-04), so until it is, the app keeps it by hand as an extra point on the town hall kind (`cities/leuven/city.js`) | ODbL | no: both hosts are now allowed, but `overpass-api.de` resets the connection and `overpass.kumi.systems` never answers from the test environment. The parsing was tested against sample Overpass replies in a headless browser |
| Shops, food and services | OpenStreetMap | Overpass, about fifty kinds in `BUSINESSES` (`js/businesses.js`), in five sections: eat, drink and stay; food shops (bakers, butchers, …); shops (clothes, florists, books, …); services (hairdressers, lawyers, notaries, accountants, photographers, print shops, …); health and care (GPs, dentists, physios, …). Each kind lists its OpenStreetMap tags; "Other shops" takes every shop no other kind claims. Fetched for the city of Leuven only when a kind is switched on, kept a day; places without a name are left out. "Open now" is read from `opening_hours` by `js/hours.js`, which understands the common day and time ranges and says nothing for anything else (holidays, months, sunrise) | ODbL | no: same as above; tested with sample replies in a headless browser |
| Walking, cycle and mountain bike routes; cycle and walking junction networks | OpenStreetMap | Overpass, route relations (`route=hiking/foot/walking`, `bicycle`, `mtb`) in the Leuven box (a box, not the boundary: an area filter on relations timed out in the weekly refresh of 2026-11-30), geometry clipped to the box, saved weekly as `data/osm/leuven/routes.json`. Relations with `network:type=node_network` (or an `rcn`/`rwn`-style network and a ref like `23-41`) are junction-network legs (fietsknooppunten, wandelknooppunten); their junction numbers come from nodes with `rcn_ref` / `rwn_ref` in the same query. Each route gets its length inside the box and a GPX download made in the browser | ODbL | no: same as above; tested with sample replies |
| Street and path network (for distances along streets) | OpenStreetMap | Overpass, every `highway` way people may walk or cycle on inside the city (`out body qt; >; out skel qt;`), turned into a network of junctions by `lib/graph.js` (foot and bike access, one-way streets for bikes, quiet and busy streets) and saved weekly as `data/osm/<city>/graph.json` | ODbL | no: the sandbox cannot reach Overpass; tested with a made-up network and the saved street names (2026-11-30) |
| Distances to everyday services, per 50 m square | Worked out from the copies above | `lib/access.js`, weekly after the graph: distance along streets to the nearest and third nearest place of each kind in `CATEGORIES`, on foot and by bike, for every 50 m square inside the boundary; `data/osm/<city>/access.json`. The browser colours it with each visitor's own weights (docs/SCORING.md) | ODbL (derived) | built locally from the saved places and the first weekly street network: 20,854 squares of 50 m in 6 s, 3 MB (0.6 MB compressed); 100 m squares until 30 Nov 2026 |
| Official junction networks (Toerisme Vlaanderen) | Toerisme Vlaanderen | Cycle network: WFS `geodata.toerismevlaanderen.be/geoserver/routes/wfs` ([transportdata.be](https://transportdata.be/dataset/recreatief-fietsnetwerk), Lambert 72, weekly; the catalogue states no licence). Walking network: [Datavindplaats record](https://www.vlaanderen.be/datavindplaats/catalogus/toeristisch-recreatief-wandelnetwerk-vlaanderen), "open data, no usage restrictions", but the record is marked not public and lists no endpoint | to be confirmed | not yet: the host is not reachable from the test environment (2026-11-30). Not used; OpenStreetMap's copy of the same networks is. Worth a cross-check once the licence is confirmed |
| Public transport departures | Transitous (De Lijn buses and trams, NMBS/SNCB trains, from their GTFS and live feeds) | `api.transitous.org/api/v6/stoptimes?center=<lat,lon>&radius=400&exactRadius=true&n=40`, one request per click. Keyless. Allowed for open-source, non-commercial, light use; credit with a link to `transitous.org/sources` (the card footer) | Each feed's own licence (De Lijn listed as CC BY 4.0 on transitous.org/sources) | not yet: `api.transitous.org` is not reachable from the test environment and refuses automated page readers (robots.txt). Request and answer shape follow the MOTIS 2.11.4 OpenAPI spec; tested with sample answers in a headless browser. Check in a normal browser that the card fills and that the answer carries `Access-Control-Allow-Origin` |
| Route of one departure (tap a row in the departures card) | Transitous (MOTIS 2), same feeds as above | `api.transitous.org/api/v6/trip?tripId=<id>`, with the `tripId` of the tapped departure. One request per tap, never in advance; the answer is kept for 5 minutes per trip (`tripRoute` in `js/transit.js`), and `js/net.js` spaces requests to the host. Keyless. Same terms as the row above: open-source, non-commercial, light use; the card footer keeps the link to `transitous.org/sources`. Gives the stops in order with times, and the path as an encoded polyline (the answer states its precision; it is read as given) | Each feed's own licence (as above) | not checked live: unreachable from the test environment (`api.transitous.org` is blocked and refuses automated readers). Shape from the MOTIS `openapi.yaml` on `master` (`Itinerary`, `Leg`, `Place`, `EncodedPolyline`), checked 2026-12-10; tested with sample answers shaped like the spec (`test/fixtures/transitous-trip.json`) and in a headless browser with the network answered by those samples. Check in a normal browser that tapping a departure draws the route and that the answer carries `Access-Control-Allow-Origin`. **The moving bus is an estimate, not a vehicle feed**: the browser works out where it probably is from the stops' arrival and departure times (live where the feed has delays, else the timetable), at an even pace between stops along the drawn path (`lib/trip-position.js`), and says so on the map and in the card. While a trip is open its answer is read again every 60 seconds (skipping the 5-minute memory), for 15 minutes at most, and not while the tab is hidden; closing the panel stops it. De Lijn's own real-time vehicle positions (GTFS-RT) need a private API key, so a static site cannot use them |
| Train departures (fallback) | iRail, on NMBS/SNCB open data | `api.irail.be/v1/stations` (once) and `/v1/liveboard?id=<station>`, at most 3 requests a second | NMBS/SNCB open data via iRail | yes (liveboard for Leuven read 2026-11-29; `Access-Control-Allow-Origin: *` per the iRail docs) |
| Departures and arrivals board (popup of a train station or bus stop) | Transitous (MOTIS 2), same feeds as above; iRail for trains when Transitous has nothing | `api.transitous.org/api/v6/stoptimes?center=<lat,lon>&radius=250&exactRadius=false&mode=RAIL,HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_FAST_RAIL,REGIONAL_RAIL,SUBURBAN&n=24` for a station (radius 60, any mode, for a bus stop); arrivals add `arriveBy=true&direction=LATER`. iRail: `/v1/liveboard?id=<station>&arrdep=departure` or `arrival` (arrivals read from `arrivals.arrival`, per docs.irail.be, read 2026-12-11). One request when the popup opens and one per tab switch, spaced by `js/net.js` | Each feed's own licence (as above); NMBS/SNCB open data via iRail | yes: both tabs checked 2026-12-11 from the published site in a browser (Leuven station). Without `language` Transitous answers NMBS names in French ("Louvain"), so the visitor's language is passed. A ride that starts here has no arrival (and one that ends here no departure): such rows are left off that tab. For trains, Leuven asks iRail first (live delays, platforms; a row opens the train's details) |
| Buses and trains, moving (layer) | Transitous (MOTIS 2), same feeds as above | `api.transitous.org/api/v6/map/trips?zoom=<z>&min=<lat,lon>&max=<lat,lon>&startTime=<ISO>&endTime=<ISO>&precision=<5\|4\|3>` for the area on screen, from a minute ago to four minutes ahead. Only while the layer is on and the tab is visible; at most once a minute (the times are rounded to the minute, so a pan within the minute reuses the cached answer), and again after the map moves. MOTIS itself thins the answer by zoom (long-distance trains when far out, buses and trams when close in) | Each feed's own licence (as above); credit linked to `transitous.org/sources` in the map's attribution | yes: checked 2026-12-11 on the published site in a browser (113 vehicles moving over Leuven at once). Request and `TripSegment` shape from the MOTIS `openapi.yaml` on `master`; tests use sample answers shaped like the spec (`test/fixtures/transitous-map-trips.json`). **Positions are an estimate**, as for the single trip above: even pace in time between the segment's two stop times (live where the feed has delays), along its path (`lib/vehicles.js`). The layer's key and every vehicle's popup say so |
| Door to door ("bus to <address>" in the search box) | Transitous (MOTIS), De Lijn, NMBS/SNCB and the other feeds above; the address from OpenStreetMap Nominatim | `api.transitous.org/api/v6/plan?fromPlace=<lat,lon>&toPlace=<lat,lon>&time=&arriveBy=&transitModes=BUS,COACH (or TRAM, RAIL, TRANSIT)&directModes=WALK&numItineraries=5&pageCursor=&language=`, one request per search and per Earlier/Later. The walk to the first stop and from the last one come with their minutes, metres and path | Each feed's own licence; Nominatim: ODbL (OpenStreetMap) | yes: checked 2026-12-11 from the published site in a browser (Leuven centre to Heverlee by bus: walk, bus 42, change at the station, bus 11, walk); answer saved in `test/fixtures/transitous-plan-door.json` (two paths shortened). A walk-only way (`direct`) is shown first when MOTIS offers one |
| Moving buses: why positions are smoothed | Transitous `map/trips` | Checked 2026-12-11 over the city: 88 trips, no trip twice and no overlapping or broken segments, but 32 of 198 segments took zero minutes (times to the minute; a delay passed on in part). Taken literally a bus stood still, then hopped (up to 1.4 km in one second). `lib/vehicles.js` now spreads such stretches evenly; on the same answer the fastest second is 39 m. Two buses of one line side by side were real (a late bus caught up by the next), not duplicates | | |
| Train times: journeys between stations | iRail on NMBS/SNCB open data, then Transitous (MOTIS) | iRail `/v1/connections/?from=<id>&to=<id>&date=<ddmmyy>&time=<HHMM>&timesel=departure\|arrival&results=6` (Belgian time), stations from iRail's list (loaded once, searched in the browser). Transitous `/api/v6/plan?fromPlace=&toPlace=&time=&arriveBy=&transitModes=RAIL&numItineraries=6&language=` and `/api/v1/geocode?type=STOP` when a station is outside Belgium. One request per search, Earlier and Later | NMBS/SNCB open data via iRail; each feed's own licence (Transitous) | yes: checked 2026-12-11 from the published site in a browser (Leuven to Brussels-Central and to De Panne, with a change at Gent-Sint-Pieters). Answers saved in `test/fixtures/irail-connections.json` and `transitous-plan.json`. Transitous had no live delays for these NMBS trains (iRail had a 4-minute one), which is why Leuven asks iRail first (`TRANSIT.trains`) |
| A train's stops and carriages ("Train info") | iRail | `/v1/vehicle/?id=BE.NMBS.<kind><number>&date=<ddmmyy>` (every stop: planned times, live delays, platforms, how busy, whether it has left) and `/v1/composition/?id=<kind><number>` (each unit's seats, bike area, toilets, wheelchair area, air conditioning). The id joins the kind and number as iRail's liveboard does (`S20 6481` is `BE.NMBS.S206481`) | NMBS/SNCB open data via iRail | yes, 2026-12-11 from the published site (IC 532; saved in `irail-vehicle.json`, `irail-composition.json`). Composition is what NMBS plans; the panel says it can change on the day |
| Air quality maps, hourly: index (BelAQI), NO₂, PM2.5, black carbon | IRCEL-CELINE (RIO-IFDM model on the regions' measurements) | `geo.irceline.be/rioifdm/wms`, layers `belaqi`, `no2_hmean`, `pm25_hmean`, `bc_hmean` (each with an hourly `time` dimension, default the latest hour; `o3_hmean`, `pm10_hmean`, daily and annual means also exist). Map keys are the publisher's own `GetLegendGraphic` images. A click asks GetFeatureInfo as `application/json`: one feature whose `GRAY_INDEX` is the value (µg/m³; the BelAQI index 1 to 10) | CC BY 4.0 (github.com/irceline/open_data) | yes. GetCapabilities read 2026-12-11: the four layer names, their time dimension and `EPSG:3857`. Checked the same day from the published site (kalfasyan.github.io) in a browser: GetMap answers a PNG, GetFeatureInfo answers JSON at the city centre (BelAQI 4, NO₂ 26.4, PM2.5 3.1, black carbon 0.48), and the browser read both, so CORS is allowed. BelAQI labels per step are not shown: IRCEL marks its 2017 label table as outdated (BelAQI 2022), so the card gives the number on the 1 (excellent) to 10 (horrible) scale |
| Address search | OpenStreetMap | `nominatim.openstreetmap.org` | ODbL | yes |
| Places OpenStreetMap lacks ("Is it one of these?" in the Add a missing place form) | Overture Maps Foundation (from Meta, Microsoft, Foursquare, BrightQuery and others) | `data/overture/leuven/places.json`: Overture's monthly GeoParquet release read from `s3://overturemaps-us-west-2` (AWS Open Data, no account) by `scripts/fetch-overture.py`, cut to the Leuven box, then `scripts/overture-gaps.mjs` keeps open places inside the city limit with confidence ≥ 0.6, of a kind the form offers, that have no OpenStreetMap place of a matching name nearby. The surest (confidence ≥ 0.9 and a source besides the BrightQuery company register) are also drawn on the map as unverified pins, without opening hours; refreshed monthly by the Refresh Overture places Action | CDLA Permissive 2.0 (a few rows Apache 2.0 or CC0) | yes (release 2026-11-18.0 read 2026-11-30: 11 184 places in the box, 1 281 inside Leuven not in the OSM copies, 352 of them on the map; Steki Coffee Bar among them) |
| Buildings by height (`buildingheights`, surface layer; also the 3D view's buildings) | Overture Maps Foundation, buildings theme (contains OpenStreetMap data) | `data/buildings/leuven/`: footprints with `height` and `num_floors` where known, read from Overture's monthly GeoParquet release on `s3://overturemaps-us-west-2` (AWS Open Data, no account) by `scripts/fetch-buildings.py`, cut to the Leuven box in cells of about 1 km, refreshed monthly by the Refresh saved buildings Action. Drawn on a canvas from zoom 15, only the cells in view; no outside service is asked | ODbL 1.0 (attribution: Overture Maps Foundation, with OpenStreetMap contributors). The licence is the one `scripts/fetch-buildings.py` and `data/buildings/leuven/index.json` record; the Overture attribution page was not reachable from the build environment on 2026-12-10, so it was not re-read that day | n/a (same site). Release 2026-11-18.0 read 2026-12-09: 101 202 buildings in 194 cells, 44 154 with a measured height, 3 215 with floors only, 53 833 with neither |
| Street names (search suggestions) | OpenStreetMap | `data/osm/leuven/streets.json`, saved weekly from Overpass | ODbL | n/a (same site) |
| Home prices per municipality (saved, not live) | Statbel | be.STAT tables `ebb1c75a-…` (houses with 2 or 3 façades), `fa9b51ee-…` (4 or more façades), `cdca21fd-…` (apartments): quarterly median prices from registered sales, drilled down to the municipalities of the Leuven arrondissement and saved in `data/housing/leuven.json` by `scripts/fetch-housing.mjs`. Quarters with too few sales are blank in the source and stay blank | Statbel open data, with credit | yes (read 2026-11-28, Q2 2023 to Q2 2026) |
| Municipality outlines (saved) | Digitaal Vlaanderen | `geo.api.vlaanderen.be/VRBG2025/wfs`, `VRBG2025:RefgemG10`, NIS codes 24xxx, saved in `data/housing/leuven-areas.geojson` | MLGH | yes |
| Building age by neighbourhood (saved yearly) | FPS Finance (land register, AAPD/GAPD) and Statbel | FPS Finance "Characteristics of the cadastral parcels - Condition of the building" ([record](https://publish.geo.be/geonetwork/srv/api/records/857b351e-51ca-11eb-a86d-3448ed25ad7c)), file `StatisticalUnitWideBuildingState_<year>0101.csv` in `opendata.fin.belgium.be/download/datasets/857b351e-…_<year>0101_csv_NA_01000.zip`: per statistical sector and kind of parcel, the number of parcels built before 1850, 1850-1874, … 2021-2030 and of unknown date (column meanings from the technical specification `BuildingState_20260101_TechSpec_NL.pdf`). Homes = `TYPE_HOUSE` (parcel kinds 200, 223) + `TYPE_APART` (one parcel per apartment). Sector outlines: Statbel `sh_statbel_statistical_sectors_3812_<year>0101.geojson.zip` (Lambert 2008), simplified to 6 m. About 190 sectors lie in the area covered (Leuven, Herent, Korbeek-Lo, Linden: 188 by sub-municipality code); the script keeps those mostly inside the saved outline. `scripts/fetch-building-age.mjs` saves `data/building-age/leuven.json`; `.github/workflows/building-age.yml` runs it every September (FPS Finance updates the figures once a year, around July) | CC BY 4.0 (FPS Finance); Statbel open data licence | Read in a browser on 2026-12-01: both files download, the 2026 table has 224 sectors for the four municipalities, as many as the 2026 outlines. Neither host is reachable from the test environment: the saved file is made by the GitHub Action |

### Sewer inventory (VMM), checked 2026-12-09

Rioolinventaris Vlaanderen, edition 3 July 2025, an extract of VMM's wastewater information system
(AWIS), scale 1:10 000, whole Flemish Region. Metadata and catalogue:
[Datavindplaats record](https://www.vlaanderen.be/datavindplaats/catalogus/rioolinventaris-vlaanderen-03-07-2025).
Licence in the metadata: Modellicentie Gratis Hergebruik; credit line "Bron: VMM" (the layers' attribution
names the publisher, and the source note repeats the credit line). Suggested by a city GIS officer.

- Checked live on 2026-12-09 through WebFetch (the shell cannot reach the host): GetCapabilities (layer names,
  `queryable`, scale limits `MaxScaleDenominator` 47 247 for `Rioolpunt` and 18 899 for `Rioolstrng`, none for the
  other two; EPSG:3857 on the parent layer; GetFeatureInfo formats), and GetFeatureInfo in the request
  format `js/wms.js` builds (WMS 1.3.0, EPSG:3857, 101x101 pixels, centre pixel, 30 m box), with shorter
  parameters because long URLs are refused: one answer per layer, as above. Pipes: Vuil water, Functioneel;
  points: Inspectieput, Functioneel; plants: Zuiveringsinstallatie.
- The glossary terms `niet vervuild water`, `gepland`, `uitlaat`, `connectiepunt` and `bekken` were seen in a
  sample of the dataset's own OGC API (`geo.api.vlaanderen.be/Rioolinventaris/ogc/features/v1`), not in a
  WMS click answer.
- Scale to zoom, at Leuven's latitude: zoom 15 is about 1:10 800 and zoom 14 about 1:21 600, so pipes start at 15;
  zoom 13 is about 1:43 100 and zoom 12 about 1:86 200, so key points start at 13.
- Not checked live: CORS (no response headers could be read), and the service's legend.
- One WMS layer is queried at a time; the layer list is not combined (`Rioolpunt` and `Rioolinsta` are separate overlays).

### Public transport: what exists and why the app uses what it uses (2026-11-29)

| Option | Key? | Covers | Verdict |
|---|---|---|---|
| **De Lijn open data** (`data.delijn.be`: Kern Open Data API, GTFS static, GTFS-RT) | yes, a free subscription key per app (Azure API portal), limits per key | De Lijn buses and trams, live | Not used directly: a static site would have to publish the key. Usable later behind a small server, or saved to `data/` by a script with the key kept out of the repo |
| **NMBS/SNCB open data** (GTFS, NeTEx, live) | signed licence agreement | Belgian trains | Not used directly; reaches us through Transitous and iRail |
| **iRail** (`api.irail.be`) | no | Belgian trains, live delays and platforms | Used as Leuven's fallback provider (`irail`) |
| **Transitous** (`api.transitous.org`, MOTIS 2) | no | De Lijn, NMBS/SNCB, STIB, TEC and many countries, live where the feeds are | Used first (`transitous`): one request answers for every stop near the spot, and the same code works in other cities. Non-commercial use only |
| Mobility Database, Transitland | API key / account | Catalogues of GTFS feeds worldwide | Good for finding a city's feeds by hand, not for live times |
| OpenStreetMap stops | no | Where stops and stations are, no times | Already on the map (bus stops, stations) |

### Looked for, not available (2026-11-28)

- **Prices per statistical sector**: Statbel publishes a yearly file of sale prices per statistical sector, but
  `statbel.fgov.be` answers automated requests with a bot challenge, so it cannot be fetched by a script. A person
  can download it in a browser and save it to `data/`; the Home card would then show the sector instead of the
  municipality.
- **Rents**: no official source publishes typical rents for Leuven or its neighbourhoods. The card links to the
  Flemish rent rules page and the Huurschatter it links to.
- **Crime**: the Federal Police publish registered crime per municipality only
  (`politie.be/statistieken/nl/criminaliteit`, under maintenance on 2026-11-28). Leuven's Stadsmonitor survey has
  feelings of safety for 8 city districts on `leuven.incijfers.be`, but only through its own viewer, with no open
  download or documented API; the card links to it.

- **Parking zones, other sources** (looked for 2026-12-01): Leuven has no open data portal (`opendata.leuven.be`
  does not answer) and no parking-zone dataset on the Flemish catalogue (`vlaanderen.be/datavindplaats` has only
  car parks); the parking fee regulation (`Retributiereglement parkeren`, 28 September 2026) is a PDF. OpenStreetMap
  `parking:*` street tags were not checked (Overpass was busy). The city's own zone map is used instead (above).

- **Car sharing, live availability** (looked for 2026-11-30): OpenStreetMap's `amenity=car_sharing` is the
  source for the Shared cars layer. Cambio publishes its Belgian stations and vehicle types as open data under the
  EU ITS directive (`cwapi.cambio-carsharing.com/pub/stations/BEL` and `/pub/vehicles/BEL`, listed on
  `cambio.be/en/opendata` and the national access point `transportdata.be`), but the host is not allowed from the
  test environment, so its format, licence, CORS header and Leuven coverage are not checked yet. Other operators
  (Poppy, Getaround, Partago, Dégage) were not checked for open feeds.

### Construction year of single buildings: what exists (2026-12-01)

| Option | Per building? | Open? | Verdict |
|---|---|---|---|
| Land register (cadastre) construction year, FPS Finance | yes, per parcel | no: only for owners, notaries and some public bodies (MyMinfin, patrimonial documentation) | Not usable. Its open counterpart is the per-sector table above |
| "Percelen Vlaamse en Lokale Overheden" (Digitaal Vlaanderen, parcels with land register attributes) | yes | no: for Flemish and local governments only | Not usable |
| GRB buildings (`GRB_GBG`) | outlines | yes (MLGH) | `OPNDATUM` is the date the outline was surveyed, not built; no construction year |
| Building and address register (Gebouwenregister) | outlines and status | yes | No construction year; its dates are when the record was made (since about 2018) |
| Heritage inventory (Inventaris Onroerend Erfgoed) | yes, for about 2,000 objects in Leuven | yes (MLGH), API with CORS | Dating is a period ("eerste kwart 19de eeuw"), only for inventoried heritage. Could later enrich the monuments card |
| OpenStreetMap `start_date` | yes | yes (ODbL) | Filled for a small share of buildings only; not counted (Overpass was too busy on 2026-12-01) |
| Statbel census 2021, period of construction | per municipality (statistical sectors only in census 2011) | yes | Coarser than the land register table, which is per sector and newer |

### Building heights: what the map says (2026-12-10)

The "Buildings by height" layer and the 3D view read the same saved cells and follow one rule
(`lib/buildings.js`), so the two always agree:

1. A **measured height** (Overture `height`, from OpenStreetMap `height` or other sources) is used as it is. The
   popup says "About 14 m tall" and adds the floors when they are saved too ("About 14 m tall (4 floors)").
2. Otherwise **floors** (`num_floors`) give an estimate: 3 m a floor plus 1 m for the roof. The popup says "4 floors
   (height estimated)", and the building is coloured by the estimate.
3. Otherwise the height is **not known**: the popup says "Height not known" and the building is grey. Nothing is
   invented for the map. Only the 3D view stands such a building up, at a typical height for its kind
   (`TYPICAL_M`, for example 7 m for a house) so it does not vanish, and still colours it grey.

Colours (five steps, light and dark map): under 6 m, 6 to 12 m, 12 to 20 m, 20 to 35 m, 35 m and over; grey for not known.
In Leuven 44 % of the saved buildings have a measured height, 3 % floors only, 53 % neither (release 2026-11-18.0).
The 3D map draws heights at their real size (no exaggeration); the core sample's stack doubles them so they read on a sheet.

## Next

1. **Check the two unverified sources** (WorldCover and Overpass) in a normal browser: open the live site, turn on
   the WorldCover layer and any everyday place, and click a point. If WorldCover stays blank, the Flemish 1 m land
   cover layer already covers Leuven and WorldCover can go.
2. **More outdoors data that needs a host allowed first**: the Leuven open data portal (`data.leuven.be`, to check for
   city litter bins, sports grounds or street trees) and Toerisme Vlaanderen's official walking and cycle node networks.
3. **KMI/IRM** radar and station observations from opendata.meteo.be in place of RainViewer, and Waterinfo river
   levels and rain gauges for the Dijle and Voer.
4. **Neighbourhood statistics**: Statbel population, age and income per statistical sector, baked into
   `data/` by a small Python pipeline run in a GitHub Action (as in eu-civ), shown as a choropleth and as a
   "Neighbourhood" stratum.
5. **More rules**: RUPs (spatial implementation plans), planning permits from the Omgevingsloket, heritage inventory.
6. **Heat and climate**: Klimaatportaal Vlaanderen heat stress and 2050 projections.
7. **Mobility**: De Lijn GTFS (needs a free key), Telraam counts, Blue-bike, Cambio's station feed (see above).
8. **Then and now**: built as a preview, see "Through time" below. Before release: reuse terms of Ferraris and Popp.

The full inventory of about 60 candidate datasets is in the plan document shared in the project.

## Through time (preview, not released)

`CITY.past`, drawn by `js/past.js`: a slider from old maps to today. Off until the visitor presses its button.

| Map | Tiles (WMTS, `GoogleMapsVL`, PNG) | Terms | Checked |
|---|---|---|---|
| Ferraris, 1771-1778 | `geo.api.vlaanderen.be/HISTCART/wmts`, `ferraris` | **To settle before release.** [Record](https://metadata.vlaanderen.be/srv/api/records/2d7382ea-d25c-4fe5-9196-b7ebf2dbe352): protected by copyright, rights shared by KBR and Digitaal Vlaanderen, both logos on every georeferenced map, contact the owner for other uses | Layer name and tile grid from stored copies of GetCapabilities (Oct-Dec 2026). No tile seen |
| Popp, 1842-1879 | same service, `popp` | **To settle before release.** [Record](https://metadata.vlaanderen.be/srv/api/records/8f54a85f-4a89-4a58-8bdf-73972a91c30f): protected by copyright, credit "Bron: Digitaal Vlaanderen", contact the owner for other uses | same; whether Leuven's sheet is there is not known |
| Aerial photo, 1971, 1 m | `geo.api.vlaanderen.be/OKZ/wmts`, `okzpan71vl` | Usage rights for geographic web services; the page could not be opened | same |

`geo.api.vlaanderen.be` is not reachable from the test environment (2027-01-02), so sharpness over Leuven, blank sheets and
the deepest useful zoom (`maxNativeZoom`) are guesses until someone looks in a normal browser. Left out: Atlas der
Buurtwegen (marked as copyrighted, and some town centres are missing).

## Map key (legends)

Every overlay has a plain-English legend in `js/legend.js`, shown in the stacked "Map key" panel
while the layer is on. The classes and colours come from each publisher, checked on 2026-11-28:

- DOV and Mercator layers (soil, groundwater, zoning, noise, forests, play zones, monuments):
  `GetLegendGraphic` with `FORMAT=application/json`. For the soil map (1,300+ classes) and the
  zoning plan (380+ rules) the key lists only the classes that occur in Leuven, found with one WFS
  request each over the Leuven bounding box (soil grouped by DOV's own "generalised legend").
- Waterinfo flood maps: the ArcGIS `MapServer/legend?f=json` swatches.
- Terrain height (DHMV): the server stretches its colour ramp, so the key's colours were sampled
  from its own rendering at points whose height was read with `GetFeatureInfo`.
- Land cover 1 m (BBK) and buildings (GRB): `GetLegendGraphic` (PNG and JSON).
- Buildings by height: our own five classes (see "Building heights" above), drawn by `js/buildings-key.js`, in the interface language.
- VMM sewer inventory: no key. `GetLegendGraphic` refuses `FORMAT=application/json` (`InvalidFormat`), the capabilities'
  PNG legend and the ArcGIS legend could not be read from the test environment (2026-12-09), and `GetStyles`
  has no colours. The map key therefore shows only the layer's explanation, as `js/legend.js` does for a layer
  without a key. Add the real swatches once the PNG legends can be read.
- ESA WorldCover: the official class colours from the product documentation.
- RainViewer radar: an approximation of RainViewer's "Universal Blue" scheme (scheme 2), since
  their colour table could not be fetched from the build environment.

Layers the publisher draws only when zoomed in (flood maps and buildings, from zoom 15) show a
"zoom in" note with a button in their legend, and a short notice when switched on from further out.

## DOV layers added 2026-12-17

Five more layers from the DOV service (`https://www.dov.vlaanderen.be/geoserver/wms`), all under the MLGH
(each dataset's metadata record in the DOV GeoNetwork says "Modellicentie voor gratis hergebruik"). Checked live
on 2026-12-17: the exact name in GetCapabilities, `EPSG:3857` listed, a GetMap tile drawn, GetFeatureInfo as
`application/json` at the city centre (50.8798 N, 4.7005 E) using the radius each layer uses, and `Access-Control-Allow-Origin: *` on the answer.
DOV sends that header only when the request carries an `Origin`, as browsers always do; `check-city --live` now
sends one too (`Origin: https://citycore.dev`) and reports "CORS ok" for all DOV layers.

| id | group | Endpoint and layer | Fields | Answer at the centre | Metadata (licence) |
|---|---|---|---|---|---|
| `shrinkswell` | underground | DOV, `plastische_gronden:krimp_zwel` | `Categorie_gevoeligheid` (1 to 5; 0 not classified, -9999 outside the map) | 3 (moderate) | [12e8bedc](https://www.dov.vlaanderen.be/geonetwork#/metadata/12e8bedc-821d-44b2-8dab-0baf59791e6e) (Departement Omgeving, 2024) |
| `raininfil` | water | DOV, `klimaat:klimaat_doorgrondkaart` | `type`, `score` (5 to 30) | Witte gronden, score 18 | [f93d5b98](https://www.dov.vlaanderen.be/geonetwork#/metadata/f93d5b98-532c-440a-b783-d27d166a9a5a) (Departement Omgeving, Joris et al. 2025) |
| `ghg` | water | DOV, `gxg:ghg_mmv_main` | `GHG-waarde_m-mv` (m below ground) | 2.3 m | [d091f3de](https://www.dov.vlaanderen.be/geonetwork#/metadata/d091f3de-0b4f-4113-863d-d2722c9b6e21) (VMM, 2025) |
| `glg` | water | DOV, `gxg:glg_mmv_main` | `GLG-waarde_m-mv` (m below ground) | 4.2 m | same record as `ghg` |
| `heatcond` | underground | DOV, `geothermie:geothermie_lambda` | `Lambda_W_per_mK` | 2.02 W/m·K | [a263e7b4](https://www.dov.vlaanderen.be/geonetwork#/metadata/a263e7b4-5790-490b-9753-f4093145f2f3) (asks to cite Robeyn and Hoes, 2011; done in the legend) |

**Scale limits.** `krimp_zwel` has `MinScaleDenominator` 9999 and `klimaat_doorgrondkaart` 4999 in GetCapabilities:
the service draws and answers them only when zoomed out that far. A 30 m click box (the default) gets an empty
answer, so both ask with `radius: 150` (about 1:10 600; the answer is still for the clicked point). On the map,
`maxNativeZoom` (15 and 16) enlarges the last tiles drawn: a GetMap tile at zoom 15 is fully drawn, at zoom 16 empty.

**Outside the maps.** `gxg` answers an empty value outside Flanders (checked in Brussels); the card says
"Nothing mapped at this spot" (`js/card-format.js`) instead of 0 m. `krimp_zwel` answers -9999 there, shown as
"Not mapped here". The legends' colours are the service's own (GetLegendGraphic as JSON).

**Looked at, not added:** `grondverschuivingen:grndversch_gevoeligh` (landslide sensitivity: nothing drawn around the
four Flemish cities), `gw_bescherming:beschermingszones` (drinking-water protection zones: only on Leuven's edge),
`ovam:antropogene_radonrisicozones` (a handful of polluted sites across Flanders; not checked inside each city), `quartair:quartair_200k` (works, same scale
limit as above; left for a later round), `pfas:no_regret_huidig` (works; PFAS zones are a sensitive, changing topic and
are run by another agency, so left for the keeper to decide), `dsm:*_2026_*` (new soil models, work; left for later).
