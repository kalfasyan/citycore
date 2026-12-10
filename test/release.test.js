import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compare, bump, plan, addToChangelog } from '../lib/release.js';

test('bump raises one part and resets the smaller ones', () => {
  assert.equal(bump('0.1.0', 'patch'), '0.1.1');
  assert.equal(bump('0.1.7', 'minor'), '0.2.0');
  assert.equal(bump('0.9.3', 'major'), '1.0.0');
  assert.equal(bump('0.1.0', 'current'), '0.1.0');
  assert.throws(() => bump('0.1', 'patch'), /not MAJOR\.MINOR\.PATCH/);
  assert.throws(() => bump('0.1.0', 'huge'), /patch, minor, major or current/);
});

test('versions sort as numbers, and v-tags parse', () => {
  assert.deepEqual(parse('v1.2.3'), [1, 2, 3]);
  assert.equal(parse('v1.2'), null);
  assert.deepEqual(['v0.10.0', 'v0.9.0', 'v0.2.1'].sort(compare), ['v0.2.1', 'v0.9.0', 'v0.10.0']);
});

test('plan: the first release, the next one, and refusals', () => {
  assert.deepEqual(plan('0.1.0', 'current', []), { version: '0.1.0', tag: 'v0.1.0', previous: null });
  assert.deepEqual(plan('0.1.0', 'minor', ['v0.1.0', 'not-a-version']), { version: '0.2.0', tag: 'v0.2.0', previous: 'v0.1.0' });
  assert.throws(() => plan('0.1.0', 'current', ['v0.1.0']), /already released/);
  assert.throws(() => plan('0.1.0', 'patch', ['v0.3.0']), /not newer than v0\.3\.0/);
});

test('the changelog gets the newest release on top, keeping the older ones', () => {
  const one = addToChangelog('', 'v0.1.0', '2026-12-10', '* First PR\n');
  assert.match(one, /^# Changelog\n/);
  assert.match(one, /## v0\.1\.0 \(2026-12-10\)\n\n\* First PR\n/);
  const two = addToChangelog(one, 'v0.2.0', '2026-12-20', '* Second PR');
  assert.ok(two.indexOf('## v0.2.0') < two.indexOf('## v0.1.0'));
  assert.equal(two.match(/^# Changelog/gm).length, 1);
  assert.match(two, /\* First PR/);
});

test('package.json carries a plain version for the release workflow', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(parse(version), `"${version}" is not MAJOR.MINOR.PATCH`);
});
