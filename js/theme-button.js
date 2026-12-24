// The theme button in the top bar, on the city map (js/shell.js) and on the start map (js/start.js).
import { $ } from './dom.js';
import { t } from './i18n.js';
import { CHOICES as THEME_CHOICES, setThemeChoice, themeChoice } from './theme.js';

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

/** Wires #btn-theme; `toast(text)` says which look is on after a tap. */
export function initThemeButton(toast) {
  syncThemeButton();
  $('#btn-theme').addEventListener('click', () => { setThemeChoice(nextTheme()); syncThemeButton(); toast(t(`theme.${themeChoice()}.toast`)); });
}
