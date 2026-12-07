# 🧭 My routes: plan walks, hikes and bike rides

Plan a route on the map, see how long it takes and how much it climbs, keep it with your notes, and
take it with you as GPX. Everything stays in your own browser: there is no account and no server
copy.

Or just pick A and B and compare the routes it suggests: fastest, flattest, quietest.

[**▶ Plan a route on the Leuven map**](https://kalfasyan.github.io/citycore/?plan) · [**▶ From A to B**](https://kalfasyan.github.io/citycore/?ab)

<table><tr>
<td valign="top"><img src="screenshots/route-panel.jpg" alt="The route panel for a 13.3 km bike loop: distance, time, climb, pace, the Show the climb button, notes, actions, and where each part comes from" width="330"></td>
<td valign="top"><img src="screenshots/route-planner-bar.jpg" alt="The planning bar: walk, hike or bike, along paths, avoid hills, heights, undo, redo, more, cancel and save, with the distance and time so far" width="480"><br><br>
<img src="screenshots/route-save-form.jpg" alt="Saving a route: name, activity, colour and notes" width="300"></td>
</tr></table>

## Plan a route

1. Open **Layers → My routes → Plan a route** (or the button on the welcome card, or a link ending in `?plan`).
2. Pick **🚶 Walk, 🥾 Hike or 🚲 Bike**.
3. **Tap the map** where you start, then at each place you want to pass. Each leg follows streets and
   paths for that activity. Turn **Along paths** off for a straight line (across a square, say).
4. Change it as you go:
   - **drag** a point to move it, **tap** it to remove it, tap a **+** to add one in between
   - **⋯ More**: back to the start (a loop), out and back the same way, reverse direction, start over
   - **Undo / Redo**, also Ctrl+Z and Ctrl+Shift+Z
5. **Save route**: give it a name, an activity, a colour and notes (a café on the way, where to park).
   Esc cancels; if you changed something, it asks first.

The bar shows the distance and the time so far. Switch on **⛰️ Heights** to see the climb too, and a
time that counts it (this sends the route's line out, see [Privacy](#privacy)).

On a bike, **🌾 Avoid hills** keeps to flatter streets where there is a choice, even if that is a
bit longer. A **hike** may take footpaths and mountain trails up to grade T3 ("demanding mountain
hiking" on the SAC scale); a **walk** keeps to easy ways.

## From A to B: let it suggest routes

Not sure which way to go? Open **Layers → My routes → From A to B** (or a link ending in `?ab`):

1. Set **A** and **B**: tap the map (the 🎯 button picks which one the next tap sets), type a place
   and press Enter, or drag the A and B markers.
2. Pick **walk, hike or bike**.
3. You get a few routes to choose from, drawn on the map and listed with their distance, time,
   climb, steepest stretch and a small height chart:
   - **Fastest**: the shortest time at your pace, with the climbs counted;
   - **Flattest**: the least climbing (only shown when it saves at least 5 m);
   - **Quietest** (by bike): keeps off roads with traffic where it can, using cycleways, paths and
     residential streets. This goes by how streets are mapped in OpenStreetMap, not by live traffic.
4. **Save route** keeps one in My routes; **Change it first** opens it in the planner, where moving a
   point re-plans only the legs next to it.

Behind it: Valhalla on FOSSGIS servers is asked for its usual route with up to two alternatives, a
flatter one and, by bike, a quieter one (one request a second), and near-identical routes are shown
once. The climbs come from the same height sources as everywhere else (the Flemish LiDAR model in
Leuven). There is no live traffic and no public transport here.

## The route panel

Tap a route on the map, or its name in the list, to open it:

- **Distance, time, climb, descent, highest and lowest point.** Pick your pace (relaxed, normal or
  brisk) and the time follows.
- **Height along the way.** Press **Show the climb** once; then move along the chart with a finger,
  the mouse or the arrow keys, and a dot follows on the map, with the height and the gradient there.
  A plain word sums it up for a cyclist: flat, gentle slopes, some steep bits or steep.
- **On the map:** start (🔁 for a loop) and finish 🏁, arrows that show the way, kilometre marks.
- **Actions:** edit the route, change its name, colour and notes, reverse it, duplicate it, download
  it as GPX or GeoJSON, or delete it (it asks first, and offers Undo for a few seconds after).
- **Where this comes from:** who made the line, where the paths and heights came from, and how the
  time is worked out.

You can also **upload** GPX, KML or GeoJSON files, or drop them on the map, and keep any
[suggested loop](HOW-IT-WORKS.md#-suggested-loops). The list sorts by date, name or length and
filters by activity.

## How the time is worked out

It is **moving time**, without breaks, at the pace you pick:

| | Relaxed | Normal | Brisk |
|---|---|---|---|
| 🚶 Walk, on the flat | 4 km/h | 5 km/h | 6 km/h |
| 🥾 Hike, on the flat | 3.5 km/h | 4.5 km/h | 5.5 km/h |
| 🚲 Bike, on the flat | 14 km/h | 18 km/h | 24 km/h |

Without heights, the time is the distance at that speed, and the panel says "as if flat".
With heights, every stretch counts:

- **On foot**, [Tobler's hiking function](https://en.wikipedia.org/wiki/Tobler%27s_hiking_function):
  slower uphill, a little faster on a gentle descent, slower again on a steep one. At a normal hiking
  pace that is 3.8 km/h at 5 % up and 2.2 km/h at 20 % up.
- **By bike**, a rider who keeps a steady effort, the one that gives your pace on the flat, and pushes
  a little harder on climbs. Gravity, rolling resistance and air slow them down; below 4.5 km/h they
  get off and push; on descents they brake to stay under 1.7 times their pace. At a normal pace that
  is about 12 km/h at 3 % up, 8.5 km/h at 5 % and 30 km/h at 5 % down.

Every number is in [`lib/route-time.js`](../lib/route-time.js), with tests in
[`test/route-time.test.js`](../test/route-time.test.js).

## Where the data comes from

| Part | Source | Licence |
|---|---|---|
| Streets and paths | [OpenStreetMap](https://www.openstreetmap.org/copyright), from the network saved with the site, or routed by [Valhalla on FOSSGIS servers](https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) | ODbL 1.0 |
| Heights, in Leuven (all of Flanders and Brussels) | The [Flemish terrain model DHMV II](https://www.vlaanderen.be/datavindplaats/catalogus/digitaal-hoogtemodel-vlaanderen-ii-dtm-raster-1-m), Digitaal Vlaanderen: the bare ground at 1 m from airborne LiDAR (2013-2015), buildings and trees taken out | Free reuse with attribution |
| Heights, elsewhere (or if that model does not answer) | [Valhalla's elevation service](https://valhalla.github.io/valhalla/elevation/) on FOSSGIS servers, a worldwide model with cells of about 30 m (Valhalla's usual set mixes SRTM, EU-DEM and others; [credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)) | Each model's own open licence |
| Time | CityCore's own estimate, above | MIT, like the code |

The route panel always says which one it used, right under the height chart.

**How far to trust them.** The LiDAR model is right to a few centimetres. The worldwide model is
not: its 30 m cells mix in roofs and treetops, so in towns and woods it reads high, and by a
different amount from one block to the next. Checked against the LiDAR model at four points in
Leuven, it was 1 to 8 m too high (35.2 m on the Grote Markt, where the ground is at 27.3 m). Added up
along a route, those errors look like hills. So with the worldwide model the climb is smoothed over
about 150 m and a rise only counts from 5 m. That removes much of the false climb, but not all of it:
treat its totals as an upper bound. The chart is never stretched to make a small difference look
steep: it always shows at least 15 m, and more on long routes.

## Privacy

Your routes, their names and notes stay in this browser (IndexedDB). Nothing is sent, except:

- **the points you tap**, to FOSSGIS's Valhalla, to find the paths when the site has no street network
  of its own for the area, and always for hikes and for bike routes that avoid hills;
- **A and B** in "From A to B": to FOSSGIS's Valhalla to find the routes, to OpenStreetMap's Nominatim
  for the name of a tapped spot (or the place you typed), and the routes to the height service for
  their climbs;
- **the route's line**, to look up its heights, only when you press **Show the climb** or switch on
  **Heights**: in Leuven to Digitaal Vlaanderen's terrain model service, elsewhere (or if that does
  not answer) to FOSSGIS's elevation service. The button says which before you press it.

Names and notes are never sent. Clearing your browser's site data deletes your routes, so download
the ones you want to keep. More in the [privacy page](https://kalfasyan.github.io/citycore/privacy.html).

## For developers

How the pieces fit together is in [HOW-IT-WORKS.md](HOW-IT-WORKS.md#-my-routes-planning-the-route-panel-climb-and-time).
The code: [`js/myroutes.js`](../js/myroutes.js) (storage, list, planning, requests),
[`js/route-sheet.js`](../js/route-sheet.js) (the panel), [`js/route-dialogs.js`](../js/route-dialogs.js),
[`lib/climb.js`](../lib/climb.js), [`lib/route-time.js`](../lib/route-time.js) and
[`lib/route-geo.js`](../lib/route-geo.js).
