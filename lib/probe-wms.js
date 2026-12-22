// Tests one map service (WMS) for a city: does the layer exist, does it draw on our map, does it answer a
// click, may a browser read that answer. The parts of scripts/probe-wms.mjs that need no network; Node only.
import { featureInfoUrl, parseInfo, BORING_FIELDS } from '../js/wms.js';

const unxml = (s = '') => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/**
 * GetCapabilities as { title, licence, infoFormats, layers: [{ name, title, queryable, crs, box, minScale, maxScale }] }.
 * A layer inherits the grids, box and queryable flag of the group it is in, as the WMS standard says.
 */
export function readCapabilities(xml) {
  // No XML parser in Node: walk the tags. Prefixes (wms:Layer) are dropped.
  const text = xml.replace(/<!--[\s\S]*?-->/g, '');
  const tag = (src, name) => unxml(src.match(new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${name}>`))?.[1]);
  const service = text.match(/<(?:\w+:)?Service>[\s\S]*?<\/(?:\w+:)?Service>/)?.[0] || '';
  const info = text.match(/<(?:\w+:)?GetFeatureInfo>[\s\S]*?<\/(?:\w+:)?GetFeatureInfo>/)?.[0] || '';
  const layers = [];
  const stack = [];
  const re = /<(?:\w+:)?Layer((?:\s[^>]*?)?)(\/?)>|<\/(?:\w+:)?Layer>/g;
  let last = 0;
  // What stands between two Layer tags belongs to the innermost open layer.
  const own = (chunk) => {
    const l = stack.at(-1);
    if (!l) return;
    const src = chunk.replace(/<(?:\w+:)?(Style|Attribution|MetadataURL|DataURL|Dimension)\b[\s\S]*?<\/(?:\w+:)?\1>/g, '');
    l.name ||= tag(src, 'Name');
    l.title ||= tag(src, 'Title');
    for (const m of src.matchAll(/<(?:\w+:)?(?:CRS|SRS)>([^<]*)</g)) for (const c of m[1].trim().split(/\s+/)) l.crs.add(c);
    const g = ['southBoundLatitude', 'westBoundLongitude', 'northBoundLatitude', 'eastBoundLongitude'].map((k) => parseFloat(tag(src, k)));
    if (g.every(Number.isFinite)) l.box = [[g[0], g[1]], [g[2], g[3]]];
    const old = src.match(/<(?:\w+:)?LatLonBoundingBox\s[^>]*>/)?.[0]; // WMS 1.1.1
    if (old) { const a = (k) => parseFloat(old.match(new RegExp(`${k}="([^"]*)"`))?.[1]); l.box = [[a('miny'), a('minx')], [a('maxy'), a('maxx')]]; }
    for (const [k, t] of [['minScale', 'MinScaleDenominator'], ['maxScale', 'MaxScaleDenominator']]) { const v = parseFloat(tag(src, t)); if (v > 0) l[k] = v; }
  };
  for (const m of text.matchAll(re)) {
    own(text.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[0].startsWith('</')) { const l = stack.pop(); if (l) l.done = true; continue; }
    const up = stack.at(-1);
    const flag = m[1].match(/queryable="([^"]*)"/)?.[1];
    const l = { name: '', title: '', queryable: flag == null ? !!up?.queryable : flag === '1' || flag === 'true', crs: new Set(up?.crs), box: up?.box || null, minScale: up?.minScale, maxScale: up?.maxScale };
    layers.push(l);
    if (!m[2]) stack.push(l);
  }
  return {
    title: tag(service, 'Title'), publisher: tag(service, 'ContactOrganization'),
    licence: [tag(service, 'Fees'), tag(service, 'AccessConstraints')].filter((s) => s && !/^none$/i.test(s)).join(' | '),
    infoFormats: [...info.matchAll(/<(?:\w+:)?Format>([^<]*)</g)].map((m) => m[1].trim()),
    layers: layers.filter((l) => l.name).map(({ done, crs, ...l }) => ({ ...l, crs: [...crs] })),
  };
}

