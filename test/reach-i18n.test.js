// Every travel mode reads in the visitor's language: its title ("Within a 5-minute walk"), its name
// on the mode buttons, how it travels ("by bike") and its hint. scripts/i18n-check.mjs then makes sure
// every other locale has the same keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRAVEL } from '../js/config.js';

const en = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));

test('every travel mode has its texts in locales/en.json', () => {
  for (const p of TRAVEL) {
    assert.ok(en[`reach.title.${p.id}`], `reach.title.${p.id}`);
    assert.ok(en[`reach.name.${p.id}`], `reach.name.${p.id}`);
    if (p.id !== 'dist') assert.ok(en[`reach.how.${p.id}`], `reach.how.${p.id}`);
    if (p.hint) assert.equal(en[`reach.hint.${p.id}`], p.hint, `reach.hint.${p.id}`);
    if (p.id !== 'dist') assert.ok(en[`reach.title.${p.id}`].includes('{n}'), `reach.title.${p.id} has {n}`);
  }
});

test('the map key names its marks through the locale, not in English', () => {
  const src = readFileSync(new URL('../js/legend.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /label: '(The spot you picked)'/);
  assert.doesNotMatch(src, /city limits`/);
});
