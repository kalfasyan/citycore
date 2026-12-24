#!/usr/bin/env node
// Opens the map for a city in a headless browser and checks that it works, so "open the page and
// look for console errors" is one command, not a judgement call.
//
//   npm run smoke -- <id>              (default: the selected city)
//   npm run smoke -- <id> --offline    block every outside host: checks only that the app itself
//                                      boots and draws its cards (deterministic, no network)
//   npm run smoke -- <id> --shot FILE  also save a screenshot of the drilled spot
//
// Checks, in order (each FAIL names the fix):
//   0. the start map (index.html) opens, and its country leads to this city's own page
//   1. the page loads with no uncaught JavaScript error
//   2. no file of the site itself is missing (404 on our own origin)
//   3. the title names the city
//   4. the welcome card lists the city's tryHere spots, and clicking the first opens a core sample
//      with the Nearby, Sky and Surface strata, plus one per stratum that has a city layer
//   5. every map layer can be switched on and off from the layer list, the address follows and the
//      map key shows it
// Outside services that fail (blocked network, a busy server) are listed as warnings, not failures.
//
// Needs Playwright with a browser (`npm i -D playwright && npx playwright install chromium` if missing).
// Exit code: 0 pass, 1 fail, 3 Playwright not available (skipped).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const offline = args.includes('--offline');
const shotAt = args.indexOf('--shot');
const shot = shotAt >= 0 ? args[shotAt + 1] : null;
const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--shot') || process.env.CITYCORE_CITY || '';
if (id) process.env.CITYCORE_CITY = id;
const { CITY, STRATA } = await import('../js/config.js');
const { CITY_ID } = await import('../js/city.js'); // the folder name (the template's CITY.id is utrecht)

