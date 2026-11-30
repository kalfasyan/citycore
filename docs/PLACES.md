# Places added by visitors

A visitor who misses something on the map clicks its spot, presses **➕ Add a missing place** in the
panel, and fills in a short form: the name, what kind of place it is (any of the everyday places,
shops and services, or "something else"), their email, and optionally details, opening hours and a
website. The email is required (so you can ask about a place) and is never shown; addresses at
well-known throwaway inbox services (js/temp-email.js) are refused by the form and by the database.
When the site has no Supabase and suggestions open a GitHub issue instead, there is no email field. The suggestion waits for you. Once you approve it, it shows on the map in the
**Added by visitors** layer, with a dashed rim on its pin.

Opening hours are entered day by day (js/hours-editor.js): each day is open or closed, can have
several time ranges (a lunch break), Monday can be copied to the other weekdays and Saturday to
Sunday, and public holidays are "not sure", closed or their own hours. The form stores them as an
OpenStreetMap `opening_hours` value (for example `Mo-Fr 09:00-12:00,13:00-18:00; Sa 10:00-14:00; Su off; PH off`),
so you can paste it into OSM as it is. Visitors can also switch to typing that text themselves.

Nothing is ever written to OpenStreetMap automatically. Approved places carry an
**Add it to OSM yourself** link; when you have added one there, tick **On OSM now** and the map stops
showing our copy (the OpenStreetMap layers show it from then on).

It works for every city on one site: each suggestion carries the city id.

## Is it one of these?

The map's shops, cafés and everyday places come from OpenStreetMap, so asking OpenStreetMap again
would only find what the map already shows. Instead, once a visitor picks **what kind of place** it
is, the form lists up to 8 places of that kind within 300 m that **Overture Maps** knows and our
OpenStreetMap copy does not, nearest first. Tapping one fills in the name (and the website, if
Overture has one). The visitor's clicked spot stays the place's position.

- **Why Overture Maps:** it is built mostly from Meta's business pages, plus Microsoft, Foursquare,
  BrightQuery and others, and a new release comes out every month. It may be stored and reused
  (CDLA Permissive 2.0, a few sources Apache 2.0 or CC0) and needs no account or key. Google Places
  may not be stored or shown on a non-Google map, and Foursquare's live API needs a key
  ([research note](research/google-places-vs-open-data.md)).
- **How it gets here:** Overture has no live API. The **Refresh Overture places** Action
  (`.github/workflows/overture-snapshot.yml`) runs on the 25th of each month: `scripts/fetch-overture.py`
  reads the city's box from Overture's files on AWS Open Data, and `scripts/overture-gaps.mjs` keeps
  open places with a confidence of at least 0.6, of a kind the form offers, with no OpenStreetMap place
  of a matching name nearby. The result is `data/overture/<city id>/places.json` (about 400 KB for
  Leuven, loaded only when the form needs it). The rules are in `js/found-core.js`.
- **What the reviewer sees:** a picked place adds a line to the details, such as *Found in Overture
  Maps Places (release 2026-11-18.0): <id>, from meta. Address there: Tiensestraat 83. Its pin is at
  …*. That line is hidden from visitors in the place's popup. Overture pins are sometimes a street or
  two off, so check the spot.
