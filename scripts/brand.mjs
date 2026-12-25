#!/usr/bin/env node
// Writes the default city into the static text of city.html, the page every city's page is made from: the <title>, the meta description
// and every label whose English text names the city ({city} in locales/en.json).
//
// The page translates and fills in these texts itself when it loads (js/i18n.js), so a visitor
// always sees the city in the URL (?city=<id>). The static copy is for what reads the page without
// running it: search engines, link previews, browsers with JavaScript off. It names DEFAULT_CITY
// (js/city.js), the city that city.html and links from before the start map open.
//
//   node scripts/brand.mjs           rewrite city.html and what follows from it
//   node scripts/brand.mjs --check   exit 1 if one does not match (test/brand.test.js runs this)
//
// Publishing another city: set DEFAULT_CITY in js/city.js, run `npm run brand`, then `npm run check`.
//
// It also writes one page per city, <id>/index.html (cities/<id>/, not _template), so every city has an
// address of its own: SITE/<id>/. GitHub Pages only serves files, so the address needs a real
// file. Each is city.html with that city's name, a <base href="../"> (the page's files stay at the
// root, shared), <meta name="citycore-city"> (js/city.js reads it) and its own canonical address.
// A city may list other names, CITY.aliases (['antwerpen', 'anvers']). Each gets the same page at
// <alias>/index.html (the real id in the meta, the real city's address as canonical, so search engines
// see one page) and js/city-aliases.js, which js/city.js reads to open the city for ?city=<alias>.
// The front page, index.html, is the start map (js/start.js). It gets its list of cities from js/start-cities.js,
// also written here, from every city file and the region packs' REGION.overview.
// --check covers all of it, and lists alias folders that no city declares any more (delete them).
// Each page also names every module the app loads, so the browser fetches them at once (lib/preload.js):
// run npm run brand after adding, removing or renaming a file or an import in js/, lib/ or cities/.
// After adding a city: npm run brand (test/brand.test.js fails until the page exists).
import { readdirSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ALIAS_ID, pageFolders } from '../lib/city-pages.js';
import { resolveCity } from '../lib/city-parts.js';
import { loadRegions } from '../lib/regions.js';
import { withPreload } from '../lib/preload.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(ROOT, 'city.html');

const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** city.html with the static texts of `cityName` in English (the page's lang="en"). */
export function brand(html, cityName, en) {
  const fill = (key) => {
    if (!(key in en)) throw new Error(`locales/en.json has no "${key}" (named in index.html)`);
    return en[key].replaceAll('{city}', cityName);
  };
  const named = (key) => en[key]?.includes('{city}') || key === 'app.description';
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${escText(fill('app.title'))}</title>`);
  // Attributes: data-i18n-attr="aria-label:map.aria;title:x" on one tag.
  out = out.replace(/<[a-z][^>]*\sdata-i18n-attr="([^"]*)"[^>]*>/g, (tag, spec) => {
    for (const pair of spec.split(';')) {
      const [attr, key] = pair.split(':').map((x) => x.trim());
      if (!attr || !key || !named(key)) continue;
      const re = new RegExp(`(\\s${escRe(attr)}=")[^"]*(")`);
      if (!re.test(tag)) throw new Error(`city.html: a tag translates ${attr} (${key}) but has no static ${attr}="..."`);
      tag = tag.replace(re, `$1${escAttr(fill(key))}$2`);
    }
    return tag;
  });
  // Text and HTML content: <h1 data-i18n-html="brand.title">...</h1>, <p data-i18n="x">...</p>.
  out = out.replace(/<([a-z0-9]+)(\s(?:[^>]*?\s)?data-i18n(-html)?="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g, (all, tagName, attrs, html2, key) => (
    named(key) ? `<${tagName}${attrs}>${html2 ? fill(key) : escText(fill(key))}</${tagName}>` : all));
  return out;
}

/** The published address. */
export const SITE = 'https://citycore.dev/';

/** <id>/index.html: city.html for one city, at its own address, reading its files from the root. */
export function cityPage(html, id, cityName, en) {
  let out = withPreload(brand(html, cityName, en), ROOT, id);
  out = out.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <base href="../">\n  <meta name="citycore-city" content="${escAttr(id)}">`);
  out = out.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${SITE}${encodeURI(id)}/">`);
  // "Start over" goes back to this city's page, not the root (another city).
  out = out.replace(/(<a class="brand" href=")city\.html(")/, `$1${escAttr(id)}/$2`);
  if (!out.includes('name="citycore-city"') || !out.includes(`href="${escAttr(id)}/"`)) throw new Error('city.html changed: scripts/brand.mjs cityPage() no longer finds the charset meta or the brand link');
  return out;
}

