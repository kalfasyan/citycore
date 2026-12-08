// foldText: one rule for search, street suggestions and name matching, in any script.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldText, foldWords } from '../js/text.js';
import { normStreet } from '../js/streets.js';
import { fold } from '../js/biz-names.js';

test('Latin text folds as before: lowercase, no accents, punctuation as spaces', () => {
  assert.equal(foldText("Rue de l'Église"), 'rue de l eglise');
  assert.equal(foldText('Naamsestraat 96'), 'naamsestraat 96');
  assert.equal(foldText('Straße'), 'strasse');
  assert.equal(foldText('  Café — Belge!  '), 'cafe belge');
});

test('Greek letters are kept, accents and the final sigma folded', () => {
  assert.equal(foldText('Φαρμακείο Τσιμισκή 50'), 'φαρμακειο τσιμισκη 50');
  assert.equal(foldText('Οδός Εγνατίας'), 'οδοσ εγνατιασ');
  assert.equal(foldText('ΟΔΟΣ ΕΓΝΑΤΙΑΣ'), foldText('οδός Εγνατίας'));
  assert.equal(foldText('Πλατεία Αριστοτέλους'), foldText('πλατεια αριστοτελους'));
  assert.equal(foldText('Ϊ ϊ ΐ'), 'ι ι ι');
});

test('other scripts survive too', () => {
  assert.equal(foldText('Улица Пушкина'), 'улица пушкина');
});

test('foldWords splits folded text', () => {
  assert.deepEqual(foldWords('Den Haag'), ['den', 'haag']);
  assert.deepEqual(foldWords('Λευκός Πύργος'), ['λευκοσ', 'πυργοσ']);
  assert.deepEqual(foldWords(''), []);
});

test('street and business matching use the same rule', () => {
  assert.equal(normStreet('Ιωάννη Τσιμισκή'), 'ιωαννη τσιμισκη');
  assert.equal(fold('Φούρνος'), 'φουρνοσ');
});
