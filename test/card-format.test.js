// How the core sample cards show service answers (js/card-format.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WMO, wmoEmoji, AQI, propsHtml, fieldName, isDate, niceDate, checkHtml, FIELD_FMT } from '../js/card-format.js';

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
