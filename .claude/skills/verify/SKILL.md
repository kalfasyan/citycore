---
name: verify
description: Check a change to CityCore by using it, not only by running tests - the right commands for what changed, then the changed feature itself in a headless browser on a desktop and a phone. Use after any change to js/, css/, lib/, cli/, locales/, cities/, regions/ or a page, before saying it is done or opening a pull request.
---

# Verify a change to CityCore

`npm test` and `npm run smoke` are needed but not enough. The tests hardly touch the page, and smoke walks one
fixed path on a desktop screen: a button that throws, or a header too wide for a phone, passes both. So also use
the thing you changed, the way a visitor would. `AGENTS.md` stays the source of truth for the rules.

## 1. Run what the change needs

See what changed with `git status --short` and `git diff --stat main`. Take every row that applies.

| Changed | Run |
|---|---|
| any code | `npm test` |
| `js/`, `css/`, a page (`*.html`) | `npm run smoke -- leuven --offline`, then step 2 |
| `lib/`, `cli/` | the question a user would ask, for example `node cli/citycore.js query --lat 50.8798 --lon 4.7005 --datasets places --places bench --compact`; if `js/` imports the file, step 2 too |
| `cities/<id>/`, `regions/` | `npm run finish-city -- <id> --offline` for the city (for a pack: one city that uses it), then step 2 with that city |
| `locales/`, any new interface text | `npm run i18n`, then step 2 with `--lang` for a language other than English |
| a file or `import` added, removed or renamed in `js/`, `lib/`, `cities/`, `regions/` | `npm run brand`, and keep what it writes |
| only `docs/` or other `.md` | nothing to run: check that the commands and links in it work |

Before a pull request, always: `npm run check`.

**A test fails?** Find out whether it is yours before you fix or excuse it. Run that test file on a clean copy:

```sh
git worktree add /tmp/citycore-clean origin/main && (cd /tmp/citycore-clean && node --test test/<file>.test.js)
git worktree remove --force /tmp/citycore-clean
```

It fails there too: not yours. Leave it alone, and name it in the report. Never edit or skip a test to get a pass.

## 2. Use the changed feature

`look.mjs` opens the map and does the steps you give it, in order. Its options and steps are at the top of the file.

```sh
L=.claude/skills/verify/look.mjs
node $L leuven --offline spot 'text=#core-score' shot=core
node $L leuven --offline --phone --dark --lang nl spot shot=phone
node $L leuven 'click=#btn-layers' layer=flood wait=2500 shot=flood      # with the live services
```

1. **Reach the change** the way a visitor does (`click`, `type`, `press`), not only by a link. Find the selectors
   in `index.html` or in the module you changed.
2. **Do it again with `--phone`** (the layout changes at 760 px), and with `--dark` when a colour changed.
3. **Open every picture and look at it.** The script finds errors, broken words and cut-off buttons. It cannot see
   text under a button, a wrong colour or a card in the wrong place. You can.
4. **Try to break it.** Pick what fits: the same thing twice, close it halfway, an empty or odd input, `reload` with
   the state in the address, another city (`thessaloniki` has no Belgian layers), and `--offline`, where every
   service is down and the app must say so in plain words.
5. **Check a value, not only that something shows**: read it with `text=` and compare it with its source.

Then fix what you found and do the step again. If you fixed something, run step 1 again too.

### Keep in mind

- **Forms are safe only through `look.mjs`.** The report and add-a-place forms write to the live database that
  citycore.dev uses. The script holds every such request back and prints it. Never send one from another browser,
  from `npm run serve` or with `curl`. ("Ask the map" sends to a model the same way, so it gets no real answer here.)
- **Live services are shared and run by volunteers.** Use `--offline` unless the change is about a live answer, and
  do not loop over them.
- `warn outside request failed` is the network, not your change, unless you changed that request. If the change needs
  a service you cannot reach, it is not verified: say so.
- `SKIPPED` or exit code 3 means there is no Playwright. Install it outside the project, as
  `.github/workflows/ci.yml` does (CityCore has no dependencies), or say that the browser part was not done.

## 3. Report

Say, in a few lines:

- what you ran and what it said, failures included;
- what you did in the browser: which city, screen and language, and what you saw;
- what you could not check, and why;
- faults that were there before your change, kept apart from it.

"Tests pass" alone is not a verification. If something is still broken, start with that.
