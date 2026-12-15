// Little words that say nothing about what someone is looking for, per interface language.
// The city picks which apply through CITY.languages; the words of the city's own name are added,
// since "toilets in <city>" asks for toilets. Nothing here names a city.
//
// - SEARCH: dropped from what a visitor types in the search box (js/find.js), and from the words
//   each kind of place is known by.
// - NAME: dropped when comparing two names of the same place ("Café Belge" and "Belge"), in
//   js/found-core.js. Words for kinds of eatery and shop count in every language, because place
//   names mix languages.
// English always applies. A language missing here adds nothing, so a city whose language is not
// listed gives its own lists in its city file, without changing this file:
//   CITY.stopWords = { hu: { search: 'a az egy hol van', name: 'a az es kft zrt bt' } }
// (a string of words or a list; folded like the search box: no accents, lowercase). Its lists add to
// the ones here. npm run check-city warns about a language that has none.
import { CITY } from './config.js';
import { foldWords } from './text.js';

const SEARCH = {
  en: 'a an the some any my me i im we you to for of in at on is are there where wheres what whats which closest nearest ' +
    'near nearby around close here find show get need want looking look search searching please can could would like go ' +
    'public one ones good best',
  nl: 'de het een dichtstbijzijnde waar is',
  fr: 'le la les un une',
  // Folded, as the search box compares them: no accents, final sigma as σ (js/text.js).
  el: 'ο η το οι τα ενα ενασ μια στο στη στην στον στα στισ στουσ σε απο για κοντα κοντινο κοντινη κοντινοτερο ' +
    'κοντινοτερη πλησιεστερο πλησιεστερη πλησιεστερα που ειναι υπαρχει υπαρχουν βρεσ βρειτε θελω ψαχνω εδω μου',
  de: 'der die das den dem des ein eine einen einem einer im am beim zum zur wo ist gibt es nachste nachster nachstes nahe hier',
  es: 'el la los las un una unos unas del al donde esta hay cerca cercano cercana mas proximo proxima aqui',
  it: 'il lo la gli le un uno una del della al alla dove e ce vicino vicina piu prossimo prossima qui',
  pt: 'o os as um uma uns umas do da dos das no na onde fica ha perto proximo proxima mais aqui',
};

const NAME = {
  any: 'cafe café coffee bar restaurant resto brasserie bistro eetcafe taverne shop store winkel',
  en: 'the and',
  nl: 'de het den t en van bv bvba nv vzw',
  fr: 'la le les l et du des srl sa',
  el: 'ο η το οι τα του τησ των και αε οε εε επε ικε',
  de: 'der die das und zum zur gmbh ag kg ohg ug ev',
  es: 'el la los las y del de sl sa slu',
  it: 'il lo la gli le e di del della srl spa snc sas',
  pt: 'o os as e do da dos das de lda sa',
};

/** Languages with built-in search words here; any other needs CITY.stopWords.<code>.search. */
export const STOP_WORD_LANGUAGES = Object.keys(SEARCH);

// The city's own words for a language and kind ('search' or 'name'), folded.
const cityWords = (city, lang, kind) => {
  const w = city?.stopWords?.[lang]?.[kind];
  return foldWords(Array.isArray(w) ? w.join(' ') : w);
};

// The words of a name, lowercased and without accents, in any script: "Den Haag" -> ['den', 'haag'].
const plainWords = foldWords;

function build(lists, kind, city, extra = []) {
  const langs = new Set(['en', ...(city?.languages || [])]);
  const words = [...extra, ...[...langs].flatMap((l) => [...(lists[l] || '').split(' '), ...cityWords(city, l, kind)])];
  return new Set([...words, ...plainWords(city?.name)].filter(Boolean));
}

/** Words the search box ignores, for a city (default: the current one). */
export const searchStopWords = (city = CITY) => build(SEARCH, 'search', city);
/** Words that do not tell two place names apart, for a city (default: the current one). */
export const nameStopWords = (city = CITY) => build(NAME, 'name', city, NAME.any.split(' '));
