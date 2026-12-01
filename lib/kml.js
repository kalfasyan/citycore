// A small KML reader, enough for the point maps that cities publish with Google My Maps and
// similar tools: every <Placemark> with a <Point>, its name, description, <ExtendedData> fields
// and the <Folder> (map layer) it sits in. No dependencies, so it runs in Node and in a browser.
//
//   parseKml(text) -> [{ folder, name, description, data: {field: value}, lat, lon }]
//
// Placemarks without a point (lines, areas) are skipped; parseKmlAreas below reads the areas.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  return ENTITIES[e.toLowerCase()] ?? m;
});
// The text inside an element: CDATA kept as is, entities decoded, tags and extra spaces removed.
export function kmlText(s) {
  if (s == null) return '';
  const raw = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (m, c) => c);
  return decode(raw.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}
const child = (xml, tag) => {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml);
  return m ? m[1] : null;
};

export function parseKml(text) {
  const out = [];
  // Walk the file once, remembering which folder each placemark is in.
  const re = /<Folder(?:\s[^>]*)?>|<\/Folder>|<Placemark(?:\s[^>]*)?>([\s\S]*?)<\/Placemark>/g;
  const folders = [];
  let m;
  while ((m = re.exec(text))) {
    if (m[0].startsWith('<Folder')) {
      // The folder's own <name> comes before its first placemark or subfolder.
      const rest = text.slice(re.lastIndex);
      const stop = rest.search(/<Placemark|<Folder/);
      folders.push(kmlText(child(stop < 0 ? rest : rest.slice(0, stop), 'name')));
      continue;
    }
    if (m[0] === '</Folder>') { folders.pop(); continue; }
    const pm = m[1];
    const point = child(pm, 'Point');
    const coords = point && child(point, 'coordinates');
    if (!coords) continue;
    const [lon, lat] = coords.trim().split(/[\s,]+/).map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const data = {};
    for (const d of (child(pm, 'ExtendedData') || '').matchAll(/<Data\s+name="([^"]*)"\s*>([\s\S]*?)<\/Data>/g)) {
      data[decode(d[1])] = kmlText(child(d[2], 'value'));
    }
    // A My Maps description repeats the fields after the free text ("2 laadpunten<br><br>naam: ..."):
    // keep only the free text. Some placemarks have only the fields: then `description` is ''.
    const isField = (l) => Object.keys(data).some((k) => l === `${k}:` || l.startsWith(`${k}: `));
    const description = kmlText(child(pm, 'description')).split('\n').filter((l) => !isField(l)).join('\n');
    out.push({ folder: folders.at(-1) || '', name: kmlText(child(pm, 'name')), description, data, lat, lon });
  }
  return out;
}

// The areas of a KML file: every <Placemark> with one or more <Polygon>s (also inside a
// <MultiGeometry>), with its name, description, fields and folder, like parseKml. Points and lines
// are skipped.
//
//   parseKmlAreas(text) -> [{ folder, name, description, data, polygons: [[outer, ...holes]] }]
//
// Each ring is a list of [lat, lon] (latitude first, as Leaflet wants it), closed or not as published.
export function parseKmlAreas(text) {
  const out = [];
  const re = /<Folder(?:\s[^>]*)?>|<\/Folder>|<Placemark(?:\s[^>]*)?>([\s\S]*?)<\/Placemark>/g;
  const folders = [];
  let m;
  while ((m = re.exec(text))) {
    if (m[0].startsWith('<Folder')) {
      const rest = text.slice(re.lastIndex);
      const stop = rest.search(/<Placemark|<Folder/);
      folders.push(kmlText(child(stop < 0 ? rest : rest.slice(0, stop), 'name')));
      continue;
    }
    if (m[0] === '</Folder>') { folders.pop(); continue; }
    const pm = m[1];
    const polygons = [];
    for (const [, poly] of pm.matchAll(/<Polygon(?:\s[^>]*)?>([\s\S]*?)<\/Polygon>/g)) {
      const outer = ring(child(child(poly, 'outerBoundaryIs') || '', 'coordinates'));
      if (outer.length < 3) continue;
      const holes = [...poly.matchAll(/<innerBoundaryIs(?:\s[^>]*)?>([\s\S]*?)<\/innerBoundaryIs>/g)]
        .map(([, b]) => ring(child(b, 'coordinates'))).filter((r) => r.length >= 3);
      polygons.push([outer, ...holes]);
    }
    if (!polygons.length) continue;
    const data = {};
    for (const d of (child(pm, 'ExtendedData') || '').matchAll(/<Data\s+name="([^"]*)"\s*>([\s\S]*?)<\/Data>/g)) {
      data[decode(d[1])] = kmlText(child(d[2], 'value'));
    }
    const isField = (l) => Object.keys(data).some((k) => l === `${k}:` || l.startsWith(`${k}: `));
    const description = kmlText(child(pm, 'description')).split('\n').filter((l) => !isField(l)).join('\n');
    out.push({ folder: folders.at(-1) || '', name: kmlText(child(pm, 'name')), description, data, polygons });
  }
  return out;
}

// "lon,lat,alt lon,lat,alt ..." -> [[lat, lon], ...]
function ring(coords) {
  if (!coords) return [];
  const pts = [];
  for (const tuple of coords.trim().split(/\s+/)) {
    const [lon, lat] = tuple.split(',').map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lon)) pts.push([lat, lon]);
  }
  return pts;
}

// Is the point inside the polygon [outer, ...holes]? Ray casting; a point in a hole is outside.
export function inPolygon(lat, lon, [outer, ...holes]) {
  const inRing = (r) => {
    let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [yi, xi] = r[i];
      const [yj, xj] = r[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  return inRing(outer) && !holes.some(inRing);
}
