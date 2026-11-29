# Places added by visitors

A visitor who misses something on the map clicks its spot, presses **➕ Add a missing place** in the
panel, and fills in a short form: the name, what kind of place it is (any of the everyday places,
shops and services, or "something else"), and optionally details, opening hours, a website and their
email. The suggestion waits for you. Once you approve it, it shows on the map in the
**Added by visitors** layer, with a dashed rim on its pin.

Nothing is ever written to OpenStreetMap automatically. Approved places carry an
**Add it to OSM yourself** link; when you have added one there, tick **On OSM now** and the map stops
showing our copy (the OpenStreetMap layers show it from then on).

It works for every city on one site: each suggestion carries the city id.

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
| `js/suggest.js` | The form and the "Added by visitors" layer |
| `js/suggest-core.js` | Checking the form, the kinds of place, duplicate detection (tested in `test/suggest.test.js`) |
| `review.html`, `js/review.js`, `css/review.css` | The review page |
| `docs/supabase-places.sql` | Tables, rules and the public view |
