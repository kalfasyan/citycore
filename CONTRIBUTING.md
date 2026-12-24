# Contributing to CityCore

Thanks for helping. Most of the useful help needs no code at all.

## Something on the map is wrong or missing

Start here: it is the most useful thing you can do.

| What you found | What to do |
|---|---|
| A shop, toilet, bench or other place is missing, closed or in the wrong spot | Fix it in [OpenStreetMap](https://www.openstreetmap.org) ([how to start](https://learnosm.org/en/beginner/)). CityCore copies OpenStreetMap every Monday, so your fix shows up within a week, on this map and on every other map that uses OSM. |
| You don't want to edit OpenStreetMap | Click the spot on the map and press **➕ Add a missing place**. Suggestions are checked before they show. |
| A number, layer or card looks wrong | Press **🚩 Something wrong here?** on that card, or [open an issue](https://github.com/kalfasyan/citycore/issues/new). Say where (a street or a link copied from the address bar: it holds the spot) and what you expected. |
| The cityScore feels unfair for your street | Open **🎯 What matters to me** first: the weights are yours to change. If it still looks wrong, open an issue with the link; [docs/SCORING.md](docs/SCORING.md) explains every number. |

## Ideas and feature requests

Open an issue and say what you would use it for. Data ideas are welcome, with one rule: CityCore only
uses **open data whose licence allows reuse**, with no API keys and nothing behind a login. If you know
such a source, link it.

## Translations

The interface texts live in `locales/`, one JSON file per language. `en.json` is the reference.

```sh
cp locales/en.json locales/<code>.json   # translate the values; keep the keys and {placeholders}
npm run i18n                             # lists missing keys
```

## Code

No build step and no dependencies: plain JavaScript modules, Leaflet in `vendor/`, Node 20 or newer for
the tests and the command line.

```sh
python3 -m http.server 8765      # then open http://localhost:8765
npm test                         # all tests, offline
npm run check                    # tests + translations + every city: run this before a pull request
```

The rules that keep the project simple are in [AGENTS.md, section 1](AGENTS.md#1-rules-always). The ones
people trip over most:

- No city names outside `cities/`. Shared code reads them from `js/config.js`.
- No build step, no new dependencies, no API keys.
- Every network call goes through `politeFetch()` in `js/net.js`.
- New interface text goes in `locales/en.json` and every other locale.
- Write for citizens, not GIS experts: plain words.
- Never invent data. Layer names, coordinates and licences come from the real service, checked, with the
  date in the city's `DATA.md`.

Want a first task? Look for issues labelled
[good first issue](https://github.com/kalfasyan/citycore/issues?q=is%3Aopen+label%3A%22good+first+issue%22).
To set CityCore up for your own city, follow [docs/NEW-CITY.md](docs/NEW-CITY.md).

## Running your own copy

Everything that ties the site to this deployment is in [`js/site.js`](js/site.js): the GitHub
repository (docs links, the "report a mistake" fallback, the user agent sent to data services),
the Supabase project that stores reports (see `docs/supabase.sql`, or set it to `null` to open
GitHub issues instead), the satellite viewer link and the donation link (`null` hides it). Change
those values and nothing else; `test/site.test.js` fails if one of them is copied elsewhere.
Which city the site shows is separate. To publish another city as your site's default:

1. Set `DEFAULT_CITY` in [`js/city.js`](js/city.js) to its id (the folder under `cities/`; see [docs/NEW-CITY.md](docs/NEW-CITY.md) to make one).
2. Run `npm run brand`. It writes the city's name into the static `<title>`, meta description and labels of
   `city.html` (the front page, `index.html`, is the start map and names no city), which search engines and link previews read without running the page. The page itself
   fills in the city on load, so `?city=<id>` previews any city without this step.
3. Run `npm run check`; `test/brand.test.js` fails if `city.html` and `DEFAULT_CITY` disagree.

## Pull requests

Keep them small and about one thing. Say what you changed and how you checked it (a screenshot helps
for anything visible). `npm run check` must pass. Pull request titles become the release notes, so
write them for a reader of the changelog. Do not change the version: the keeper releases
([docs/RELEASING.md](docs/RELEASING.md)).

By contributing, you agree that your code is released under the [MIT licence](LICENSE).
