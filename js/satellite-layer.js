// Draws a Sentinel-2 true-colour image on the Leaflet map, straight from its Cloud-Optimised
// GeoTIFF on AWS Open Data, with no tile server in between.
//
// Ported from Vresto Lite's MapLibre renderer (github.com/kalfasyan/vresto, web/cog.js), which
// this map cannot import as is because it draws with Leaflet, not MapLibre. The maths is the same:
// each 256 px Web Mercator tile's corners are mapped into the scene's UTM zone, the matching
// window is read from the COG overview closest to the tile's resolution (only those bytes are
// fetched, with HTTP range requests), and every pixel is sampled from it. Black pixels are the
// scene's no-data collar and stay transparent.
//
// geotiff.js and proj4 (vendor/) are loaded only when someone turns the image on.

const TILE = 256;
const GRID = 16; // UTM coordinates are computed exactly on a 17x17 grid and interpolated between.
const R = 6378137;
const HALF = Math.PI * R;

let libs = null;
function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => fail(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
}
export function loadLibs() {
  libs ??= Promise.all([
    window.GeoTIFF || loadScript(new URL('../vendor/geotiff/geotiff.js', import.meta.url).href),
    window.proj4 || loadScript(new URL('../vendor/proj4/proj4.js', import.meta.url).href),
  ]).catch((e) => { libs = null; throw e; });
  return libs;
}

const cogs = new Map(); // href -> Promise<{ levels, ox, oy, width, height }>
let pool = null; // decoder workers, so decoding never blocks panning

export function openCog(href) {
  if (!cogs.has(href)) {
    const opened = (async () => {
      // Our own file may be served by a dev server without range requests (python -m http.server):
      // then read it whole. Real hosts (GitHub Pages, S3) answer ranges.
      const own = new URL(href, location.href).origin === location.origin;
      let tiff;
      try {
        tiff = await window.GeoTIFF.fromUrl(href, { allowFullFile: false });
        await tiff.getImage(0);
      } catch (e) {
        if (!own) throw e;
        const r = await fetch(href);
        if (!r.ok) throw e;
        tiff = await window.GeoTIFF.fromArrayBuffer(await r.arrayBuffer());
      }
      const count = await tiff.getImageCount();
      const images = await Promise.all([...Array(count).keys()].map((i) => tiff.getImage(i)));
      const base = images[0];
      const [ox, oy] = base.getOrigin();
      const baseRes = base.getResolution()[0];
      // Overviews carry no georeferencing of their own; derive it from the full-resolution image.
      const levels = images
        .map((image) => ({ image, res: (baseRes * base.getWidth()) / image.getWidth() }))
        .sort((a, b) => a.res - b.res);
      return { levels, ox, oy, width: base.getWidth() * baseRes, height: base.getHeight() * baseRes };
    })();
    opened.catch(() => cogs.delete(href)); // let a later tile retry a failed open
    cogs.set(href, opened);
    if (cogs.size > 4) cogs.delete(cogs.keys().next().value);
  }
  return cogs.get(href);
}

function utmDef(epsg) {
  if (epsg === 4326) return 'EPSG:4326'; // already lon/lat (ESA WorldCover tiles)
  const zone = epsg % 100;
  const south = Math.floor(epsg / 100) === 327 ? ' +south' : '';
  return `+proj=utm +zone=${zone}${south} +datum=WGS84 +units=m +no_defs`;
}

