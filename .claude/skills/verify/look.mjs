#!/usr/bin/env node
// Drives the map in a headless browser, step by step, for the feature you changed. `npm run smoke` walks one
// fixed path on a desktop screen; this walks the path you give it, on a phone, in the dark or in any language.
//
//   node .claude/skills/verify/look.mjs <city> [--hash 'l=flood'] [--lang nl] [--phone] [--dark] [--offline]
//        [--path review.html] [--out DIR] [step ...]
//
// Steps run in order. SEL is any Playwright selector (#btn-layers, text=Sources, ...):
//   click=SEL          press it (it must be visible and not covered)
//   type=SEL::words    type into a field            press=Enter      a key
//   spot               drill the city's first tryHere spot           tap=0.5,0.4      the screen at 50%, 40%
//   layer=ID           flip a map layer's switch in the layer list
//   wait=SEL or wait=1500 (ms)                      reload           load the page again
//   text=SEL           print what an element says   shot=NAME        save DIR/NAME.png
//
// Says FAIL, and exits 1, for: an uncaught error, a missing file of the site, a step that did not work, words such
// as "undefined" or "NaN" on the screen, a button or panel cut off by the edge of the screen. Outside services that fail are warnings.
// Exit code 2: bad usage. 3: no Playwright here.
//
// Nothing is ever sent to the shared database or any other inbox: every request that would write something is
// answered here with a made-up "saved" and printed as `held back`, so forms can be tried to the end.
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const opt = { hash: '', lang: 'en', path: '', out: join(tmpdir(), 'citycore-look') };
const flag = { phone: false, dark: false, offline: false };
const steps = [];
let city = '';
const usage = (why) => { console.error(`${why}\nusage: see the top of .claude/skills/verify/look.mjs`); process.exit(2); };
const args = process.argv.slice(2);
const STEPS = ['click', 'type', 'press', 'spot', 'tap', 'layer', 'wait', 'reload', 'text', 'shot'];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    if (k in flag) flag[k] = true;
    else if (k in opt && args[i + 1] !== undefined) opt[k] = args[++i];
    else usage(`unknown option, or no value: ${a}`);
  } else if (!city) city = a;
  else {
    const [, verb, value = ''] = a.match(/^([a-z]+)(?:=([\s\S]*))?$/) || [];
    if (!STEPS.includes(verb)) usage(`unknown step: ${a}`);
    steps.push({ verb, value, said: a });
  }
}
if (!city || !existsSync(join(ROOT, 'cities', city, 'city.js'))) usage(city ? `no cities/${city}/city.js` : 'which city?');

