// Opening hours, day by day, in the "Add a missing place" form (js/suggest.js).
// A visitor ticks "I know when it is open" and gets one row per day (Monday first): open or closed,
// one or more time ranges (a lunch break is a second range), buttons to copy Monday to the other
// weekdays or Saturday to Sunday, and a row for public holidays. What they enter is written as an
// OpenStreetMap opening_hours value (formatHours in js/hours.js), shown under the rows, so the
// reviewer gets the same text as before. "Type it instead" switches to a plain text box for
// anything the rows cannot show (seasons, "by appointment"...).
import { formatHours, weekFromHours, spansFromTimes } from './hours.js';
import { t, lang } from './i18n.js';
import { LIMITS } from './suggest-core.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : NaN; };

// 2026-11-30 is a Monday.
const dayName = (i) => { try { return new Intl.DateTimeFormat(lang, { weekday: 'long' }).format(new Date(2026, 10, 30 + i)); } catch { return ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'][i]; } };

const START = () => ({
  days: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ open: i < 5, times: [['09:00', '17:00']] })),
  ph: { mode: 'unsure', times: [['10:00', '14:00']] },
});

let root = null;
let on = false;
let typed = false;   // the visitor switched to the plain text box
let st = START();
let given = null;    // the hours the place already has, when suggesting an edit (setHours)
let touched = false; // the visitor changed something in the hours since then

// ---------- reading the rows ----------
// {week} or {error, day} (day: 0..6, or 'ph').
function readWeek() {
  const spans = (times, day) => {
    const r = spansFromTimes(times.map(([a, b]) => [toMin(a), toMin(b)]));
    return r.error ? { error: r.error, day } : r;
  };
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = st.days[i];
    if (!d.open || !d.times.length) { days.push([]); continue; }
    const r = spans(d.times, i);
    if (r.error) return r;
    days.push(r.spans);
  }
  let ph = null;
  if (st.ph.mode === 'closed') ph = [];
  if (st.ph.mode === 'other') {
    const r = spans(st.ph.times, 'ph');
    if (r.error) return r;
    ph = r.spans;
  }
  if (days.every((x) => !x.length) && !ph?.length) return { error: 'closed', day: 0 };
  return { week: { days, ph } };
}

const timesOf = (spans) => spans.map(([a, b]) => [hm(a), hm(b)]);
function setWeek(week) {
  st.days = week.days.map((s) => ({ open: s.length > 0, times: s.length ? timesOf(s) : [['09:00', '17:00']] }));
  st.ph = week.ph == null ? { mode: 'unsure', times: [['10:00', '14:00']] }
    : week.ph.length ? { mode: 'other', times: timesOf(week.ph) } : { mode: 'closed', times: [['10:00', '14:00']] };
}

/**
 * The value to send: {value} ('' when no hours were given) or {error, vars, focus}, where error is a
 * code with its text at `suggest.err.hours_<code>` in locales/.
 */
export function hoursValue() {
  // Untouched hours of an existing place go back exactly as they were, so the edit does not
  // show a change that is only a different way of writing the same hours.
  if (given != null && !touched) return { value: given };
  if (!on) return { value: '' };
  if (typed) {
    const v = $('[name="hours"]', root).value.replace(/\s+/g, ' ').trim();
    if (v.length > LIMITS.hours) return { error: 'long', focus: $('[name="hours"]', root) };
    return { value: v };
  }
  const r = readWeek();
  if (r.error) {
    const day = r.day === 'ph' ? t('suggest.hours_ph').toLowerCase() : dayName(r.day);
    const row = $(`[data-day="${r.day}"]`, root);
    return { error: r.error, vars: { day }, focus: row && (r.error === 'closed' ? $('input[type=checkbox]', row) : [...row.querySelectorAll('input[type=time]')].find((x) => !x.value) || $('input[type=time]', row)) };
  }
  const value = formatHours(r.week);
  if (value.length > LIMITS.hours) return { error: 'long' };
  return { value };
}

// ---------- drawing ----------
function timesHtml(times, key) {
  return times.map(([a, b], j) => `<span class="h-span"><input type="time" step="300" value="${esc(a)}" data-k="${key}" data-j="${j}" data-end="0" aria-label="${esc(t('suggest.hours_from'))}"><span aria-hidden="true">–</span><input type="time" step="300" value="${esc(b)}" data-k="${key}" data-j="${j}" data-end="1" aria-label="${esc(t('suggest.hours_until'))}">${times.length > 1 ? `<button type="button" class="h-del" data-del="${key}" data-j="${j}" title="${esc(t('suggest.hours_remove'))}" aria-label="${esc(t('suggest.hours_remove'))}">×</button>` : ''}</span>`).join('')
    + `<button type="button" class="h-add" data-add="${key}" title="${esc(t('suggest.hours_add_title'))}">${esc(t('suggest.hours_add'))}</button>`;
}

