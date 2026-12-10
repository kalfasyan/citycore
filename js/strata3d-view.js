// The core sample in 3D: the clicked spot's strata lifted apart into floating sheets, sky on top,
// the base map with what you can reach in the middle, rules, water and soil below, a drill core
// through all of them. Plain WebGL, no library; loaded by js/strata3d.js on the first press of its
// button (that file lists the feature's files and how to switch it off or remove it).
//
// The same view also opens as the 3D map (env.mode 'map', see openStrata3d): one sheet of the map on screen
// with the buildings standing up at their real height, coloured by height class like the map layer.
// Turning, moving and zooming are js/orbit.js, shared by both.
//
// Each sheet is one square of ground (lib/strata3d.js SHEET_METRES) drawn on a canvas: the map
// images of that stratum's layers (WMS GetMap, tiles, or saved areas), one over the other, then
// handed to WebGL as a texture. A layer whose server does not allow its images to be read by other
// sites (no CORS header) cannot become a texture; its sheet says so and the rest still draws.

import { resolveLayer } from './wms.js';
import { radarFrames, overpass } from './data.js';
import { t } from './i18n.js';
import { esc } from './dom.js';
import { isDark } from './theme.js';
import { SHEET_METRES, sheetBox, toPixel, wmsMapUrl, fitTiles, tileUrl, chooseSheets, perspective, lookAt, multiply, orbitEye, project,
  buildingsQuery, boxLatLon, parseBuildings, extrudeBuildings, BUILDING_EXAGGERATION } from '../lib/strata3d.js';
import { savedCells, buildingIndex } from './buildings-data.js';
import { HEIGHT_COLOURS, heightClass } from '../lib/buildings.js';
import { attachOrbit, firstTimeHint, unitsPerPixel } from './orbit.js';

const SIZE = 1024; // texture pixels per sheet side (a power of two, so WebGL can make mipmaps)
const GAP = 0.5; // default distance between sheets, in sheet half-widths
const MAX_TILES = 25; // per layer: a sheet at street level needs 9 to 16
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Layers a sheet can draw: WMS, saved areas, rain radar. Not the satellite search or the land cover file. */
export const drawable = (o) => o.kind === 'areas' || o.kind === 'rainviewer' || ((!o.kind || o.kind === 'wms') && o.url && o.layer);

// ---------- images ----------
// Map images load the way Leaflet loads its tiles (an <img>, in parallel, kept by the browser's
// cache), not through politeFetch: they are the same kind of request as panning the map, a few
// dozen at most. crossOrigin asks for the CORS header, without which WebGL may not read them.
const images = new Map(); // url -> Promise<HTMLImageElement>
function image(url) {
  if (!images.has(url)) {
    images.set(url, new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => { images.delete(url); reject(new Error('image')); }; // no CORS, or a WMS error (XML)
      im.src = url;
    }));
  }
  return images.get(url);
}
const canvas2d = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c; };

async function drawTiles(ctx, tpl, box, maxZoom, filter = '') {
  const tiles = fitTiles(box, SIZE, maxZoom ?? 19, MAX_TILES);
  let ok = 0;
  await Promise.all(tiles.map(async (tl) => {
    try {
      const img = await image(tileUrl(tpl, tl));
      ctx.filter = filter || 'none';
      ctx.drawImage(img, tl.dx, tl.dy, tl.dw + 0.5, tl.dw + 0.5); // half a pixel more: no seams
      ok++;
    } catch { /* drawn without it */ }
  }));
  ctx.filter = 'none';
  if (!ok) throw new Error('no tiles');
}

