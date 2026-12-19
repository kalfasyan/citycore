#!/usr/bin/env node
// Writes lib/chat/mistral-models.js: price, size and Mistral's own speed and performance ratings of the
// models the chat can use, read from Mistral's documentation (https://docs.mistral.ai/models). Their API
// lists an account's models without any of this, and the page cannot be read from a visitor's browser.
// Run it when prices change:   node scripts/fetch-chat-models.mjs
// It writes nothing when the page no longer looks as expected.
import { writeFile } from 'node:fs/promises';

const URL_ = 'https://docs.mistral.ai/models';
const r = await fetch(URL_, { headers: { 'user-agent': 'citycore-scripts' } });
if (!r.ok) throw new Error(`${URL_}: HTTP ${r.status}`);
const html = await r.text();
// The page carries its data as JSON text in pieces: self.__next_f.push([1,"..."]).
const data = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1])).join('');

/** The JSON object that starts at `i`, or null. */
function objectAt(i) {
  let depth = 0; let str = false;
  for (let k = i; k < data.length; k++) {
    const c = data[k];
    if (str) { if (c === '\\') k++; else if (c === '"') str = false; } else if (c === '"') str = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { try { return JSON.parse(data.slice(i, k + 1)); } catch { return null; } }
  }
  return null;
}
const found = new Map();
for (const m of data.matchAll(/\{"id":\d+,"slug":"/g)) {
  const o = objectAt(m.index);
  if (o?.modelIds?.length && Array.isArray(o.pricing)) found.set(o.slug, o);
}
const rating = (o, label) => {
  const x = o.ratings?.find((y) => y.label === label);
  return x?.max ? Math.round(Math.min(1, x.value / x.max) * 100) / 100 : null; // a few are above their own maximum
};
const price = (o, direction) => {
  const p = o.pricing.find((x) => x.direction === direction);
  return p && /M Tokens/i.test(p.unit || '') && Number.isFinite(p.priceUsd) ? p.priceUsd : null;
};
const models = [...found.values()].filter((o) => o.features?.includes('function-calling')).map((o) => ({
  ids: [...new Set([...o.modelIds, ...(o.aliases || [])])],
  name: /\d/.test(o.name) || !o.version ? o.name : `${o.name} ${o.version}`,
  usd: price(o, 'input') != null && price(o, 'output') != null ? [price(o, 'input'), price(o, 'output')] : null,
  speed: rating(o, 'Speed'), quality: rating(o, 'Performance'),
  size: o.weights?.[0]?.parameters ?? null, active: o.weights?.[0]?.active ?? null,
  special: o.catalogGroup !== 'generalist',
})).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.ids[0].localeCompare(b.ids[0], 'en'));
if (models.length < 15 || models.filter((m) => m.usd).length < 15) throw new Error(`only ${models.length} models found: has ${URL_} changed?`);

await writeFile(new URL('../lib/chat/mistral-models.js', import.meta.url), `// Written by scripts/fetch-chat-models.mjs from ${URL_}; do not edit by hand.
//   usd      [input, output] US dollars per million tokens, without tax
//   speed, quality   Mistral's own ratings, 0 to 1 (null: not rated)
//   size, active     billions of parameters, and how many work on each word
//   special  made for one job (code, audio), not for general questions
export const SOURCE = '${URL_}';
export const CHECKED = '${new Date().toISOString().slice(0, 10)}';
export const MISTRAL_MODELS = [
${models.map((m) => `  ${JSON.stringify(m)},`).join('\n')}
];
`);
console.log(`${models.length} models`);
