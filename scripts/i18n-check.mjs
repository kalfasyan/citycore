#!/usr/bin/env node
// Lists keys that a language is missing or has extra, compared with locales/en.json.
// Usage: node scripts/i18n-check.mjs        (exit code 1 when anything is missing)
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../locales/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const en = read('en.json');
let bad = 0;
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'en.json')) {
  const d = read(f);
  const missing = Object.keys(en).filter((k) => !(k in d));
  const extra = Object.keys(d).filter((k) => !(k in en));
  bad += missing.length;
  // A copy of en.json that was never translated passes the key check; say so (not an error).
  const same = Object.keys(en).filter((k) => d[k] === en[k] && /[a-z]{3}/i.test(en[k])).length;
  if (same > Object.keys(en).length / 2) console.log(`${f}: warning: ${same} of ${Object.keys(en).length} texts are still the English ones; translate the values`);
  console.log(`${f}: ${Object.keys(en).length - missing.length}/${Object.keys(en).length} translated` +
    (missing.length ? `\n  missing: ${missing.join(', ')}` : '') + (extra.length ? `\n  extra (not in en): ${extra.join(', ')}` : ''));
}
process.exit(bad ? 1 : 0);
