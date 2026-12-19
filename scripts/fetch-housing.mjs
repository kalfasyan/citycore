// The Statbel provider (js/housing.js): refreshes a city's home prices from Statbel's be.STAT
// tables (the same tables anyone can open in a browser), and the outlines of the areas they cover.
//
//   CITYCORE_CITY=<id> node scripts/fetch-housing.mjs        (needs Playwright here: npm i --no-save playwright && npx playwright install --with-deps chromium)
//
// Everything about the city comes from its HOUSING: the tables (types[].url and .name), the rows to
// open and to skip (statbel.open, statbel.skip), the outlines (statbel.outlines) and where to save
// them (prices, areas). be.STAT has no export for a drilled-down table, so this opens each table in
// a headless browser, expands the rows in statbel.open, and reads the table. It is polite on
// purpose: one table at a time, a pause between every click, and nothing run in parallel.
// Statbel publishes these figures once a quarter, so running this more than once a month is pointless.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { CITY, HOUSING } from '../js/config.js';
import { housingProviderId } from '../js/housing.js';

if (!HOUSING || housingProviderId(HOUSING) !== 'statbel' || !HOUSING.statbel) {
  console.error(`${CITY.name}: HOUSING does not use the statbel provider with statbel settings (cities/${CITY.id}/city.js). Nothing to do.`);
  process.exit(1);
}
const { open: OPEN, skip: SKIP, outlines: OUTLINES } = HOUSING.statbel;

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {
  console.error('Playwright is not installed in this repo. Run: npm i --no-save playwright && npx playwright install --with-deps chromium');
  process.exit(1);
}

const PAUSE = 4000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (s) => (s === '.' || s === '' ? null : Math.round(Number(s.replace(/\./g, '').replace(',', '.'))));
const isNum = (s) => s === '.' || /^[\d.]+(,\d+)?$/.test(s);
const QUARTER = { '1ste': 1, '2de': 2, '3de': 3, '4de': 4 };

async function readTable(page, url) {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
  await sleep(PAUSE);
  for (const label of OPEN) {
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
    if (!name || out[name] || SKIP?.test(name)) continue;
    out[name] = tail.map(num);
  }
  return { quarters, values: out };
}

const browser = await chromium.launch();
const page = await browser.newPage();
const result = { fetched: new Date().toISOString().slice(0, 10), quarters: null, types: {} };
for (const [id, t] of Object.entries(HOUSING.types)) {
  const { quarters, values } = await readTable(page, t.url);
  result.quarters = quarters;
  result.types[id] = { name: t.name, url: t.url, values };
  console.log(id, Object.keys(values).length, 'areas');
  await sleep(PAUSE);
}
await browser.close();
writeFileSync(new URL(`../${HOUSING.prices}`, import.meta.url), JSON.stringify(result, null, 1) + '\n');

// The outlines of the areas the prices are for, as GeoJSON in WGS84 (statbel.outlines). One request.
const gj = await (await fetch(OUTLINES.url)).json();
const round = (c) => (typeof c[0] === 'number' ? [+c[0].toFixed(5), +c[1].toFixed(5)] : c.map(round));
const features = gj.features.map((f) => ({
  type: 'Feature',
  properties: { nis: f.properties[OUTLINES.nis], name: f.properties[OUTLINES.name] },
  geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
}));
writeFileSync(new URL(`../${HOUSING.areas}`, import.meta.url), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log('municipalities', features.length);
