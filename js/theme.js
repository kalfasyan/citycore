// The look of the site: light, dark, or follow the device ("auto"). The choice is kept in this browser.
//
// <html data-theme="light|dark"> is the one thing the CSS reads (every dark rule starts with
// :root[data-theme="dark"]). A small inline script in each page's <head> sets it before the first
// paint; this module keeps it in step afterwards. Together they are the only code allowed to read
// the prefers-color-scheme media query (test/theme.test.js).

const KEY = 'citycore.theme';
const QUERY = '(prefers-color-scheme: dark)';
const GROUND = { light: '#E8EEF6', dark: '#0E0D1A' }; // the Glass ground colours, for <meta name="theme-color">

export const CHOICES = ['auto', 'light', 'dark'];

/** The look a choice gives: 'light' or 'dark'. Anything but 'light' and 'dark' means auto. */
export function resolveTheme(choice, systemDark) {
  if (choice === 'light' || choice === 'dark') return choice;
  return systemDark ? 'dark' : 'light';
}

const media = globalThis.matchMedia?.(QUERY) ?? null;
const listeners = new Set();
let choice = 'auto';
try { const v = globalThis.localStorage?.getItem(KEY); if (CHOICES.includes(v)) choice = v; } catch { /* storage blocked */ }

const current = () => resolveTheme(choice, !!media?.matches);

function apply() {
  const look = current();
  const root = globalThis.document?.documentElement;
  if (root) {
    root.dataset.theme = look;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', GROUND[look]);
  }
  return look;
}

let shown = apply();
function changed() {
  const look = apply();
  const was = shown;
  shown = look;
  return was !== look;
}

/** The visitor's choice: 'auto', 'light' or 'dark'. */
export const themeChoice = () => choice;
/** Whether the dark look is on right now. */
export const isDark = () => current() === 'dark';

/** Pick a look and remember it. Listeners hear about it, also when only the choice changed. */
export function setThemeChoice(next) {
  if (!CHOICES.includes(next) || next === choice) return;
  choice = next;
  try { globalThis.localStorage?.setItem(KEY, choice); } catch { /* storage blocked */ }
  changed();
  for (const fn of [...listeners]) fn({ choice, dark: isDark() });
}

/** `fn({ choice, dark })` runs when the choice changes, and when the device flips while the choice is auto. */
export function onThemeChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

media?.addEventListener?.('change', () => {
  if (choice !== 'auto') return;
  changed();
  for (const fn of [...listeners]) fn({ choice, dark: isDark() });
});
