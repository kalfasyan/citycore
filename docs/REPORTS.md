# Mistake reports

Every card in the core sample and every place or route popup has a **🚩 Report** button. A report
records what the visitor says is wrong, plus the layer, the spot, what the map showed and a link
back to it. Visitors don't need an account.

Every report also carries an **item** key that names the exact thing it is about:

| Item | Example |
|---|---|
| An OpenStreetMap place | `waste_basket:node/123456` |
| A signposted route | `walk_routes:relation/98765` |
| One card at one spot (about 10 m) | `flood@50.8788,4.7009` |
| The core sample as a whole | `spot@50.8788,4.7009` |

Reports with the same item add up like votes. Once a thing has reports, the map shows
"🚩 3 reports · 👍 Me too". Pressing **Me too** sends another report for that item with the kind
"Me too", so you can sort by the number of reports and send the city the ones many people agree on.

Next to each card, **🔍 Check the source** opens the publisher's own answer for that spot (the raw
API or WMS response) and the publisher's viewer. The report form shows the same links, so people can
check whether the mistake is in the data or in this map.

## Setting up the database (Supabase, about 5 minutes)

Reports, "Me too" votes and comments are stored in a free [Supabase](https://supabase.com) project,
so everything happens inside the map: visitors report, vote and read each other's comments, and
you manage the reports in Supabase's table editor.

1. Sign up at <https://supabase.com> and create a new project (free plan; pick the Frankfurt or
   another EU region). Any database password is fine; you won't need it for the map.
2. Open **SQL Editor > New query**, paste all of [`docs/supabase.sql`](supabase.sql) and click **Run**.
   This creates the `reports` table and its rules:
   - visitors can **add** reports;
   - visitors can **read** only the counts and the comments, never the table itself, so emails stay private;
   - nobody but you can edit or delete anything;
   - one address can send at most 30 reports per 10 minutes;
   - every report carries the city it is about (`city`, the id under `cities/`), and each city's map
     reads only its own counts and comments, so several cities can share one project.

   **Made your project before reports had a `city` column?** Run
   [`docs/supabase-reports-city.sql`](supabase-reports-city.sql) once, *before* deploying a version of
   the site that sends `city`: otherwise new reports are refused. It labels the existing reports with
   your first city and drops the old coordinate checks that only fitted Leuven.

   Then enable **pg_cron** (**Database > Extensions**) and run [`docs/supabase-privacy.sql`](supabase-privacy.sql)
   the same way: it deletes emails on reports after 6 months, as [`privacy.html`](../privacy.html) says.
   See [PRIVACY.md](PRIVACY.md).
3. Open **Project Settings > API Keys** and copy the **Project URL** and the **publishable** key
   (`sb_publishable_…`; older projects call it the **anon public** key). It is meant to be public:
   the rules above are what protect the data.
4. In `js/report.js`, set:

   ```js
   supabase: { url: 'https://YOUR-PROJECT.supabase.co', anonKey: 'eyJ…' },
   ```

### Managing reports

- **Table editor > reports** lists every report, newest first. Filter on `item` to see everything
  about one bin or route, or sort by `kind`.
- To hide spam or abuse, tick `hidden` on that row. It disappears from the map's counts and comments.
- The `report_counts` view ranks items by number of reports. **Export to CSV** from there, or from
  `reports`, gives you a table to send to the city.

### Alternatives

If you'd rather not use a database, `js/report.js` also accepts a Google Form (`formPrefill` and
`countsCsv`): reports post in the background to a Google Sheet, and votes work, but the comments
can't be shown in the map. With nothing configured, Report opens a pre-filled GitHub issue.

## Sending a report to the city

The `report_counts` view lists items with the most reports first. Filter `reports` on an item to see
every comment about it, then export those rows as CSV for the city. The `layer` column says which
publisher the data comes from. OpenStreetMap items can be fixed by anyone
on openstreetmap.org, so they don't need the city.
