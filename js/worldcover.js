// ESA WorldCover 2021 (10 m land cover), from two public places, so one being down is not fatal:
//
// 1. Terrascope (VITO), which publishes it as a map service. Its documentation now lists
//    titiler.terrascope.be/wms with the layer below; the old WMS (services.terrascope.be/wms/v2,
//    layer WORLDCOVER_2021_MAP) that this map used is no longer listed and stopped working.
//    This is what the map draws first.
// 2. The original 3 x 3 degree Cloud-Optimised GeoTIFFs on AWS Open Data (bucket esa-worldcover),
//    read in the browser with the same code that draws the satellite image. Used when Terrascope
//    does not draw or does not answer a point query. No account or key for either.

export const WMS_URL = 'https://titiler.terrascope.be/wms';
export const WMS_LAYER = 'esa-worldcover-map-10m-2021-v2_map';
export const VIEWER = 'https://viewer.terrascope.be/?layer=esa-worldcover-map-10m-2021-v2_map';
const S3 = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map';

export const WORLDCOVER = { 10: 'Trees', 20: 'Shrubland', 30: 'Grassland', 40: 'Cropland', 50: 'Built-up', 60: 'Bare or sparse vegetation', 70: 'Snow and ice', 80: 'Open water', 90: 'Herbaceous wetland', 95: 'Mangroves', 100: 'Moss and lichen' };
// The official WorldCover colours.
export const PALETTE = {
  10: [0, 100, 0], 20: [255, 187, 34], 30: [255, 255, 76], 40: [240, 150, 255], 50: [250, 0, 0], 60: [180, 180, 180],
  70: [240, 240, 240], 80: [0, 100, 200], 90: [0, 150, 160], 95: [0, 207, 117], 100: [250, 230, 160],
};

// The file holding (lat, lon): tiles are named by their south-west corner, in steps of 3 degrees.
export function cogUrl(lat, lon) {
  const la = Math.floor(lat / 3) * 3;
  const lo = Math.floor(lon / 3) * 3;
  const ns = `${la < 0 ? 'S' : 'N'}${String(Math.abs(la)).padStart(2, '0')}`;
  const ew = `${lo < 0 ? 'W' : 'E'}${String(Math.abs(lo)).padStart(3, '0')}`;
  return `${S3}/ESA_WorldCover_10m_2021_v200_${ns}${ew}_Map.tif`;
}

// The files covering a lat/lon box [[s, w], [n, e]].
export function cogUrls([[s, w], [n, e]]) {
  const out = new Set();
  for (let la = Math.floor(s / 3) * 3; la < n; la += 3) for (let lo = Math.floor(w / 3) * 3; lo < e; lo += 3) out.add(cogUrl(la + 0.5, lo + 0.5));
  return [...out];
}

// The class code in an answer from the map service, whatever shape it comes in: a table, JSON or
// plain text. Takes the first number that is a WorldCover class.
export function codeFromText(text) {
  const plain = String(text).replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ');
  for (const m of plain.matchAll(/(?<![\w.-])(\d{2,3})(?:\.0+)?(?![\w.])/g)) if (WORLDCOVER[Number(m[1])]) return Number(m[1]);
  return null;
}