export const drawsHere = (l) => l.crs.some((c) => /:(3857|900913|102100)$/.test(c));
export const covers = (l, [lat, lon]) => !l.box || (lat >= l.box[0][0] && lat <= l.box[1][0] && lon >= l.box[0][1] && lon <= l.box[1][1]);

/** Layers whose name or title has every word of `text`, those over the point first. */
export function findLayers(caps, text, at) {
  const words = (text || '').toLowerCase().split(/\s+/).filter(Boolean);
  return caps.layers.filter((l) => words.every((w) => `${l.name} ${l.title}`.toLowerCase().includes(w)))
    .sort((a, b) => (at ? covers(b, at) - covers(a, at) : 0) || b.queryable - a.queryable);
}

/** The answer formats to try, best first, of those the service offers (all of them when it does not say). */
export const formatsToTry = (caps) => {
  const ours = ['application/json', 'application/geo+json', 'text/plain', 'text/html'];
  const offered = ours.filter((f) => caps.infoFormats.some((x) => x.toLowerCase().startsWith(f)));
  return offered.length ? offered : ours;
};

/** What a GetFeatureInfo answer holds: { features } or null when it cannot be read. */
export const readAnswer = (text, fmt) => (/ServiceException|ExceptionReport/i.test(text.slice(0, 600)) ? null : parseInfo(text, fmt));
export const clickUrl = (url, layer, [lat, lon], fmt, half = 15) => featureInfoUrl(url, layer, lat, lon, half, fmt);

/** Fields worth showing: no ids, geometry or bookkeeping (the same list the cards use), and with a value. */
export const usefulFields = (features) => [...new Set((features || []).flatMap((f) => Object.entries(f).filter(([k, v]) => !BORING_FIELDS.test(k) && v != null && v !== '' && typeof v !== 'object').map(([k]) => k)))].slice(0, 8);

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ')}'`;
/** First Leaflet zoom at which a service that draws only at 1:`scale` or closer shows a layer. Servers work the
 * scale out from the EPSG:3857 box as it is, with no correction for latitude: 1:25 000 is zoom 15 everywhere. */
export const zoomForScale = (scale) => Math.max(0, Math.ceil(Math.log2(559082264.03 / scale)));

/** The city.js entry and the DATA.md row for a layer that passed. What a program cannot know stays a TODO. */
export function draft({ url, layer, caps, at, format, fields, cors, sourceId = 'mysource', today, todo }) {
  const T = (what) => `${todo}: ${what}`;
  const opts = [
    ...(format ? ['query: true', `infoFormat: ${q(format)}`, ...(fields.length ? [`fields: [${fields.map(q).join(', ')}]`] : [])] : []),
    ...(layer.maxScale ? [`minZoom: ${zoomForScale(layer.maxScale)}`] : []),
  ];
  return {
    source: `  ${sourceId}: {\n    title: ${q(caps.title || layer.title)}, publisher: ${q(caps.publisher || T('who publishes it'))},\n    licence: ${q(T(`read it on the publisher's page${caps.licence ? `; the service says "${caps.licence.slice(0, 160)}"` : ''}`))},\n`
      + `    url: ${q(T('the page that states the licence'))}, via: 'WMS (live)',\n    note: ${q(T('what it covers, in one sentence'))},\n  },`,
    overlay: `  { id: ${q(T('a short id'))}, group: ${q(T('surface, outdoors, rules, water or underground'))}, name: ${q(layer.title || layer.name)}, kind: 'wms', source: ${q(sourceId)},\n`
      + `    url: ${q(url)}, layer: ${q(layer.name)}, opacity: 0.6${opts.length ? `, ${opts.join(', ')}` : ''},\n    explain: ${q(T('one plain sentence for citizens on what the colours mean'))} },`,
    row: `| TODO | TODO | ${caps.publisher || 'TODO'} | \`${url}\`, \`${layer.name}\` | ${format ? `\`${format}\`: ${fields.map((f) => `\`${f}\``).join(', ') || 'no feature at the point tested'}` : 'draw only'} | TODO | ${cors ? 'yes' : 'no'} | ${today} |`,
  };
}
