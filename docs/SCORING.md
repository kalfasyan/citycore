# 🎯 How the personal score works

CityCore can say how well a spot suits **you**: how close the everyday places you care about are,
along real streets and paths, at the speed you travel. This page explains every number, so you can
check it or argue with it.

## What is measured

For each spot, and for every 100 m square of the city, CityCore finds the distance **along streets
and paths** to the nearest place of each kind below, and to the third nearest (for kinds where
choice matters, such as restaurants). The kinds, with their starting weight and the time at which a
place earns half its points:

| Kind | From (OpenStreetMap) | Weight | Half the points at | Counts |
|---|---|---|---|---|
| 🛒 Supermarkets | `shop=supermarket` | 5 | 8 min | closest |
| 🩺 Doctors, pharmacies and hospitals | pharmacies, hospitals, doctors and clinics, dentists | 5 | 12 min | closest |
| 🚌 Bus stops and stations | bus stops, railway stations | 4 | 5 min | closest |
| 🌳 Parks and playgrounds | parks, playgrounds | 4 | 6 min | closest |
| 🍽️ Restaurants and cafés | restaurants, takeaways, cafés, bars | 3 | 10 min | third closest |
| ⚽ Sports and fitness | sports halls, pools, pitches (not private), gyms, outdoor fitness | 3 | 15 min | closest |
| 🏫 Schools and childcare | schools, kindergartens, childcare | 2 | 12 min | closest |
| 🥖 Bakeries, butchers and other food shops | bakeries, butchers, fishmongers, greengrocers, delis | 2 | 10 min | third closest |
| 🏛️ Library, post, bank and public services | libraries, post offices and parcel lockers, town hall, community centres, banks | 2 | 15 min | closest |

The list lives in `CATEGORIES` in [`js/config.js`](../js/config.js). Everyone can change the
weights (0 to 5), the half-score time and "closest / third closest" under **What matters to me**.

## The formula

For each kind *c*, with *t* the minutes to get there and *h* the half-score time:

```
share_c = 1 / (1 + (t / h)^k)        k = 3 by default ("normal"); 2 is gentler, 5 sharper
score   = 100 × Σ weight_c × share_c / Σ weight_c
```

* A place next door gives a share of 1, a place at the half-score time 0.5, and one at twice that
  time about 0.11 (with k = 3). The curve is smooth, so a minute more never makes a sudden jump.
* The score is a weighted average, so it is always between 0 and 100, whatever weights you choose.
* Minutes come from the distance along streets and the speed of the travel mode chosen under
  Nearby: walking 4.8 km/h, slower walking 3.2, wheelchair 3.6, bike 15. Walking modes use the
  footpaths and streets people may walk on; the bike uses what cyclists may ride, in the right
  direction on one-way streets. A car trip depends on parking, so "car" and "just distance" are
  scored on foot, and the card says so.
* The card shows, for each kind, the points it adds (`+22`), so the parts add up to the total.

## Missing data is not a bad score

* **Nothing within reach** (5 km on foot, 15 km by bike): the share is 0. That is a real absence.
* **No data for this city**: when a city has fewer than three places of a kind in OpenStreetMap, or
  the data did not load, that kind is **left out**, not scored 0. Its row says "not counted" and
  the card says how much of your weight could be measured ("7 of 9 things you care about could be
  measured, 77% of your weight"). Below 75 % it adds a warning.
* A weight of 0 leaves a kind out on purpose.

## Where the numbers come from

* **Streets and paths**: OpenStreetMap ways with a `highway` tag that people may walk or cycle on,
  saved every week as `data/osm/<city>/graph.json` by
  [`scripts/fetch-osm.mjs`](../scripts/fetch-osm.mjs). Only crossings and dead ends are kept as
  junctions; the shape in between is kept for drawing. Code: [`lib/graph.js`](../lib/graph.js).
* **Places**: the same weekly OpenStreetMap copies as the map's place and business layers.
* **The score map**: also weekly, [`lib/access.js`](../lib/access.js) works out for each 100 m
  square inside the city the distance along streets to the nearest and third nearest place of
  every kind, on foot and by bike (`data/osm/<city>/access.json`). Your browser turns those
  distances into colours with **your** weights, so changing a slider repaints the map at once and
  nothing about you is sent anywhere. Squares more than 250 m from any street or path are blank.
* **One spot**: when you pick a spot, your browser loads the street network and works out the
  distances itself, from the exact spot rather than the middle of its square. So the card and
  the map can differ by a few points.
* When a city has no saved street network yet, the card uses straight-line distances and says so.

## What the score does not know

It does not know opening hours, prices, quality, hills, traffic danger, or whether a school has
room. Street data is as good as OpenStreetMap is in that area; a missing footpath makes a place
look further than it is ("detour" marks a trip much longer than the straight line, which is often
a railway or river, but can be a gap in the map). Treat it as a quick, honest comparison of
places, not a verdict.

## Your choices stay with you

Weights and settings are kept in your browser (`localStorage`) and in the page link (`#w=…`, one
digit per kind), so you can share your priorities by sharing the link. See
[PRIVACY.md](PRIVACY.md).
