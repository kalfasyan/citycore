// "Open now?" for OpenStreetMap opening_hours values. The full syntax is large (holidays, weeks,
// months, sunrise...), so this reads only the common shape and answers null for anything else,
// rather than guessing:
//   24/7
//   Mo-Fr 09:00-18:00; Sa 10:00-17:00; Su off
//   Tu-Su 11:30-14:00,17:30-22:00
//   Mo,We,Fr 08:00-12:00
//   10:00-02:00            (every day; times past midnight run into the next day)
// Rules are read left to right and a later rule replaces earlier ones for the days it names, as in
// the specification. A "PH" (public holiday) rule is skipped: it does not say anything about
// ordinary days, and we do not know the holiday calendar.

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

// Returns {Mo..Su index: [[start, end] minutes]} or null when the value is outside the shape above.
export function parseHours(oh) {
  if (!oh || typeof oh !== 'string') return null;
  const v = oh.trim();
  if (v === '24/7') return Object.fromEntries(DAYS.map((_, i) => [i, [[0, 24 * 60]]]));
  const week = Object.fromEntries(DAYS.map((_, i) => [i, []]));
  let any = false;
  for (const raw of v.split(';')) {
    const rule = raw.trim();
    if (!rule) continue;
    if (/^PH\b/.test(rule)) continue;
    const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?(?:,PH)?\s*(.*)$/.exec(rule);
    if (!m) return null;
    const days = m[1] ? parseDays(m[1]) : new Set(DAYS.map((_, i) => i));
    const times = parseTimes(m[2].trim() || 'x');
    if (!days || !times) return null;
    for (const d of days) week[d] = times;
    any = true;
  }
  return any ? week : null;
}

// true, false, or null when we cannot tell. `now` is a Date in the visitor's (Belgian) time.
export function openNow(oh, now = new Date()) {
  const week = parseHours(oh);
  if (!week) return null;
  const day = (now.getDay() + 6) % 7; // Monday = 0
  const min = now.getHours() * 60 + now.getMinutes();
  if (week[day].some(([a, b]) => min >= a && min < b)) return true;
  // Yesterday's late hours that run past midnight.
  const prev = (day + 6) % 7;
  if (week[prev].some(([a, b]) => b > 24 * 60 && min + 24 * 60 < b)) return true;
  return false;
}