let chromium;
// import() first; then require(), which also finds a globally installed Playwright (NODE_PATH).
try { ({ chromium } = await import('playwright')); } catch {
  try { ({ chromium } = (await import('node:module')).createRequire(import.meta.url)('playwright')); } catch { /* below */ }
}
if (!chromium) {
  console.log('SKIPPED: Playwright is not installed here. Install it (npm i -D playwright && npx playwright install chromium),\n'
    + `or check by hand: npm run serve, open http://localhost:8765/?city=${CITY.id}, click a spot, read the console.`);
  process.exit(3);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.tif': 'image/tiff' };
const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
  if (/[/\\]$/.test(path)) path += 'index.html'; // a city's own page, <id>/, as GitHub Pages serves it
  if (path.startsWith('..')) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(0);
const port = server.address().port;
const origin = `http://localhost:${port}`;

const fails = [];
const warns = [];
const fail = (what, fix) => fails.push(`${what}\n        fix: ${fix}`);
let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  if (offline) await page.route((u) => !String(u).startsWith(origin), (r) => r.abort());
  page.on('pageerror', (e) => fail(`uncaught error: ${e.message.split('\n')[0]}`, 'open the browser console for the stack; a city file value of the wrong shape is the usual cause (npm run check-city)'));
  page.on('response', (r) => {
    if (r.url().startsWith(origin) && r.status() === 404 && !/favicon/.test(r.url())) {
      const p = r.url().slice(origin.length);
      if (p.startsWith('/data/osm/')) warns.push(`no saved copy ${p} (the map asks Overpass live): CITYCORE_CITY=${CITY.id} node scripts/fetch-osm.mjs`);
      // Saved monthly for every city with data/osm/<id>/ (overture-snapshot.yml): a new city has none yet.
      else if (p.startsWith('/data/overture/')) warns.push(`no Overture places yet, ${p}: the monthly refresh makes it, the map does without`);
      else fail(`missing file ${p}`, 'a path in the city file (worldcover.file, a feeds/ file) or a locale is wrong');
    }
  });
  page.on('requestfailed', (r) => { if (!offline && !r.url().startsWith(origin)) warns.push(`outside request failed: ${new URL(r.url()).host} (${r.failure()?.errorText})`); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) warns.push(`console error: ${m.text().slice(0, 200)}`); });

  // The template profile is not on the start map.
  if (CITY_ID !== '_template') {
    await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('body.ready', { timeout: 10000 }).catch(() => fail('the start map does not start', 'see errors above; js/start.js'));
    await page.click(`#start-list [data-country="${CITY.country}"]`, { timeout: 3000 }).catch(() => fail(`the start map has no button for ${CITY.country}`, 'npm run brand'));
    const link = `#start a[data-city="${CITY_ID}"]:visible`;
    await page.waitForSelector(link, { timeout: 5000 }).catch(() => {});
    await page.locator(link).first().click({ timeout: 3000 }).catch(() => fail(`the start map does not offer ${CITY.name}`, 'npm run brand'));
    await page.waitForURL(`${origin}/${CITY_ID}/**`, { timeout: 5000 }).then(() => console.log(`  start map: ${CITY.country}, ${CITY.name}, its page`), () => fail(`the start map does not open /${CITY_ID}/`, 'openCity in js/start.js'));
  }

  await page.goto(`${origin}/city.html?city=${CITY_ID}&lang=en`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const title = await page.title();
  if (!title.includes(CITY.name)) fail(`the title is "${title}", without ${CITY.name}`, 'the app did not start (see errors above), or CITY.name is wrong');

  const tryButtons = await page.locator('#try button').count();
  if (tryButtons !== (CITY.tryHere || []).length) fail(`the welcome card shows ${tryButtons} spots, the city lists ${(CITY.tryHere || []).length}`, 'the app did not finish starting (see errors above)');
  if (tryButtons) {
    await page.locator('#try button').first().click();
    await page.waitForSelector('#core:not([hidden]) .stratum', { timeout: 10000 }).catch(() => {});
    const shown = await page.$$eval('#strata .stratum', (els) => els.map((e) => e.id.slice(3)));
    const want = STRATA.map((s) => s.id).filter((s) => s !== 'home');
    const missing = want.filter((s) => !shown.includes(s));
    if (missing.length) fail(`the core sample lacks the strata ${missing.join(', ')} (shows: ${shown.join(', ') || 'nothing'})`, 'see errors above; every OVERLAYS group must be a stratum id');
    await page.waitForTimeout(offline ? 1500 : 8000); // let the cards ask their services
    const cards = await page.$$eval('#strata .card', (els) => els.length).catch(() => 0);
    console.log(`  core sample: ${shown.length} strata, ${cards} cards`);
    if (shot) { await page.screenshot({ path: shot }); console.log(`  screenshot: ${shot}`); }
  }

  // Switch every map layer on and off the way the layer list does, and check the address follows.
  const ids = await page.$$eval('#layers-body input[type="checkbox"]', (els) => els.map((e) => e.value).filter(Boolean));
  if (!ids.length) fail('the layer list is empty', 'see errors above; OVERLAYS in js/config.js and the city file draw it');
  let toggled = 0;
  for (const id of ids) {
    const flip = (on) => page.evaluate(([v, on]) => {
      const input = document.querySelector(`#layers-body input[value="${v}"]`);
      if (!input || input.checked === on) return;
      input.checked = on;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, [id, on]);
    await flip(true);
    await page.waitForTimeout(150);
    const onHash = await page.evaluate(() => location.hash);
    const kept = await page.evaluate((v) => document.querySelector(`#layers-body input[value="${v}"]`)?.checked, id);
    const keyShown = await page.evaluate(() => !document.querySelector('#legends')?.hidden && !!document.querySelector('#legends-body .lg'));
    const said = await page.evaluate((v) => document.querySelector(`[data-layer="${v}"] .status`)?.textContent?.trim() || '', id);
    if (!kept) {
      // The app switched it back off: its source did not answer. Expected offline; a fault online.
      if (offline) { warns.push(`layer ${id} needs its outside service, so it stays off offline`); continue; }
      fail(`the layer ${id} switched itself off again`, 'its service did not answer; see the warnings and the layer status in the list');
      continue;
    }
    await flip(false);
    await page.waitForTimeout(150);
    const offHash = await page.evaluate(() => location.hash);
    const listed = (h) => (new URLSearchParams(h.slice(1)).get('l') || '').split(',').includes(id);
    // Offline, a layer whose source did not answer says so in its status line and stays out of the address.
    if (!listed(onHash) && offline && /did not answer|not available|could not|loading/i.test(said)) { warns.push(`layer ${id} did not load offline: "${said}"`); continue; }
    if (listed(onHash) && !keyShown) fail(`the map key stays empty with the layer ${id} on`, 'see errors above; renderLegends in js/legend-panel.js');
    if (!listed(onHash) || listed(offHash)) fail(`switching the layer ${id} on and off does not show in the address (${onHash} / ${offHash})`, 'see errors above; toggleOverlay in js/overlays.js and writeHash in js/app.js');
    else toggled++;
  }
  console.log(`  layers: ${toggled} of ${ids.length} switched on and off${toggled < ids.length && offline ? ' (the rest need the network)' : ''}`);
} catch (e) {
  fail(`the smoke test itself broke: ${e.message.split('\n')[0]}`, 'if the browser is missing: npx playwright install chromium, or set CHROMIUM_PATH');
} finally {
  await browser?.close();
  server.close();
}

const uniq = [...new Set(warns)];
console.log(`${CITY.name} (${CITY.id})${offline ? ', offline' : ''}: ${fails.length ? 'FAIL' : 'pass'}`);
for (const f of fails) console.log(`  FAIL ${f}`);
for (const w of uniq.slice(0, 15)) console.log(`  warn ${w}`);
if (uniq.length > 15) console.log(`  ... and ${uniq.length - 15} more warnings`);
process.exit(fails.length ? 1 : 0);
