// A core sample outside the cities: a tap on the start map (js/start.js) shows what the country's region packs
// (regions/*.js) and the worldwide services know about that spot. Loaded on the first tap. It loads no city, so
// it has nothing about shops, buses or homes: those are saved per city, and the panel links to the nearest one.
import { checkHtml, setGlossary } from './card-format.js';
import { $, esc } from './dom.js';
import { lang, t } from './i18n.js';
import { addHosts } from './net.js';
import { airHtml, elevationHtml, placeAt, readLayer, supersededHtml, weatherHtml } from './spot-cards.js';
import { spotData } from './spot-data.js';
import { ui } from './strata-ui.js';
import { featureInfoUrl } from './wms.js';
import { layersAt } from '../lib/start-map.js';

const { API_URLS, weather, airQuality, elevation } = spotData();
const OPEN_METEO = { publisher: 'Open-Meteo', url: 'https://open-meteo.com/', licence: 'CC BY 4.0' };
const ORDER = ['sky', 'water', 'rules', 'outdoors', 'surface', 'underground'];

let current = 0;
/** Stops filling in the cards of the last spot. */
export const forgetSpot = () => { current++; };

/**
 * Fills `box` with the core sample of a spot. `packs`: the country's region packs, loaded; `country`: its code and
 * `countryName`; `near`: { city, km, href } for the link to the nearest city, or null.
 */
