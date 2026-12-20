// Distances to everyday services along streets and paths, for every 50 m square of the city.
// Built once a week by scripts/fetch-osm.mjs (layer `access`) from the saved street graph, places
// and businesses; the map turns it into the cityScore map with the visitor's own weights.
//
// Shape of data/osm/<id>/access.json `data`:
//   { v, cell: metres, south, west, dLat, dLon, rows, cols,
//     cells: [square numbers inside the city, row * cols + col], unit: metres per stored step,
//     cats: [category ids], cap: { walk, bike } (metres searched),
//     ranks: [1, 3, 10], nearestOnly: [category ids that keep only the nearest],
//     walk: { <cat>: [nearest..., 3rd nearest..., 10th nearest...] }, bike: { ... } }
// Each list holds one number per square for each rank it keeps (gridRanks), in steps of `unit`
// metres (50; the squares are no finer), first the nearest for every square, then the 3rd, then
// the 10th, or -1 when there is none within `cap`. In the file `cells` holds the steps between
// square numbers (openGrid() undoes that). Older files: version 1 has no `ranks` and holds [1, 3];
// version 2 keeps all three ranks for every kind; both are 100 m squares in tens of metres.
//
// Version 4 (tileAccess) splits that grid so a visitor downloads only what the map shows:
//   access.json        the settings above without `cells`, `walk` and `bike`, plus
//                      tile: squares per tile side, tiles: ['<row>_<col>' of every tile with squares],
//                      n: squares in all, overview: f. A few kB, so a click can read it at once;
//   access/over.json   { cells, walk, bike } for one square in every f x f block (the one nearest the
//                      block's middle), for zoomed-out views. (The first version 4 files held it in
//                      access.json as `over`; readers take both.)
//   access/<r>_<c>.json  { cells, walk, bike } for the squares of one tile, in the same layout.
// openTile() turns `over` or a tile into a grid that cellAt(), gridRanks() and scoring take as is.

