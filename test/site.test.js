// Deployment values (repository, report database, donation link, ...) live in js/site.js only,
// so a fork changes one file. See "Running your own copy" in CONTRIBUTING.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../js/site.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [...['js', 'lib', 'cli', 'scripts'].flatMap((d) => readdirSync(join(ROOT, d))
  .filter((f) => /\.m?js$/.test(f)).map((f) => `${d}/${f}`)), 'index.html', 'city.html'];

test('deployment values appear only in js/site.js', () => {
  const values = [SITE.repo, SITE.vresto, SITE.donate, SITE.supabase?.url, SITE.supabase?.anonKey].filter(Boolean);
  const found = [];
  for (const f of FILES) {
    if (f === 'js/site.js') continue;
    const text = readFileSync(join(ROOT, f), 'utf8');
    for (const v of values) if (text.includes(v)) found.push(`${f}: ${v}`);
  }
  assert.deepEqual(found, [], 'import SITE from js/site.js instead');
});

test('the site config has what the app needs', () => {
  assert.match(SITE.repo, /^[\w.-]+\/[\w.-]+$/);
  assert.ok(SITE.docs.endsWith('/'));
  assert.ok(SITE.userAgent.length > 0);
});
