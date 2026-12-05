// Every city folder passes the offline city check (lib/validate-city.js), whichever city is selected.
// A failure here prints the same "fix:" lines as `npm run check-city -- <id>`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { validateCity, formatReport, listCities } from '../lib/validate-city.js';
import { pickCityId, DEFAULT_CITY } from '../js/city.js';

for (const id of listCities({ template: true })) {
  test(`cities/${id} passes the city check`, async () => {
    const r = await validateCity(id);
    const errors = r.issues.filter((i) => i.level === 'error');
    assert.equal(errors.length, 0, `\n${formatReport({ ...r, issues: errors })}`);
  });
}

test('every name on the map is translated into the languages each city offers', async () => {
  for (const id of listCities({ template: true })) {
    const r = await validateCity(id);
    const tr = r.issues.filter((i) => i.where.startsWith('TRANSLATIONS'));
    assert.deepEqual(tr, [], `\n${formatReport({ ...r, issues: tr })}`);
  }
});

test('the city is picked from ?city=, then CITYCORE_CITY, then the default', () => {
  assert.equal(pickCityId({ url: 'https://x/?city=porto', env: { CITYCORE_CITY: 'utrecht' } }), 'porto');
  assert.equal(pickCityId({ url: 'https://x/', env: { CITYCORE_CITY: 'utrecht' } }), 'utrecht');
  assert.equal(pickCityId({ url: undefined, env: {} }), DEFAULT_CITY);
  assert.equal(pickCityId({ url: 'https://x/?city=_template', env: {} }), '_template');
  assert.throws(() => pickCityId({ url: 'https://x/?city=../secret', env: {} }), /not a valid city id/);
});

test('the checker catches the usual mistakes', async () => {
  // A broken copy of the template, checked through the same code path as a real folder.
  const { mkdirSync, writeFileSync, readFileSync, rmSync } = await import('node:fs');
  const root = mkdtempSync(join(tmpdir(), 'citycore-'));
  const dir = new URL(`file://${root}/zz-broken-test/`);
  mkdirSync(dir, { recursive: true });
  const src = readFileSync(new URL('../cities/_template/city.js', import.meta.url), 'utf8')
    .replace("id: 'utrecht'", "id: 'zz-broken-test'")
    .replace('bounds: [[52.03, 5.0], [52.14, 5.2]]', 'bounds: [[5.0, 52.03], [5.2, 52.14]]') // lat/lon swapped
    .replace("timezone: 'Europe/Amsterdam'", "timezone: 'Europe/Utrecht'")
    .replace("osmArea: { name: 'Utrecht', adminLevel: 8 }", "osmArea: { name: 'Utrecht', adminLevel: 8, also: [{ name: 'Zeist', adminLevel: 'eight' }, { adminLevel: 8, relation: -3 }] }")
    .replace("languages: ['en', 'nl']", "languages: ['en', 'xx']")
    .replace("export const OVERLAYS = [];", "export const OVERLAYS = [{ id: 'flood', group: 'floods', kind: 'wms', source: 'nope', url: 'http://x', name: 'F' }]; // TODO(new-city): check");
  writeFileSync(new URL('city.js', dir), src);
  try {
    const { issues } = await validateCity('zz-broken-test', { citiesDir: root });
    const text = issues.map((i) => `${i.where}: ${i.problem}`).join('\n');
    for (const expect of [/CITY\.center: lies outside/, /CITY\.timezone/, /locales\/xx\.json/, /group: "floods"/, /source: "nope"/, /explain: missing/, /url: "http:\/\/x"/, /unfinished/, /DATA\.md: missing/, /osmArea\.also\[0\]: adminLevel eight/, /osmArea\.also\[1\]: has no name/, /osmArea\.also\[1\]: -3 is not an OSM relation id/]) {
      assert.match(text, expect);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('home prices need a provider that covers the city\'s country (js/housing.js)', async () => {
  const { mkdirSync, writeFileSync, readFileSync, rmSync } = await import('node:fs');
  const root = mkdtempSync(join(tmpdir(), 'citycore-'));
  const check = async (id, housing, country) => {
    const dir = new URL(`file://${root}/${id}/`);
    mkdirSync(dir, { recursive: true });
    let src = readFileSync(new URL('../cities/_template/city.js', import.meta.url), 'utf8')
      .replace("id: 'utrecht'", `id: '${id}'`).replace('export const HOUSING = null;', `export const HOUSING = ${housing};`);
    if (country) src = src.replace("country: 'NL'", `country: '${country}'`);
    writeFileSync(new URL('city.js', dir), src);
    const { issues } = await validateCity(id, { citiesDir: root });
    return issues.filter((i) => i.where.startsWith('HOUSING')).map((i) => `${i.level} ${i.where}: ${i.problem} | ${i.fix}`).join('\n');
  };
  try {
    assert.match(await check('zz-nl', "{ provider: 'statbel' }"), /error HOUSING: .*only covers BE.*no home price provider for NL.*HOUSING = null/);
    assert.match(await check('zz-unknown', "{ provider: 'kadaster' }"), /error HOUSING\.provider: "kadaster" is not a home price provider/);
    assert.match(await check('zz-old', '{}'), /HOUSING: .*only covers BE/); // no provider named: Statbel, as before
    const ok = "{ provider: 'statbel', prices: 'data/housing/leuven.json', areas: 'data/housing/leuven-areas.geojson', colors: ['#fff', '#000'], types: { flats: { short: 'Flat', url: 'https://example.org/t' } } }";
    assert.doesNotMatch(await check('zz-be', ok, 'BE'), /error/);
    const bad = await check('zz-be-bad', "{ provider: 'statbel', types: { flats: { short: 'Flat' } }, rent: { source: 'nope', text: [] } }", 'BE');
    for (const e of [/HOUSING\.prices: missing/, /HOUSING\.areas: missing/, /HOUSING\.types\.flats: needs/, /HOUSING\.colors/, /HOUSING\.rent\.source: "nope"/, /HOUSING\.rent\.text: missing/]) assert.match(bad, e);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
