// The city template exports everything js/config.js reads, in the right shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as leuven from '../cities/leuven/city.js';
import * as template from '../cities/_template/city.js';

test('the template exports the same parts as a real city', () => {
  assert.deepEqual(Object.keys(template).filter((k) => k === k.toUpperCase() && k !== 'RECYCLING_PARKS').sort(),
    Object.keys(leuven).filter((k) => k === k.toUpperCase() && k !== 'RECYCLING_PARKS').sort());
  for (const k of ['id', 'name', 'center', 'zoom', 'bounds', 'osmArea', 'timezone', 'geocoder', 'languages']) {
    assert.ok(template.CITY[k] != null, `CITY.${k}`);
    assert.equal(typeof template.CITY[k], typeof leuven.CITY[k], `CITY.${k} has the same type as Leuven's`);
  }
});