function draw() {
  const grid = $('.h-grid', root);
  grid.innerHTML = st.days.map((d, i) => `<div class="h-row${d.open ? '' : ' closed'}${i >= 5 ? ' weekend' : ''}" data-day="${i}">
      <label class="h-day"><input type="checkbox" data-open="${i}"${d.open ? ' checked' : ''}><span>${esc(dayName(i))}</span></label>
      <div class="h-times">${d.open ? timesHtml(d.times, i) : `<span class="h-closed">${esc(t('suggest.hours_closed'))}</span>`}</div></div>`).join('')
    + `<div class="h-row h-ph" data-day="ph"><label class="h-day" for="h-ph-mode"><span>${esc(t('suggest.hours_ph'))}</span></label>
      <div class="h-times"><select id="h-ph-mode" data-ph>${['unsure', 'closed', 'other'].map((m) => `<option value="${m}"${st.ph.mode === m ? ' selected' : ''}>${esc(t(`suggest.hours_ph_${m}`))}</option>`).join('')}</select>${st.ph.mode === 'other' ? timesHtml(st.ph.times, 'ph') : ''}</div></div>`;
  preview();
}

function preview() {
  const r = readWeek();
  $('.h-out code', root).textContent = r.error ? '…' : formatHours(r.week);
}

function show() {
  $('.h-on', root).checked = on;
  $('.h-body', root).hidden = !on;
  $('.h-rows', root).hidden = typed;
  $('.h-text', root).hidden = !typed;
  if (on && !typed) draw();
}

const timesFor = (k) => (k === 'ph' ? st.ph.times : st.days[+k].times);
const copy = (from, to) => { for (const i of to) st.days[i] = { open: st.days[from].open, times: st.days[from].times.map((x) => [...x]) }; };

/** Back to "no hours given", day rows at their starting values. Called when the form opens. */
export function resetHours() {
  on = false; typed = false; st = START(); given = null; touched = false;
  $('[name="hours"]', root).value = '';
  show();
}

/**
 * Start from the hours a place already has (when suggesting an edit to it): day by day when the
 * rows can show them, otherwise as text. Empty: like resetHours.
 */
export function setHours(value) {
  resetHours();
  const v = String(value || '').trim();
  if (!v) { given = ''; return; }
  given = v;
  on = true;
  const week = weekFromHours(v);
  if (week) setWeek(week);
  else { typed = true; $('[name="hours"]', root).value = v; }
  show();
}

export function initHoursEditor(el, onChange = () => {}) {
  root = el;
  root.addEventListener('change', (e) => {
    touched = true;
    const x = e.target;
    if (x.classList.contains('h-on')) { on = x.checked; show(); }
    else if (x.dataset.open != null) { st.days[+x.dataset.open].open = x.checked; draw(); }
    else if (x.dataset.ph != null) { st.ph.mode = x.value; draw(); }
    onChange();
  });
  root.addEventListener('input', (e) => {
    touched = true;
    const x = e.target;
    if (x.dataset.k == null) return;
    timesFor(x.dataset.k)[+x.dataset.j][+x.dataset.end] = x.value;
    preview();
    onChange();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    touched = true;
    const d = b.dataset;
    if (d.add != null) {
      const times = timesFor(d.add);
      const [a, z] = times.length === 1 ? times[0].map(toMin) : [NaN, NaN];
      // One range that spans noon: split it for a lunch break. Otherwise add an empty range to fill in.
      if (a < 12 * 60 && z > 13 * 60) times.splice(0, 1, [times[0][0], '12:00'], ['13:00', times[0][1]]);
      else times.push(['', '']);
    } else if (d.del != null) timesFor(d.del).splice(+d.j, 1);
    else if (d.copy === 'weekdays') copy(0, [1, 2, 3, 4]);
    else if (d.copy === 'weekend') copy(5, [6]);
    else if (d.copy === 'all') copy(0, [1, 2, 3, 4, 5, 6]);
    else if (d.copy === '247') { st.days = st.days.map(() => ({ open: true, times: [['00:00', '00:00']] })); st.ph.mode = 'unsure'; }
    else if (d.mode === 'text') {
      const r = readWeek();
      $('[name="hours"]', root).value = r.error ? '' : formatHours(r.week);
      typed = true; show(); $('[name="hours"]', root).focus(); onChange(); return;
    } else if (d.mode === 'rows') {
      const v = $('[name="hours"]', root).value.trim();
      const week = v ? weekFromHours(v) : null;
      if (v && !week) { onChange(t('suggest.err.hours_text')); return; }
      if (week) setWeek(week);
      typed = false; show(); onChange(); return;
    } else return;
    draw();
    onChange();
  });
  show();
}
