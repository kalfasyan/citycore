# 🎯 How the cityScore works

The **cityScore** (0 to 100, with a word: excellent, very good, good, fair, limited) says how well a spot suits **you**: how close the everyday places you care about are,
along real streets and paths, at the speed you travel. This page explains every number, so you can
check it or argue with it.

## What is measured

For each spot, and for every 50 m square of the city, CityCore finds the distance **along streets
and paths** to the nearest place of each kind below and, for kinds where choice matters (cafés,
shops, doctors), also to the 3rd and the 10th nearest. The kinds, with their starting weight and the time at which a
place earns half its points:

| Kind | From (OpenStreetMap) | Importance (0 to 6) | Half the points at | Choice counts |
|---|---|---|---|---|
| 🛒 Supermarkets | `shop=supermarket` | 5 | 8 min | yes |
| 🩺 Doctors, pharmacies and hospitals | pharmacies, hospitals, doctors and clinics, dentists | 5 | 12 min | yes |
| 🚆 Train station | railway stations | 6 (essential) | 15 min | no |
| 🚌 Bus stops | bus stops | 3 | 5 min | no |
| 🚙 Shared cars | car-sharing spots (`amenity=car_sharing`) | 2 | 8 min | no |
| 🌳 Parks and playgrounds | parks, playgrounds | 4 | 6 min | no |
| 🍽️ Restaurants and cafés | restaurants, takeaways, cafés, bars | 3 | 10 min | yes |
| ⚽ Sports and fitness | sports halls, pools, pitches (not private), gyms, outdoor fitness | 3 | 15 min | yes |
| 🏫 Schools and childcare | schools, kindergartens, childcare | 2 | 12 min | yes |
| 🥖 Bakeries, butchers and other food shops | bakeries, butchers, fishmongers, greengrocers, delis | 2 | 10 min | yes |
| 🏛️ Library, post, bank and public services | libraries, post offices and parcel lockers, town hall, community centres, banks | 2 | 15 min | no |
| 🐶 Vets | vets | 1 | 15 min | no |
| 🐕 Dog parks | fenced dog areas (`leisure=dog_park`) | 0 (off; pick it if you have a dog) | 10 min | no |

The list lives in `CATEGORIES` in [`js/config.js`](../js/config.js). Everyone can change the
importance (0 to 6), the half-score time and whether choice counts, under **What matters to me**.
There you first **pick what counts for you** (a dog park only if you have a dog, schools only if
you have children), then rate how much each picked kind matters.

Police and fire stations are on the map (Everyday places) but not in the score: they come to you,
so how far away they are says little about daily life.

## The formula

For each kind *c*, with *t* the minutes to get there and *h* the half-score time:

```
share_c = 1 / (1 + (t / h)^k)        k = 3 by default ("normal"); 2 is gentler, 5 sharper
score   = 100 × Σ W_c × share_c / Σ W_c
W_c     = 2^(level_c − 1), and 0 for level 0
```

* A place next door gives a share of 1, a place at the half-score time 0.5, and one at twice that
  time about 0.11 (with k = 3). The curve is smooth, so a minute more never makes a sudden jump.
* The score is a weighted average, so it is always between 0 and 100, whatever weights you choose.
* **Choice.** Where having many within reach matters, the share is
  `½ share(nearest) + ¼ share(3rd nearest) + ¼ share(10th nearest)`. One café 2 minutes away earns
  half the points; ten cafés within 6 minutes earn over 90 %. The card says how many there are
  within the half-score time ("14 within 10 min"). Where one is all you need (a train station, a
  bus stop, a park, a shared car, the vet, a dog park, public services) only the nearest counts.
* Importance has seven levels, and **each counts twice the one below**: not for me 0, a little 1,
  somewhat 2, matters 4, important 8, very important 16, **essential 32**. So one thing you cannot
  do without outweighs several nice-to-haves together, and is not drowned out by them.
* **Train stations** are a kind of their own, apart from bus stops. A station opens up the rest of
  the country: work in other cities, the airport. So it is the one kind marked essential by default, and its
  half-score time is 15 minutes rather than 5, because people go further for a train than for a
  bus. The "Commuter" preset puts it first and assumes the bike, the usual way to the station.
  Metro, premetro and light rail stations (OpenStreetMap `station=subway` or `station=light_rail`) are
  not train stations: they are their own place kind and do not count here. Funicular stops
  (`station=funicular`) do not count either.
