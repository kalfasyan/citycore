// A small answer cache, so repeated questions about the same spot never reach the publishers twice.
//
// - In Node it is a folder of JSON files: $CITYCORE_CACHE_DIR (or the older $LEUVEN_CACHE_DIR), else $XDG_CACHE_HOME/citycore,
//   else ~/.cache/citycore. Set CITYCORE_CACHE_DIR=off (or call setCacheDir(null)) to disable it.
// - In a browser it uses localStorage (keys "<city id>.lib.<key>") when it is available, and otherwise only memory.
//
// Keys are short strings; each entry stores the time it was written and is ignored once older
// than the `ttl` the caller passes.

import { CITY } from '../js/city.js';

const IN_NODE = typeof process !== 'undefined' && !!process.versions?.node && typeof window === 'undefined';
const memory = new Map();
let dir; // undefined: not decided yet; null: no disk cache
let fs; let path; let crypto;

async function nodeDir() {
  if (dir !== undefined) return dir;
  if (!IN_NODE) return (dir = null);
  fs = await import('node:fs/promises');
  path = await import('node:path');
  crypto = await import('node:crypto');
  const os = await import('node:os');
  const env = process.env;
  const setting = env.CITYCORE_CACHE_DIR ?? env.LEUVEN_CACHE_DIR;
  if (setting === 'off') return (dir = null);
  dir = setting || path.join(env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'citycore');
  return dir;
}

// Browser keys start with the city id, like the map's own cache (js/data.js), so two cities on one
// site never read each other's answers.
export const storageKey = (key) => `${CITY.id}.lib.${key}`;

export function setCacheDir(d) { dir = d ?? null; }

async function read(key) {
  if (memory.has(key)) return memory.get(key);
  const d = await nodeDir();
  if (d) {
    try { return JSON.parse(await fs.readFile(file(d, key), 'utf8')); } catch { return null; }
  }
  if (!IN_NODE) {
    try { return JSON.parse(globalThis.localStorage?.getItem(storageKey(key))); } catch { return null; }
  }
  return null;
}

async function write(key, entry) {
  memory.set(key, entry);
  if (memory.size > 500) memory.delete(memory.keys().next().value);
  const d = await nodeDir();
  if (d) {
    try {
      await fs.mkdir(d, { recursive: true });
      await fs.writeFile(file(d, key), JSON.stringify(entry));
    } catch { /* read-only or full: memory still works */ }
  } else if (!IN_NODE) {
    try { globalThis.localStorage?.setItem(storageKey(key), JSON.stringify(entry)); } catch { /* full or blocked */ }
  }
}

function file(d, key) {
  const safe = key.replace(/[^a-z0-9._-]+/gi, '_').slice(0, 80);
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 10);
  return path.join(d, `${safe}.${hash}.json`);
}

// Return the cached value for `key` if it is younger than `ttl` ms, else run `fn`, store and return it.
// Failures are not cached.
export async function cached(key, ttl, fn) {
  const hit = await read(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const v = await fn();
  await write(key, { t: Date.now(), v });
  return v;
}