/** The points of a category: [{ lat, lon, name, osm }] from places and businesses. */
export function categoryPoints(cat, places = {}, biz = {}) {
  const out = [];
  const seen = new Set();
  for (const f of cat.from) {
    const list = f.places ? places[f.places] : f.biz ? biz[f.biz] : null;
    for (const p of list || []) {
      const what = String(p.tags?.what || '').split(',')[0].trim();
      if (f.only && !f.only.includes(what)) continue;
      if (f.not && f.not.includes(what)) continue;
      const key = p.osm || `${p.lat},${p.lon}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ lat: p.lat, lon: p.lon, name: p.name || '', osm: p.osm || '', what });
    }
  }
  return out;
}

// Even-odd test against the boundary's outer lines: crossing counts work without stitching the
// ways into rings, as long as together they close.
export function insideLines(lat, lon, lines) {
  let inside = false;
  for (const ring of lines) {
    for (let i = 1; i < ring.length; i++) {
      const [yi, xi] = ring[i]; const [yj, xj] = ring[i - 1];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

export const ACCESS_CAP = { walk: 5000, bike: 15000 };

/**
 * The grid. `graph` is a Graph (lib/graph.js); `points` maps category id -> categoryPoints().
 * `bounds` is [[south, west], [north, east]]; `boundary` the city's outer lines (or null: whole box).
 */
export function buildAccess({ graph, points, bounds, boundary, cell = 50, cap = ACCESS_CAP, ranks = [1, 3, 10], nearestOnly = [], unit = 50 }) {
  const k = Math.max(...ranks);
  const [[south, west], [north, east]] = bounds;
  const midLat = (south + north) / 2;
  const dLat = cell / 110540;
  const dLon = cell / (111320 * Math.cos(midLat * Math.PI / 180));
  const rows = Math.ceil((north - south) / dLat);
  const cols = Math.ceil((east - west) / dLon);
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lat = south + (r + 0.5) * dLat; const lon = west + (c + 0.5) * dLon;
      if (boundary?.length && !insideLines(lat, lon, boundary)) continue;
      cells.push(r * cols + c);
    }
  }
  const cats = Object.keys(points);
  const out = { v: 3, unit, ranks, nearestOnly, cell, south, west, dLat, dLon, rows, cols, cells, cats, cap, counts: Object.fromEntries(cats.map((id) => [id, points[id].length])) };
  for (const mode of ['walk', 'bike']) {
    out[mode] = {};
    // Squares more than 250 m from any street or path a mode may use are left blank (-1).
    const snaps = cells.map((i) => graph.snap(south + (Math.floor(i / cols) + 0.5) * dLat, west + ((i % cols) + 0.5) * dLon, mode, 250));
    for (const id of cats) {
      const sources = points[id].map((p) => graph.snap(p.lat, p.lon, mode, 300));
      // Where only the nearest counts (a train station, a park), the 3rd and 10th are not kept.
      const rk = nearestOnly.includes(id) ? [1] : ranks;
      const list = new Array(cells.length * rk.length).fill(-1);
      if (sources.some(Boolean)) {
        const labels = graph.kNearest(sources, mode, k, cap[mode]);
        snaps.forEach((s, j) => {
          if (!s) return;
          const near = graph.cellNearest(labels, s, mode);
          rk.forEach((r, q) => {
            const d = near[r - 1];
            if (d != null && d <= cap[mode]) list[q * cells.length + j] = Math.round(d / unit);
          });
        });
      }
      out[mode][id] = list;
    }
  }
  // Square numbers only grow, so the file keeps the steps between them (smaller once compressed).
  out.cells = cells.map((c, i) => (i ? c - cells[i - 1] : c));
  return out;
}

// The settings every part of a version 4 grid shares (everything but the squares and their numbers).
const SHARED = ['unit', 'ranks', 'nearestOnly', 'cell', 'south', 'west', 'dLat', 'dLon', 'rows', 'cols', 'cats', 'cap', 'counts'];

// The squares at positions `keep` (sorted) of a version 3 grid whose `cells` are already whole numbers.
function partOf(grid, abs, keep) {
  const n = abs.length;
  const out = { cells: keep.map((j, i) => (i ? abs[j] - abs[keep[i - 1]] : abs[j])) };
  for (const mode of ['walk', 'bike']) {
    out[mode] = {};
    for (const [id, list] of Object.entries(grid[mode] || {})) {
      const per = list.length / n;
      const sub = new Array(keep.length * per);
      for (let q = 0; q < per; q++) keep.forEach((j, i) => { sub[q * keep.length + i] = list[q * n + j]; });
      out[mode][id] = sub;
    }
  }
  return out;
}

/**
 * Splits a grid from buildAccess() (version 3) into an index with a coarse overview, and tiles of
 * `tile` x `tile` squares (64 squares of 50 m: about 3 km). Returns { index, tiles: { '<r>_<c>': part } }.
 */
export function tileAccess(grid, { tile = 64, overview = 4 } = {}) {
  let p = 0;
  const abs = grid.v >= 3 ? grid.cells.map((x) => (p += x)) : grid.cells.slice();
  const { cols } = grid;
  const byTile = new Map();
  abs.forEach((c, j) => {
    const key = `${Math.floor(Math.floor(c / cols) / tile)}_${Math.floor((c % cols) / tile)}`;
    if (!byTile.has(key)) byTile.set(key, []);
    byTile.get(key).push(j);
  });
  // The overview keeps, in every overview x overview block, the square nearest the block's middle.
  const mid = (overview - 1) / 2;
  const best = new Map();
  abs.forEach((c, j) => {
    const r = Math.floor(c / cols); const k = c % cols;
    const block = Math.floor(r / overview) * cols + Math.floor(k / overview);
    const d = (r % overview - mid) ** 2 + (k % overview - mid) ** 2;
    const b = best.get(block);
    if (!b || d < b.d) best.set(block, { d, j });
  });
  const keepOver = [...best.values()].map((b) => b.j).sort((a, b) => a - b);
  const index = { v: 4, ...Object.fromEntries(SHARED.filter((k) => grid[k] !== undefined).map((k) => [k, grid[k]])), tile, n: abs.length, overview, tiles: [...byTile.keys()].sort() };
  const tiles = Object.fromEntries([...byTile].map(([key, keep]) => [key, partOf(grid, abs, keep)]));
  tiles.over = partOf(grid, abs, keepOver); // written as access/over.json, not listed in index.tiles
  return { index, tiles };
}

/** One part of a version 4 grid (`index.over` or a tile) as a grid ready to use. */
export function openTile(index, part) {
  const g = { v: 3, ...Object.fromEntries(SHARED.map((k) => [k, index[k]])), cells: part.cells, walk: part.walk, bike: part.bike };
  return openGrid(g);
}

/** The key of the tile of a version 4 grid that holds the square at lat, lon ('<r>_<c>'), or null. */
export function tileAt(index, lat, lon) {
  const r = Math.floor((lat - index.south) / index.dLat); const c = Math.floor((lon - index.west) / index.dLon);
  if (r < 0 || c < 0 || r >= index.rows || c >= index.cols) return null;
  const key = `${Math.floor(r / index.tile)}_${Math.floor(c / index.tile)}`;
  return index.tiles.includes(key) ? key : null;
}

/** The keys of the tiles of a version 4 grid that hold squares inside [[south, west], [north, east]]. */
export function tilesIn(index, south, west, north, east) {
  const T = index.tile * index.dLat; const U = index.tile * index.dLon;
  const r0 = Math.max(0, Math.floor((south - index.south) / T)); const r1 = Math.floor((north - index.south) / T);
  const c0 = Math.max(0, Math.floor((west - index.west) / U)); const c1 = Math.floor((east - index.west) / U);
  const have = new Set(index.tiles);
  const out = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (have.has(`${r}_${c}`)) out.push(`${r}_${c}`);
  return out;
}

/** A grid as read from the file, made ready to use: square numbers back from steps (version 3). */
export function openGrid(d) {
  if (d.v >= 3) { let p = 0; d.cells = d.cells.map((x) => (p += x)); }
  d.unit ||= 10;
  d.cellIndex = new Map(d.cells.map((c, i) => [c, i]));
  return d;
}

/** The ranks a grid holds for a category: [1, 3, 10], [1] where only the nearest counts, [1, 3] in a version 1 file. */
export const gridRanks = (grid, id) => (grid.nearestOnly?.includes(id) ? [1] : grid.ranks || [1, 3]);

/** Which square of the grid a point falls in (its position in `cells`), or -1. */
export function cellAt(grid, lat, lon) {
  const r = Math.floor((lat - grid.south) / grid.dLat);
  const c = Math.floor((lon - grid.west) / grid.dLon);
  if (r < 0 || c < 0 || r >= grid.rows || c >= grid.cols) return -1;
  return grid.cellIndex ? (grid.cellIndex.get(r * grid.cols + c) ?? -1) : grid.cells.indexOf(r * grid.cols + c);
}
