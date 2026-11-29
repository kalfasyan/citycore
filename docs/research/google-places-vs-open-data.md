# Cafés and restaurants: Google Places API vs open data

Research note, 29 November 2026. Findings only: nothing in the app changes with this file.
Question: can CityCore fetch nearby cafés, restaurants and similar places from Google Maps once
(or rarely), store them, and serve them to users without calling Google again? And if not, what
is the cheapest reliable alternative? Follows on from [opening-hours-sources.md](opening-hours-sources.md).

## How each claim was checked

All provider pages below were read on 2026-11-29 (**DOC**). No Google endpoint was called: it needs a
billing-enabled key, which this repo does not have and must not have (AGENTS.md rule 2). Counts for
Leuven come from the repo's own weekly OSM copies in `data/osm/leuven/` (fetched 2026-11-29 11:33 UTC).
Where a page was long, the fetch read part of it word for word and summarised the rest; claims that
rest only on such a summary are marked *(summary)*.

## Short answer

- **Technically**, yes: Nearby Search returns names, coordinates, addresses, ratings and hours as
  JSON, and nothing stops you writing it to a database.
- **Under Google's terms**, no. You may keep **Place IDs indefinitely** and **latitude/longitude for
  up to 30 days**. Names, addresses, ratings, opening hours and reviews may not be stored, and Places
  content may not be shown on a non-Google map. CityCore's map is Leaflet with non-Google tiles, so
  even live Google results could not be shown on it.
- **Recommendation:** stay on OpenStreetMap (already wired, free, storable under ODbL), add
  Overture Maps Places and Foursquare OS Places as open "gap finders" for places OSM lacks (such as
  Steki Coffee Bar), and fix gaps upstream in OSM. Recurring API cost: **$0**.

## 1. Which Google APIs return cafés and restaurants

