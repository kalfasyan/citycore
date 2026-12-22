#!/usr/bin/env node
// Checks a city folder and prints every problem with the fix. Run it after every change to a city.
//
//   npm run check-city -- <id>            offline checks (seconds): shape, ids, sources, files, snapshots
//   npm run check-city -- <id> --live     also asks the live services: does the OSM boundary resolve
//                                         to exactly one relation, does each WMS layer exist, does each
//                                         SOURCES link answer, which services allow browser reads (CORS)
//   npm run check-city -- --all           every city in cities/ (offline)
//
// Exit code: 0 when there are no errors (warnings are allowed), 1 when there are errors, 2 on bad usage.
// The offline part is the same check test/cities.test.js runs for every city during `npm test`.
const args = process.argv.slice(2);
const live = args.includes('--live');
const all = args.includes('--all');
const ids = args.filter((a) => !a.startsWith('--'));
// Select the checked city before anything loads, so politeFetch uses its HOSTS rules in --live.
import { existsSync, readdirSync } from 'node:fs';
for (const id of ids) {
  if (!existsSync(new URL(`../cities/${id}/city.js`, import.meta.url))) {
    const have = readdirSync(new URL('../cities/', import.meta.url)).join(', ');
    console.error(`cities/${id}/city.js does not exist (cities: ${have}).\nfix: npm run new-city -- ${id} --name "<Name>" --country <CC>`);
    process.exit(1);
  }
}
if (ids.length === 1 && !all) process.env.CITYCORE_CITY = ids[0];
const { validateCity, formatReport, listCities } = await import('../lib/validate-city.js');
if (!ids.length && !all) {
  console.error(`usage: npm run check-city -- <id> [--live]   |   npm run check-city -- --all\ncities: ${listCities().join(', ')}`);
  process.exit(2);
}

let errors = 0;
for (const id of all ? listCities({ template: true }) : ids) {
  const r = await validateCity(id);
  if (live && r.name) r.issues.push(...await liveChecks(id));
  console.log(formatReport(r));
  errors += r.issues.filter((i) => i.level === 'error').length;
}
if (errors) console.log(`\n${errors} error(s). Fix each one as its "fix:" line says, then run this again.`);
else console.log('\nNo errors. Warnings, if any, are worth fixing or explaining in the city\'s DATA.md.');
process.exit(errors ? 1 : 0);

