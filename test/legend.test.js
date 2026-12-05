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

test('the shared map keys are only for global layers; city layers bring their own (cities/<id>/city.js)', async () => {
  const { GLOBAL_OVERLAY_IDS } = await import('../js/config.js');
  for (const id of Object.keys(LEGENDS)) assert.ok(GLOBAL_OVERLAY_IDS.includes(id), `LEGENDS.${id} is a city layer: move it to that overlay's legend in cities/<id>/city.js`);
});

test('every city layer\'s own legend has something to show', async () => {
  const { OVERLAYS, GLOBAL_OVERLAY_IDS } = await import('../js/config.js');
  for (const o of OVERLAYS.filter((x) => x.legend && !GLOBAL_OVERLAY_IDS.includes(x.id))) {
    assert.match(legendBody(o.id, o), /lg-lead|lg-items|lg-ramp/, o.id);
  }
});