/** The cities that get a page: every folder under cities/ with a city.js, but the template. */
export const pageCities = () => readdirSync(join(ROOT, 'cities'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== '_template' && existsSync(join(ROOT, 'cities', d.name, 'city.js'))).map((d) => d.name).sort();

/** js/start-cities.js: what the start map knows of each city without loading it. Sorted by name. */
export function startModule(mods, packs) {
  const wide = {}; // country -> [{ id (of the pack), name, country: [layer ids], region: [layer ids] }]
  for (const { REGION: r } of packs) if (r.overview) (wide[r.country] ||= []).push({ id: r.id, name: r.name, country: r.overview.country || [], region: r.overview.region || [] });
  const cities = mods.map((mod) => {
    const { CITY: C, OVERLAYS } = resolveCity(mod);
    const has = new Set(OVERLAYS.map((o) => o.id));
    const layers = ['radar', ...(wide[C.country] || []).flatMap((p) => [...p.country, ...p.region]).filter((id) => has.has(id))];
    return { id: C.id, name: C.name, country: C.country, center: C.center, zoom: C.zoom, bounds: C.bounds, layers };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const used = Object.fromEntries(Object.keys(wide).sort().filter((c) => cities.some((x) => x.country === c)).map((c) => [c, wide[c]]));
  const all = {}; // country -> its packs, for a tap outside the cities (js/start-spot.js)
  for (const { REGION: r } of packs) if (cities.some((c) => c.country === r.country)) (all[r.country] ||= []).push(r.id);
  return '// Written by npm run brand from cities/*/city.js and regions/*.js. Do not edit.\n'
    + '// The cities on the start map (js/start.js), the layers it can show over a whole country, and each country\'s region packs.\n'
    + `export const START_CITIES = [\n${cities.map((c) => `  ${JSON.stringify(c)},`).join('\n')}\n];\n`
    + `export const START_LAYERS = ${JSON.stringify(used)};\n`
    + `export const START_PACKS = ${JSON.stringify(Object.fromEntries(Object.entries(all).sort()))};\n`;
}

/** js/city-aliases.js: { alias: id }, sorted by alias. */
export function aliasesModule(map) {
  const body = Object.keys(map).sort().map((a) => `${a}: '${map[a]}'`).join(', ');
  return `// Written by npm run brand from CITY.aliases in cities/*/city.js. Do not edit.\nexport const CITY_ALIASES = { ${body} };\n`.replace('{  }', '{}');
}

/** { alias: id } from the cities' CITY.aliases. Throws on a name that npm run check-city would also reject. */
export function collectAliases(cities) {
  const map = {};
  for (const [id, list] of Object.entries(cities)) {
    for (const a of list ?? []) {
      if (typeof a !== 'string' || !ALIAS_ID.test(a)) throw new Error(`cities/${id}/city.js: alias ${JSON.stringify(a)} is not a lowercase id.\nFix: npm run check-city -- ${id}`);
      if (Object.hasOwn(map, a) || Object.hasOwn(cities, a)) throw new Error(`cities/${id}/city.js: alias "${a}" is already taken (by ${Object.hasOwn(map, a) ? `an alias of ${map[a]}` : 'a city'}).\nFix: npm run check-city -- ${id}`);
      map[a] = id;
    }
  }
  return map;
}

/** Top-level page folders that no city or alias declares any more. */
export const stalePages = (root, ids, aliases) => pageFolders(root).filter((f) => !ids.includes(f) && !Object.hasOwn(aliases, f));

async function main() {
  const { DEFAULT_CITY } = await import(pathToFileURL(join(ROOT, 'js', 'city.js')).href);
  const { CITY } = await import(pathToFileURL(join(ROOT, 'cities', DEFAULT_CITY, 'city.js')).href);
  const en = JSON.parse(readFileSync(join(ROOT, 'locales', 'en.json'), 'utf8'));
  const html = readFileSync(FILE, 'utf8');
  // city.html is not a page people are sent to by search engines: the default city's own address is.
  const next = withPreload(brand(html, CITY.name, en), ROOT, DEFAULT_CITY)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${SITE}${encodeURI(DEFAULT_CITY)}/">`);
  if (process.argv.includes('--check')) {
    if (next !== html) {
      console.error(`city.html does not match DEFAULT_CITY (${DEFAULT_CITY}, "${CITY.name}"), locales/en.json or the modules in js/ and lib/.\nFix: npm run brand`);
      process.exit(1);
    }
    console.log(`city.html names ${CITY.name} (DEFAULT_CITY ${DEFAULT_CITY}).`);
  } else if (next === html) console.log(`city.html is up to date (it names ${CITY.name}).`);
  else { writeFileSync(FILE, next); console.log(`city.html now names ${CITY.name} (DEFAULT_CITY ${DEFAULT_CITY}).`); }

  // One page per city, and one per alias (the same page: it shows the real city).
  const check = process.argv.includes('--check');
  const ids = pageCities();
  const cities = {};
  const names = {};
  const mods = [];
  for (const id of ids) {
    const mod = await import(pathToFileURL(join(ROOT, 'cities', id, 'city.js')).href);
    const C = mod.CITY;
    mods.push(mod);
    cities[id] = C.aliases;
    names[id] = C.name;
  }
  const aliases = collectAliases(cities);
  let stale = 0;
  const put = (dir, text, what) => {
    const file = join(ROOT, dir, 'index.html');
    const old = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (old === text) return;
    if (check) { console.error(`${dir}/index.html is ${old === null ? 'missing' : 'out of date'}.\nFix: npm run brand`); stale++; return; }
    mkdirSync(join(ROOT, dir), { recursive: true });
    writeFileSync(file, text);
    console.log(`${dir}/index.html written (${what}).`);
  };
  for (const id of ids) put(id, cityPage(next, id, names[id], en), names[id]);
  for (const [alias, id] of Object.entries(aliases)) put(alias, cityPage(next, id, names[id], en), `alias of ${id}`);

  for (const [name, text, from] of [
    ['city-aliases.js', aliasesModule(aliases), 'CITY.aliases in cities/*/city.js'],
    ['start-cities.js', startModule(mods, await loadRegions()), 'cities/*/city.js and regions/*.js'],
  ]) {
    const file = join(ROOT, 'js', name);
    if ((existsSync(file) ? readFileSync(file, 'utf8') : null) === text) continue;
    if (check) { console.error(`js/${name} does not match ${from}.\nFix: npm run brand`); stale++; } else { writeFileSync(file, text); console.log(`js/${name} written.`); }
  }

  const gone = stalePages(ROOT, ids, aliases);
  for (const f of gone) console.error(`${f}/ is a city page that no city or alias declares any more.\nFix: delete it (git rm -r ${f})`);
  if (stale || (check && gone.length)) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
