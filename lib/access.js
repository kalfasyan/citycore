// Distances to everyday services along streets and paths, for every 100 m square of the city.
// Built once a week by scripts/fetch-osm.mjs (layer `access`) from the saved street graph, places
// and businesses; the map turns it into the personal score map with the visitor's own weights.
//
// Shape of data/osm/<id>/access.json `data`:
//   { v, cell: metres, south, west, dLat, dLon, rows, cols,
//     cells: [square numbers inside the city, row * cols + col],
//     cats: [category ids], cap: { walk, bike } (metres searched),
//     ranks: [1, 3, 10], walk: { <cat>: [nearest..., 3rd nearest..., 10th nearest...] }, bike: { ... } }
// Each list holds one number per square for each rank in `ranks`, in tens of metres (first the
// nearest for every square, then the 3rd, then the 10th), or -1 when there is none within `cap`.
// Version 1 files have no `ranks` and hold [1, 3].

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
export function buildAccess({ graph, points, bounds, boundary, cell = 100, cap = ACCESS_CAP, ranks = [1, 3, 10] }) {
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
  const out = { v: 2, ranks, cell, south, west, dLat, dLon, rows, cols, cells, cats, cap, counts: Object.fromEntries(cats.map((id) => [id, points[id].length])) };
  for (const mode of ['walk', 'bike']) {
    out[mode] = {};
    // Squares more than 250 m from any street or path a mode may use are left blank (-1).
    const snaps = cells.map((i) => graph.snap(south + (Math.floor(i / cols) + 0.5) * dLat, west + ((i % cols) + 0.5) * dLon, mode, 250));
    for (const id of cats) {
      const sources = points[id].map((p) => graph.snap(p.lat, p.lon, mode, 300));
      const list = new Array(cells.length * ranks.length).fill(-1);
      if (sources.some(Boolean)) {
        const labels = graph.kNearest(sources, mode, k, cap[mode]);
        snaps.forEach((s, j) => {
          if (!s) return;
          const near = graph.cellNearest(labels, s, mode);
          ranks.forEach((r, q) => {
            const d = near[r - 1];
            if (d != null && d <= cap[mode]) list[q * cells.length + j] = Math.round(d / 10);
          });
        });
      }
      out[mode][id] = list;
    }
  }
  return out;
}

/** The ranks a grid holds: [1, 3, 10], or [1, 3] in a version 1 file. */
export const gridRanks = (grid) => grid.ranks || [1, 3];

/** Which square of the grid a point falls in (its position in `cells`), or -1. */
export function cellAt(grid, lat, lon) {
  const r = Math.floor((lat - grid.south) / grid.dLat);
  const c = Math.floor((lon - grid.west) / grid.dLon);
  if (r < 0 || c < 0 || r >= grid.rows || c >= grid.cols) return -1;
  return grid.cellIndex ? (grid.cellIndex.get(r * grid.cols + c) ?? -1) : grid.cells.indexOf(r * grid.cols + c);
}
