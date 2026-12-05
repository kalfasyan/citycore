// The map key (js/legend.js): which legend a layer shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legendBody, LEGENDS } from '../js/legend.js';
import { storageKey } from '../lib/cache.js';
import { CITY } from '../js/config.js';

test('a city layer\'s own legend wins over the shared one with the same id', () => {
  const id = Object.keys(LEGENDS)[0];
  const html = legendBody(id, { legend: { lead: 'The city publisher\'s own classes.' } });
  assert.match(html, /The city publisher&#39;s own classes\.|The city publisher's own classes\./);
});

test('a layer without its own legend still gets the shared one', () => {
  const [id, lg] = Object.entries(LEGENDS).find(([, l]) => l.lead);
  assert.ok(legendBody(id, {}).includes(lg.lead.slice(0, 20)));
});

test('the library\'s browser cache keys start with the city id', () => {
  assert.equal(storageKey('geocode.x'), `${CITY.id}.lib.geocode.x`);
});