export async function showSpot(box, { lat, lon, country, countryName, packs, near }) {
  const my = ++current;
  const alive = () => my === current;
  const where = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  for (const p of packs) addHosts(p.HOSTS);
  setGlossary(Object.assign({}, ...packs.map((p) => p.GLOSSARY || {})));
  box.innerHTML = `<div class="sp-head"><button type="button" id="spot-close" class="pill"><span aria-hidden="true">‹</span> ${esc(countryName)}</button>
      <h2 tabindex="-1">${esc(t('start.spot'))}</h2><p class="sp-where">${esc(where)}</p>
      <p class="sp-count" role="status"></p></div>
    ${near ? `<a class="st-pick sp-near" data-city="${esc(near.city.id)}" href="${esc(near.href)}">${esc(t('start.spot.city', { name: near.city.name, km: near.km < 10 ? near.km.toFixed(1) : Math.round(near.km) }))} →</a>` : ''}
    <p class="sp-note" hidden></p><div class="sp-strata"></div>`;

  // ---- cards ----
  const n = { total: 0, done: 0, failed: 0 };
  let all = false; // whether every card is there: not before OpenStreetMap has said which region this is
  const count = () => { $('.sp-count', box).textContent = !all || n.done < n.total ? t('progress.drilling', n) : `✓ ${t('progress.done', { ok: n.total - n.failed, total: n.total })}`; };
  const stratum = (id) => {
    let el = $(`.s-${id}`, box);
    if (el) return el.querySelector('.cards');
    const { emoji, depth } = ui(id);
    el = document.createElement('section');
    el.className = `stratum s-${id}`;
    el.innerHTML = `<span class="badge" aria-hidden="true">${emoji}</span><header><span class="depth">${esc(depth)}</span><h2>${esc(t(`stratum.${id}`))}</h2></header><div class="cards"></div>`;
    const rank = (x) => ORDER.indexOf(/ s-(\w+)/.exec(x.className)[1]);
    const after = [...$('.sp-strata', box).children].find((x) => rank(x) > ORDER.indexOf(id));
    $('.sp-strata', box).insertBefore(el, after || null);
    return el.querySelector('.cards');
  };
  const card = (group, title, src, check) => {
    const el = document.createElement('div');
    el.className = 'card loading';
    el.innerHTML = `<h4>${esc(title)}</h4><div class="body"><span class="dig"><i></i>${esc(t('start.spot.digging'))}</span></div>
      <footer><span><a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.publisher)}</a> · ${esc(src.licence)}</span></footer>${checkHtml(check)}`;
    stratum(group).append(el);
    n.total++; count();
    let open = true;
    const settle = (cls, html) => {
      if (!alive()) return;
      el.classList.remove('loading'); el.classList.add(cls);
      el.querySelector('.body').innerHTML = html;
      if (open) { open = false; n.done++; if (cls === 'failed') n.failed++; count(); }
    };
    return {
      set: (html) => settle('landed', html),
      fail: (msg, link) => settle('failed', `<p class="muted shrug"><span>${esc(msg)}${link ? ` <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : ''}</span></p>`),
    };
  };

  // ---- worldwide: at once ----
  const w = card('sky', 'Weather now and rain in the next 24 hours', OPEN_METEO, [{ text: 'raw forecast', href: API_URLS.weather(lat, lon) }]);
  weather(lat, lon).then((j) => w.set(weatherHtml(j))).catch(() => w.fail('The forecast service did not answer.'));
  const a = card('sky', 'Air quality', OPEN_METEO, [{ text: 'raw model values', href: API_URLS.air(lat, lon) }]);
  airQuality(lat, lon).then((j) => { const html = airHtml(j); if (html) a.set(html); else a.fail(t('air.none')); }).catch(() => a.fail('The air quality service did not answer.'));
  const e = card('surface', 'Height above sea level', OPEN_METEO, [{ text: 'raw value', href: API_URLS.elevation(lat, lon) }]);
  elevation(lat, lon).then((h) => { if (!Number.isFinite(h)) throw new Error('no height'); e.set(elevationHtml(h)); }).catch(() => e.fail('The elevation service did not answer.'));

  // ---- where is this? OpenStreetMap names the spot and its region; that says which layers reach it ----
  await new Promise((r) => { setTimeout(r, 400); }); // several quick taps are one question to Nominatim
  if (!alive()) return;
  // Asked a second time when it does not answer: without it a whole region's layers would be missing.
  const place = await placeAt(lat, lon).catch(async () => {
    await new Promise((r) => { setTimeout(r, 1500); });
    return alive() ? placeAt(lat, lon) : null;
  }).catch(() => null);
  if (!alive()) return;
  if (place?.title) {
    $('h2', box).textContent = place.title;
    $('.sp-where', box).textContent = `${place.area ? `${place.area} · ` : ''}${where}`;
  }
  const layers = layersAt(packs, country, place);
  const note = !place ? (packs.some((p) => p.REGION.codes) ? t('start.spot.unknown') : '') : place.country !== country ? t('start.spot.abroad', { name: countryName }) : layers.length ? '' : t('start.spot.thin');
  $('.sp-note', box).textContent = note; $('.sp-note', box).hidden = !note;

  const nameOf = ({ cfg, pack }) => pack.TRANSLATIONS?.[lang]?.[cfg.name] ?? cfg.name;
  const found = {};
  for (const l of layers) {
    const { cfg, pack } = l;
    const look = pack.LOOKUP?.[cfg.source];
    const hand = look && { text: look.text, href: look.url(lat, lon) };
    const c = card(cfg.group, nameOf(l), pack.SOURCES[cfg.source], [...(cfg.layer ? [{ text: 'raw answer', href: featureInfoUrl(cfg.url, cfg.layer, lat, lon, cfg.radius || 15) }] : []), ...(hand ? [hand] : [])]);
    found[cfg.id] = readLayer(cfg, lat, lon).then((got) => {
      if (got.fail) { c.fail(got.fail, hand); return got; }
      c.set(got.html);
      const newer = cfg.supersededBy && layers.find((x) => x.cfg.id === cfg.supersededBy);
      if (newer) found[newer.cfg.id]?.then((x) => { const warn = supersededHtml(newer.cfg, nameOf(newer), x?.features); if (warn) c.set(warn + got.html); });
      return got;
    }).catch(() => { c.fail('Lookup failed.', hand); return null; });
  }
  all = true;
  count();
}