async function drawLayer(cfg, box, env) {
  const c = canvas2d();
  const ctx = c.getContext('2d');
  if (cfg.kind === 'areas') {
    const areas = await env.loadAreas(cfg);
    ctx.lineJoin = 'round';
    for (const a of areas || []) {
      ctx.beginPath();
      for (const ring of polygonsOf(a.polygons)) {
        ring.forEach(([lat, lon], i) => { const [x, y] = toPixel(box, SIZE, lat, lon); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.closePath();
      }
      ctx.globalAlpha = Math.min(0.85, (cfg.opacity ?? 0.35) + 0.25);
      ctx.fillStyle = a.color; ctx.fill('evenodd');
      ctx.globalAlpha = 1; ctx.strokeStyle = a.color; ctx.lineWidth = 2; ctx.stroke();
    }
  } else if (cfg.kind === 'rainviewer') {
    const { host, frames } = await radarFrames();
    const f = frames[frames.length - 1];
    if (!f) throw new Error('no radar frame');
    await drawTiles(ctx, `${host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, box, 7);
  } else {
    const res = await resolveLayer(cfg);
    if (!res.name) throw new Error('layer not found');
    const img = await image(wmsMapUrl(cfg.url, res.name, box, SIZE));
    ctx.globalAlpha = Math.max(0.75, cfg.opacity ?? 0.7);
    ctx.drawImage(img, 0, 0, SIZE, SIZE);
  }
  return c;
}
// Saved areas keep polygons as [[lat, lon], ...] rings, or lists of them.
function polygonsOf(p) {
  if (!Array.isArray(p) || !p.length) return [];
  return typeof p[0][0] === 'number' ? [p] : p.flatMap(polygonsOf);
}

// ---------- buildings ----------
// The city's footprints saved with the site (js/buildings-data.js, refreshed monthly), in cells of
// about 1 km: only the cells the square needs are loaded. A city without a saved copy asks
// OpenStreetMap's Overpass live, which can be slow or busy; then the label says so.
const buildingSets = new Map();
function loadBuildings(box) {
  const bb = boxLatLon(box);
  const key = [bb.s, bb.w, bb.n, bb.e].map((v) => v.toFixed(5)).join();
  if (!buildingSets.has(key)) {
    buildingSets.set(key, (async () => {
      if (await buildingIndex()) {
        const cells = await savedCells(bb);
        return { list: cells.flatMap((c) => c.buildings), from: 'saved' };
      }
      return { list: parseBuildings(await overpass(buildingsQuery(bb), 25000)), from: 'live' };
    })().catch((e) => { buildingSets.delete(key); throw e; }));
  }
  return buildingSets.get(key);
}

// ---------- one sheet's picture ----------
function roundRect(ctx, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(3, 3, SIZE - 6, SIZE - 6, r); else ctx.rect(3, 3, SIZE - 6, SIZE - 6);
}
/** Composes a sheet from its pieces, in order, every time one more piece arrives. */
function compose(sheet, env) {
  const ctx = sheet.canvas.getContext('2d');
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  roundRect(ctx, 46);
  ctx.clip();
  // Glass tinted with the stratum's colour, with a faint 100 m grid, so an empty sheet still reads as a layer.
  ctx.fillStyle = sheet.id === 'surface' ? (isDark() ? '#1B1930' : '#f4ede3') : env.colour(sheet.id, sheet.id === 'sky' ? 0.16 : 0.2);
  ctx.fillRect(0, 0, SIZE, SIZE);
  const step = SIZE / (env.metres / 100);
  ctx.strokeStyle = env.colour(sheet.id, 0.18); ctx.lineWidth = 1;
  for (let k = step; k < SIZE; k += step) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, SIZE); ctx.moveTo(0, k); ctx.lineTo(SIZE, k); ctx.stroke(); }
  for (const piece of sheet.pieces) if (piece.canvas) ctx.drawImage(piece.canvas, 0, 0);
  if (sheet.id === 'surface') { drawReach(ctx, env); drawSpot(ctx, env); }
  ctx.restore();
  // The rim: a crisp line in the stratum's colour.
  roundRect(ctx, 46);
  ctx.lineWidth = 6; ctx.strokeStyle = env.colour(sheet.id, 0.95); ctx.stroke();
  sheet.dirty = true;
}
/** The picked spot (3D map): a dot with a white ring, under the marker that stands up from it. */
function drawSpot(ctx, env) {
  if (!env.spot) return;
  const [x, y] = toPixel(env.box, SIZE, env.spot.lat, env.spot.lon);
  ctx.beginPath(); ctx.arc(x, y, 15, 0, 2 * Math.PI); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, 9, 0, 2 * Math.PI); ctx.fillStyle = '#EA5A0C'; ctx.fill();
}
function drawReach(ctx, env) {
  const { reach, box } = env;
  if (!reach) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (reach.layers?.length) {
    for (const { lines, color } of reach.layers) {
      ctx.strokeStyle = isDark() ? 'rgba(11,10,20,.8)' : 'rgba(255,253,249,.85)'; ctx.lineWidth = 9;
      strokeLines(ctx, lines, box); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 5;
      strokeLines(ctx, lines, box); ctx.stroke();
    }
  } else if (reach.area?.length) {
    ctx.beginPath();
    for (const ring of polygonsOf(reach.area)) ring.forEach(([lat, lon], i) => { const [x, y] = toPixel(box, SIZE, lat, lon); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.fillStyle = 'rgba(139,92,246,.14)'; ctx.fill('evenodd');
    ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 4; ctx.stroke();
  } else if (reach.metres) {
    const r = (reach.metres / env.metres) * SIZE;
    ctx.beginPath(); ctx.arc(SIZE / 2, SIZE / 2, r, 0, 2 * Math.PI);
    ctx.setLineDash([3, 14]); ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 5; ctx.stroke(); ctx.setLineDash([]);
  }
}
function strokeLines(ctx, lines, box) {
  ctx.beginPath();
  for (const line of lines) line.forEach(([lat, lon], i) => { const [x, y] = toPixel(box, SIZE, lat, lon); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
}
/** Starts every piece of a sheet loading; each one recomposes the sheet when it arrives. */
function fill(sheet, env) {
  const list = [];
  if (sheet.id === 'surface' && env.base) list.push({ base: true });
  for (const cfg of sheet.layers) list.push({ cfg });
  sheet.pieces = list;
  compose(sheet, env);
  return Promise.all(list.map(async (piece) => {
    try {
      if (piece.base) {
        const c = canvas2d();
        await drawTiles(c.getContext('2d'), env.base.url, env.box, env.base.maxNativeZoom, env.baseFilter);
        piece.canvas = c;
      } else piece.canvas = await drawLayer(piece.cfg, env.box, env);
    } catch { piece.failed = true; }
    compose(sheet, env);
    env.onPiece(sheet);
  }));
}

// ---------- WebGL ----------
const VS = `attribute vec3 p; attribute vec2 uv; uniform mat4 m; varying vec2 v;
void main() { v = uv; gl_Position = m * vec4(p, 1.0); }`;
const FS = `precision mediump float; varying vec2 v; uniform sampler2D tex; uniform float a; uniform vec4 col; uniform float solid;
void main() { vec4 c = solid > 0.5 ? col : texture2D(tex, v); gl_FragColor = c * a; }`;

// Buildings: solid blocks, lit from the south-west, tinted from sand (low) to terracotta (tall).
const BVS = `attribute vec3 p; attribute vec3 nrm; attribute float tone; uniform mat4 m; uniform float lift; uniform float grow;
varying vec3 n; varying float t; void main() { n = nrm; t = tone; gl_Position = m * vec4(p.x, p.y * grow + lift, p.z, 1.0); }`;
// With `classed` on (the 3D map), the tone is a height class (0 to 5) and the colour comes from `pal`, the
// same colours as the map layer's key (lib/buildings.js); off (the stack), it is a blend from low to tall.
const BFS = `precision mediump float; varying vec3 n; varying float t; uniform vec3 low; uniform vec3 high; uniform float classed; uniform vec3 pal[6];
void main() { float l = 0.62 + 0.38 * max(dot(normalize(n), normalize(vec3(-0.45, 0.8, 0.4))), 0.0);
  vec3 c = mix(low, high, t);
  if (classed > 0.5) { c = pal[0]; if (t > 0.5) c = pal[1]; if (t > 1.5) c = pal[2]; if (t > 2.5) c = pal[3]; if (t > 3.5) c = pal[4]; if (t > 4.5) c = pal[5]; }
  gl_FragColor = vec4(c * l, 1.0); }`;

function program(gl, vs, fs, attribs) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  attribs.forEach((a, i) => gl.bindAttribLocation(prog, i, a)); // fixed slots, so the two programs never mix theirs up
  gl.linkProgram(prog);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

function glSetup(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const prog = program(gl, VS, FS, ['p', 'uv']);
  const bprog = program(gl, BVS, BFS, ['p', 'nrm', 'tone']);
  if (!prog) return null;
  gl.useProgram(prog);
  const buf = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; };
  // A flat square, -1..1 on x and z: north (top of the canvas, v = 0) at z = -1.
  const quad = { p: buf([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), uv: buf([0, 0, 1, 0, 0, 1, 1, 1]) };
  const loc = { p: 0, uv: 1, m: gl.getUniformLocation(prog, 'm'), a: gl.getUniformLocation(prog, 'a'), col: gl.getUniformLocation(prog, 'col'), solid: gl.getUniformLocation(prog, 'solid') };
  const bloc = bprog && Object.fromEntries(['m', 'lift', 'grow', 'low', 'high', 'classed', 'pal'].map((u) => [u, gl.getUniformLocation(bprog, u)]));
  gl.enableVertexAttribArray(loc.p); gl.enableVertexAttribArray(loc.uv);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  return { gl, prog, quad, loc, aniso, dyn: buf(new Array(12).fill(0)), bprog, bloc };
}
function upload(g, tex, source) {
  const { gl } = g;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (g.aniso) gl.texParameterf(gl.TEXTURE_2D, g.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(g.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
}
/** A soft blurred square, the shadow each sheet casts on the one below. */
function shadowCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(30,18,6,1)';
  ctx.fillRect(40, 40, 176, 176);
  return c;
}
const translate = (x, y, z, s = 1, sz = s) => [s, 0, 0, 0, 0, 1, 0, 0, 0, 0, sz, 0, x, y, z, 1];

// ---------- the view ----------
let open = null; // the view on screen, if any
/** The view on screen ({ close, root, state, measure, buildings }), or null: for the browser check, nothing in the site reads it. */
export const current = () => open;

const FOV = 0.75;
const STACK_VIEW = { yaw: -0.5, pitch: 0.62, dist: 5.6 }; // where "Reset view" goes back to
const MAP_VIEW = { yaw: -0.4, pitch: 0.95, dist: 2.7 };
const MAX_TRIANGLES = 250000; // buildings drawn in the 3D map: the nearest to the middle, up to this many triangles (a dense 2 km view is about 220k; any phone GPU draws that easily)
const hexVec = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const palette = (dark) => Float32Array.from(HEIGHT_COLOURS[dark ? 'dark' : 'light'].flatMap(hexVec));
const sizeText = (m) => (m >= 1000 ? `${(m / 1000).toLocaleString()} km` : `${m} m`);

/**
 * Opens the 3D view. `env`: { lat, lon, metres (width of the square shown), place, strata: [{ id, name, emoji }], overlays,
 * on (Set of layer ids), base ({ url, maxNativeZoom, light }), reach ({ layers: [{ lines, color }] } or
 * { area } or { metres }), loadAreas, layerName (layer -> its name shown), credit (layer -> publisher,
 * with credit.base the base map's publisher) }.
 *
 * `env.mode === 'map'` opens the 3D map instead of the core sample's stack: one sheet with the base map
 * and every layer in `on` that a sheet can draw, the buildings at their real height coloured by height
 * class (as the map layer is), and the picked spot's marker (`env.spot`, { lat, lon }) if there is one.
 * `strata` and `reach` are not needed then.
 */
export function openStrata3d(env) {
  if (open) open.close();
  const mapMode = env.mode === 'map';
  const rest = mapMode ? MAP_VIEW : STACK_VIEW;
  const metres = env.metres || SHEET_METRES;
  const root = document.createElement('div');
  root.id = 's3d';
  root.className = mapMode ? 's3d-map' : 's3d-stack';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', t(mapMode ? 's3d.map_title' : 's3d.title'));
  root.innerHTML = `<canvas aria-hidden="true"></canvas>
    <header class="s3d-head"><div><p class="kicker">${esc(t(mapMode ? 's3d.map_title' : 's3d.title'))}</p><h2>${esc(env.place || '')}</h2>
      <p class="s3d-size">${esc(mapMode ? t('s3d.map_size', { m: sizeText(metres) }) : t('s3d.size', { m: sizeText(metres) }))}${mapMode ? '' : `<span class="s3d-bh" hidden> · ${esc(t('s3d.heights', { n: BUILDING_EXAGGERATION }))}</span>`}</p>
      <p class="s3d-note" aria-live="polite"></p></div>
      <button type="button" class="x" data-close aria-label="${esc(t(mapMode ? 's3d.back' : 's3d.close'))}">×</button></header>
    <div class="s3d-labels"></div>
    <footer class="s3d-foot">
      ${mapMode ? '' : `<label class="s3d-spread">${esc(t('s3d.spread'))} <input type="range" min="0" max="1.4" step="0.01" value="${GAP}" aria-label="${esc(t('s3d.spread'))}"></label>`}
      <button type="button" class="pill" data-reset>↺ ${esc(t('s3d.reset'))}</button>
      ${mapMode ? `<button type="button" class="pill s3d-back" data-back>← ${esc(t('s3d.back'))}</button>` : ''}
      <p class="s3d-hint">${esc(t(mapMode ? 's3d.hint_first' : 's3d.hint'))}</p>
      <p class="s3d-credit"></p>
    </footer>`;
  document.body.append(root);
  const canvas = root.querySelector('canvas');
  const g = glSetup(canvas);
  if (!g) {
    root.querySelector('.s3d-labels').innerHTML = `<p class="s3d-none">${esc(t('s3d.nowebgl'))}</p>`;
  }
  // What is going on, said in one line under the title (the stack says it on each sheet's label instead).
  const notes = new Map();
  const setNote = (key, text) => {
    if (text) notes.set(key, text); else notes.delete(key);
    root.querySelector('.s3d-note').textContent = [...notes.values()].join(' · ');
  };

  const css = getComputedStyle(document.documentElement);
  const hex = (id) => css.getPropertyValue(`--${id}`).trim() || '#888888';
  const colour = (id, alpha) => {
    const h = hex(id).replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  };
  const box = sheetBox(env.lat, env.lon, metres);
  const baseFilter = env.base?.light ? (isDark()
    ? 'grayscale(.8) invert(.92) hue-rotate(200deg) brightness(.85) contrast(.9)'
    : 'saturate(.5) sepia(.18) brightness(1.04) contrast(.94)') : '';
  const names = Object.fromEntries((env.strata || []).map((s) => [s.id, s]));
  const chosen = mapMode
    ? [{ id: 'surface', layers: env.overlays.filter((o) => env.on.has(o.id) && drawable(o)), picked: true }]
    : chooseSheets(env.strata.map((s) => s.id), env.overlays, env.on, drawable);
  const sheets = chosen.map((s) => ({ ...s, canvas: canvas2d(), pieces: [], tex: g ? g.gl.createTexture() : null, dirty: true, y: 0 }));
  const n = sheets.length;
  // Where the picked spot stands on the sheet (-1 to 1 each way), or null.
  let spotXZ = null;
  if (env.spot) {
    const [px, py] = toPixel(box, SIZE, env.spot.lat, env.spot.lon);
    const x = (px / SIZE) * 2 - 1; const z = (py / SIZE) * 2 - 1;
    if (Math.abs(x) < 1 && Math.abs(z) < 1) spotXZ = [x, z];
  }

  // The labels beside the sheets: stratum, and the layers on it. (The 3D map is one sheet and needs none.)
  const labels = root.querySelector('.s3d-labels');
  if (!mapMode) {
    labels.insertAdjacentHTML('beforeend', sheets.map((s, i) => {
      const name = env.layerName || ((o) => o.name);
      const what = s.id === 'surface' ? [t('s3d.base'), t('s3d.buildings'), ...s.layers.map(name), ...(env.reach ? [t('s3d.reach')] : [])] : s.layers.map(name);
      return `<button type="button" class="s3d-label" data-i="${i}" style="--c:${hex(s.id)}" aria-pressed="false">
      <b><span aria-hidden="true">${names[s.id]?.emoji || ''}</span> ${esc(names[s.id]?.name || s.id)}</b><small>${what.map(esc).join(' · ')}</small><em></em></button>`;
    }).join(''));
  }
  const labelEls = [...labels.querySelectorAll('.s3d-label')];
  const credits = new Set();
  const refreshCredit = () => { root.querySelector('.s3d-credit').textContent = `${t('s3d.credit')} ${[...credits].join(' · ')}`; };

  const state = {
    ...rest, tx: 0, tz: 0, gap: 0, gapTarget: mapMode ? 0 : GAP, focus: -1,
    spin: !mapMode && !calm.matches, intro: calm.matches ? 1 : 0, introFrom: mapMode ? 1.45 : 1.5, t0: performance.now(),
  };
  if (calm.matches) state.gap = state.gapTarget; // reduced motion: no intro, no spin
  else state.pitch = state.introFrom;

  const shEnv = {
    box, metres, reach: env.reach, spot: env.spot, base: env.base, baseFilter, colour, loadAreas: env.loadAreas,
    onPiece(sheet) {
      const i = sheets.indexOf(sheet);
      const failed = sheet.pieces.filter((p) => p.failed).length;
      const busy = sheet.pieces.filter((p) => !p.canvas && !p.failed).length;
      const text = busy ? t('s3d.loading') : failed ? `${failed === sheet.pieces.length ? '' : `${failed} `}${t('s3d.failed')}` : '';
      if (mapMode) setNote('sheet', text); else labelEls[i].querySelector('em').textContent = text;
      for (const p of sheet.pieces) if (p.canvas) credits.add(p.base ? env.credit.base : env.credit(p.cfg));
      refreshCredit();
    },
  };
  sheets.forEach((s, i) => {
    if (mapMode) setNote('sheet', t('s3d.loading')); else labelEls[i].querySelector('em').textContent = t('s3d.loading');
    fill(s, shEnv);
  });

  // 3D buildings on the surface sheet: the city's saved footprints (or OpenStreetMap's, live), asked once per opening.
  const surface = sheets.findIndex((s) => s.id === 'surface');
  const blocks = { buf: null, count: 0, grow: 0, t0: 0 };
  if (g?.bprog && surface >= 0) {
    const em = labelEls[surface]?.querySelector('em');
    loadBuildings(box).then(({ list, from }) => {
      if (!open || open.root !== root) return;
      // The map draws real heights, coloured by class like the layer's key; the stack doubles them and blends low to tall.
      const geo = mapMode
        ? extrudeBuildings(list, box, { exaggeration: 1, toneOf: (b) => heightClass(b), maxTriangles: MAX_TRIANGLES, minMetres: 3 })
        : extrudeBuildings(list, box);
      const { gl } = g;
      const put = (arr) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return b; };
      blocks.buf = { p: put(geo.pos), nrm: put(geo.nrm), tone: put(geo.tone) };
      blocks.count = geo.count; blocks.t0 = performance.now();
      const mapped = list.filter((b) => b.from !== 'typical').length;
      const note = t('s3d.buildings_note', { n: list.length.toLocaleString(), p: list.length ? Math.round((100 * mapped) / list.length) : 0 });
      if (mapMode) {
        setNote('bld', geo.left ? t('s3d.map_capped', { n: geo.built.toLocaleString() }) : '');
        root.querySelector('.s3d-size').title = note;
      } else {
        labelEls[surface].title = note;
        root.querySelector('.s3d-bh').hidden = false;
      }
      open.buildings = { listed: list.length, built: geo.built, triangles: geo.count / 3 };
      credits.add(from === 'saved' ? 'Overture Maps Foundation' : env.credit.osm || 'OpenStreetMap contributors');
      refreshCredit();
    }).catch(() => {
      // Said where it is seen; the sheet below still draws.
      if (mapMode) setNote('bld', t('s3d.buildings_none'));
      else { labelEls[surface].title = t('s3d.buildings_failed'); if (!em.textContent) em.textContent = t('s3d.buildings_none'); }
    });
  }

  // ---------- drawing ----------
  let shadowTex = null;
  if (g) { shadowTex = g.gl.createTexture(); upload(g, shadowTex, shadowCanvas()); }
  let raf = 0; let last = performance.now();
  let viewDist = state.dist; // the distance the camera really has (a narrow screen steps back), for how far a drag moves
  const px = new Uint8Array(4);
  const frames = { n: 0, ms: 0, worst: 0, sync: false, apart: 0, prev: 0 }; // how long drawing took, for the browser check (open.measure())
  const ease = (x) => 1 - (1 - x) ** 3;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (state.intro < 1) {
      state.intro = Math.min(1, (now - state.t0) / (mapMode ? 1000 : 1500));
      const e = ease(state.intro);
      state.gap = state.gapTarget * e; state.pitch = state.introFrom - (state.introFrom - rest.pitch) * e;
    } else state.gap += (state.gapTarget - state.gap) * Math.min(1, dt * 10);
    if (state.spin) state.yaw += dt * 0.12;
    const began = performance.now();
    draw();
    if (frames.sync && g) g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, px); // only while measuring (open.measure): waits for the GPU, so the time is the drawing
    const ms = performance.now() - began;
    frames.n++; frames.ms += ms; frames.worst = Math.max(frames.worst, ms);
    if (frames.prev) frames.apart += now - frames.prev; // what the visitor feels: time from one picture to the next
    frames.prev = now;
  }
  // A camera-facing strip standing on the sheet: the drill core, or the picked spot's marker.
  function rod(x, z, bottom, top, w, rgb) {
    const { gl, loc } = g;
    const rx = Math.cos(state.yaw) * w; const rz = -Math.sin(state.yaw) * w; // facing the camera
    gl.bindBuffer(gl.ARRAY_BUFFER, g.dyn);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x - rx, bottom, z - rz, x + rx, bottom, z + rz, x - rx, top, z - rz, x + rx, top, z + rz]), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
    gl.uniform1f(loc.solid, 1); gl.uniform4f(loc.col, ...rgb, 1); gl.uniform1f(loc.a, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function draw() {
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    sheets.forEach((s, i) => { s.y = (n - 1 - i) * state.gap - ((n - 1) * state.gap) / 2; });
    const target = [state.tx, 0, state.tz];
    // On a narrow screen, step back so the whole square fits across.
    const aspect = w / Math.max(1, h);
    viewDist = state.dist * Math.max(1, 0.7 / aspect);
    const eye = orbitEye(target, state.yaw, state.pitch, viewDist);
    const vp = multiply(perspective(FOV, aspect, mapMode ? 0.03 : 0.1, 60), lookAt(eye, target));
    if (g) {
      const { gl, quad, loc } = g;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // The drill core (or the picked spot's marker): an opaque rod, drawn first so the glass blends over it.
      gl.bindBuffer(gl.ARRAY_BUFFER, quad.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(loc.m, false, vp);
      gl.depthMask(true);
      if (mapMode) {
        if (spotXZ) rod(spotXZ[0], spotXZ[1], 0, 0.1, 0.007, [0.92, 0.35, 0.05]);
      } else {
        const top = (n - 1) * state.gap / 2 + 0.35; const bottom = -(n - 1) * state.gap / 2 - 0.2;
        rod(0, 0, bottom, top, 0.012, [0.92, 0.35, 0.05]);
      }
      // The buildings: solid, so drawn before the glass, growing out of the surface sheet when they arrive.
      const sf = sheets[surface];
      if (blocks.count && g.bprog && (state.focus < 0 || state.focus === surface)) {
        blocks.grow = calm.matches ? 1 : Math.min(1, (performance.now() - blocks.t0) / 1100);
        gl.useProgram(g.bprog);
        gl.uniformMatrix4fv(g.bloc.m, false, vp);
        gl.uniform1f(g.bloc.lift, sf.y + 0.002); gl.uniform1f(g.bloc.grow, ease(blocks.grow));
        const [lo, hi] = isDark() ? [[0.33, 0.32, 0.45], [0.66, 0.56, 1.0]] : [[0.97, 0.94, 0.89], [0.86, 0.56, 0.42]];
        gl.uniform3fv(g.bloc.low, lo); gl.uniform3fv(g.bloc.high, hi);
        gl.uniform1f(g.bloc.classed, mapMode ? 1 : 0); gl.uniform3fv(g.bloc.pal, palette(isDark()));
        gl.enableVertexAttribArray(2);
        gl.bindBuffer(gl.ARRAY_BUFFER, blocks.buf.p); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, blocks.buf.nrm); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, blocks.buf.tone); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, blocks.count);
        gl.disableVertexAttribArray(2);
        gl.useProgram(g.prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      }
      // The sheets, farthest first, each with its shadow just below it.
      gl.depthMask(false);
      gl.uniform1f(loc.solid, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
      const order = sheets.map((s, i) => ({ s, i, d: Math.hypot(eye[0], eye[1] - s.y, eye[2]) })).sort((a, b) => b.d - a.d);
      for (const { s, i } of order) {
        const dim = state.focus >= 0 && state.focus !== i;
        if (s.dirty) { upload(g, s.tex, s.canvas); s.dirty = false; }
        if (state.gap > 0.08 && !dim) {
          gl.bindTexture(gl.TEXTURE_2D, shadowTex);
          gl.uniformMatrix4fv(loc.m, false, multiply(vp, translate(0.05, s.y - Math.min(0.3, state.gap * 0.45), 0.05, 1.42)));
          gl.uniform1f(loc.a, 0.22 * Math.min(1, state.gap / 0.4));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.bindTexture(gl.TEXTURE_2D, s.tex);
        gl.uniformMatrix4fv(loc.m, false, multiply(vp, translate(0, s.y, 0)));
        gl.uniform1f(loc.a, dim ? 0.14 : s.id === 'surface' ? 1 : 0.9);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    // Labels: beside the corner of each sheet that is furthest to the left on screen.
    if (!mapMode) sheets.forEach((s, i) => {
      const pts = [[-1, s.y, -1], [1, s.y, -1], [-1, s.y, 1], [1, s.y, 1]].map((p) => project(vp, p, w, h));
      const left = pts.reduce((a, b) => (b[0] < a[0] ? b : a));
      const el = labelEls[i];
      const y = Math.round(Math.max(118, Math.min(h - 120, left[1])));
      // No room on the left (a phone, or the camera turned): the label sits just inside the sheet's corner.
      const room = left[0] - 14 > Math.min(200, el.offsetWidth + 8);
      const x = Math.round(room ? left[0] - 14 : Math.max(8, Math.min(w - el.offsetWidth - 8, left[0] + 10)));
      el.style.transform = room ? `translate(${x}px, ${y}px) translate(-100%, -50%)` : `translate(${x}px, ${y}px) translate(0, -50%)`;
      el.classList.toggle('dim', state.focus >= 0 && state.focus !== i);
    });
  }

  // ---------- controls ----------
  // Turn, move and zoom are js/orbit.js (shared by both views); here only what is the view's own.
  const hint = g ? firstTimeHint(root, t('s3d.hint_first')) : { dismiss() {} };
  const stop = () => {
    state.spin = false;
    if (state.intro < 1) { state.intro = 1; state.gap = state.gapTarget; state.pitch = rest.pitch; }
    hint.dismiss();
  };
  const detach = attachOrbit(canvas, state, {
    scale: () => unitsPerPixel(viewDist, FOV, canvas.clientHeight),
    minDist: mapMode ? 0.35 : 2, maxDist: mapMode ? 5 : 9, onInput: stop,
  });
  const range = root.querySelector('input[type=range]');
  range?.addEventListener('input', (e) => { stop(); state.gapTarget = +e.target.value; });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    stop();
    Object.assign(state, { ...rest, tx: 0, tz: 0, gapTarget: mapMode ? 0 : GAP, focus: -1 });
    if (range) range.value = GAP;
    labelEls.forEach((el) => el.setAttribute('aria-pressed', 'false'));
  });
  labels.addEventListener('click', (e) => {
    const b = e.target.closest('.s3d-label');
    if (!b) return;
    stop();
    const i = +b.dataset.i;
    state.focus = state.focus === i ? -1 : i;
    labelEls.forEach((el, k) => el.setAttribute('aria-pressed', String(k === state.focus)));
  });
  // Esc leaves, before anything underneath (the core sample's own Esc) hears it.
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  window.addEventListener('keydown', onKey, true);
  root.querySelector('[data-close]').addEventListener('click', () => close());
  root.querySelector('[data-back]')?.addEventListener('click', () => close());

  const before = document.activeElement;
  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    detach();
    if (g) { sheets.forEach((s) => g.gl.deleteTexture(s.tex)); if (blocks.buf) Object.values(blocks.buf).forEach((b) => g.gl.deleteBuffer(b)); g.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
    root.remove();
    open = null;
    before?.focus?.();
  }
  // `state` and `measure` are for the browser check (scripts and tests may read them; nothing in the site does).
  open = { close, root, state, measure: () => { Object.assign(frames, { n: 0, ms: 0, worst: 0, sync: true, apart: 0, prev: 0 }); return () => ({ frames: frames.n, drawMeanMs: frames.n ? frames.ms / frames.n : 0, drawWorstMs: frames.worst, frameIntervalMs: frames.n > 1 ? frames.apart / (frames.n - 1) : 0 }); }, buildings: null };
  raf = requestAnimationFrame(frame);
  root.querySelector('[data-close]').focus({ preventScroll: true });
  return open;
}
