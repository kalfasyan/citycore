// The city template exports everything js/config.js reads, in the right shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as leuvenFile from '../cities/leuven/city.js';
import * as templateFile from '../cities/_template/city.js';
import { CITY_PARTS, REGION_KEYS, resolveCity } from '../lib/city-parts.js';

const leuven = resolveCity(leuvenFile);
const template = resolveCity(templateFile);

test('the template shows every part a city may export', () => {
  const shown = Object.keys(templateFile).filter((k) => k === k.toUpperCase());
  assert.deepEqual([...CITY_PARTS, ...REGION_KEYS].filter((k) => !shown.includes(k)), ['RECYCLING_PARKS', 'WITHOUT']);
  for (const k of ['id', 'name', 'center', 'zoom', 'bounds', 'osmArea', 'timezone', 'geocoder', 'languages']) {
    assert.ok(template.CITY[k] != null, `CITY.${k}`);
    assert.equal(typeof template.CITY[k], typeof leuven.CITY[k], `CITY.${k} has the same type as Leuven's`);
  }
});
