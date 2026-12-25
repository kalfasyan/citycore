// Polite networking. Every request the map makes goes through politeFetch(), which:
// - follows each host's published usage policy (see HOSTS and the "Being a good API citizen"
//   section of docs/HOW-IT-WORKS.md) and, where a host publishes none, stays mild: one or two requests
//   at a time with a short gap between them;
// - retries 429 and 5xx answers at most twice, waiting for Retry-After or backing off (2 s, 4 s);
// - remembers GET answers for a few minutes, so the same question is not asked twice;
// - stops waiting on a service that has gone silent: after DOWN_AFTER timeouts in a row with no
//   answer in between, further requests to it fail at once (as a timeout) for DOWN_FOR, instead of
//   each waiting its own timeout in the queue. Any answer from it, even an error status, resets it.
//   A service is a host and path (one WMS endpoint): one host often serves many (geo.api.vlaanderen.be
//   has GRB, DHMV, VMM...), and one of them failing says nothing about the others.
//
// Browsers do not let pages set a User-Agent. They send the page address as Referer, which is how
// Nominatim and Overpass identify the app (both policies accept this for web pages). Outside a
// browser (the library and CLI in lib/ and cli/) there is no Referer, so we send a generic
// User-Agent that names this project instead; callers can replace it with setUserAgent().

import { SITE } from './site.js';

const GLOBAL_HOSTS = {
  // Nominatim usage policy: at most 1 request per second, no bulk, cache results.
  'nominatim.openstreetmap.org': { concurrency: 1, gap: 1100, ttl: 24 * 3600e3 },
  // Overpass: a couple of slots per IP; run one query at a time. Results are also cached in
  // localStorage for a day or more by data.js.
  'overpass-api.de': { concurrency: 1, gap: 1000, ttl: 3600e3 },
  'overpass.kumi.systems': { concurrency: 1, gap: 1000, ttl: 3600e3 },
  // FOSSGIS Valhalla (travel-time areas): at most 1 request a second, low traffic only.
  // Answers are also kept in localStorage for a week by data.js.
  'valhalla1.openstreetmap.de': { concurrency: 1, gap: 1100, ttl: 24 * 3600e3 },
  // Open-Meteo free tier: under 10 000 calls a day, 5 000 an hour, 600 a minute, non-commercial.
  'api.open-meteo.com': { concurrency: 2, gap: 200, ttl: 15 * 60e3 },
  'air-quality-api.open-meteo.com': { concurrency: 2, gap: 200, ttl: 15 * 60e3 },
  // RainViewer: the frame list changes every 10 minutes.
  'api.rainviewer.com': { concurrency: 1, gap: 500, ttl: 5 * 60e3 },
  // Earth Search (Sentinel-2 catalogue, Element 84): no published limit, so stay mild. Asked only
  // when a visitor turns the satellite image on; answers are also kept 3 hours by satellite.js.
  'earth-search.aws.element84.com': { concurrency: 1, gap: 1000, ttl: 3600e3 },
  // Transitous (public transport times): free for light, non-commercial use, no hard limit stated;
  // asked once per spot. https://transitous.org/api/
  'api.transitous.org': { concurrency: 1, gap: 1000, ttl: 60e3 },
  // iRail (Belgian trains): at most 3 requests a second per address, burst 5. https://docs.irail.be/
  'api.irail.be': { concurrency: 1, gap: 400, ttl: 60e3 },
  // Supabase (mistake reports, votes, comments): our own free-tier project. Its database
  // also limits how many reports one address can send (docs/supabase.sql).
  '.supabase.co': { concurrency: 2, gap: 250, ttl: 60e3 },
  // Google Forms / Sheets (mistake reports and their counts).
  'docs.google.com': { concurrency: 1, gap: 1000, ttl: 5 * 60e3 },
};
// Plus the hosts a city or a region pack adds (its regional services), with their published rules:
// js/city.js registers the city's, js/start-spot.js those of the country's packs. This file loads neither.
const HOSTS = { ...GLOBAL_HOSTS };
/** Adds rules for hosts; call it before the first request to them. */
export const addHosts = (hosts) => { Object.assign(HOSTS, hosts || {}); };
// Regional map services mostly publish no limits for GetFeatureInfo: stay mild.
const DEFAULT = { concurrency: 2, gap: 150, ttl: 10 * 60e3 };
// A service that times out this many times in a row is treated as down for DOWN_FOR ms.
// Two, not one: a working service (DOV) can answer one heavy request slowly.
export const DOWN_AFTER = 2;
export const DOWN_FOR = 60e3;

const IN_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined';
let userAgent = SITE.userAgent;
export function setUserAgent(ua) { if (ua) userAgent = String(ua); }

