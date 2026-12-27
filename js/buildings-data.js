// The city's saved buildings, loaded in the browser: the index and the cells, each fetched once and
// kept. Used by the "Buildings by height" map layer (js/buildings-layer.js) and the 3D view.
// The cells are the site's own files (data/buildings/<id>/, refreshed monthly by scripts/fetch-buildings.py),
// so this asks no outside service. Reading them back is lib/buildings.js.

import { CITY } from './config.js';
import { savedJson } from './saved-files.js';
import { cellBox, cellsFor, decodeCell } from '../lib/buildings.js';

const BASE = new URL(`../data/buildings/${CITY.id}/`, import.meta.url).href;
const jsonOrNull = (url) => savedJson(url).catch(() => null);

let indexPromise = null; // index.json, or null when the city has no saved buildings
/** The saved index ({ origin, cell, q, classes, cells, release... }), or null. */
export function buildingIndex() {
  indexPromise ||= jsonOrNull(`${BASE}index.json`).then((i) => (i?.cells ? i : null));
  return indexPromise;
}

const cells = new Map(); // cell name -> Promise of its decoded buildings
/** One saved cell, decoded: [{ ring, h, from, height, floors }]. A cell that cannot be read is [] and is asked again next time. */
export function loadCell(name, index) {
  if (!cells.has(name)) {
    cells.set(name, jsonOrNull(`${BASE}${name}.json`).then((json) => {
      if (!json) { cells.delete(name); return []; }
      return decodeCell(json, index);
    }));
  }
  return cells.get(name);
}

/** The saved cells a lat/lon box needs, as [{ name, box, buildings }]; [] when nothing is saved. */
export async function savedCells(bb) {
  const index = await buildingIndex();
  if (!index) return [];
  return Promise.all(cellsFor(bb, index).map(async (name) => ({ name, box: cellBox(name, index), buildings: await loadCell(name, index) })));
}

/** Where the saved buildings come from, for the credit line: { release, source, licence }, or null. */
export async function buildingSource() {
  const index = await buildingIndex();
  return index ? { release: index.release, source: index.source, licence: index.licence } : null;
}
