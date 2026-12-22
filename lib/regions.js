// The region packs in regions/ (Node only: new-city and check-city read the folder; the map never does,
// a city file imports the packs it uses). How a pack meets a city: lib/city-parts.js.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REGIONS_DIR = join(ROOT, 'regions');

/** The ids of the packs: regions/<id>.js. `_template` is left out. */
export const listRegions = (dir = REGIONS_DIR) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('_')).map((f) => f.slice(0, -3)).sort() : []);

/** Every pack, loaded. */
export const loadRegions = (dir = REGIONS_DIR) => Promise.all(listRegions(dir).map((id) => import(pathToFileURL(join(dir, `${id}.js`)).href)));

/**
 * The packs for a place: same country, and one of its region codes (ISO 3166-2, e.g. GB-ENG) is among the
 * pack's `codes`. A pack without codes covers the whole country. With no code known, only those match: a layer
 * that may stop at a border is not guessed.
 */
export const regionsFor = ({ country, iso = [] }, packs) => packs.filter(({ REGION: r }) => r.country === country && (!r.codes || r.codes.some((c) => iso.includes(c))));

/** The name a city file imports a pack under: the last word of its id ('be-flanders' -> flanders). */
export const importName = (id) => id.split('-').slice(1).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('') || id;

/** The pack's layers whose saved file (REGION.saved) this city does not have yet. */
export const unsavedLayers = (region, id, root = ROOT) => Object.entries(region.saved || {}).filter(([, file]) => !existsSync(join(root, file.replaceAll('{id}', id)))).map(([layer]) => layer);
