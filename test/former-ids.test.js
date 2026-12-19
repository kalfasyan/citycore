// A city renamed (CITY.formerIds): what visitors kept under the old id moves to the new one, and the
// shared database is asked for both ids.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptFormerKeys, pickCityId } from '../js/city.js';

function memoryStore(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

test('browser keys under a former id move to the new id; a key already there wins', () => {
  const s = memoryStore({
    'gent.myroutes.v1': '[1]',
    'gent.prefs.v1': 'old',
    'ghent.prefs.v1': 'new',
    'gent+abc.places': 'p',
    'gentbrugge.x': 'other city',
    'leuven.prefs.v1': 'keep',
  });
  assert.equal(adoptFormerKeys(s, 'ghent', ['gent']), 3);
  assert.deepEqual(s.dump(), {
    'ghent.prefs.v1': 'new',
    'gentbrugge.x': 'other city',
    'leuven.prefs.v1': 'keep',
    'ghent.myroutes.v1': '[1]',
    'ghent+abc.places': 'p',
  });
  assert.equal(adoptFormerKeys(null, 'ghent', ['gent']), 0);
});

test('a city\'s Dutch and French names open it', () => {
  for (const raw of ['ghent', 'gent', 'gand']) assert.equal(pickCityId({ url: `https://citycore.dev/?city=${raw}`, env: {} }), 'ghent');
  for (const raw of ['bruges', 'brugge']) assert.equal(pickCityId({ url: `https://citycore.dev/?city=${raw}`, env: {} }), 'bruges');
});
