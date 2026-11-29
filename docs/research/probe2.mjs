// Temporary second pass (research branch only).
const UA = 'citycore-research/0.1 (+https://github.com/kalfasyan/citycore)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (url, o = {}) => { await sleep(1500); try { const r = await fetch(url, { ...o, headers: { 'User-Agent': UA, ...(o.headers || {}) }, signal: AbortSignal.timeout(120000) }); const t = await r.text(); console.log(`\n=== ${o.method || 'GET'} ${url}\nHTTP ${r.status} ${t.length} bytes ${r.headers.get('content-type')} ACAO=${r.headers.get('access-control-allow-origin')}`); return { s: r.status, t }; } catch (e) { console.log(`\n=== ${url}\nERROR ${e.message} ${e.cause?.code || ''}`); return { s: 0, t: '' }; } };
const ov = async (q) => { for (const h of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) { for (let i = 0; i < 2; i++) { const r = await get(h, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); if (r.s === 200) { try { return JSON.parse(r.t); } catch {} } await sleep(20000); } } return { elements: [] }; };

const d = await ov('[out:json][timeout:90];area["name"="Leuven"]["admin_level"="8"]->.a;nwr(area.a)["amenity"="pharmacy"];out tags center;');
const ph = d.elements; console.log(`pharmacies ${ph.length}, opening_hours ${ph.filter((e) => e.tags.opening_hours).length}, check_date:opening_hours ${ph.filter((e) => e.tags['check_date:opening_hours']).length}, opening_hours:pharmacy ${ph.filter((e) => e.tags['opening_hours:pharmacy']).length}`);
for (const e of ph.filter((e) => e.tags['check_date:opening_hours']).slice(0, 2)) console.log(JSON.stringify({ id: `${e.type}/${e.id}`, ...e.tags }));
for (const cc of ['BE', 'NL']) { const c = await ov(`[out:json][timeout:180];area["ISO3166-1"="${cc}"][admin_level=2]->.c;nwr(area.c)["amenity"="pharmacy"]->.p;.p out count;nwr.p["opening_hours"];out count;nwr.p["check_date:opening_hours"];out count;`); console.log(`${cc} pharmacies (all, with opening_hours, with check date): ${c.elements.map((x) => x.tags.total).join(', ')}`); }

// apotheek.be: what the on-duty page holds in plain HTML.
const a = await get('https://www.apotheek.be/PharmacySearch?Query=3000&OnDuty=true');
const txt = a.t.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const i = txt.search(/wacht/i); console.log(`--- text around first "wacht":\n${txt.slice(Math.max(0, i - 200), i + 2500)}`);
console.log(`--- forms/actions: ${[...a.t.matchAll(/<form[^>]*>/gi)].map((m) => m[0]).join(' | ').slice(0, 800)}`);
console.log(`--- data-/json hints: ${[...new Set([...a.t.matchAll(/(data-(?:lat|lng|lon|url|src)[a-z-]*="[^"]{0,120}"|\/api\/[^"' ]{0,100}|\.json[^"' ]{0,60})/gi)].map((m) => m[0]))].slice(0, 30).join('\n')}`);
const rob = await get('https://www.apotheek.be/robots.txt'); console.log(rob.t.slice(0, 800));

// Madrid roster: date range and latest rows.
const m = await get('https://datos.madrid.es/dataset/214440-0-farmacias-guardia/resource/214440-15-farmacias-guardia-csv/download/214440-15-farmacias-guardia-csv.csv');
const rows = m.t.split('\n').filter(Boolean); const dates = rows.slice(1).map((r) => r.split(';')[2]).filter(Boolean).map((s) => s.split('/').reverse().join('-')).sort();
console.log(`rows ${rows.length - 1}, first ${dates[0]}, last ${dates.at(-1)}`); console.log(rows.slice(-3).join('\n'));

// ATP: one Delhaize feature in full.
const g = await get('https://data.alltheplaces.xyz/runs/latest/output/delhaize.geojson');
try { const fc = JSON.parse(g.t); const f = fc.features.find((x) => /Leuven/i.test(x.properties['addr:city'] || '')) || fc.features[0]; console.log(JSON.stringify(f).slice(0, 1500)); const be = fc.features.filter((x) => x.properties['addr:country'] === 'BE').length; console.log(`BE features ${be}, PH mentioned ${fc.features.filter((x) => /PH/.test(x.properties.opening_hours || '')).length}`); } catch (e) { console.log(e.message); }
console.log('DONE');
