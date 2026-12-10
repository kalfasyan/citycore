#!/usr/bin/env node
// The steps of a release that need logic, for .github/workflows/release.yml (docs/RELEASING.md).
//   node scripts/release.mjs plan <patch|minor|major|current>
//       prints version=, tag= and previous= lines (for $GITHUB_OUTPUT); fails if the tag exists
//   node scripts/release.mjs changelog <tag> <notes-file>
//       puts the notes on top of CHANGELOG.md, dated today (UTC)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { plan, addToChangelog } from '../lib/release.js';

const [cmd, a, b] = process.argv.slice(2);
const root = new URL('../', import.meta.url);

try {
  if (cmd === 'plan') {
    const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
    const tags = execFileSync('git', ['tag', '--list', 'v*'], { encoding: 'utf8' }).split('\n').filter(Boolean);
    const p = plan(version, a, tags);
    console.log(`version=${p.version}\ntag=${p.tag}\nprevious=${p.previous || ''}`);
  } else if (cmd === 'changelog') {
    const file = new URL('CHANGELOG.md', root);
    const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
    writeFileSync(file, addToChangelog(old, a, new Date().toISOString().slice(0, 10), readFileSync(b, 'utf8')));
  } else {
    throw new Error('usage: release.mjs plan <patch|minor|major|current> | changelog <tag> <notes-file>');
  }
} catch (e) {
  console.error(`release: ${e.message}`);
  process.exit(1);
}
