// Little words that say nothing about what someone is looking for, per interface language.
// The city picks which apply through CITY.languages; the words of the city's own name are added,
// since "toilets in <city>" asks for toilets. Nothing here names a city.
//
// - SEARCH: dropped from what a visitor types in the search box (js/find.js), and from the words
//   each kind of place is known by.
// - NAME: dropped when comparing two names of the same place ("Café Belge" and "Belge"), in
//   js/found-core.js. Words for kinds of eatery and shop count in every language, because place
//   names mix languages.
// A language missing here simply adds nothing; English always applies.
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
};

const NAME = {
  any: 'cafe café coffee bar restaurant resto brasserie bistro eetcafe taverne shop store winkel',
  en: 'the and',
  nl: 'de het den t en van bv bvba nv vzw',
  fr: 'la le les l et du des srl sa',
  el: 'ο η το οι τα του τησ των και αε οε εε επε ικε',
};

// The words of a name, lowercased and without accents, in any script: "Den Haag" -> ['den', 'haag'].
const plainWords = foldWords;

function build(lists, city, extra = []) {
  const langs = new Set(['en', ...(city?.languages || [])]);
  const words = [...extra, ...[...langs].flatMap((l) => (lists[l] || '').split(' '))];
  return new Set([...words, ...plainWords(city?.name)].filter(Boolean));
}

/** Words the search box ignores, for a city (default: the current one). */
export const searchStopWords = (city = CITY) => build(SEARCH, city);
/** Words that do not tell two place names apart, for a city (default: the current one). */
export const nameStopWords = (city = CITY) => build(NAME, city, NAME.any.split(' '));
