// A city's own page (<id>/index.html) has <base href="../"> so its files load from the root. A
// relative address written into the history (a bare "#p=..." or "?x") would resolve against that base
// and move the visitor to the front page, another city. So every history write names the full path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('history writes keep the page path (a bare "#..." would leave a city page)', () => {
  const bad = [];
  for (const f of readdirSync(new URL('../js/', import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8').split('\n').forEach((line, i) => {
      if (/history\.(replaceState|pushState)\(/.test(line) && !/pathname/.test(line)) bad.push(`js/${f}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(bad, [], 'write location.pathname + location.search + the hash');
});
