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

## Setting up the Google Form (about 10 minutes)

1. Go to <https://forms.new> and name the form "Leuven map: mistake reports".
2. Add 8 questions, in this order, none of them required. All are **Short answer** except
   Details, which is a **Paragraph**:
   `Kind`, `Layer`, `Map says`, `Details`, `Where`, `Link`, `Contact`, `Item`.
3. In **Settings > Responses**, leave "Collect email addresses" off and make sure the form does not
   require sign-in (turn off "Limit to 1 response").
4. In the **Responses** tab, click **Link to Sheets** and create a new spreadsheet.
5. In that spreadsheet, add a tab called `Counts` and paste this into cell A1:

   ```
   =QUERY('Form responses 1'!A:I, "select I, count(A) where I is not null group by I order by count(A) desc label I 'item', count(A) 'reports'", 1)
   ```

   If your responses tab has another name, use that name instead of `Form responses 1`.
6. **File > Share > Publish to web**: pick the `Counts` tab only and **Comma-separated values (.csv)**,
   then **Publish**, and copy the link. Only the counts become public: the reports themselves,
   including any email addresses, stay private in your spreadsheet.
7. Back in the form, open the **⋮** menu > **Get pre-filled link**. Type each question's own short name
   as its answer: `kind`, `layer`, `shown`, `details`, `where`, `link`, `contact`, `item`. Click
   **Get link** and copy it.
8. In `js/report.js`, set:

   ```js
   formPrefill: '<the pre-filled link from step 7>',
   countsCsv: '<the CSV link from step 6>',
   ```

Until those are set, the Report button opens a pre-filled GitHub issue instead (reporters then need
a GitHub account), and no counts are shown.

## Sending a report to the city

The `Counts` tab lists items with the most reports first. Filter the responses tab on an item to see
every comment about it, then copy those rows into an email or export them as a spreadsheet. The
`Layer` column says which publisher the data comes from. OpenStreetMap items can be fixed by anyone
on openstreetmap.org, so they don't need the city.
