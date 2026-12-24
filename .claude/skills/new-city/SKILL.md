---
name: new-city
description: Bring CityCore to a new city in this repository - set up the city's map with local open data and open a pull request. Use when asked to add, port or 'bring CityCore to' a city.
---

# Bring CityCore to a new city

Adding a city means writing one city profile, `cities/<id>/city.js`, filled with that city's open data. What a
whole region shares lives in a region pack, `regions/<id>.js`. No shared code changes. `AGENTS.md` is the source of truth: this skill keeps you on its runbook and
covers the pull request and the report. If anything here disagrees with `AGENTS.md`, follow `AGENTS.md`.

(The same skill, for agents that start outside this repository, also clones or forks it first.)

## Inputs

The **city name** and its **country** (ISO code, e.g. `PT`). Nothing else. Ask the human only if the
name is ambiguous: two municipalities of that name in that country.

## 1. Before you touch anything

1. Read `AGENTS.md` in full: section 1 (Rules) and section 2 (Runbook) above all.
2. Run its "Start here" block. `npm test` must pass **before** any change; if it fails on a clean
   checkout, stop and report it instead of building on it.
3. Run `npm run cities`. If the city already exists, stop and tell the human, and offer to fill its
   empty strata instead (Runbook step 4).
4. Work on a branch `city/<id>`. Without push access to `kalfasyan/citycore`, work in a fork.

## 2. Follow the runbook, step by step

Work through `AGENTS.md` section 2, Steps 1 to 8, in order. Every step ends with a **checkpoint**
command: run it and do not go on until it prints what the step says. Keep to the time boxes; a
stratum with no open data is a valid result, recorded in `DATA.md`.

The rules that matter most for a new city:

- **Never invent data.** Layer names come from the service's GetCapabilities, coordinates from
  Nominatim or OpenStreetMap, licences from the publisher's own page. Something you could not check
  goes into `cities/<id>/DATA.md` as not verified, and the layer stays out.
- **Verify against the live service** and record the date. When your shell cannot reach a service,
  check it from a browser if you have one (ideally from the published site's origin, so CORS is
  checked too); otherwise say plainly that it was not checked live.
- **Only open data with a licence that allows reuse**, each with a `SOURCES` entry. Nothing behind
  logins or bot protection.
- **No city names in shared code**, no new dependencies, no API keys.
- **Plain words for citizens** in every `explain`, and every new interface text in all `locales/*.json`.
- Do **not** change `DEFAULT_CITY`, and never bump the version or publish a release.

## 3. Finish

```sh
npm run finish-city -- <id>   # the page, the city check, translations, all tests, the browser check
```

Every line must say `ok`; explain each remaining city-check warning in `DATA.md`.

The change holds only `cities/<id>/`, `<id>/index.html`, `js/start-cities.js`, `data/start/`, `data/osm/<id>/`, a new or extended region pack
(`regions/`), new `locales/*.json` and `data/worldcover-<id>.tif` if made. Nothing in `js/`, `lib/` (but for a
new language in `lib/global-names.js` or a country in `lib/countries.js`) or another city's folder.

Commit, push the branch and open a pull request against `main`. Its description lists the strata
filled with their sources, the strata searched without result and where you looked, and anything not
verified live and why. Do not merge it: the keeper reviews and merges.

## 4. Report to the human

In a few lines: the pull request link; the preview link `https://citycore.dev/?city=<id>` (after
merging, the city's own address `https://citycore.dev/<id>/`); what was filled, what has no open
data, and what needs a human (a missing licence, a service that blocks browsers, a language without
a translation).