// RGBA pixels of one Web Mercator tile, or null when the scene does not reach it. With a
// palette ({value: [r, g, b]}) the file is read as one band of class codes and coloured with it
// (codes not in the palette stay transparent); without one it is a true-colour RGB image.
export async function renderTile(href, epsg, z, x, y, signal, palette = null) {
  const cog = await openCog(href);
  const toUtm = window.proj4('EPSG:4326', utmDef(epsg)).forward;

  const size = (2 * HALF) / 2 ** z;
  const left = -HALF + x * size;
  const top = HALF - y * size;
  const n = GRID + 1;
  const gx = new Float64Array(n * n);
  const gy = new Float64Array(n * n);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const mx = left + (i / GRID) * size;
      const my = top - (j / GRID) * size;
      const lon = (mx / R) * (180 / Math.PI);
      const lat = (2 * Math.atan(Math.exp(my / R)) - Math.PI / 2) * (180 / Math.PI);
      const [ux, uy] = toUtm([lon, lat]);
      const k = j * n + i;
      gx[k] = ux;
      gy[k] = uy;
      if (ux < minX) minX = ux;
      if (ux > maxX) maxX = ux;
      if (uy < minY) minY = uy;
      if (uy > maxY) maxY = uy;
    }
  }

  const x0 = cog.ox, y1 = cog.oy, x1 = cog.ox + cog.width, y0 = cog.oy - cog.height;
  if (maxX <= x0 || minX >= x1 || maxY <= y0 || minY >= y1) return null;

  // Coarsest overview that is still at least as sharp as the tile.
  const wanted = (maxX - minX) / TILE;
  let level = cog.levels[0];
  for (const candidate of cog.levels) if (candidate.res <= wanted) level = candidate;
  const { image, res } = level;

  const px0 = Math.max(0, Math.floor((minX - x0) / res));
  const py0 = Math.max(0, Math.floor((y1 - maxY) / res));
  const px1 = Math.min(image.getWidth(), Math.ceil((maxX - x0) / res));
  const py1 = Math.min(image.getHeight(), Math.ceil((y1 - minY) / res));
  if (px1 <= px0 || py1 <= py0) return null;

  const data = await image.readRasters({
    window: [px0, py0, px1, py1], samples: palette ? [0] : [0, 1, 2], interleave: true,
    pool: (pool ??= new window.GeoTIFF.Pool()), signal,
  });
  const ww = px1 - px0, wh = py1 - py0;

  const out = new Uint8ClampedArray(TILE * TILE * 4);
  const step = TILE / GRID;
  let any = false;
  for (let py = 0; py < TILE; py++) {
    const fj = (py + 0.5) / step;
    const j = Math.min(GRID - 1, Math.floor(fj));
    const tj = fj - j;
    for (let px = 0; px < TILE; px++) {
      const fi = (px + 0.5) / step;
      const i = Math.min(GRID - 1, Math.floor(fi));
      const ti = fi - i;
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      const ux = (gx[a] * (1 - ti) + gx[b] * ti) * (1 - tj) + (gx[c] * (1 - ti) + gx[d] * ti) * tj;
      const uy = (gy[a] * (1 - ti) + gy[b] * ti) * (1 - tj) + (gy[c] * (1 - ti) + gy[d] * ti) * tj;
      const sx = Math.floor((ux - x0) / res) - px0;
      const sy = Math.floor((y1 - uy) / res) - py0;
      if (sx < 0 || sy < 0 || sx >= ww || sy >= wh) continue;
      let r, g, bl;
      if (palette) {
        const c = palette[data[sy * ww + sx]];
        if (!c) continue;
        [r, g, bl] = c;
      } else {
        const s = (sy * ww + sx) * 3;
        r = data[s]; g = data[s + 1]; bl = data[s + 2];
        if (r === 0 && g === 0 && bl === 0) continue;
      }
      const o = (py * TILE + px) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = bl;
      out[o + 3] = 255;
      any = true;
    }
  }
  return any ? out : null;
}

// The value of one pixel (first band) at lon/lat, for files in EPSG:4326 or a UTM zone.
export async function pixelAt(href, epsg, lat, lon, signal) {
  const cog = await openCog(href);
  const [ux, uy] = window.proj4('EPSG:4326', utmDef(epsg)).forward([lon, lat]);
  const { image, res } = cog.levels[0];
  const px = Math.floor((ux - cog.ox) / res);
  const py = Math.floor((cog.oy - uy) / res);
  if (px < 0 || py < 0 || px >= image.getWidth() || py >= image.getHeight()) return null;
  const [band] = await image.readRasters({ window: [px, py, px + 1, py + 1], samples: [0], signal });
  return band[0];
}

// Any COG drawn as a Leaflet layer: { href, epsg, palette? } (see renderTile).
export function cogLayer(L, { href, epsg, palette = null }, options = {}) {
  const Layer = L.GridLayer.extend({
    createTile(coords, done) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = TILE;
      const ctl = new AbortController();
      canvas._abort = ctl;
      renderTile(href, epsg, coords.z, coords.x, coords.y, ctl.signal, palette).then((rgba) => {
        if (rgba) canvas.getContext('2d').putImageData(new ImageData(rgba, TILE, TILE), 0, 0);
        done(null, canvas);
      }).catch((e) => done(ctl.signal.aborted ? null : e, canvas));
      return canvas;
    },
  });
  const layer = new Layer({ tileSize: TILE, maxNativeZoom: 15, maxZoom: 21, keepBuffer: 1, updateWhenIdle: true, ...options });
  layer.on('tileunload', (e) => e.tile._abort?.abort());
  return layer;
}

// A Leaflet layer showing one scene. Tiles beyond zoom 15 are the zoom-15 tile scaled up:
// the pixels are 10 m, so asking for more would only fetch the same bytes again.
export function sentinelLayer(L, scene, options = {}) {
  return cogLayer(L, { href: scene.visual, epsg: scene.epsg }, options);
}