const queues = new Map();
const cache = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The site's own files (saved copies such as the score map tiles) come from its static host, a CDN.
const OWN = { concurrency: 6, gap: 0, ttl: 10 * 60e3 };
function queueFor(host) {
  const own = IN_BROWSER && host === globalThis.location?.host;
  const rule = own ? OWN : HOSTS[host] || Object.entries(HOSTS).find(([k]) => k.startsWith('.') && host.endsWith(k))?.[1] || DEFAULT;
  if (!queues.has(host)) queues.set(host, { rule, active: 0, last: 0, waiting: [], pausedUntil: 0 });
  return queues.get(host);
}

// Down-or-not is kept per service (host and path), not per host: see the top of this file.
const services = new Map();
function serviceFor(u) {
  const k = u.host + u.pathname;
  if (!services.has(k)) services.set(k, { name: k, timeouts: 0, downUntil: 0, inflight: new Set() });
  return services.get(k);
}

// Wait for a free slot on this host, keeping the gap between request starts.
async function acquire(q, svc) {
  while (q.active >= q.rule.concurrency) await new Promise((r) => q.waiting.push(r));
  q.active++;
  if (svc && Date.now() < svc.downUntil) return; // the caller gives up at once: no need to keep the gap
  for (;;) {
    const wait = Math.max(q.last + q.rule.gap, q.pausedUntil) - Date.now();
    if (wait <= 0) break;
    await sleep(wait);
  }
  q.last = Date.now();
}
function release(q) {
  q.active--;
  q.waiting.shift()?.();
}

// The error a request gets when its service is treated as down: an AbortError, like a timeout, so
// callers show the same "timed out" message they would after waiting.
function serviceDown(svc) {
  return new DOMException(`${svc.name} is not answering; not asked again for a minute`, 'AbortError');
}

function retryDelay(r, attempt) {
  const ra = r.headers.get('retry-after');
  const s = ra && (/^\d+$/.test(ra) ? Number(ra) : (Date.parse(ra) - Date.now()) / 1000);
  return Math.min(60e3, Math.max(1000, Number.isFinite(s) && s > 0 ? s * 1000 : 2000 * 2 ** attempt));
}

// fetch() with per-host pacing, retries and a short-lived cache. `ms` is the timeout per attempt.
export async function politeFetch(url, opts = {}, ms = 12000) {
  const u = new URL(url, globalThis.location?.href);
  const host = u.host;
  const own = IN_BROWSER && host === globalThis.location?.host;
  const svc = serviceFor(u);
  if (!IN_BROWSER) opts = { ...opts, headers: { 'User-Agent': userAgent, ...opts.headers } };
  const q = queueFor(host);
  const method = (opts.method || 'GET').toUpperCase();
  // GET answers are cached; so are POST queries (Overpass), unless the caller says no-store.
  // Our own files are not: the browser's HTTP cache keeps them as long, and copying a street network of
  // several MB through text and back into a Response stalled the page and held it in memory twice.
  const key = own || opts.cache === 'no-store' ? null : method === 'GET' ? url : method === 'POST' && opts.mode !== 'no-cors' ? `${url}\n${opts.body}` : null;
  const hit = key && cache.get(key);
  if (hit && Date.now() - hit.t < q.rule.ttl) return new Response(hit.body, { status: hit.status, headers: hit.headers });

  for (let attempt = 0; ; attempt++) {
    if (Date.now() < svc.downUntil) throw serviceDown(svc);
    await acquire(q, svc);
    // Checked again: the service may have been found down while this request waited in the queue.
    if (Date.now() < svc.downUntil) { release(q); throw serviceDown(svc); }
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    svc.inflight.add(ctl);
    let r;
    try {
      r = await fetch(url, { ...opts, signal: ctl.signal });
      svc.timeouts = 0; // the service answered
    } catch (e) {
      if (ctl.signal.aborted && ++svc.timeouts >= DOWN_AFTER && Date.now() >= svc.downUntil) {
        svc.downUntil = Date.now() + DOWN_FOR;
        // Requests already sent to it would each wait out their own timeout: give up on them now.
        for (const other of svc.inflight) if (other !== ctl) other.abort();
      }
      throw e;
    } finally {
      clearTimeout(t);
      svc.inflight.delete(ctl);
      release(q);
    }
    if ((r.status === 429 || r.status >= 500) && attempt < 2) {
      const d = retryDelay(r, attempt);
      q.pausedUntil = Date.now() + d; // the whole host waits, not just this request
      continue;
    }
    if (key && r.ok && r.type !== 'opaque') {
      const body = await r.text();
      cache.set(key, { t: Date.now(), body, status: r.status, headers: { 'content-type': r.headers.get('content-type') || '' } });
      if (cache.size > 300) cache.delete(cache.keys().next().value);
      return new Response(body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') || '' } });
    }
    return r;
  }
}
