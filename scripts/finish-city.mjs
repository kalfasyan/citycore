#!/usr/bin/env node
// Every check of AGENTS.md step 8 for one city, in one go, with one line per check:
//
//   npm run finish-city -- <id>             before a pull request
//   npm run finish-city -- <id> --offline   the browser check with every outside service blocked
//
// Writes the city's page first (npm run brand). Stops at nothing: it runs them all and lists what failed,
// with the output of each failed one. Exit code: 0 all passed, 1 something failed, 2 bad usage.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
if (!id || !existsSync(join(ROOT, 'cities', id, 'city.js'))) {
  console.error(id ? `cities/${id}/city.js does not exist. Make it: npm run new-city -- ${id} --name "<Name>" --country <CC>` : 'usage: npm run finish-city -- <id> [--offline]');
  process.exit(2);
}
const env = { ...process.env };
delete env.CITYCORE_CITY; // the default city, unless a step says otherwise
const STEPS = [
  ['page', 'the city\'s own address', ['scripts/brand.mjs']],
  ['city', 'the city file', ['scripts/check-city.mjs', id]],
  ['words', 'translations', ['scripts/i18n-check.mjs']],
  ['tests', 'all tests', ['--test']],
  ['tests-city', `all tests, as ${id}`, ['--test'], { CITYCORE_CITY: id }],
  ['browser', 'the map in a browser', ['scripts/smoke.mjs', id, ...(args.includes('--offline') ? ['--offline'] : [])]],
];
const failed = [];
for (const [name, what, cmd, more] of STEPS) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, cmd, { cwd: ROOT, encoding: 'utf8', env: { ...env, ...more }, maxBuffer: 64e6 });
  const skipped = name === 'browser' && r.status === 3;
  const warnings = name === 'city' ? (r.stdout.match(/^ {2}warn /gm) || []).length : 0;
  console.log(`${skipped ? 'skip' : r.status === 0 ? 'ok  ' : 'FAIL'}  ${what} (${((Date.now() - t0) / 1000).toFixed(0)} s)${skipped ? ': Playwright is not installed, open the map by hand' : ''}${warnings ? `, ${warnings} warning(s): fix them or explain them in cities/${id}/DATA.md` : ''}`);
  if (warnings && r.status === 0) console.log(r.stdout.split('\n').filter((l) => /^ {2}warn |^ {8}fix:/.test(l)).join('\n'));
  if (r.status !== 0 && !skipped) {
    failed.push(what);
    const out = `${r.stdout}\n${r.stderr}`.trim().split('\n');
    // Of the tests only the failures, of the rest the last lines.
    const first = name.startsWith('tests') ? out.filter((l) => /^\s*not ok|^\s+error:|fix:|ERROR/.test(l)) : [];
    console.log((first.length ? first.slice(0, 30) : out.slice(-30)).map((l) => `      ${l}`).join('\n'));
  }
}
console.log(failed.length ? `\nNot done yet: ${failed.join(', ')}.` : `\nAll done. Commit cities/${id}/, ${id}/index.html and data/osm/${id}/ (AGENTS.md step 8 lists the rest) and open a pull request.`);
process.exit(failed.length ? 1 : 0);
