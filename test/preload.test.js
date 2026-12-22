// The pages name every module the app loads, so the browser fetches them at once (lib/preload.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moduleGraph, preloadBlock, staticImports, withPreload, withoutPreload } from '../lib/preload.js';
import { DEFAULT_CITY } from '../js/city.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');

test('index.html preloads the modules of today (changed an import? run npm run brand)', () => {
  assert.equal(withPreload(html, ROOT, DEFAULT_CITY), html, 'index.html is out of date: run npm run brand');
});

test('static imports are found in every form, and import() and comments are not', () => {
  assert.deepEqual(staticImports([
    "import { a } from './a.js';", "import * as b from '../b.js';", "import './c.js';", "export { d } from './d.js';",
    "import { e,", "  f as g } from './e.js';", "import { readFileSync } from 'node:fs';",
    "// import { x } from './x.js';", "const y = import('./y.js');", "export const z = './z.js';", "/*", "import './w.js';", "*/",
  ].join('\n')), ['./a.js', '../b.js', './c.js', './d.js', './e.js']);
});

test('the module graph holds existing files, each once, and no optional part', () => {
  const files = moduleGraph(ROOT, ['js/main.js']);
  assert.equal(new Set(files).size, files.length);
  for (const f of files) assert.ok(existsSync(join(ROOT, f)), `${f} does not exist`);
  assert.ok(files.includes('js/app.js') && files.includes('lib/geo.js'));
  // What js/main.js loads with import() is optional or loaded later: never in the list.
  const later = [...readFileSync(join(ROOT, 'js/main.js'), 'utf8').matchAll(/\bimport\('\.\/([^']+)'\)/g)].map((m) => `js/${m[1]}`);
  assert.ok(later.length > 0);
  for (const f of later) assert.ok(!files.includes(f), `${f} is loaded only when asked for`);
});

test('the preloads come after the stylesheets, so they never hold up the first paint', () => {
  assert.ok(html.indexOf('<!-- preload') > html.lastIndexOf('rel="stylesheet"'));
  assert.ok(!withoutPreload(html).includes('modulepreload'));
});

test('a city without a file yet still gets the app itself', () => {
  assert.ok(!preloadBlock(ROOT, 'no-such-city').includes('cities/'));
});
