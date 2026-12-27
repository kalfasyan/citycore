// Small facts per country that the new-city scaffold (scripts/new-city.mjs) and the city check
// (lib/validate-city.js) use as defaults, so an agent does not have to look them up.
//   lang:      the local interface languages to offer after English (ISO 639-1)
//   emergency: the number to call first, for the defibrillator note
//   tz:        the IANA time zone when the whole country has one (else looked up from coordinates)
// A country that is not here still works: countryInfo() takes its most spoken language and its time zone from
// the language data in Node (Unicode CLDR). Its emergency number is never guessed: new-city asks for it.
// Add a line when you add a city in such a country.
export const COUNTRIES = {
  AL: { lang: ['sq'], emergency: '112 or 127 (ambulance)', tz: 'Europe/Tirane' },
  AT: { lang: ['de'], emergency: '112', tz: 'Europe/Vienna' },
  BE: { lang: ['nl', 'fr'], emergency: '112', tz: 'Europe/Brussels' },
  BG: { lang: ['bg'], emergency: '112', tz: 'Europe/Sofia' },
  CH: { lang: ['de', 'fr', 'it'], emergency: '112', tz: 'Europe/Zurich' },
  CY: { lang: ['el'], emergency: '112', tz: 'Asia/Nicosia' },
  CZ: { lang: ['cs'], emergency: '112', tz: 'Europe/Prague' },
  DE: { lang: ['de'], emergency: '112', tz: 'Europe/Berlin' },
  DK: { lang: ['da'], emergency: '112', tz: 'Europe/Copenhagen' },
  EE: { lang: ['et'], emergency: '112', tz: 'Europe/Tallinn' },
  ES: { lang: ['es'], emergency: '112' },
  FI: { lang: ['fi', 'sv'], emergency: '112', tz: 'Europe/Helsinki' },
  FR: { lang: ['fr'], emergency: '112' },
  GB: { lang: [], emergency: '999 or 112', tz: 'Europe/London' },
  GR: { lang: ['el'], emergency: '112', tz: 'Europe/Athens' },
  HR: { lang: ['hr'], emergency: '112', tz: 'Europe/Zagreb' },
  HU: { lang: ['hu'], emergency: '112', tz: 'Europe/Budapest' },
  IE: { lang: ['ga'], emergency: '112 or 999', tz: 'Europe/Dublin' },
  IS: { lang: ['is'], emergency: '112', tz: 'Atlantic/Reykjavik' },
  IT: { lang: ['it'], emergency: '112', tz: 'Europe/Rome' },
  LT: { lang: ['lt'], emergency: '112', tz: 'Europe/Vilnius' },
  LU: { lang: ['fr', 'de'], emergency: '112', tz: 'Europe/Luxembourg' },
  LV: { lang: ['lv'], emergency: '112', tz: 'Europe/Riga' },
  MK: { lang: ['mk'], emergency: '112', tz: 'Europe/Skopje' },
  MT: { lang: ['mt'], emergency: '112', tz: 'Europe/Malta' },
  NL: { lang: ['nl'], emergency: '112', tz: 'Europe/Amsterdam' },
  NO: { lang: ['no'], emergency: '112', tz: 'Europe/Oslo' },
  PL: { lang: ['pl'], emergency: '112', tz: 'Europe/Warsaw' },
  PT: { lang: ['pt'], emergency: '112' },
  RO: { lang: ['ro'], emergency: '112', tz: 'Europe/Bucharest' },
  RS: { lang: ['sr'], emergency: '194 (ambulance)', tz: 'Europe/Belgrade' },
  SE: { lang: ['sv'], emergency: '112', tz: 'Europe/Stockholm' },
  SI: { lang: ['sl'], emergency: '112', tz: 'Europe/Ljubljana' },
  SK: { lang: ['sk'], emergency: '112', tz: 'Europe/Bratislava' },
  TR: { lang: ['tr'], emergency: '112', tz: 'Europe/Istanbul' },
  UA: { lang: ['uk'], emergency: '112', tz: 'Europe/Kyiv' },
  US: { lang: [], emergency: '911' },
  CA: { lang: ['fr'], emergency: '911' },
  AU: { lang: [], emergency: '000' },
  NZ: { lang: [], emergency: '111', tz: 'Pacific/Auckland' },
  JP: { lang: ['ja'], emergency: '119 (ambulance)', tz: 'Asia/Tokyo' },
};

/**
 * { lang, emergency, tz } for any country code, with undefined for what is not known. `known` says whether
 * the line above was written by hand, or worked out: then `lang` is one language, and may not be the only one.
 */
export function countryInfo(cc) {
  if (Object.hasOwn(COUNTRIES, cc)) return { ...COUNTRIES[cc], known: true };
  let loc;
  try { loc = new Intl.Locale(`und-${cc}`); } catch { return { lang: [], known: false }; }
  const lang = loc.maximize().language;
  const zones = loc.getTimeZones?.() ?? loc.timeZones ?? [];
  return { lang: lang && lang !== 'en' && lang !== 'und' ? [lang] : [], tz: zones.length === 1 ? zones[0] : undefined, known: false };
}