// ---------- live checks (network) ----------
async function liveChecks(id) {
  const { politeFetch } = await import('../js/net.js');
  const { resolveCity } = await import('../lib/city-parts.js');
  const mod = resolveCity(await import(`../cities/${id}/city.js`));
  const C = mod.CITY;
  const issues = [];
  const add = (level, where, problem, fix) => issues.push({ level, where, problem, fix });
  // Ask like a browser on the published site: some services (DOV's GeoServer) send
  // Access-Control-Allow-Origin only when the request carries an Origin.
  const get = async (url, ms = 30000) => {
    try { return await politeFetch(url, { cache: 'no-store', headers: { Origin: 'https://citycore.dev' } }, ms); } catch (e) { return { ok: false, status: 0, error: e.message, headers: new Headers(), text: async () => '' }; }
  };

  // 1. The OSM boundary: exactly one relation per area (osmArea and each of osmArea.also), with the expected tags.
  const box = C.maxBounds || C.bounds;
  const areas = [['CITY.osmArea', C.osmArea || {}, ''], ...(C.osmArea?.also || []).map((x, i) => [`CITY.osmArea.also[${i}]`, x, box ? `(${box.flat().join(',')})` : ''])];
  for (const [where, { name, adminLevel, relation }, within] of areas) {
    const W = `${where} (live)`;
    const sel = relation ? `rel(${relation})` : `rel["boundary"="administrative"]["admin_level"="${adminLevel}"]["name"="${name}"]${within}`;
    try {
      const r = await politeFetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: `data=${encodeURIComponent(`[out:json][timeout:60];${sel};out tags center;`)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, cache: 'no-store' }, 70000);
      const els = r.ok ? (await r.json()).elements || [] : null;
      if (!els) add('warn', W, `Overpass answered HTTP ${r.status}`, 'try again in a few minutes; Overpass is often busy');
      else if (els.length === 0) add('error', W, `no relation matches ${sel}`, 'open the boundary on openstreetmap.org and copy its name and admin_level exactly, or set relation');
      else if (els.length > 1) add('error', W, `${els.length} relations match (ids ${els.map((e) => e.id).join(', ')})`, 'set relation to the id of the right one');
      else {
        const t = els[0].tags || {};
        if (t.boundary !== 'administrative') add('warn', W, `relation ${els[0].id} is boundary=${t.boundary}`, 'use the administrative boundary of the municipality');
        if (relation && (t.name !== name || String(t.admin_level) !== String(adminLevel))) add('warn', W, `relation ${relation} is "${t.name}", admin_level ${t.admin_level}`, `set name: '${t.name}', adminLevel: ${t.admin_level}`);
        const c = els[0].center;
        if (c && C.bounds && !(c.lat > C.bounds[0][0] && c.lat < C.bounds[1][0] && c.lon > C.bounds[0][1] && c.lon < C.bounds[1][1])) add('error', W, `the boundary's centre (${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}) is outside CITY.bounds`, 'wrong relation, or bounds are off');
        console.log(`  live: boundary ok, relation ${els[0].id} "${t.name}" admin_level ${t.admin_level}`);
      }
    } catch (e) { add('warn', W, `Overpass did not answer: ${e.message}`, 'try again later'); }
  }

  // 2. Each WMS layer exists in GetCapabilities; note CORS.
  const caps = new Map();
  for (const o of (mod.OVERLAYS || []).filter((x) => x.kind === 'wms')) {
    const at = `OVERLAYS ${o.id} (live)`;
    if (!caps.has(o.url)) {
      const u = `${o.url}${o.url.includes('?') ? '&' : '?'}SERVICE=WMS&REQUEST=GetCapabilities`;
      const r = await get(u, 60000);
      caps.set(o.url, { ok: r.ok, status: r.status, error: r.error, cors: r.headers.get('access-control-allow-origin'), xml: r.ok ? await r.text() : '' });
    }
    const c = caps.get(o.url);
    if (!c.ok) { add('error', at, `GetCapabilities failed: ${c.error || `HTTP ${c.status}`}`, 'check the url (no ?SERVICE=... in it); the service may have moved'); continue; }
    // A WMS request may draw several layers at once ('a,b,c'): each must be in GetCapabilities.
    const missing = o.layer ? String(o.layer).split(',').map((l) => l.trim()).filter((l) => l && !c.xml.includes(`<Name>${l}</Name>`) && !c.xml.includes(`:${l}</Name>`)) : [];
    if (missing.length) add('error', at, `layer "${missing.join(',')}" is not in GetCapabilities`, 'copy the exact <Name> of the layer from GetCapabilities');
    if (o.query && !c.cors) add('warn', at, 'the service sends no Access-Control-Allow-Origin header: the layer draws but clicks cannot be read in the browser', 'keep it; the card links to LOOKUP instead. Note this in DATA.md');
    console.log(`  live: ${o.id} capabilities ${c.ok ? 'ok' : 'FAILED'}${c.cors ? ', CORS ok' : ', no CORS'}`);
  }

  // 3. Every source link answers.
  for (const [sid, s] of Object.entries(mod.SOURCES || {})) {
    const r = await get(s.url);
    if (!r.ok && r.status !== 403 && r.status !== 405) add('warn', `SOURCES.${sid}.url (live)`, `${s.url} answered ${r.error || `HTTP ${r.status}`}`, 'link a page that works and states the licence');
  }
  return issues;
}
