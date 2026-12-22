// The module preloads of index.html and the city pages, written by scripts/brand.mjs.
// The app is about a hundred small modules with no build step, and a browser finds each one only after
// reading the file that imports it: seven rounds of waiting on a phone before the map appears. Naming
// them all in the page lets it fetch them at once.
//
// A small script adds the <link rel="modulepreload"> lines, instead of plain lines in the page, on purpose:
// a script after a stylesheet waits for it, so a hundred modules never compete with the CSS that the first
// paint needs. As plain lines (also with fetchpriority="low") they made that paint about 2 s later.
//
// Node only (reads the files); not used by the page.
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

export const START = '<!-- preload: written by npm run brand, do not edit -->';
export const END = '<!-- /preload -->';
const BLOCK = new RegExp(`${START}[\\s\\S]*?${END}`);

/** The files a module imports as it loads (`import ... from`, `export ... from`, `import '...'`), not import(). */
export function staticImports(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...code.matchAll(/^\s*(?:import|export)\s(?:[\w$*{},\s]+?\sfrom\s*)?['"](\.{1,2}\/[^'"]+)['"]/gm)].map((m) => m[1]);
}

/** Every module reached from `entries` (paths from `root`), nearest first, each once. */
export function moduleGraph(root, entries) {
  const seen = new Set(entries);
  for (const file of seen) { // a Set grows while it is walked: breadth first
    for (const spec of staticImports(readFileSync(join(root, file), 'utf8'))) seen.add(posix.join(posix.dirname(file), spec));
  }
  return [...seen];
}

/** The preload script for the page of city `id`: the app, the city's own files, and the English texts, which
 * every language reads for what it lacks (js/i18n.js). */
export function preloadBlock(root, id) {
  const city = `cities/${id}/city.js`;
  // js/city.js imports the city's file by a name only known when it runs, so it is named here.
  const files = moduleGraph(root, ['js/main.js', ...(existsSync(join(root, city)) ? [city] : [])]).filter((f) => f !== 'js/main.js');
  return `${START}
  <script>(function(){function a(r,h,p){var l=document.createElement("link");l.rel=r;l.href=h;for(var k in p)l[k]=p[k];document.head.appendChild(l)}
  a("preload","locales/en.json",{as:"fetch",crossOrigin:"anonymous"});
  ${JSON.stringify(['js/main.js', ...files], null, 1).replace(/\n\s*/g, '\n  ')}.forEach(function(f){a("modulepreload",f)})})()</script>
  ${END}`;
}

/** `html` with its preload script written for city `id`. */
export function withPreload(html, root, id) {
  if (!BLOCK.test(html)) throw new Error(`index.html has no "${START}" ... "${END}" block in its <head>`);
  return html.replace(BLOCK, () => preloadBlock(root, id));
}

/** `html` without the generated script. */
export const withoutPreload = (html) => html.replace(BLOCK, '');
