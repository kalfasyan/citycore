// How the core sample cards show service answers (js/card-format.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from '../js/config.js';
import { setGlossary, WMO, wmoEmoji, AQI, propsHtml, fieldName, isDate, niceDate, checkHtml, FIELD_FMT } from '../js/card-format.js';
import { readLayer } from '../js/spot-cards.js';

setGlossary(GLOSSARY);

test('weather codes have words and a picture', () => {
  assert.equal(WMO[0], 'clear sky');
  assert.equal(wmoEmoji(0), '☀️');
  assert.equal(wmoEmoji(95), '⛈️');
});

test('air quality bands cover every index value', () => {
  assert.equal(AQI.find(([max]) => 15 <= max)[1], 'good');
  assert.equal(AQI.find(([max]) => 1000 <= max)[1], 'extremely_poor');
});

test('land cover answers show the class name', () => {
  assert.match(propsHtml([{ class_code: 50 }], { id: 'worldcover' }), /Built-up/);
});

test('terrain height is shown in metres', () => {
  assert.match(propsHtml([{ 'Pixel Value': '29.04' }], { id: 'dtm' }), /29\.0 m/);
});

test('a raster value left empty reads as no data, not zero', () => {
  const cfg = { id: 'x', value: { field: 'v', unit: 'm' } };
  assert.match(propsHtml([{ v: null }], cfg), /Nothing mapped at this spot/);
  assert.match(propsHtml([{ v: '' }], cfg), /Nothing mapped at this spot/);
  assert.match(propsHtml([{ v: 0 }], cfg), />0 <small>m/);
});

test('coded classes show the worst class', () => {
  const cfg = { id: 'x', classes: { field: 'c', values: { 1: 'low', 3: 'high' } } };
  assert.match(propsHtml([{ c: 1 }, { c: 3 }], cfg), /high/);
});

test('feature fields: bookkeeping hidden, values escaped, glossary applied', () => {
  const html = propsHtml([{ OBJECTID: 7, OPPERVL: '12.6', naam: '<b>x</b>' }], { id: 'x' });
  assert.ok(!html.includes('OBJECTID') && !html.includes('12.6'));
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'));
  assert.equal(propsHtml([{ fid: 1 }], { id: 'x' }), '<p class="muted">Mapped here (no details returned).</p>');
});

test('listed fields are formatted: areas and dates', () => {
  const html = propsHtml([{ OPPERVL: '12.6', start: '2024-03-05' }], { id: 'x', fields: ['OPPERVL', 'start'] });
  assert.match(html, /13 m²/);
  assert.match(html, /5 March 2024/);
});

test('a layer\'s own field list wins over the bookkeeping filter', () => {
  assert.match(propsHtml([{ id: 'A1', other: 'no' }], { id: 'x', fields: ['id'] }), /A1/);
});

test('small formatters', () => {
  assert.equal(FIELD_FMT.categorie('Lden5559'), '55–60 dB');
  assert.equal(FIELD_FMT.categorie('Lden75'), '75 dB or more');
  assert.ok(isDate('2024-03-05') && !isDate('5 March'));
  assert.equal(niceDate('2024-03-05'), '5 March 2024');
  assert.equal(fieldName('some_field'), 'some field');
  assert.equal(checkHtml([]), '');
  assert.match(checkHtml([{ text: 'a"b', href: 'https://x/?a=1&b=2' }]), /href="https:\/\/x\/\?a=1&amp;b=2"/);
});

