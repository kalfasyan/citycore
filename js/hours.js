// "Open now?" for OpenStreetMap opening_hours values. The full syntax is large (holidays, weeks,
// months, sunrise...), so this reads only the common shape and answers null for anything else,
// rather than guessing:
//   24/7
//   Mo-Fr 09:00-18:00; Sa 10:00-17:00; Su off
//   Tu-Su 11:30-14:00,17:30-22:00
//   Mo,We,Fr 08:00-12:00
//   10:00-02:00            (every day; times past midnight run into the next day)
// Rules are read left to right and a later rule replaces earlier ones for the days it names, as in
// the specification. A "PH" (public holiday) rule is skipped by openNow: it does not say anything
// about ordinary days, and we do not know the holiday calendar. The form's editor (formatHours,
// weekFromHours below) does read and write it.

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hm); return m ? +m[1] * 60 + +m[2] : null; };

function parseDays(s) {
  const days = new Set();
  for (const part of s.split(',')) {
    const r = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/.exec(part);
    if (!r) return null;
    const a = DAYS.indexOf(r[1]); const b = r[2] ? DAYS.indexOf(r[2]) : a;
    for (let i = a; ; i = (i + 1) % 7) { days.add(i); if (i === b) break; }
  }
  return days;
}

function parseTimes(s) {
  if (/^(off|closed)$/i.test(s)) return [];
  const spans = [];
  for (const part of s.split(',')) {
    const m = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})\+?$/.exec(part.trim());
    if (!m) return null;
    let a = toMin(m[1]); let b = toMin(m[2]);
    if (a == null || b == null) return null;
    if (b <= a) b += 24 * 60; // runs past midnight
    spans.push([a, b]);
  }
  return spans;
}

const RULE = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?(,PH)?\s*(.*)$/;

// The common shape plus public holidays: {week: {0..6: spans}, ph: spans | null} or null.
// `ph` is null when the value says nothing about holidays, [] when it says they are closed.
function parseRules(oh) {
  if (!oh || typeof oh !== 'string') return null;
  const v = oh.trim();
  if (v === '24/7') return { week: Object.fromEntries(DAYS.map((_, i) => [i, [[0, 24 * 60]]])), ph: null, any: true };
  const week = Object.fromEntries(DAYS.map((_, i) => [i, []]));
  let any = false;
  let ph = null;
  for (const raw of v.split(';')) {
    const rule = raw.trim();
    if (!rule) continue;
    const p = /^PH\s+(.*)$/.exec(rule);
    if (p) { ph = parseTimes(p[1].trim()); if (!ph) return null; continue; }
    const m = RULE.exec(rule);
    if (!m) return null;
    const days = m[1] ? parseDays(m[1]) : new Set(DAYS.map((_, i) => i));
    const times = parseTimes(m[3].trim() || 'x');
    if (!days || !times) return null;
    for (const d of days) week[d] = times;
    if (m[2]) ph = times;
    any = true;
  }
  return any || ph ? { week, ph, any } : null;
}

// Returns {Mo..Su index: [[start, end] minutes]} or null when the value is outside the shape above.
export function parseHours(oh) {
  const r = parseRules(oh);
  return r?.any ? r.week : null;
}

const DAY_INDEX = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

// The weekday (Monday = 0) and minutes since midnight of `now` on the city's clock. Opening hours
// are local time, so a visitor in another time zone must not see them shifted. Without a time zone,
// the device's own clock.
export function clockIn(now, timeZone) {
  if (!timeZone) return { day: (now.getDay() + 6) % 7, min: now.getHours() * 60 + now.getMinutes() };
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { day: DAY_INDEX[p.weekday], min: +p.hour * 60 + +p.minute };
}

// true, false, or null when we cannot tell. `timeZone` is the city's (CITY.timezone): the hours are
// read on its clock, wherever the visitor is.
export function openNow(oh, now = new Date(), timeZone) {
  const week = parseHours(oh);
  if (!week) return null;
  const { day, min } = clockIn(now, timeZone);
  if (week[day].some(([a, b]) => min >= a && min < b)) return true;
  // Yesterday's late hours that run past midnight.
  const prev = (day + 6) % 7;
  if (week[prev].some(([a, b]) => b > 24 * 60 && min + 24 * 60 < b)) return true;
  return false;
}

// ---------- writing opening_hours (the "Add a missing place" form, js/hours-editor.js) ----------
// The form keeps a week as {days: [spans x 7, Monday first], ph}: spans are [[start, end]] in minutes,
// [] is closed. `ph` is null ("not sure", nothing is written), [] (closed) or spans.

const hm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const spanText = ([a, b]) => `${hm(a)}-${b > 24 * 60 ? hm(b - 24 * 60) : hm(b)}`;
const timesText = (spans) => (spans.length ? spans.map(spanText).join(',') : 'off');

// Day indexes to OSM text, runs of two or more as ranges: [0,1,2,4] -> "Mo-We,Fr".
function daysText(idx) {
  const out = [];
  for (let i = 0; i < idx.length; i++) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
    out.push(j > i ? `${DAYS[idx[i]]}-${DAYS[idx[j]]}` : DAYS[idx[i]]);
    i = j;
  }
  return out.join(',');
}

/** Turn the form's week into an OSM opening_hours value, e.g. "Mo-Fr 09:00-18:00; Sa 10:00-17:00; Su off; PH off". */
export function formatHours({ days, ph = null }) {
  const keys = days.map(timesText);
  const rules = [];
  if (keys.every((k) => k === '00:00-24:00') && ph == null) return '24/7';
  const seen = new Set();
  keys.forEach((k, i) => {
    if (seen.has(k)) return;
    seen.add(k);
    const idx = keys.flatMap((x, j) => (x === k ? [j] : []));
    rules.push(`${daysText(idx)} ${k}`);
  });
  if (ph) rules.push(`PH ${timesText(ph)}`);
  return rules.join('; ');
}

/** Read an opening_hours value back into the form's week, or null when it is outside the shape the form can show. */
export function weekFromHours(oh) {
  const r = parseRules(oh);
  if (!r) return null;
  return { days: DAYS.map((_, i) => r.week[i]), ph: r.ph };
}

/**
 * Times as the form reads them ([[start, end]] minutes of the day, 00:00-00:00 for all day) to spans
 * formatHours can write: an end at or before the start runs past midnight. Returns {spans} or {error}
 * (a code, `suggest.err.hours_<code>` in locales/).
 */
export function spansFromTimes(times) {
  const spans = [];
  for (const [a, b] of times) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return { error: 'time' };
    if (a === 0 && b === 0) { spans.push([0, 24 * 60]); continue; }
    if (a === b) return { error: 'same' };
    spans.push([a, b <= a ? b + 24 * 60 : b]);
  }
  spans.sort((x, y) => x[0] - y[0]);
  for (let i = 1; i < spans.length; i++) if (spans[i][0] < spans[i - 1][1]) return { error: 'overlap' };
  return { spans };
}
