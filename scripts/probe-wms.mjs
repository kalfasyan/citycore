#!/usr/bin/env node
// Finds and tests a layer of an open map service (WMS) for a city, and writes the entry to paste.
// Does checks 1, 2, 3 and 5 of AGENTS.md step 4 in one go; the licence (check 4) is yours to read.
//
//   npm run probe-wms -- <service url> --city <id>                 the layers over that city
//   npm run probe-wms -- <service url> --city <id> --find "flood"  only those with these words in the name or title
//   npm run probe-wms -- <service url> --city <id> --layer <name>  test one layer: city.js entry and DATA.md row
//   --at <lat>,<lon>   click this point, not the city's centre (pick one where the layer has something)
//   --source <id>      the SOURCES id to use in the entry
//
// Exit code: 0 the layer can be used (or the list was printed), 1 it cannot, 2 bad usage.
import { parseArgs } from 'node:util';

const USAGE = 'usage: npm run probe-wms -- <service url> --city <id> [--find "words"] [--layer <name>] [--at <lat>,<lon>] [--source <id>]';
const die = (msg, code = 2) => { console.error(code === 2 ? `${msg}\n${USAGE}` : msg); process.exit(code); };
let args;
try { args = parseArgs({ allowPositionals: true, options: Object.fromEntries(['city', 'find', 'layer', 'at', 'source'].map((k) => [k, { type: 'string' }])) }); } catch (e) { die(e.message); }
const { values: o, positionals: [given] } = args;
if (!/^https?:\/\//.test(given || '')) die('give the address of a WMS service');
// Set before anything loads js/city.js, as every module below does: an import at the top of this file would
// load the default city, and test its centre instead of this city's.
if (o.city) process.env.CITYCORE_CITY = o.city;
const { TODO_MARK } = await import('../lib/validate-city.js');
const { clickUrl, covers, draft, drawsHere, findLayers, formatsToTry, readAnswer, readCapabilities, usefulFields } = await import('../lib/probe-wms.js');
const { CITY } = await import('../js/config.js');
const { politeFetch } = await import('../js/net.js');
if (!o.city && !o.at) die('give --city or --at');
const at = o.at ? o.at.split(',').map(Number) : CITY.center;
if (at.length !== 2 || !at.every(Number.isFinite)) die(`--at ${o.at}: give latitude,longitude, e.g. 51.5,-0.12`);

// The bare service address: a pasted GetCapabilities link works too.
const u = new URL(given);
for (const k of [...u.searchParams.keys()]) if (/^(service|request|version)$/i.test(k)) u.searchParams.delete(k);
const url = u.href.replace(/\?$/, '');
// Ask as the published site would: some services send CORS headers only when there is an Origin.
const get = (x, ms = 30000) => politeFetch(x, { cache: 'no-store', headers: { Origin: 'https://citycore.dev' } }, ms);
const join = (x, qs) => `${x}${x.includes('?') ? '&' : '?'}${qs}`;

let caps;
try {
  const r = await get(join(url, 'SERVICE=WMS&REQUEST=GetCapabilities'), 60000);
  if (!r.ok) die(`GetCapabilities answered HTTP ${r.status}. Check the address, or try again later.`, 1);
  caps = readCapabilities(await r.text());
} catch (e) { die(`Could not reach ${u.host}: ${e.cause?.code || e.message}. In a sandbox without internet, run this elsewhere.`, 1); }
if (!caps.layers.length) die('That address answers, but not with a WMS layer list. Is it a WMS service?', 1);
console.log(`${caps.title || u.host}: ${caps.layers.length} layers${caps.publisher ? `, by ${caps.publisher}` : ''}`);

if (!o.layer) {
  const hits = findLayers(caps, o.find, at);
  for (const l of hits.slice(0, 40)) {
    const marks = [covers(l, at) ? '' : 'not over this city', drawsHere(l) ? '' : 'does not draw in EPSG:3857', l.queryable ? '' : 'does not answer clicks'].filter(Boolean);
    console.log(`  ${l.name}  "${l.title}"${marks.length ? `  (${marks.join('; ')})` : ''}`);
  }
  console.log(hits.length ? `${hits.length > 40 ? `  ... and ${hits.length - 40} more: narrow it with --find\n` : ''}\nTest one with --layer <name>.` : '  none with those words');
  process.exit(0);
}

const layer = caps.layers.find((l) => l.name === o.layer);
if (!layer) die(`There is no layer "${o.layer}". Close: ${findLayers(caps, o.layer.split(/[:_]/).at(-1), at).slice(0, 5).map((l) => l.name).join(', ') || 'none'}`, 1);
let usable = true;
const say = (ok, text) => console.log(`  ${ok === true ? 'ok  ' : ok === false ? 'FAIL' : 'note'}  ${text}`);
say(true, `1. the layer exists: "${layer.title}"`);
if (drawsHere(layer)) say(true, '2. it draws in Web Mercator'); else { say(false, '2. it does not list EPSG:3857, so it cannot be drawn on this map'); usable = false; }
if (!covers(layer, at)) { say(false, `   its box does not hold ${at.join(', ')}`); usable = false; }
if (layer.minScale) say(null, `   not drawn closer than 1:${Math.round(layer.minScale)}: see maxNativeZoom in AGENTS.md, Troubleshooting`);

let format = null;
let fields = [];
let cors = false;
let nothing = false;
if (!layer.queryable) say(null, '3. it does not answer clicks: it can be drawn, without a card');
else {
  let why = 'no answer';
  for (const fmt of formatsToTry(caps)) {
    try {
      const r = await get(clickUrl(url, layer.name, at, fmt));
      cors ||= !!r.headers.get('access-control-allow-origin');
      const a = r.ok ? readAnswer(await r.text(), fmt) : null;
      if (!r.ok) why = `HTTP ${r.status}`;
      if (!a) continue;
      format = fmt; fields = usefulFields(a.features); nothing = !a.features.length;
      say(true, `3. it answers a click, as ${fmt}${nothing ? ': nothing at this point (try --at where the layer has something, to see its fields)' : ''}`);
      for (const [k, v] of Object.entries(a.features[0] || {}).slice(0, 12)) console.log(`          ${k} = ${String(v).slice(0, 80)}`);
      break;
    } catch (e) { why = e.name === 'AbortError' ? 'timed out' : e.message; }
  }
  if (!format) say(null, `3. no click answer this app can read (${why}): it can be drawn, without a card`);
}
say(null, `4. licence: read it on the publisher's page. The service says: ${caps.licence || 'nothing'}`);
if (format) say(cors ? true : null, cors ? '5. browsers may read the answers (CORS)' : '5. no CORS header: it draws, but its card will link to LOOKUP instead');
if (!usable) { console.log('\nNot usable here. Write it down under "Searched, nothing usable" in DATA.md, so nobody tries it again.'); process.exit(1); }

const d = draft({ url, layer, caps, at, format, fields, cors, sourceId: o.source, today: new Date().toISOString().slice(0, 10), todo: TODO_MARK });
const packs = o.city ? ((await import(`../cities/${o.city}/city.js`)).REGIONS || []).map((r) => `regions/${r.REGION.id}.js`) : [];
console.log(`\nPaste into cities/${o.city || '<id>'}/city.js${packs.length ? `, or into ${packs.join(' or ')} when it covers that whole region` : ''}, and finish each ${TODO_MARK}:\n\nSOURCES\n${d.source}\n\nOVERLAYS\n${d.overlay}\n\nDATA.md\n${d.row}`);