test('zoning plans: the DSI answer from a real core sample reads as plans, drafts last', async () => {
  const { planList, plansBeyondDraft, propsHtml } = await import('../js/card-format.js');
  const { resolveCity } = await import('../lib/city-parts.js');
  const { OVERLAYS } = resolveCity(await import('../cities/leuven/city.js'));
  const cfg = OVERLAYS.find((o) => o.id === 'plans');
  // As DSI answered at Mollekensstraat, Herent (2026-12-08), plus one made-up draft.
  const feats = [
    { dossiertype: 'gewRUP', algplanid: 'RUP_02000_212_00192_00001', naam: 'Afbakening regionaalstedelijk gebied Leuven', fase: 'NA', dgnr: '07', svid: 'RUP_02000_212_00192_00001_Art. 7.3_BG' },
    { dossiertype: 'gemRUP', algplanid: 'RUP_24038_214_00007_00001', naam: 'Zonevreemde woningen', fase: 'BG', svid: 'RUP_24038_214_00007_00001_004', svnr: 'art 2' },
    { dossiertype: 'gemRUP', algplanid: 'RUP_X', naam: 'A plan in the making', fase: 'VV' },
    { dossiertype: 'gemRUP', algplanid: 'RUP_24038_214_00007_00001', naam: 'Zonevreemde woningen', fase: 'BG', svid: 'RUP_24038_214_00007_00001_004', svnr: 'art 2' },
  ];
  const plans = planList(feats, cfg.plan);
  assert.equal(plans.length, 3, 'the same plan and rule twice is shown once');
  assert.deepEqual(plans.map((p) => p.state), ['approved', 'approved', 'draft']);
  assert.equal(plans[0].kind, 'regional RUP (Flemish government)');
  assert.match(plans[0].phase, /after-track/);
  assert.equal(plans[0].article, 'Art. 7.3', 'no svnr: the article comes from the rule id');
  assert.equal(plans[1].kind, 'municipal RUP');
  assert.equal(plans[1].article, 'art 2');
  assert.equal(plansBeyondDraft(feats, cfg.plan).length, 2);
  assert.equal(plansBeyondDraft([feats[2]], cfg.plan).length, 0, 'a draft alone does not replace the gewestplan');
  const html = propsHtml(feats, cfg);
  assert.match(html, /Afbakening regionaalstedelijk gebied Leuven/);
  assert.match(html, /✏️ draft: provisionally adopted/);
  assert.doesNotMatch(html, /RUP_02000|svid|dgnr/, 'no register ids in the card');
  assert.equal(planList([{ naam: 'X', fase: 'ZZ' }], cfg.plan)[0].phase, 'phase ZZ', 'an unknown code is shown as it is');
});

test('a value outside `valid` is "nothing here", and of several layers the highest counts', () => {
  const cfg = { id: 'x', none: 'No flood water mapped.', value: { field: 'GRAY_INDEX', unit: 'm deep', digits: 1, valid: [0, 100] } };
  // What the Spanish flood service answers: -3 beside a studied stretch, 3.4e38 elsewhere, metres where it floods.
  for (const v of [-3, 3.3999999521443642e38, null, '']) assert.match(propsHtml([{ GRAY_INDEX: v }], cfg), /No flood water mapped/);
  assert.match(propsHtml([{ GRAY_INDEX: 2.9580070972442627 }, { GRAY_INDEX: -3 }], cfg), /3 <small>m deep/);
  assert.match(propsHtml([{ GRAY_INDEX: 0.42 }, { GRAY_INDEX: 1.26 }], cfg), /1\.3 <small>m deep/);
});

test('the same answer from two layers asked at once is shown once', () => {
  const cfg = { id: 'x', fields: ['NOM', 'CODE_SITE'] };
  const html = propsHtml([{ OBJECTID: 1, NOM: 'Bassin de la Semois', CODE_SITE: 'BE34046' }, { OBJECTID: 7, NOM: 'Bassin de la Semois', CODE_SITE: 'BE34046' }, { NOM: 'Another', CODE_SITE: 'BE1' }], cfg);
  assert.equal(html.match(/<dl>/g).length, 2);
});

test('no answer at all says what the layer has to say about that', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"type":"FeatureCollection","features":[]}', { headers: { 'content-type': 'application/geo+json' } });
  try {
    const cfg = { url: 'https://example.org/wms', layer: '0', infoFormat: 'application/geo+json' };
    assert.match((await readLayer({ ...cfg, none: 'That does not prove it stayed dry.' }, 50.1, 5.1)).html, /does not prove it stayed dry/);
    assert.match((await readLayer({ ...cfg, radius: 25 }, 50.2, 5.2)).html, /Nothing within about 25 m/);
  } finally { globalThis.fetch = real; }
});
