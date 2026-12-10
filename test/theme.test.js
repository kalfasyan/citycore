// The light / dark / auto switch (js/theme.js): one attribute decides, set before the first paint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveTheme, themeChoice, isDark, CHOICES } from '../js/theme.js';

const root = new URL('..', import.meta.url).pathname;
const files = async (dir, ext) => (await readdir(join(root, dir))).filter((f) => f.endsWith(ext)).map((f) => `${dir}/${f}`);

test('a forced look wins; auto follows the device', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('auto', true), 'dark');
  assert.equal(resolveTheme('auto', false), 'light');
});

test('a missing or unknown choice means auto', () => {
  for (const c of [undefined, null, '', 'Dark', 'sepia']) {
    assert.equal(resolveTheme(c, true), 'dark');
    assert.equal(resolveTheme(c, false), 'light');
  }
});

test('outside a browser the module still loads: auto, light', () => {
  assert.deepEqual(CHOICES, ['auto', 'light', 'dark']);
  assert.equal(themeChoice(), 'auto');
  assert.equal(isDark(), false);
});

test('no stylesheet uses prefers-color-scheme: dark rules key on data-theme', async () => {
  for (const f of await files('css', '.css')) {
    assert.ok(!/prefers-color-scheme/.test(await readFile(join(root, f), 'utf8')), `${f} must use :root[data-theme="dark"]`);
  }
});

test('only js/theme.js and the pages\' boot script read the media query', async () => {
  for (const f of [...await files('js', '.js'), ...await files('lib', '.js')]) {
    if (f === 'js/theme.js') continue;
    assert.ok(!/prefers-color-scheme/.test(await readFile(join(root, f), 'utf8')), `${f} must use js/theme.js`);
  }
});

test('every page with the site styles sets data-theme before its stylesheets', async () => {
  const pages = (await readdir(root)).filter((f) => f.endsWith('.html'));
  let n = 0;
  for (const f of pages) {
    const html = await readFile(join(root, f), 'utf8');
    if (!/css\/(style|review)\.css/.test(html)) continue;
    n++;
    const boot = html.indexOf('citycore.theme');
    assert.ok(boot > 0, `${f} needs the theme boot script`);
    assert.ok(boot < html.search(/<link rel="stylesheet"/), `${f}: the boot script comes before the stylesheets`);
    assert.match(html.slice(html.lastIndexOf('<script', boot), boot), /^<script>/, `${f}: inline and synchronous (no defer, no module)`);
  }
  assert.ok(n >= 4, 'index, review, privacy and trailer');
});

test('every dark rule hangs on the attribute, never on a bare selector', async () => {
  // The dark token block must sit on :root itself, not a descendant.
  const css = await readFile(join(root, 'css/style.css'), 'utf8');
  assert.match(css, /^:root\[data-theme="dark"\] \{/m);
  assert.ok(!/:root \[data-theme/.test(css), 'the attribute is on the same element as :root');
});
