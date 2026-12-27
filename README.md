<div align="center">

# ⛏️ CityCore

### Drill a core sample of any city.

**All of a city's public data, in one friendly map for the people who live there.**
Click a spot and drill down:

weather above it · what's built on it · the rules on paper · floods and soil below it ·
the nearest toilet, playground and bus stop within a 15-minute walk.

[**▶ Open the map**](https://citycore.dev/) · [Leuven](https://citycore.dev/leuven/) · [Thessaloniki](https://citycore.dev/thessaloniki/) · [Bring it to your city](docs/NEW-CITY.md) · [For AI agents](AGENTS.md)

**Live in Leuven?** [Open the map](https://citycore.dev/leuven/), click your street, and see what it gets wrong.
Free, in English, Dutch and French, no account, no tracking. [Tell us what's missing](https://github.com/kalfasyan/citycore/issues/60).

[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-%E2%98%95-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/kalfasyan)

<sub><b>A quick tour</b></sub><br>
<img src="docs/media/citycore-demo.gif" alt="A quick tour of the Leuven map: the nearest toilets, a 15-minute walk, flood risk, traffic noise, the cityScore, and the map on a phone in English and Dutch" width="860">

<br>

<sub><b>Or the one-minute trailer, with sound</b></sub><br>
<a href="https://citycore.dev/trailer.html"><img src="docs/media/citycore-trailer-poster.jpg" alt="Play the one-minute trailer with voice-over" width="560"></a><br>
<sub><a href="https://citycore.dev/trailer.html">▶ Play in your browser</a> · <a href="https://raw.githubusercontent.com/kalfasyan/citycore/main/docs/media/citycore-trailer.mp4">⬇ Download (MP4, 8 MB)</a></sub>

</div>

---

## 🧭 What's inside

| | | |
|---|---|---|
| 🚶 **Within reach** | Nearest of 28 kinds of everyday place, on foot, by wheelchair, bike or car, following real streets | OpenStreetMap, Valhalla |
| 🎯 **cityScore** | A score from 0 to 100 for any spot: how close the everyday places you need are, weighted by what matters to you (schools only if you have kids, a dog park only if you have a dog). A map of every 50 m square, and a Share button. [How it's worked out](docs/SCORING.md) | OpenStreetMap |
| 🧭 **My routes** | Pick A and B and compare suggested routes (fastest, flattest, quietest), or plan walks, hikes and bike rides yourself on real streets and trails: the time at your pace, the climb with a height chart, start, finish and kilometre marks, your own notes, GPX out. Kept in your browser only. [Guide](docs/ROUTES.md) · [Try it](https://citycore.dev/?plan) | OpenStreetMap, Valhalla |
| 💬 **Ask the map** | Ask in your own words about an address or the whole city ("what is the soil at …?", "show me the noise"): an AI answers from the map's data, with sources, and the map follows. Bring your own model: Mistral with your key, or one on your computer (Ollama, LM Studio, llama.cpp). Agents such as Mistral Vibe get the same tools over MCP. [Guide](docs/CHAT.md) | Your own model |
| 🔎 **Plain-words search** | "somewhere to pee", "dog park", "apotheek": the five nearest, numbered on the map. Street names are suggested as you type; an address with a house number goes straight there | OpenStreetMap |
| ☁️ **Sky** | Weather and air at a glance in the header (tap it for rain every 15 minutes for the next 4 hours, hour by hour after that, and each pollutant), a rain radar you can play back over the last 2 hours, and hourly air quality maps where the region publishes them (Leuven: IRCEL-CELINE) | Open-Meteo, CAMS, RainViewer, IRCEL-CELINE |
| 🚆 **Public transport, live** | Buses, trams and trains moving on the map; tap a station for its departures and arrivals, tap a ride to follow its route | Transitous, iRail |
| 🚌 **Bus to an address** | Type "bus to Naamsestraat 20" (or "how do I get to…", "met de bus naar…", "tram vers…"): the ways there from where you are, with the walk to the stop, the rides, the changes and the walk to the door, drawn on the map | Transitous, Nominatim |
| 🎫 **Train times** | From one station to another, leaving now, at a time or arriving by one: changes, platforms, live delays, how busy, and each train's stops and carriages (bikes, toilets, wheelchair area). [Try it](https://citycore.dev/?trains) | iRail (Belgium), Transitous |
| 🛰️ **Surface** | Height, land cover, buildings, the latest satellite picture | Copernicus, ESA WorldCover, Sentinel-2 |
| 📜 **Rules** · 💧 **Water** · 🪨 **Underground** | Zoning, noise, heritage, floods, groundwater, soil | Your region's open map services |
| 🛍️ **Shops and services** | With "open now" from opening hours | OpenStreetMap |
| 🏠 **Home** | What homes sell for, and where to look up rents and crime | National statistics |
| 🚩 **Report a mistake** | Votes, comments, a link to fix it in OpenStreetMap | Your own Supabase |
| ➕ **Add a missing place** | Visitors suggest places; you approve them on `review.html` | Your own Supabase |
| 🌐 **Your language** | Switch the interface language; add one with a JSON file | `locales/` |

Every card names its publisher and licence and links to the raw answer. No account, no API key, no
build step, no tracking.

<table><tr>
<td><img src="docs/screenshots/cityscore-map.jpg" alt="The cityScore map over Leuven: darker squares have more everyday places close by; the card explains the score of one street" width="420"></td>
<td><img src="docs/screenshots/phone-toilets.jpg" alt="On a phone: the five nearest public toilets, numbered on the map" width="190"></td>
<td><img src="docs/screenshots/reach-bike.png" alt="The area you can reach in 15 minutes by bike" width="260"></td>
</tr></table>

<table><tr>
<td valign="top"><img src="docs/screenshots/route-panel.jpg" alt="My routes: the panel of a 13.3 km bike loop with its distance, time, climb, notes, actions and where each part comes from" width="300"></td>
<td valign="top"><img src="docs/screenshots/route-planner-bar.jpg" alt="Planning a route: walk, hike or bike, along paths, avoid hills, heights, undo and redo, with the distance and time so far" width="520"><br>
<sub>🧭 <b>My routes:</b> tap the map to plan, pick your pace, see the climb, keep your notes. <a href="docs/ROUTES.md">How it works</a></sub></td>
</tr></table>

## 🌍 Bring it to your city

The core only knows things that work anywhere on Earth. A city is **one file**, and what a whole region shares is written once.

```
cities/
├── leuven/city.js      ← a full city: home prices, parking zones, local notes
└── _template/city.js   ← what new cities start from (runs as-is, filled in for Utrecht)
regions/
├── be-flanders.js      ← map layers for every Flemish city
├── be-wallonia.js      ← map layers for every Walloon city
└── gb-england.js       ← map layers for every English city
js/city.js              ← picks the city: ?city=<id>, CITYCORE_CITY=<id>, or the default
```

1. `npm run new-city -- porto --name Porto --country PT` writes `cities/porto/city.js`, with the boundary, box, time zone and landmarks looked up for you. In a region we already have, it starts with all of that region's layers.
2. Open the map with `?city=porto`. You now have a working map: places, shops, routes, weather, travel times, satellite.
3. Add your region's open map services, layer by layer: `npm run probe-wms` finds them, tests them and writes the entry. `npm run check-city -- porto` tells you what is missing and how to fix it. [docs/NEW-CITY.md](docs/NEW-CITY.md) shows where to look.
4. `npm run finish-city -- porto` runs every check in one go.

Handing it to an AI agent? Point it at [AGENTS.md](AGENTS.md): a step-by-step recipe with checks it can run.

## 🚀 Run it

```sh
python3 -m http.server 8765      # then open http://localhost:8765
npm test                         # all tests, offline, no dependencies
npm run smoke -- leuven          # headless browser check (needs Playwright)
```

Publish with GitHub Pages (Settings → Pages → GitHub Actions; [the workflow](.github/workflows/pages.yml) compresses the saved data. A copy with a few cities can also deploy from the branch, root). That's it. Each city has its own address, `<site>/<id>/` (for example [citycore.dev/thessaloniki/](https://citycore.dev/thessaloniki/)): `npm run brand` writes its `<id>/index.html`, and the tests fail until it exists. The front page is the start map: every country and city on one map (`js/start.js`). `city.html?city=<id>` previews any city; without `?city=` it shows `DEFAULT_CITY` (`js/city.js`).

## 🧰 Use the data in your own app

The same sources as JSON, from a small library and CLI (Node 20+, no dependencies):

```sh
node cli/citycore.js query --lat 50.8798 --lon 4.7005 --radius 800 --datasets places,water,rules
node cli/citycore.js query --address "Naamsestraat 22, Leuven" --travel walk:10
```

See [docs/API.md](docs/API.md) and a toy [house rater](examples/rate-house.js).

## 📚 Docs

| | |
|---|---|
| [NEW-CITY.md](docs/NEW-CITY.md) | Set it up for your city, with a checklist of where public data lives |
| [AGENTS.md](AGENTS.md) | The same recipe, written for AI coding agents |
| [HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) | Architecture, polite API use, languages, satellite, home prices |
| [SCORING.md](docs/SCORING.md) | How the cityScore is worked out, every number explained |
| [CHAT.md](docs/CHAT.md) | Ask the map: connecting Mistral or a local model, and the MCP server for agents |
| [ROUTES.md](docs/ROUTES.md) | My routes: planning walks, hikes and bike rides, how times and climbs are worked out, privacy |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Fix a place, report a mistake, translate, or send code |
| [cities/leuven/DATA.md](cities/leuven/DATA.md) | Every Leuven dataset, its endpoint, licence and check date (each city keeps its own `cities/<id>/DATA.md`) |
| [API.md](docs/API.md) | Library and command line |
| [REPORTS.md](docs/REPORTS.md) | Mistake reports and their database |
| [PLACES.md](docs/PLACES.md) | Places added by visitors, and reviewing them |

## 💛 Credits

Built on [OpenStreetMap](https://www.openstreetmap.org/copyright), [Leaflet](https://leafletjs.com),
[Open-Meteo](https://open-meteo.com), [Valhalla by FOSSGIS](https://valhalla.github.io/valhalla/),
Copernicus and every public publisher in the Sources list. Satellite search and drawing come from
[vresto](https://github.com/kalfasyan/vresto); the national-scale sibling is [eu-civ](https://github.com/kalfasyan/eu-civ).

Made by [Ioannis Kalfas](https://github.com/kalfasyan) with a lot of help from Claude, an AI coding assistant:
many commits are written with it. The data sources, checks and tests are all in this repo, so you can verify
every number yourself.

Free and ad-free, made in my spare time. If it's useful to you, [buy me a coffee ☕](https://buymeacoffee.com/kalfasyan).

Code: MIT. Bundled: Leaflet (BSD-2), geotiff.js (MIT), proj4js (MIT). Data belongs to its publishers,
under the licences listed in the app.
