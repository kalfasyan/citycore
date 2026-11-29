// ESA WorldCover 2021 (10 m land cover).
//
// The map reads its own copy for the city: CITY.worldcover.file (for Leuven
// data/worldcover-leuven.tif, 50.6-51.15 N, 4.2-5.2 E), cut from ESA's original files on AWS Open Data (s3://esa-worldcover, v200/2021)
// by scripts/clip-worldcover.py. The map is fixed (2021), so the copy never goes stale.
// ESA's bucket cannot be read straight from a web page (it sends no CORS headers), and
// Terrascope's map service, which this used before, has moved and was not answering, hence
// the copy. The file is a Cloud-Optimised GeoTIFF with overviews, so the browser only fetches the
// parts on screen. The library and CLI (Node, no CORS) still ask Terrascope.

import { CITY } from './city.js';

export const FILE = CITY.worldcover?.file || null;
export const BOUNDS = CITY.worldcover?.bounds || null;
export const WMS_URL = 'https://titiler.terrascope.be/wms';
export const WMS_LAYER = 'esa-worldcover-map-10m-2021-v2_map';
export const VIEWER = 'https://viewer.terrascope.be/?layer=esa-worldcover-map-10m-2021-v2_map';

export const WORLDCOVER = { 10: 'Trees', 20: 'Shrubland', 30: 'Grassland', 40: 'Cropland', 50: 'Built-up', 60: 'Bare or sparse vegetation', 70: 'Snow and ice', 80: 'Open water', 90: 'Herbaceous wetland', 95: 'Mangroves', 100: 'Moss and lichen' };
// The official WorldCover colours.
export const PALETTE = {
  10: [0, 100, 0], 20: [255, 187, 34], 30: [255, 255, 76], 40: [240, 150, 255], 50: [250, 0, 0], 60: [180, 180, 180],
  70: [240, 240, 240], 80: [0, 100, 200], 90: [0, 150, 160], 95: [0, 207, 117], 100: [250, 230, 160],
};

// The class code in an answer from the map service, whatever shape it comes in: a table, JSON or
// plain text. Takes the first number that is a WorldCover class.
export function codeFromText(text) {
  const plain = String(text).replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ');
  for (const m of plain.matchAll(/(?<![\w.-])(\d{2,3})(?:\.0+)?(?![\w.])/g)) if (WORLDCOVER[Number(m[1])]) return Number(m[1]);
  return null;
}
