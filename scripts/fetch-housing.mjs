// Refreshes data/housing.json: median sale prices per municipality in the Leuven arrondissement,
// read from Statbel's be.STAT tables (the same tables anyone can open in a browser).
//
//   node scripts/fetch-housing.mjs          (needs Playwright: npm i -g playwright)
//
// be.STAT has no export for a drilled-down table, so this opens each table in a headless browser,
// expands Flanders > Flemish Brabant > Arrondissement Leuven, and reads the table. It is polite on
// purpose: one table at a time, a pause between every click, and nothing run in parallel.
// Statbel publishes these figures once a quarter, so running this more than once a month is pointless.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');

const BESTAT = 'https://bestat.statbel.fgov.be/bestat/crosstable.xhtml?view=';
const TABLES = {
  houses: { view: 'ebb1c75a-bad0-4794-b5da-698c5c950103', name: 'Houses with 2 or 3 façades (terraced and semi-detached)' },
  detached: { view: 'fa9b51ee-1887-43a7-8954-96a5c73425b5', name: 'Houses with 4 or more façades (detached)' },
  apartments: { view: 'cdca21fd-2a16-44d8-ba60-7cd8f160defc', name: 'Apartments' },
};
// Rows outside the Leuven area that the drilled-down table also shows.
const SKIP = /^(Provincie (?!Vlaams-Brabant)|Arrondissement (?!Leuven)|Brussels|Waals)/;
const PAUSE = 4000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (s) => (s === '.' || s === '' ? null : Math.round(Number(s.replace(/\./g, '').replace(',', '.'))));
const isNum = (s) => s === '.' || /^[\d.]+(,\d+)?$/.test(s);
const QUARTER = { '1ste': 1, '2de': 2, '3de': 3, '4de': 4 };

async function readTable(page, view) {
  await page.goto(BESTAT + view, { waitUntil: 'networkidle', timeout: 90000 });
  await sleep(PAUSE);
  for (const label of ['Vlaams Gewest', 'Provincie Vlaams-Brabant', 'Arrondissement Leuven']) {
    await page.locator('th', { hasText: new RegExp(`^\\s*${label}\\s*$`) }).first().locator('a').first().click();
    await page.waitForLoadState('networkidle');
    await sleep(PAUSE);
  }
  const rows = await page.$$eval('tr', (trs) => trs.map((tr) => [...tr.querySelectorAll('th,td')].map((c) => c.textContent.trim())));
  const quarters = (rows.find((r) => r[0] === 'Kwartaal') || []).slice(1).map((q) => {
    const m = q.match(/^(\S+) kwartaal (\d{4})$/);
    return m ? `${m[2]}-Q${QUARTER[m[1]]}` : q;
  });
  const out = {};
  for (const r of rows) {
    const tail = r.slice(-quarters.length);
    if (r.length <= quarters.length || !tail.every(isNum)) continue;
    const name = r.slice(0, -quarters.length).filter((c) => c && !isNum(c)).pop();
    if (!name || out[name] || SKIP.test(name)) continue;
    out[name] = tail.map(num);
  }
  return { quarters, values: out };
}

const browser = await chromium.launch();
const page = await browser.newPage();
const result = { fetched: new Date().toISOString().slice(0, 10), quarters: null, types: {} };
for (const [id, t] of Object.entries(TABLES)) {
  const { quarters, values } = await readTable(page, t.view);
  result.quarters = quarters;
  result.types[id] = { name: t.name, url: BESTAT + t.view, values };
  console.log(id, Object.keys(values).length, 'areas');
  await sleep(PAUSE);
}
await browser.close();
writeFileSync(new URL('../data/housing.json', import.meta.url), JSON.stringify(result, null, 1) + '\n');

// Municipality outlines of the Leuven arrondissement (NIS codes 24xxx), from the Flemish reference
// boundaries generalised to 1:10 000 (VRBG2025, Digitaal Vlaanderen). One request.
const WFS = 'https://geo.api.vlaanderen.be/VRBG2025/wfs?service=WFS&version=2.0.0&request=GetFeature' +
  '&typeNames=VRBG2025:RefgemG10&outputFormat=application/json&srsName=EPSG:4326&cql_filter=' + encodeURIComponent("NISCODE LIKE '24%'");
const gj = await (await fetch(WFS)).json();
const round = (c) => (typeof c[0] === 'number' ? [+c[0].toFixed(5), +c[1].toFixed(5)] : c.map(round));
const features = gj.features.map((f) => ({
  type: 'Feature',
  properties: { nis: f.properties.NISCODE, name: f.properties.NAAM },
  geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
}));
writeFileSync(new URL('../data/municipalities.geojson', import.meta.url), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log('municipalities', features.length);
