# Privacy (GDPR) for keepers

The public notice is [`privacy.html`](../privacy.html), linked from both forms and from *Sources*.
This page is for whoever runs a CityCore site: what the site collects, where it lives, and what you
have to do. It is a practical checklist, not legal advice.

## What the site collects

| Data | Where | Who can read it | Kept |
|---|---|---|---|
| Email on "Add a place" / "Suggest an edit" (required) | Supabase `place_suggestions.contact` | Reviewers only (RLS, `is_place_reviewer()`) | Until 90 days after review |
| Email on "Report a mistake" (optional) | Supabase `reports.contact` | You, in the table editor (no API read for anyone) | 6 months |
| Rate-limit key: salted SHA-256 of the IP address | `ip_hash` in both tables | Same as above | 1 day |
| Report text, approved place details | Supabase | Everyone (public views) | As long as useful |
| "Ask the map" (optional chat): the questions, the addresses asked about and the data found for them | Only the model the visitor chose: a server on their own computer, another server whose address they typed (after a notice), or Mistral AI under the visitor's own account (after a notice) | Never the keeper: there is no CityCore server in between | Not kept by the site; the conversation is gone when the tab closes. The visitor's API key stays in their browser (tab only unless they tick "remember") |
| Language, cached data, "already reported" | The visitor's own `localStorage` | Nobody but the visitor | Until they clear it |
| My routes (planned or uploaded, with names and notes), route planner preferences (pace, heights on/off, sort), personal score priorities | The visitor's own IndexedDB / `localStorage` | Nobody but the visitor. Points of a planned leg that follows paths go to FOSSGIS Valhalla only when the site has no street graph for the area, for hikes, or for a bike leg that avoids hills; a route's line goes out for its heights only when the visitor presses "Show the climb" or switches on "Heights" while planning: to the city's own terrain model when it names one (Leuven: Digitaal Vlaanderen's DHMV service), otherwise or as a fallback to FOSSGIS Valhalla's height service. In "From A to B", A and B go to FOSSGIS Valhalla for the routes and to OpenStreetMap Nominatim for a tapped spot's street name or a typed place, and the routes to the height service. Names and notes are never sent | Until they delete them or clear storage |

No cookies, no analytics, no third-party scripts or fonts: the display font is served from
`vendor/fonts/`, so no visitor address goes to a font host. Third-party data services (tiles,
Overpass, Open-Meteo, Valhalla, WMS services, ...) are called by the visitor's browser only when
the map needs them, and they see the visitor's IP and the spot asked about. Keep it that way: a new
analytics tool or embedded third-party script would need a consent banner.

## What you have to do

1. **Fill in the controller.** In `privacy.html`, under "Who is responsible" (English) and "Wie is verantwoordelijk"
   (Dutch), replace the Leuven site's name and email with yours: an address you read.
2. **Run [`supabase-privacy.sql`](supabase-privacy.sql)** after enabling **pg_cron** (Database > Extensions).
   It schedules the nightly `privacy_cleanup()`. Check it ran: `select * from cron.job_run_details order by start_time desc limit 5;`
3. **Keep the Supabase project in an EU region** (Frankfurt or similar), so the database stays in the EU.
4. **Answer requests within a month.** To delete someone's email everywhere:
   `select public.forget_email('them@example.com');` To show someone their data:
   `select * from place_suggestions where lower(contact) = lower('them@example.com');` (and the same on `reports`).
5. **Change both together.** If you change a retention period in `supabase-privacy.sql`, change
   `privacy.html` and the `privacy.*` texts in `locales/` too.

## Other backends

- **GitHub fallback** (no `supabase` in `js/report.js`): forms open a public GitHub issue in the
  visitor's own account and ask no email. Nothing is stored by the site.
- **Google Form** (`formPrefill` / `googleForm`): reports and emails land in a Google Sheet. If you
  use this, add Google to "Who handles it for us" in `privacy.html` and delete old rows by hand.