* Grades: 80 and up excellent, 65 very good, 50 good, 35 fair, below that limited.
* Minutes come from the distance along streets and the speed of the travel mode chosen under
  Nearby: walking 4.8 km/h, slower walking 3.2, wheelchair 3.6, bike 15. Walking modes use the
  footpaths and streets people may walk on; the bike uses what cyclists may ride, in the right
  direction on one-way streets. A car trip depends on parking, so "car" and "just distance" are
  scored on foot, and the card says so.
* Distance always counts in proportion: every place, including the 3rd and 10th nearest where
  choice counts, earns points by its own travel time on the same smooth curve. Each row of the card
  draws that curve with a dot where the place sits, and the share it earns (`87%`).
* The card shows, for each kind, the points it adds (`+22`), so the parts add up to the total,
  and names the strong points (kinds close enough for 60 % or more of their points) and what holds
  the score back (important kinds, weight 3 or more, under 35 %).

## Missing data is not a bad score

* **Nothing within reach** (5 km on foot, 15 km by bike): the share is 0. That is a real absence.
* **No data for this city**: when a city has fewer than three places of a kind in OpenStreetMap, or
  the data did not load, that kind is **left out**, not scored 0. Train stations are the exception: a
  city may really have one station or none, so any count is taken as real. Only stations inside the
  city's area are known, so a spot near a station just across the city limit is scored too low. Its row says "not counted" and
  the card says how much of your weight could be measured ("7 of 9 things you care about could be
  measured, 77% of your weight"). Below 75 % it adds a warning.
* A weight of 0 leaves a kind out on purpose.

## Where the numbers come from

* **Streets and paths**: OpenStreetMap ways with a `highway` tag that people may walk or cycle on,
  saved about every two weeks as `data/osm/<city>/graph.json` by
  [`scripts/fetch-osm.mjs`](../scripts/fetch-osm.mjs). Only crossings and dead ends are kept as
  junctions; the shape in between is kept for drawing. Code: [`lib/graph.js`](../lib/graph.js).
* **Places**: the same saved OpenStreetMap copies as the map's place and business layers.
* **The score map**: also weekly, [`lib/access.js`](../lib/access.js) works out for each 100 m
  square inside the city the distance along streets to the nearest and third nearest place of
  every kind, on foot and by bike (`data/osm/<city>/access.json`). Your browser turns those
  distances into colours with **your** weights, so changing a slider repaints the map at once and
  nothing about you is sent anywhere. Squares more than 250 m from any street or path are blank.
  The file is saved in pieces so a large city stays light: `access.json` holds an overview (one
  square in every 4 x 4, so 200 m blocks), drawn when the map is zoomed out, and `access/<r>_<c>.json`
  the full 50 m detail in tiles of about 3 km, read only for what the map shows from zoom 14 in.
  The overview itself is `access/over.json`; `access.json` holds only the settings (about 1 kB).
  Brussels: 0.6 MB for the overview, about 0.1 MB a tile (compressed), instead of 6.5 MB at once.
* **One spot**: when you pick a spot, the card first reads the score map's tile for that spot
  (about 100 kB) and shows the score and the distances along streets from its 50 m square, at once.
  "📍 Nearest places and the way there" then loads the street network (several MB in a large city),
  works out the distances from the exact spot, names the places and draws the way. The score can
  move a point or two between the two. Where the grid has no tiles yet, or the spot is far from any
  street, the card goes straight to the street network. While the card is on its way, the street
  network (also used by the walking-time area and loops) waits up to 4 seconds, so it does not
  slow the card down.
* When a city has no saved street network yet, the card uses straight-line distances and says so.

## What the score does not know

It does not know opening hours, prices, quality, hills, traffic danger, or whether a school has
room. Street data is as good as OpenStreetMap is in that area; a missing footpath makes a place
look further than it is ("detour" marks a trip much longer than the straight line, which is often
a railway or river, but can be a gap in the map). Treat it as a quick, honest comparison of
places, not a verdict.

## Your choices stay with you

Weights and settings are kept in your browser (`localStorage`) and in the page link (`#w=…`, one
digit per kind), so you can share your priorities by sharing the link. The Share button on the card sends the score,
its grade, the minutes to the kinds that matter most to you and that link. See
[PRIVACY.md](PRIVACY.md).
