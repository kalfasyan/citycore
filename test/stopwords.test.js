// Little words the search box and the place-name matching ignore (js/stopwords.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchStopWords, nameStopWords } from '../js/stopwords.js';

const city = (name, languages) => ({ name, languages });

test('the city\'s own name is a stop word, and no other city\'s', () => {
  const words = searchStopWords(city('Den Haag', ['en', 'nl']));
  assert.ok(words.has('den') && words.has('haag'));
  assert.ok(!searchStopWords(city('Porto', ['en', 'pt'])).has('haag'));
});

test('stop words follow the city\'s languages; English always applies', () => {
  const nl = searchStopWords(city('X', ['nl']));
  assert.ok(nl.has('the') && nl.has('waar') && !nl.has('une'));
  assert.ok(searchStopWords(city('X', ['en', 'fr'])).has('une'));
  assert.ok(searchStopWords(city('X', ['en', 'xx'])).has('nearest')); // a language with no list adds nothing
});

test('name matching ignores kinds of eatery in every language, articles only in the city\'s', () => {
  const pt = nameStopWords(city('Lisboa', ['en', 'pt']));
  assert.ok(pt.has('brasserie') && pt.has('cafe') && pt.has('lisboa'));
  assert.ok(!pt.has('vzw'));
  assert.ok(nameStopWords(city('X', ['nl'])).has('vzw'));
});

test('German, Spanish, Italian and Portuguese have lists; a city adds its own for any language', () => {
  assert.ok(searchStopWords(city('X', ['en', 'de'])).has('nachste')); // "nächste", folded
  assert.ok(searchStopWords(city('X', ['en', 'es'])).has('donde'));
  assert.ok(searchStopWords(city('X', ['en', 'it'])).has('vicino'));
  assert.ok(nameStopWords(city('X', ['en', 'pt'])).has('lda'));
  const hu = { name: 'Pécs', languages: ['en', 'hu'], stopWords: { hu: { search: 'hol van a legközelebbi', name: ['Kft.', 'Zrt'] } } };
  assert.ok(searchStopWords(hu).has('legkozelebbi') && searchStopWords(hu).has('pecs'));
  assert.ok(nameStopWords(hu).has('kft') && nameStopWords(hu).has('zrt'));
  // Words for a language the city does not offer are not used.
  assert.ok(!searchStopWords({ ...hu, languages: ['en'] }).has('legkozelebbi'));
});
