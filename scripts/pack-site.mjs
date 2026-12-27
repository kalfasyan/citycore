#!/usr/bin/env node
// Makes the copy of the site that is published (.github/workflows/pages.yml): the files git knows, with the saved data
// compressed. GitHub Pages allows 1 GB for a site, and the saved data alone is more than that as plain JSON.
//
//   node scripts/pack-site.mjs <folder>   writes the site to a new, empty folder
//   node scripts/pack-site.mjs --check    only measures: how large the site and each city would be
//
// Both stop with an error when the site, or one city's saved data, is over its limit below. The repository keeps the
// plain files: git stores the changes in those far better than in compressed ones.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const SITE_LIMIT_MB = 900; // GitHub Pages: 1 GB
export const CITY_LIMIT_MB = 40; // one city's saved data, compressed
const SAVED = /^data\/(?:osm|overture|buildings)\/([^/]+)\/.+\.json$/;
const NOT_PUBLISHED = /^(?:\.github|\.claude|test)\/|^\.gitignore$/;

/** What becomes of a file: null (not published), or { to, city } with `city` set for saved data, which is compressed. */
export function plan(file) {
  if (NOT_PUBLISHED.test(file)) return null;
  const city = SAVED.exec(file)?.[1];
  return city ? { to: `${file}.gz`, city } : { to: file, city: null };
}

/** js/saved-files.js as the published site needs it. */
export function turnOn(source) {
  const out = source.replace('export const PACKED = false;', 'export const PACKED = true;');
  if (out === source) throw new Error('js/saved-files.js has no "export const PACKED = false;" to turn on');
  return out;
}

/** The limits that are passed, in words; [] when all is well. */
export function overLimit(total, cities) {
  const mb = (n) => Math.round(n / 1e6);
  return [
    ...(total > SITE_LIMIT_MB * 1e6 ? [`the site is ${mb(total)} MB (limit ${SITE_LIMIT_MB})`] : []),
    ...Object.entries(cities).filter(([, n]) => n > CITY_LIMIT_MB * 1e6).map(([id, n]) => `${id}: ${mb(n)} MB of saved data (limit ${CITY_LIMIT_MB}); take tighter bounds in cities/${id}/city.js`),
  ];
}

function main(arg) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const out = arg === '--check' ? null : arg;
  if (!arg || (out && existsSync(out) && readdirSync(out).length)) { console.error('usage: node scripts/pack-site.mjs <new, empty folder> | --check'); process.exit(2); }
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean);
  let total = 0; let plain = 0; const cities = {};
  for (const file of files) {
    const p = plan(file);
    if (!p) continue;
    const from = join(root, file);
    let body = readFileSync(from);
    plain += body.length;
    if (p.city) { body = gzipSync(body); cities[p.city] = (cities[p.city] || 0) + body.length; }
    if (file === 'js/saved-files.js') body = Buffer.from(turnOn(body.toString()));
    total += body.length;
    if (!out) continue;
    const to = join(out, p.to);
    mkdirSync(dirname(to), { recursive: true });
    if (p.city || file === 'js/saved-files.js') writeFileSync(to, body); else copyFileSync(from, to);
  }
  const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
  for (const [id, n] of Object.entries(cities).sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${id.padEnd(16)} ${mb(n)}`);
  console.log(`site: ${mb(total)} (${mb(plain)} before compressing), ${Object.keys(cities).length} cities`);
  const wrong = overLimit(total, cities);
  for (const w of wrong) console.error(`TOO LARGE: ${w}`);
  if (wrong.length) process.exit(1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]);
