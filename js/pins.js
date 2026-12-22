// A layer of pins that puts only the pins you can see on the page. A city has thousands of benches or
// bicycle racks, and each pin is an element the browser must place again on every zoom: all of them at
// once froze a phone for seconds. So this layer draws
//   - only what is in view, with half a screen around it so a short pan finds its pins already there;
//   - one pin where several would sit on top of each other (closer than CLUMP px): zooming in shows
//     the rest. The layer's chip still counts every place.
// A pin whose popup is open stays, so a popup survives a pan or a zoom. Used by the everyday places
// (js/data-layers.js), the businesses (js/business.js) and the unverified places (js/unverified.js).

export const CLUMP = 16; // px: about half a pin
export const MARGIN = 0.5; // of the view, on every side

/** Web Mercator at zoom 0 (256 px for the world), as Leaflet projects it. */
export function world(lat, lon) {
  const s = Math.sin((Math.max(-85.0511287798, Math.min(85.0511287798, lat)) * Math.PI) / 180);
  return [((lon + 180) / 360) * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256];
}

/**
 * Which points to draw: indexes into `pts` ([x, y] from world()) inside `box` ({x0, y0, x1, y1}, same
 * units) at `zoom`, the first of the list in each CLUMP px square. The squares are fixed to the world,
 * not to the view, so panning never swaps one pin for its neighbour.
 */
export function visiblePins(pts, box, zoom, clump = CLUMP) {
  const scale = 2 ** zoom / clump;
  const taken = new Set();
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) continue;
    // Up to 2^23 squares a side at zoom 19 and CLUMP 16, 2^25 at zoom 21: the product stays exact.
    const key = Math.floor(x * scale) * 2 ** 26 + Math.floor(y * scale);
    if (taken.has(key)) continue;
    taken.add(key);
    out.push(i);
  }
  return out;
}

/** A Leaflet layer of `points` ([{lat, lon, ...}]); `make(point)` gives a point's marker, made when first seen. */
export function pinLayer(L, points, make) {
  const at = points.map((p) => world(p.lat, p.lon));
  const markers = new Map(); // index -> marker, kept once made
  const shown = new Set();
  const Pins = L.Layer.extend({
    onAdd() { this._sync(); },
    onRemove(map) {
      for (const i of shown) map.removeLayer(markers.get(i));
      shown.clear();
    },
    getEvents() { return { moveend: this._sync }; }, // fires after a zoom too
    _sync() {
      const map = this._map;
      if (!map) return;
      const b = map.getBounds().pad(MARGIN);
      const [x0, y0] = world(b.getNorth(), b.getWest());
      const [x1, y1] = world(b.getSouth(), b.getEast());
      const want = new Set(visiblePins(at, { x0, y0, x1, y1 }, map.getZoom()));
      for (const i of shown) {
        if (want.has(i) || markers.get(i).isPopupOpen()) continue;
        map.removeLayer(markers.get(i));
        shown.delete(i);
      }
      for (const i of want) {
        if (shown.has(i)) continue;
        if (!markers.has(i)) markers.set(i, make(points[i]));
        markers.get(i).addTo(map);
        shown.add(i);
      }
    },
  });
  return new Pins();
}
