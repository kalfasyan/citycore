// One-off probe for docs/research/opening-hours-sources.md. Not part of the app, not run by CI.
// Calls each candidate source once, in sequence, 1.2 s apart, and prints the HTTP status, the
// headers that matter for a static site (CORS, caching, rate limits) and a short excerpt, so the
// report's DOC marks can be turned into LIVE ones.
// Run: node docs/research/probe-hours-sources.mjs > probe.log   (Node 18+, no dependencies)
const UA = 'citycore-research/0.1 (+https://github.com/kalfasyan/citycore)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function probe(id, url, opts = {}, tries = 3) {
  for (let i = 0; ; i++) {
    const res = await once(id, url, opts);
    if (![429, 502, 503, 504].includes(res.status) || i >= tries - 1) return res;
    await sleep(15000 * 2 ** i); // Overpass answers 502 "at capacity": back off, as it asks
  }
}
async function once(id, url, { method = 'GET', body, headers = {}, excerpt = 1200 } = {}) {
  await sleep(1200);
  const t0 = Date.now();
  try {
    const r = await fetch(url, { method, body, headers: { 'User-Agent': UA, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(90000) });
    const text = await r.text();
    const h = {};
    for (const k of ['content-type', 'access-control-allow-origin', 'cache-control', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'retry-after', 'last-modified'])
      if (r.headers.get(k)) h[k] = r.headers.get(k);
    console.log(`\n=== ${id}\n${method} ${url}\nHTTP ${r.status} in ${Date.now() - t0} ms, ${text.length} bytes, final ${r.url}\n${JSON.stringify(h)}\n--- excerpt\n${text.slice(0, excerpt)}`);
    return { status: r.status, text };
  } catch (e) {
    console.log(`\n=== ${id}\n${method} ${url}\nERROR ${e.message}`);
    return { status: 0, text: '' };
  }
}
const json = (t) => { try { return JSON.parse(t); } catch { return null; } };
const form = { 'Content-Type': 'application/x-www-form-urlencoded' };
const overpass = (q) => probe('overpass', 'https://overpass-api.de/api/interpreter', { method: 'POST', headers: form, body: 'data=' + encodeURIComponent(q), excerpt: 600 });

// OpenStreetMap: pharmacies and everyday shops, with the hour-related tags the app drops today.
const r = await overpass('[out:json][timeout:90];area["name"="Leuven"]["admin_level"="8"]->.a;(nwr(area.a)["amenity"="pharmacy"];nwr(area.a)["shop"~"^(supermarket|convenience|chemist)$"];);out tags center;');
const els = json(r.text)?.elements || [];
const keys = {};
for (const e of els) for (const k of Object.keys(e.tags || {})) if (/hours|check_date|dispensing/.test(k)) keys[k] = (keys[k] || 0) + 1;
console.log(`--- ${els.length} objects; hour-related keys ${JSON.stringify(keys)}`);
const ph = els.filter((e) => e.tags?.amenity === 'pharmacy');
console.log(`--- pharmacies ${ph.length}, with opening_hours ${ph.filter((e) => e.tags.opening_hours).length}; samples with a check date:`);
for (const e of ph.filter((e) => e.tags['check_date:opening_hours']).slice(0, 3)) console.log(JSON.stringify({ id: `${e.type}/${e.id}`, ...e.tags }));
for (const cc of ['BE', 'NL'])
  await overpass(`[out:json][timeout:120];area["ISO3166-1"="${cc}"][admin_level=2]->.c;nwr(area.c)["amenity"="pharmacy"]->.p;.p out count;nwr.p["opening_hours"];out count;nwr.p["check_date:opening_hours"];out count;`).then((x) => console.log(`--- ${cc} totals (all, with opening_hours, with check date): ${(json(x.text)?.elements || []).map((c) => c.tags.total).join(', ')}`));
await probe('taginfo', 'https://taginfo.openstreetmap.org/api/4/tag/combinations?key=amenity&value=pharmacy&filter=all&sortname=together_count&sortorder=desc&rp=15&page=1');

// Holiday calendars.
await probe('nager', 'https://nagerholidays.com/api/v4/Holidays/BE/2026');
await probe('openholidays-public', 'https://openholidaysapi.org/PublicHolidays?countryIsoCode=BE&languageIsoCode=NL&validFrom=2026-12-01&validTo=2027-01-31', { headers: { accept: 'application/json' } });
await probe('openholidays-school', 'https://openholidaysapi.org/SchoolHolidays?countryIsoCode=NL&languageIsoCode=NL&validFrom=2026-12-01&validTo=2027-01-31', { headers: { accept: 'application/json' } });

// All the Places: latest run, Belgian and Dutch spiders, and one sample file.
const atp = json((await probe('atp-latest', 'https://data.alltheplaces.xyz/runs/latest.json')).text);
if (atp?.stats_url) {
  const stats = json((await probe('atp-stats', atp.stats_url, { excerpt: 300 })).text);
  const all = (stats?.results || []).filter((x) => x.features > 0);
  const names = all.map((x) => x.spider).filter((s) => /_(be|nl|benelux)$|colruyt|delhaize|albert_heijn|jumbo|kruidvat|etos|multipharma|medi_market/.test(s));
  console.log(`--- ATP: ${all.length} spiders with data; BE/NL ones:\n${names.join(' ')}`);
  for (const s of names.filter((n) => /colruyt|delhaize|albert_heijn|kruidvat|multipharma|lidl_be|aldi.*be|jumbo/.test(n)).slice(0, 8)) {
    const fc = json((await probe(`atp-${s}`, `https://data.alltheplaces.xyz/runs/latest/output/${s}.geojson`, { excerpt: 0 })).text);
    const f = fc?.features || [];
    console.log(`--- ${s}: ${f.length} features, ${f.filter((x) => x.properties?.opening_hours).length} with opening_hours`);
  }
}

// Pharmacies on duty (expected: HTML only or refused).
await probe('apotheek-be', 'https://www.apotheek.be/PharmacySearch?Query=3000&OnDuty=true', { excerpt: 400 });
const mad = json((await probe('madrid-guardia', 'https://datos.gob.es/apidata/catalog/dataset/l01280796-farmacias-de-guardia1.json', { excerpt: 0 })).text);
const csv = mad?.result?.items?.[0]?.distribution?.map((d) => d.accessURL).filter((u) => /csv$/.test(u)) || [];
console.log(`--- Madrid CSV distributions:\n${csv.join('\n')}`);
if (csv[0]) await probe('madrid-guardia-csv', csv[0], { excerpt: 1500 });

// Open-data search.
await probe('europa', 'https://data.europa.eu/api/hub/search/search?q=%22farmacias%20de%20guardia%22%20OR%20wachtdienst%20OR%20notdienst&filter=dataset&limit=10', { excerpt: 2000 });

// Commercial APIs: expected 401/403 without a key (confirms they need one).
await probe('google', 'https://places.googleapis.com/v1/places:searchNearby', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-FieldMask': 'places.currentOpeningHours' }, body: JSON.stringify({ includedTypes: ['pharmacy'], locationRestriction: { circle: { center: { latitude: 50.879, longitude: 4.701 }, radius: 500 } } }), excerpt: 300 });
await probe('here', 'https://discover.search.hereapi.com/v1/discover?at=50.879,4.701&q=pharmacy&limit=3', { excerpt: 300 });
await probe('tomtom', 'https://api.tomtom.com/search/2/search/pharmacy.json?lat=50.879&lon=4.701&openingHours=nextSevenDays', { excerpt: 300 });
console.log('\nDONE');
