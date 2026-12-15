// The page around the map: the quick searches, the header's size, the Almanac, the theme button and the
// Escape key.

import { isPhone, L, toast } from './app.js';
import { CITY, HOUSING, SOURCES } from './config.js';
import { closeCore } from './core-panel.js';
import { $, esc } from './dom.js';
import { setDrawer } from './drawer.js';
import { housingProvider } from './housing.js';
import { t } from './i18n.js';
import { coffeeHtml, SITE } from './site.js';
import { CHOICES as THEME_CHOICES, setThemeChoice, themeChoice } from './theme.js';

// ---------- phones: quick searches, sheet sizes, popups clear of the header ----------
$('#quick').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-q]');
  if (!b) return;
  $('#q').value = b.dataset.q;
  $('#search').requestSubmit();
});

// On a desktop the header is one row. When it does not fit (a narrow window, a long city name or
// longer labels in another language), drop the labels first (.compact), then put the buttons on a
// second line (.wrap), so the language switcher and the theme button never fall off the right edge.
// Measured each time from the full row, so the result does not depend on the previous one.
function fitHeader(phone) {
  const top = $('#top');
  top.classList.remove('compact', 'wrap');
  if (phone) return false;
  const overflows = () => top.scrollWidth > top.clientWidth + 1;
  if (!overflows()) return false;
  top.classList.add('compact');
  if (!overflows()) return false;
  top.classList.add('wrap');
  return true;
}

// Keep a few sizes in CSS variables: the header's height (it wraps differently on each phone)
// and the welcome card's, so the map controls sit above it; and keep popups clear of both.
function syncLayout() {
  const root = document.documentElement.style;
  const phone = isPhone();
  const wrapped = fitHeader(phone);
  const top = Math.ceil($('#top').getBoundingClientRect().bottom);
  if (phone || wrapped) root.setProperty('--top', `${top}px`); else root.removeProperty('--top');
  $('#q').placeholder = t(phone ? 'search.placeholder.phone' : 'search.placeholder');
  const w = $('#welcome');
  root.setProperty('--welcome-h', `${w.offsetHeight ? w.offsetHeight + 8 : 0}px`);
  const bottom = !$('#core').hidden && phone ? $('#core').offsetHeight : 0;
  L.Popup.mergeOptions({ autoPanPaddingTopLeft: L.point(10, top + 10), autoPanPaddingBottomRight: L.point(10, bottom + 10) });
}

// ---------- Almanac ----------
function buildAlmanac() {
  $('#almanac-body').innerHTML = Object.values(SOURCES).map((s) => `
    <article><h3><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a></h3>
      <p>${esc(s.note)}</p>
      <p class="muted">${esc(s.publisher)}</p>
      <span class="tag">${esc(s.licence)}</span> <span class="tag">${esc(s.via)}</span></article>`).join('') +
    `<p class="muted foot">Everything is fetched live from the publishers when you open the page or click the map, ${HOUSING ? `except the home prices, which are saved from ${esc(housingProvider(HOUSING).short)} into this site (${esc(HOUSING.prices)}) because ${esc(housingProvider(HOUSING).short)} has no live service for them` : 'except the files saved with the site, which the Sources list names'}. See <a href="${esc(SITE.cities)}${esc(CITY.id)}/DATA.md" target="_blank" rel="noopener">the city's data notes (DATA.md)</a> for every source, its licence and when it was checked.</p>` +
    `<p class="muted foot">No tracking, no cookies, no ads. <a href="privacy.html" target="_blank" rel="noopener">How we handle your data</a>.</p>` +
    (SITE.donate ? `<p class="muted foot">${coffeeHtml(t, esc)}</p>` : '');
}
// The theme button cycles Auto, Light, Dark. Its icon, label and toast say which one is on.
const THEME_ICONS = {
  auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
};
const nextTheme = () => THEME_CHOICES[(THEME_CHOICES.indexOf(themeChoice()) + 1) % THEME_CHOICES.length];
function syncThemeButton() {
  const b = $('#btn-theme'); const c = themeChoice();
  b.querySelector('svg').innerHTML = THEME_ICONS[c];
  b.querySelector('b').textContent = t(`theme.${c}`);
  const label = t('theme.button', { now: t(`theme.${c}.long`), next: t(`theme.${nextTheme()}.next`) });
  b.setAttribute('aria-label', label); b.title = label;
}

$('#btn-theme').addEventListener('click', () => { setThemeChoice(nextTheme()); syncThemeButton(); toast(t(`theme.${themeChoice()}.toast`)); });
$('#btn-almanac').addEventListener('click', () => $('#almanac').showModal());
$('#almanac-close').addEventListener('click', () => $('#almanac').close());
$('#almanac').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('#almanac').open || e.target.matches('input')) return;
  if (document.body.classList.contains('drawer-open')) setDrawer(false);
  else if (!$('#core').hidden) closeCore();
});

function initShell() {
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(syncLayout);
    // The nav too: the weather chip and the language switcher are added to it later.
    for (const el of [$('#top'), $('#top > nav'), $('#welcome'), $('#core')]) ro.observe(el);
  }
  addEventListener('resize', syncLayout);
  syncLayout();
  syncThemeButton();
}

export { syncLayout, buildAlmanac, initShell };
