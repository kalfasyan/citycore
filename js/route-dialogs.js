// Two small dialogs for My routes, built on <dialog> so the browser handles focus, Escape and the
// backdrop:
//   confirmDialog({ title, text, ok, cancel, danger }) -> Promise<boolean>
//   routeForm({ title, route, colors })                -> Promise<{ name, mode, color, notes } | null>
// Both resolve once, whichever way the dialog closes (a button, Escape, or a tap on the backdrop).
import { t } from './i18n.js';
import { esc } from './dom.js';

export const MODES = [
  { id: 'walk', icon: '🚶' },
  { id: 'hike', icon: '🥾' },
  { id: 'bike', icon: '🚲' },
];
export const modeIcon = (m) => (MODES.find((x) => x.id === m) || MODES[0]).icon;

function open(html, { label }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'rt-dlg';
  dlg.setAttribute('aria-label', label);
  dlg.innerHTML = html;
  document.body.append(dlg);
  // A tap on the backdrop (the dialog element itself, outside its content) closes it.
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close('cancel'); });
  dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 0));
  dlg.showModal();
  return dlg;
}

export function confirmDialog({ title, text = '', ok, cancel = t('my.cancel'), danger = false }) {
  return new Promise((resolve) => {
    const dlg = open(`<form method="dialog" class="rt-form">
      <h2>${esc(title)}</h2>
      ${text ? `<p class="rt-text">${esc(text)}</p>` : ''}
      <div class="rt-acts">
        <button type="submit" value="cancel" class="pill" autofocus>${esc(cancel)}</button>
        <button type="submit" value="ok" class="pill ${danger ? 'pill-danger' : 'pill-hot'}">${esc(ok)}</button>
      </div></form>`, { label: title });
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'));
  });
}

export function routeForm({ title, route, colors }) {
  return new Promise((resolve) => {
    const r = route;
    const dlg = open(`<form method="dialog" class="rt-form" novalidate>
      <h2>${esc(title)}</h2>
      <label class="field"><span>${esc(t('rt.name'))}</span>
        <input name="name" required maxlength="120" value="${esc(r.name || '')}" autocomplete="off"></label>
      <fieldset class="rt-field"><legend>${esc(t('rt.activity'))}</legend><div class="kinds">
        ${MODES.map((m) => `<label class="kind"><input type="radio" name="mode" value="${m.id}"${(r.mode || 'walk') === m.id ? ' checked' : ''}><span>${m.icon} ${esc(t(`rt.mode.${m.id}`))}</span></label>`).join('')}
      </div></fieldset>
      <fieldset class="rt-field"><legend>${esc(t('rt.color'))}</legend><div class="rt-colors">
        ${colors.map((c, i) => `<label class="rt-color" style="--c:${c}"><input type="radio" name="color" value="${c}"${(r.color || colors[0]) === c ? ' checked' : ''} aria-label="${esc(t('rt.color_n', { n: i + 1 }))}"><span></span></label>`).join('')}
      </div></fieldset>
      <label class="field"><span>${esc(t('rt.notes'))} <em>${esc(t('rt.notes_hint'))}</em></span>
        <textarea name="notes" rows="3" maxlength="2000">${esc(r.notes || '')}</textarea></label>
      <p class="report-err" aria-live="polite"></p>
      <div class="rt-acts">
        <button type="submit" value="cancel" class="pill" formnovalidate>${esc(t('my.cancel'))}</button>
        <button type="submit" value="ok" class="pill pill-hot">✓ ${esc(t('rt.save'))}</button>
      </div></form>`, { label: title });
    const form = dlg.querySelector('form');
    const name = form.elements.name;
    setTimeout(() => { name.focus(); name.select(); }, 0);
    form.addEventListener('submit', (e) => {
      if (e.submitter?.value !== 'ok') return;
      if (!name.value.trim()) {
        e.preventDefault();
        form.querySelector('.report-err').textContent = t('rt.name_needed');
        name.focus();
      }
    });
    dlg.addEventListener('close', () => {
      if (dlg.returnValue !== 'ok') return resolve(null);
      const f = form.elements;
      resolve({
        name: f.name.value.trim().slice(0, 120),
        mode: f.mode.value || 'walk',
        color: f.color.value || colors[0],
        notes: f.notes.value.trim().slice(0, 2000),
      });
    });
  });
}
