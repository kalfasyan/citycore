// Interface language. Small on purpose: no library, no build step.
//
// - Texts live in locales/<code>.json, one flat object of "key": "text". English (en.json) is the
//   reference and the fallback: a key missing from another language shows in English.
// - `{city}` and other {names} in a text are filled in from `vars`.
// - In index.html, `data-i18n="key"` sets an element's text, `data-i18n-html="key"` its HTML
//   (locale files are ours, so this is safe), and `data-i18n-attr="placeholder:key;title:key2"`
//   its attributes.
// - The language is, in order: ?lang= in the URL, the visitor's last pick, then the city's first
//   language (usually English). The browser's language is not used: a Dutch-speaking browser
//   would hide that the map is in English too. The switcher appears when the city lists more
//   than one (CITY.languages); picking one reloads the page so every card is drawn in it.
// - Names the city gives its layers, base maps and place kinds are data, not interface text: they
//   stay in the city file (cities/<id>/city.js). The city may translate them with a TRANSLATIONS
//   export, keyed by the exact English name; tn() picks the current language and falls back to
//   English when a name has no translation.
//
// To add a language: copy locales/en.json to locales/<code>.json, translate the values, add the
// code to CITY.languages. Run `node scripts/i18n-check.mjs` to list missing keys.

const STORE = 'ui.lang';
let dict = {};
let fallback = {};
let vars0 = {};
export let lang = 'en';

// Native names for the switcher. Add a line when you add a language.
export const LANGUAGE_NAMES = { en: 'English', nl: 'Nederlands', fr: 'Français', de: 'Deutsch', es: 'Español', ca: 'Català', it: 'Italiano', pt: 'Português', pl: 'Polski', cs: 'Čeština', sv: 'Svenska', fi: 'Suomi', el: 'Ελληνικά', bg: 'Български', mk: 'Македонски', da: 'Dansk', no: 'Norsk', ro: 'Română', hr: 'Hrvatski', sl: 'Slovenščina', lv: 'Latviešu', lt: 'Lietuvių', sq: 'Shqip', tr: 'Türkçe', ar: 'العربية', uk: 'Українська', zh: '中文', ja: '日本語' };
const RTL = new Set(['ar', 'he', 'fa', 'ur']);

export function pickLanguage(available, { url = globalThis.location?.href, stored } = {}) {
  const ok = (c) => c && available.includes(c) ? c : null;
  const short = (c) => String(c || '').toLowerCase().split('-')[0];
  try { stored ??= globalThis.localStorage?.getItem(STORE); } catch { /* storage blocked */ }
  const fromUrl = url ? new URL(url).searchParams.get('lang') : null;
  return ok(short(fromUrl)) || ok(short(stored)) || available[0] || 'en';
}

export function t(key, vars = {}) {
  const s = dict[key] ?? fallback[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : k in vars0 ? vars0[k] : m));
}

// The city's TRANSLATIONS: { <language>: { '<English name>': '<translated name>' } }.
let cityNames = {};
function setNameTranslations(names) { cityNames = names || {}; }

// A layer, base map or place-kind name for the interface language. English falls through.
export function tn(name) {
  if (typeof name !== 'string') return name;
  return cityNames[lang]?.[name] ?? name;
}

async function load(code) {
  const r = await fetch(new URL(`../locales/${code}.json`, import.meta.url));
  if (!r.ok) throw new Error(`locale ${code}: HTTP ${r.status}`);
  return r.json();
}

// Fill every marked element under `root`.
export function translate(root = document) {
  // The page already holds the English texts (scripts/brand.mjs). A text that is right is left alone:
  // writing it again made the browser lay out and paint the whole welcome card a second time.
  root.querySelectorAll('[data-i18n]').forEach((el) => { const s = t(el.dataset.i18n); if (el.textContent !== s) el.textContent = s; });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { const s = t(el.dataset.i18nHtml); if (el.innerHTML !== s) el.innerHTML = s; });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map((x) => x.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  });
}

function switcher(available) {
  const nav = document.querySelector('#top nav');
  if (!nav || available.length < 2) return;
  const sel = document.createElement('select');
  sel.id = 'lang';
  sel.className = 'pill lang';
  sel.setAttribute('aria-label', t('lang.label'));
  // Short codes keep the pill small on a phone; the full native name is in the tooltip and list.
  sel.title = LANGUAGE_NAMES[lang] || lang;
  sel.innerHTML = available.map((c) => `<option value="${c}" label="🌐 ${c.toUpperCase()}"${c === lang ? ' selected' : ''}>${LANGUAGE_NAMES[c] || c}</option>`).join('');
  sel.addEventListener('change', () => {
    try { localStorage.setItem(STORE, sel.value); } catch { /* storage blocked */ }
    // Reload so every card is drawn in the new language. location.replace() to the same address
    // only jumps to its #hash (which holds the picked spot) and would not reload: use reload().
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u); } else location.reload();
  });
  nav.insertBefore(sel, nav.querySelector('#btn-theme')); // the theme button stays last
}

// Pick the language, load its texts and translate the page. Never throws: on any failure the
// page stays in English.
export async function initI18n(available = ['en'], vars = {}, names = {}) {
  vars0 = vars;
  setNameTranslations(names);
  lang = pickLanguage(available);
  // Both files at once: English is needed too, for any text the other language lacks.
  const [en, own] = await Promise.all([load('en').catch(() => ({})), lang === 'en' ? null : load(lang).catch(() => null)]);
  fallback = en;
  dict = own || fallback;
  if (!own) lang = 'en';
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  translate();
  document.title = t('app.title');
  switcher(available);
  return lang;
}