let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* below */ }
}
if (!chromium) { console.log('SKIPPED: Playwright is not installed here (see the top of scripts/smoke.mjs)'); process.exit(3); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  if (path === '' || /[/\\]$/.test(path)) path += 'index.html';
  if (path.startsWith('..')) { res.writeHead(403).end(); return; }
  try { const body = await readFile(join(ROOT, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(body); } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://localhost:${server.address().port}`;

const fails = new Set();
const warns = new Set();
const copies = new Set();
// The two services that are asked with a POST but only read: Overpass, and the satellite picture search.
const onlyReads = (u) => /\/interpreter$/.test(u.pathname) || /\/search$/.test(u.pathname);
let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const context = await browser.newContext({
    ...(flag.phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 860 } }),
    colorScheme: flag.dark ? 'dark' : 'light',
    serviceWorkers: 'block',
  });
  await context.route((u) => u.origin !== origin, async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method()) && !onlyReads(u)) {
      console.log(`  held back: ${req.method()} ${u.host}${u.pathname} ${(req.postData() || '').slice(0, 600)}`);
      return route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '[]' });
    }
    return flag.offline ? route.abort() : route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => fails.add(`uncaught error: ${(e.stack || e.message).split('\n').slice(0, 2).join(' ').replaceAll(origin, '')}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|CORS policy/.test(m.text())) warns.add(`console error: ${m.text().slice(0, 200)}`); });
  page.on('requestfailed', (r) => { const u = new URL(r.url()); if (!flag.offline && u.origin !== origin && r.failure()?.errorText !== 'net::ERR_ABORTED') warns.add(`outside request failed: ${u.host}`); });
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (u.origin !== origin || r.status() !== 404 || /favicon/.test(u.pathname)) return;
    // The map does without a saved copy (it asks Overpass live); anything else missing is a fault.
    if (/^\/data\/(osm|overture)\//.test(u.pathname)) copies.add(u.pathname.split('/').pop()); else fails.add(`missing file ${u.pathname}`);
  });

  // Looked at after every step, so a fault that a later step hides is still seen.
  const said = new Set();
  const inspect = async (when) => {
    const look = () => page.evaluate((width) => {
      // Controls cut off by the edge of the screen. Rows and panels that scroll or clip their own content are fine.
      const clips = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
      const cut = [...document.querySelectorAll('button, input, select, dialog[open], .panel')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 2 && r.height > 2 && r.right > 0 && r.left < width && (r.right > width + 1 || r.left < -1) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('#map, [aria-hidden="true"]') && !clips(e);
      });
      return {
        words: (document.body.innerText.match(/.{0,40}(?:\bundefined\b|\bNaN\b|\[object Object\]).{0,40}/g) || []).slice(0, 3),
        cut: cut.slice(0, 3).map((e) => (e.id ? `#${e.id}` : `${e.tagName.toLowerCase()} "${e.innerText.trim().slice(0, 30)}"`)),
      };
    }, page.viewportSize().width);
    let seen = await look();
    if (seen.cut.length) { await page.waitForTimeout(900); seen = await look(); } // a panel still sliding in is not cut off
    // Said once, at the step where it first shows.
    const say = (what) => { if (!said.has(what)) { said.add(what); fails.add(`after ${when}: ${what}`); } };
    for (const w of seen.words) say(`the screen says "${w.trim()}"`);
    for (const c of seen.cut) say(`${c} is cut off by the edge of the screen`);
  };
  const DO = {
    click: (v) => page.locator(v).first().click(),
    type: async (v) => { const [sel, words] = v.split('::'); await page.locator(sel).first().fill(words ?? ''); },
    press: (v) => page.keyboard.press(v),
    spot: async () => { await page.locator('#try button').first().click(); await page.waitForSelector('#core:not([hidden]) .stratum'); },
    tap: async (v) => { const [x, y] = v.split(',').map(Number); const s = page.viewportSize(); await page.mouse.click(x * s.width, y * s.height); },
    layer: (v) => page.evaluate((id) => {
      const i = document.querySelector(`#layers-body input[value="${CSS.escape(id)}"]`);
      if (!i) throw new Error(`no layer ${id} in the list`);
      i.checked = !i.checked;
      i.dispatchEvent(new Event('change', { bubbles: true }));
    }, v),
    wait: (v) => (/^\d+$/.test(v) ? page.waitForTimeout(Number(v)) : page.locator(v).first().waitFor()),
    reload: async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500); },
    text: async (v) => console.log(`  ${v} says: ${(await page.locator(v).first().innerText()).replace(/\s*\n\s*/g, ' | ').slice(0, 1200)}`),
    shot: async (v) => { await mkdir(opt.out, { recursive: true }); const f = join(opt.out, `${v}.png`); await page.screenshot({ path: f }); console.log(`  picture: ${f}`); },
  };

  await page.goto(`${origin}/${opt.path}?city=${city}&lang=${opt.lang}${opt.hash ? `#${opt.hash.replace(/^#/, '')}` : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await inspect('loading');
  for (const s of steps) {
    try { await DO[s.verb](s.value); } catch (e) {
      fails.add(`step ${s.said}: ${e.message.split('\n').filter((l) => l.trim() && !/Call log/.test(l)).slice(0, 1).join('')}${/intercepts pointer events/.test(e.message) ? ` (covered: ${e.message.match(/<[^>]+>[^\n]*intercepts pointer events/)?.[0].slice(0, 140)})` : ''}`);
      await DO.shot('failed-step');
      break; // the steps after it stand on it
    }
    await page.waitForTimeout(250);
    await inspect(s.said);
  }
  console.log(`  address: ${(await page.evaluate(() => location.pathname + location.search + location.hash))}`);
} catch (e) {
  fails.add(`the browser itself broke: ${e.message.split('\n')[0]}`);
} finally {
  await browser?.close();
  server.close();
}
console.log(`${city}${flag.phone ? ', phone' : ''}${flag.dark ? ', dark' : ''}, ${opt.lang}${flag.offline ? ', offline' : ''}: ${fails.size ? 'FAIL' : 'pass'}`);
for (const f of fails) console.log(`  FAIL ${f}`);
if (copies.size) console.log(`  warn no saved copy yet of ${copies.size} file(s) in data/ for ${city}: ${[...copies].slice(0, 6).join(', ')}`);
for (const w of [...warns].slice(0, 12)) console.log(`  warn ${w}`);
process.exit(fails.size ? 1 : 0);
