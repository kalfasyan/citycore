// What is at the top of the repository, for city pages (<id>/index.html) and their aliases.
// Used by scripts/brand.mjs (to find stale alias pages) and lib/validate-city.js (to find collisions).
// No imports beyond node:fs, so brand can run before js/city-aliases.js exists.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** A name that may be a city id or an alias: lowercase letters, digits and dashes (same as js/city.js). */
export const ALIAS_ID = /^[a-z0-9][a-z0-9-]*$/;

/** Top-level folders that hold only a page written by npm run brand (index.html with the citycore-city meta). */
export function pageFolders(root) {
  return readdirSync(root, { withFileTypes: true }).filter((d) => {
    if (!d.isDirectory()) return false;
    const dir = join(root, d.name);
    const f = join(dir, 'index.html');
    return readdirSync(dir).length === 1 && existsSync(f) && statSync(f).isFile() && readFileSync(f, 'utf8').includes('name="citycore-city"');
  }).map((d) => d.name).sort();
}

/** Top-level names (folders and files, with the extension taken off files) that no city or alias page may take. */
export function reservedNames(root) {
  const pages = new Set(pageFolders(root));
  const out = new Set();
  for (const e of readdirSync(root, { withFileTypes: true })) {
    if (pages.has(e.name)) continue;
    out.add(e.name);
    if (e.isFile()) out.add(e.name.replace(/\.[^.]*$/, ''));
  }
  return out;
}