All are part of **Places API (New)** ([Nearby Search](https://developers.google.com/maps/documentation/places/web-service/nearby-search),
[Text Search](https://developers.google.com/maps/documentation/places/web-service/text-search)).

| API | What it does | Limits that matter here |
|---|---|---|
| Nearby Search (New) | Places of given types (`cafe`, `restaurant`, `bar`, …, up to 50 types) inside a circle | `maxResultCount` 1 to 20, default 20; **no pagination**; radius ≤ 50 000 m. A whole city needs many small tiles. |
| Text Search (New) | Free-text query ("coffee in Leuven") with location bias | 20 per page, `nextPageToken` for more, **at most 60 results in total** |
| Place Details (New) | All fields for one Place ID | One call per place |
| Place Photos | Photo bytes for a photo reference | One call per photo |

**Billing is by field mask.** "When you specify a field mask, the request is billed at the highest SKU
applicable to the requested fields" ([SKU details](https://developers.google.com/maps/billing-and-pricing/sku-details/places)).
For Nearby Search *(field lists partly summary)*:

| Tier | Fields that trigger it (examples) |
|---|---|
| Pro | `displayName`, `location`, `formattedAddress`, `types`, `primaryType`, `photos` |
| Enterprise | `rating`, `userRatingCount`, `regularOpeningHours`, `currentOpeningHours`, `websiteUri`, `priceLevel`, `nationalPhoneNumber` |
| Enterprise + Atmosphere | `reviews`, `editorialSummary`, `reviewSummary`, `serves*`, parking options |

So asking for opening hours or a rating makes every Nearby Search request an Enterprise request.

## 2. Pricing and free usage

Source: [global pricing list](https://developers.google.com/maps/billing-and-pricing/pricing) and
[pricing overview](https://developers.google.com/maps/billing-and-pricing/overview) (last updated
2026-11-11). USD per 1 000 billable events.

| SKU (Places API New) | Free per month | 1 to 100 000 | 100 001 to 500 000 |
|---|---|---|---|
| Nearby Search Pro | 5 000 | $32.00 | $25.60 |
| Nearby Search Enterprise | 1 000 | $35.00 | $28.00 |
| Nearby Search Enterprise + Atmosphere | 1 000 | $40.00 | $32.00 |
| Text Search Essentials (IDs only) | unlimited | — | — |
| Text Search Pro | 5 000 | $32.00 | $25.60 |
| Text Search Enterprise | 1 000 | $35.00 | $28.00 |
| Place Details Essentials (IDs only) | unlimited | — | — |
| Place Details Essentials | 10 000 | $5.00 | $4.00 |
| Place Details Pro | 5 000 | $17.00 | $13.60 |
| Place Details Enterprise | 1 000 | $20.00 | $16.00 |
| Place Details Enterprise + Atmosphere | 1 000 | $25.00 | $20.00 |
| Place Details Photos | 1 000 | $7.00 | $5.60 |

The paid column applies to calls *after* the free cap; the price bands are as Google labels them.

- **Free caps replaced the $200 credit.** The overview: "As of March 1, 2025 … Free usage caps replace
  monthly $200 credit." Caps are per SKU and reset on the first of each month (midnight Pacific).
  Usage of all projects on one billing account is added together. *Caveat:* the
  [get started](https://developers.google.com/maps/get-started) page still mentions "a $200 monthly
  credit … for eligible accounts" and the old usage page says "until February 28, 2025". The pages
  contradict each other; plan on the free caps only, and check the console before relying on any credit.
- **A billing account is required, even to stay within the free caps:** "you must create a
  billing-enabled Cloud project" ([get started](https://developers.google.com/maps/get-started)).
- **Subscription plans** (overview): Starter $100/month (50 000 calls, maps and geocoding only),
  Essentials $275/month (100 000 calls), Pro $1 200/month (250 000 calls, includes Nearby/Text Search
  Pro and Place Details Pro). **No Enterprise SKU is in any plan**, so opening hours and ratings are
  always pay-as-you-go.

## 3. Caching and storage: technically possible vs permitted

Sources: [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms)
(last modified 15 October 2026, date from page header *(summary)*), [Maps Platform Terms of
Service](https://cloud.google.com/maps-platform/terms) §3.2.3, and the
[Places policies page](https://developers.google.com/maps/documentation/places/web-service/policies)
(last updated 2026-11-09).

| Data | Technically storable | Permitted by Google | Rule |
|---|---|---|---|
| Place ID | yes | **Yes, indefinitely** | "The place ID … is exempt from the caching restrictions … You can therefore store place ID values indefinitely." (policies) |
| Latitude / longitude | yes | **Up to 30 days**, then delete | "Customer may temporarily cache latitude and longitude values from the Places API for up to 30 consecutive calendar days" (Service Terms §14.3) |
| Name, address | yes | **No** | ToS §3.2.3(a) names "copy and save business names, addresses, or user reviews" as prohibited scraping |
| Rating, opening hours, phone, website, price level | yes | **No** | ToS §3.2.3(b): "Customer will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms." Nothing permits these. |
| Reviews, photos | yes | **No** | as above; when shown live, author credit and a link back are required |
| Derived data (e.g. café density per district from Google coordinates) | yes | **No** | §3.2.3(c) "No creating content", example: using Places lat/lng "as an input for point-in-polygon analysis" |

Display rules that apply even without storage:

- **No non-Google map.** "Customer must not use Google Maps Content from the Places API in conjunction
  with a non-Google map" (§14.2); ToS §3.2.3(e) example: "display or use Places content on a
  non-Google Map". Showing Places results in a list with no map is allowed (§14.1).
- **Attribution.** Without a Google map, show the Google Maps logo (or the text "Google Maps" where
  space is short), and credit authors of photos and reviews.

## 4. Fetch once and reuse: is it possible?

**Technically:** yes, with caveats. Nearby Search caps at 20 results and has no pagination, so a city
must be swept with a grid of small circles, splitting any circle that returns 20. Leuven's OSM copy has
**601 food and drink places** (209 drink: 80 cafés, 88 pubs, 26 bars, 13 ice cream; 392 food: 273
restaurants, 113 fast food). Google likely lists more. A sweep for Leuven is an estimated **150 to 400
Nearby Search calls** (estimate, not measured).

**Legally:** only a "fetch IDs once, fetch details live" pattern is allowed:

1. Sweep the city once, keep **only Place IDs** (Text Search Essentials IDs-only is free and unlimited,
   but capped at 60 results per query, so it needs many narrow queries).
2. Coordinates may be kept for 30 days, so refresh them monthly or not at all.
3. Every time a user sees a name, address, hours or rating, fetch it from Google at that moment, and
   show it on a Google map or with no map.

That is the opposite of the goal: cost grows with users, not with how often the data changes.

### Cost examples (pay-as-you-go, after free caps, list prices above)

**A. One-off sweep for storage (not permitted beyond IDs; shown for the cost only).**

| Scope | Calls | Pro fields (name, location, address) | Enterprise fields (+hours, rating) |
|---|---|---|---|
| Leuven, monthly | ~400 | $0 (within 5 000 free) | $0 (within 1 000 free) |
| 10 cities, monthly | ~4 000 | $0 | 3 000 × $35/1 000 = **$105/month** |
| 50 cities, monthly | ~20 000 | 15 000 × $32/1 000 = **$480/month** | 19 000 × $35/1 000 = **$665/month** |

Cheap, but you may not keep the result, so this is not an option.

**B. The permitted pattern: live Nearby Search per user map view** (Enterprise, to get hours and rating).

| Users | Map views per month | Cost per month |
|---|---|---|
| 100 users × 10 views | 1 000 | $0 |
| 1 000 users × 20 views | 20 000 | 19 000 × $35/1 000 = **$665** |
| 10 000 users × 20 views | 200 000 | 99 000 × $35/1 000 + 100 000 × $28/1 000 = **$6 265** |

Using Pro fields only (no hours, no rating) at 20 000 views: 15 000 × $32/1 000 = **$480/month**.
Adding a Place Details Enterprise call when a user opens a café card (say 3 per view at 200 000
views = 600 000 calls) adds roughly **$10 000/month**. And all of it must be shown on a Google map,
which means also paying for Google map loads and replacing CityCore's map.

## 5. Alternatives

| Provider | Cafés / restaurants | Hours | Ratings | Store and reuse? | Cost | Fit for CityCore |
|---|---|---|---|---|---|---|
| **OpenStreetMap via Overpass** (already used) | Leuven: 601 food and drink places | 301 of 601 (50 %) have `opening_hours` | no | **Yes**, ODbL: attribute "© OpenStreetMap contributors", share-alike for derived databases | Free | Already the backbone |
| **Overture Maps Places** ([guide](https://docs.overturemaps.org/guides/places/)) | ~88 M places worldwide, mostly from Meta, plus Microsoft, Foursquare, AllThePlaces | not mentioned in the guide | no; has a `confidence` score | **Yes**, CDLA Permissive 2.0 / Apache 2.0 (per source), no share-alike | Free, monthly GeoParquet release | Good gap finder; Overture warns of "duplicates, a high junk rate, and low property completeness" |
| **Foursquare OS Places** ([docs](https://docs.foursquare.com/data-products/docs/access-fsq-os-places)) | ~110 M places (Nov 2026), with `date_refreshed`, `date_closed` | no | no | **Yes**, Apache 2.0 | Free; needs a free Places Portal token, also on Hugging Face | Good gap finder; `date_closed` helps catch closures |
| **All the Places** (see the earlier note) | chains only (brand store locators) | yes, OSM syntax | no | Yes, CC0 | Free | Fills chain hours |
| Foursquare Places API ([pricing](https://foursquare.com/pricing/)) | yes | Premium fields | Premium | storage terms not on the pricing page | Pro $15/1 000 after a free tier (page says both "up to 10 000 free" and "0 to 500 free") | Needs a key |
| Mapbox Search Box `/category` ([pricing](https://www.mapbox.com/pricing)) | yes | no | no | not established for Search Box; Mapbox sells "Permanent Geocoding" separately at $5/1 000 for storable results, own use only | 25 000 free, then $1.70/1 000 | Needs a key; storage unclear |

**Overpass usage policy** ([wiki](https://wiki.openstreetmap.org/wiki/Overpass_API)) on the main
instance: under 10 000 queries and 1 GB per day, "if you set something up that uses the Overpass API
regularly, then divide those numbers by 100", the total counts all your users' requests, and
"commercial use should use self-hosted or paid Overpass servers." CityCore's weekly GitHub Action
fetching a few layers per city is well inside this; browsers must never query Overpass directly.
**Nominatim** (geocoding) allows at most 1 request per second, no bulk or systematic queries, and
"results must be cached on your side" ([policy](https://operations.osmfoundation.org/policies/nominatim/)).

## 6. Recommended architecture

```
weekly GitHub Action (already exists)
  ├─ Overpass: amenity=cafe|restaurant|bar|pub|fast_food|ice_cream per city  ──► data/osm/<city>/biz_*.json
  ├─ (new, optional) Overture Places + Foursquare OS Places, clipped to the city bbox
  │      └─ match against OSM by name + distance (~50 m)
  │           └─ unmatched, high-confidence, not closed ──► data/reports/<city>/missing-in-osm.json
  └─ static files served from the repo / CDN ──► every user, zero API calls
```

1. **OSM stays the source shown on the map.** It is free, storable indefinitely, has hours for half of
   Leuven's food and drink places, and its weekly snapshot model already matches "fetch rarely,
   reuse".
2. **Use Overture and Foursquare OS Places as a checklist, not as map data.** A monthly job lists
   places they have and OSM lacks (Steki Coffee Bar is the known case). Someone checks and adds them to
   OSM with proper sources (survey, the business's own site), never copied from Google. The fix then
   flows back into the next weekly snapshot, and every other OSM user benefits.
   Mixing Overture data into the published OSM layer would make that layer a derived database under
   ODbL; keep the gap report separate, or publish the merged file under ODbL with both attributions.
3. **Freshness:** weekly for OSM (as now), monthly for the gap report. Show `check_date:opening_hours`
   where present.
4. **Google, if ever wanted, only as a link out.** A "View on Google Maps" link built from the name
   and coordinates costs nothing and calls no API. Storing Google Place IDs is allowed but useless
   without paying for live details on a Google map.

### What I would choose

**OpenStreetMap snapshots, plus Overture Maps and Foursquare OS Places as free gap finders, with gaps
fixed in OSM itself.** Recurring API cost is $0 at any number of users and cities, everything can be
stored and served statically, and it keeps AGENTS.md rules 2 and 4. Google Places only makes sense
for an app willing to show a Google map, fetch details live for every user, and pay roughly $500 to
$700 a month per 20 000 map views; it cannot serve the "fetch once, store, reuse" goal under its
current terms.

## Sources (all read 2026-11-29)

- Google: [pricing list](https://developers.google.com/maps/billing-and-pricing/pricing),
  [pricing overview](https://developers.google.com/maps/billing-and-pricing/overview),
  [Places SKU details](https://developers.google.com/maps/billing-and-pricing/sku-details/places),
  [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies),
  [Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms),
  [Terms of Service](https://cloud.google.com/maps-platform/terms),
  [Nearby Search (New)](https://developers.google.com/maps/documentation/places/web-service/nearby-search),
  [Text Search (New)](https://developers.google.com/maps/documentation/places/web-service/text-search),
  [Get started](https://developers.google.com/maps/get-started)
- OpenStreetMap: [copyright and licence](https://www.openstreetmap.org/copyright),
  [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API),
  [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
- [Overture Maps Places guide](https://docs.overturemaps.org/guides/places/)
- Foursquare: [OS Places access](https://docs.foursquare.com/data-products/docs/access-fsq-os-places),
  [OS Places schema](https://docs.foursquare.com/data-products/docs/places-os-data-schema),
  [pricing](https://foursquare.com/pricing/)
- Mapbox: [Search Box API](https://docs.mapbox.com/api/search/search-box/), [pricing](https://www.mapbox.com/pricing)

Not verified: whether Overture's schema carries opening hours (guide silent), Mapbox storage terms for
Search Box results, and the true number of Google calls needed to sweep Leuven (no key to test).