- **Adding it to OpenStreetMap:** treat Overture as a hint, not a source to copy. Confirm the place
  yourself (a visit, the business's own website) before adding it to OSM.
- **No file for a city:** the form simply works as before.

## Suggest an edit

Every place's popup (shops and services, everyday places, places added by visitors) has
**✏️ Suggest an edit**. It opens the same form, filled in with what the map shows: name, kind,
opening hours (day by day when they fit the rows) and website, plus **It has closed for good** and
**What changed?**. The same checks apply, the email is required, and an edit that changes nothing
and says nothing is refused.

An edit is a row in the same table with `kind = 'edit'`, the place it is about in `target`
(`osm:node/123`, `visitor:45`, `overture:<id>`, or `<kind>@lat,lon` for a place with no id) and what
the map showed in `was`. On the review page it shows **On the map** next to **Suggested** for each
field that changed.

- **Approve** an edit to an OpenStreetMap place: the popup shows the new values (and "Closed for
  good") with a ✏️ note, through the public `visitor_edits` view. Fix the place on OpenStreetMap
  yourself (**Fix it on OSM yourself ↗**), then tick **Fixed on OSM now** to take our copy off.
- **Approve** an edit to a place visitors added: the change is written into that place right away
  (closed for good rejects it), and the edit is ticked off.

Another layer can offer edits too: pass `edit: {target, lat, lon, source, was}` to `reportBtn` in its
popup, with `target` from `placeTarget()` in `js/suggest-core.js`, and show `withEdit()` from `js/suggest.js`.

## Setting it up (Supabase, about 5 minutes)

This uses the same Supabase project as the mistake reports ([REPORTS.md](REPORTS.md)).

1. **Create the tables.** In Supabase, open **SQL Editor > New query**, paste all of
   [`supabase-places.sql`](supabase-places.sql) and click **Run**. It creates:
   - `place_suggestions`: every suggestion. Visitors can only **add** rows, and every new row is `pending`.
   - `visitor_places`: the public view the map reads. Approved places only, without emails.
   - `place_reviewers`: who may review.
   - a rate limit of 20 suggestions per address per hour.
2. **Make your reviewer account.** Open **Authentication > Users > Add user > Create new user**, type
   your email and a password, and tick **Auto Confirm User**.
3. **Make yourself a reviewer.** Back in the SQL Editor, run (with your email):

   ```sql
   insert into public.place_reviewers (email) values ('you@example.com');
   ```

4. **Close sign-ups.** Open **Authentication > Sign In / Providers** and switch off
   **Allow new users to sign up**. Nobody else needs an account: visitors suggest places without one.
   (Strangers who signed up still could not see anything, but there is no reason to let them.)

That is all. `js/report.js` already holds the project URL and publishable key.

Until step 1 is done, the ➕ form says "That did not go through" and the layer says "not available
right now", so run the SQL before (or right after) you publish this version.

## Reviewing

Open **`review.html`** on the site (for example `https://<your site>/review.html`) and sign in.

- **To review** lists the newest suggestions first, each with a pin on the map. Fix a typo in the
  name or details by clicking it: it saves when you leave the field.
- **✓ Approve** or **✕ Reject**, and the next one is picked for you. With the keyboard:
  <kbd>j</kbd>/<kbd>k</kbd> to move, <kbd>a</kbd> to approve, <kbd>r</kbd> to reject.
- Many at once: tick them (or **Select all**, after a search) and use the buttons at the top.
- **⚠️ other suggestions within 40 m** means two people probably sent the same place. Approve one,
  reject the rest.
- **Is it on OSM?** opens OpenStreetMap at the spot, so you can see whether it is already there.
- **Approved** shows what is on the map. **↩ Back to review** takes a place off again.
- **Rejected** rows can be deleted for good.

You can also do all of this in Supabase's **Table editor > place_suggestions**: change `status` to
`approved` or `rejected`, or tick `in_osm`.

## Without Supabase

With no `supabase` in `js/report.js`, the form opens a pre-filled GitHub issue labelled `new-place`
instead, and the **Added by visitors** layer is hidden.

## Files

| File | What it does |
|---|---|
| `js/suggest.js` | The form (new places and edits), the "Added by visitors" layer, approved edits in popups |
| `js/suggest-core.js` | Checking the form, the kinds of place, duplicate detection (tested in `test/suggest.test.js`) |
| `js/found-core.js` | "Is it one of these?": Overture categories to our kinds, matching against OpenStreetMap, nearby places (tested in `test/found.test.js`) |
| `scripts/fetch-overture.py`, `scripts/overture-gaps.mjs`, `.github/workflows/overture-snapshot.yml` | The monthly copy in `data/overture/<city id>/places.json` |
| `review.html`, `js/review.js`, `css/review.css` | The review page |
| `docs/supabase-places.sql` | Tables, rules and the public view |
