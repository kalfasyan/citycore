// "Ask the map" (js/chat.js, lib/chat/, cli/citycore-mcp.js): the tools, the loop, the providers, the saved
// settings, the answer HTML, the MCP server, and the check that the feature stays removable.
// No network: the library, the model and fetch are all fakes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createTools, mapActions, compactResult, compactKinds, inCity } from '../lib/chat/tools.js';
import { runAgent, parseArgs, trimHistory, MAX_TOOL_CHARS } from '../lib/chat/agent.js';
import { makeClient, onThisComputer, ChatError, PROVIDERS, contentText } from '../lib/chat/providers.js';
import { chatSettings, CONSENT_VERSION } from '../lib/chat/settings.js';
import { modelRows, sortRows, matches, costPer1000 } from '../lib/chat/models.js';
import { MISTRAL_MODELS } from '../lib/chat/mistral-models.js';
import { renderAnswer } from '../lib/chat/render.js';
import { systemPrompt } from '../lib/chat/prompt.js';

const CITYX = { name: 'Testville', region: 'Testland', bounds: [[50, 4], [51, 5]] };
const SPOT = { lat: 50.5, lon: 4.5 };

/** A fake library: records the calls, answers like lib/index.js does. */
function fakeApi({ geocodeFails = false } = {}) {
  const calls = [];
  return {
    calls,
    listDatasets: () => [
      { id: 'soil', group: 'underground', title: 'Soil map', about: 'What the soil is made of.', source: { publisher: 'Survey' } },
      { id: 'flood', group: 'water', title: 'Flood-prone areas', about: '', source: { publisher: 'Water agency' } },
      { id: 'places', group: 'nearby', title: 'Places', about: '' },
      { id: 'reach', group: 'nearby', title: 'Reach', about: '' },
    ],
    resolveDatasets: (list) => list.flatMap((id) => {
      if (id === 'water') return ['flood'];
      if (['soil', 'flood', 'places', 'reach'].includes(id)) return [id];
      throw new Error(`Unknown dataset "${id}"`);
    }),
    async geocode(text) {
      calls.push(['geocode', text]);
      if (geocodeFails && text.includes(',')) throw new Error('no match');
      return { ...SPOT, display_name: `${text} (found)` };
    },
    async query(point, opts) {
      calls.push(['query', point, opts]);
      const results = {};
      for (const id of opts.datasets) {
        if (id === 'soil') results.soil = { ok: true, found: true, value: 'Aba: dry loam', features: [{ Bodemtype: 'Aba', Long: 'x'.repeat(500) }], layer: 'bodem:x', check: 'https://example.org/check' };
        if (id === 'flood') results.flood = { ok: true, found: false, features: [] };
        if (id === 'places') results.places = { ok: true, radius_m: opts.radius, kinds: { playground: { name: 'Playgrounds', count: 4, nearest: {}, items: [{ name: 'Park', distance_m: 120, lat: 50.50123456, lon: 4.5 }, { name: '', distance_m: 300, lat: 50.6, lon: 4.6 }] } } };
      }
      return { point, results, sources: { s: { title: 'Soil map', publisher: 'Survey', licence: 'CC BY', url: 'https://example.org' } }, warnings: [] };
    },
  };
}
const makeTools = (api = fakeApi()) => createTools({
  api, city: CITYX,
  overlays: [{ id: 'soil', name: 'Soil map', group: 'underground' }, { id: 'noise', name: 'Noise', group: 'rules' }],
  placeKinds: [{ id: 'playground', name: 'Playgrounds' }, { id: 'bus_stop', name: 'Bus stops' }],
  mapUrl: ({ point, layers = [] }) => `map:${point ? `${point.lat},${point.lon}` : ''}|${layers.join(',')}`,
});

// ---------- tools ----------

test('the tools are described for the model in the OpenAI-compatible shape', () => {
  const tools = makeTools();
  assert.deepEqual(tools.names, ['find_address', 'data_at', 'nearest_places', 'list_datasets', 'show_on_map']);
  for (const d of tools.definitions) {
    assert.equal(d.type, 'function');
    assert.equal(d.function.parameters.type, 'object');
    assert.ok(d.function.description.length > 20, `${d.function.name} says what it does`);
  }
  const dataAt = tools.definitions.find((d) => d.function.name === 'data_at').function;
  assert.deepEqual(dataAt.parameters.properties.datasets.items.enum, ['soil', 'flood'], 'places and reach have their own tool');
});

test('data_at: an address in, a short answer with sources, a pin and the layer out', async () => {
  const api = fakeApi();
  const { content, actions } = await makeTools(api).run('data_at', { address: 'Station Street 1', datasets: ['soil', 'water'] });
  assert.deepEqual(api.calls[0], ['geocode', 'Station Street 1, Testville'], 'looked for in the city first');
  assert.deepEqual(api.calls[1][2].datasets, ['soil', 'flood'], 'a group name turns into its datasets');
  const soil = content.results.find((r) => r.dataset === 'soil');
  assert.equal(soil.value, 'Aba: dry loam');
  assert.equal(soil.layer, undefined, 'bookkeeping left out');
  assert.equal(soil.check, undefined, 'a link cut short is of no use');
  assert.ok(soil.details[0].Long.length <= 240, 'long texts are clipped');
  const flood = content.results.find((r) => r.dataset === 'flood');
  assert.equal(flood.found, false);
  assert.match(flood.note, /not an error/);
  assert.equal(content.sources[0].publisher, 'Survey');
  assert.equal(content.map, 'map:50.5,4.5|soil');
  assert.deepEqual(actions, [{ type: 'focus', lat: 50.5, lon: 4.5, label: 'Station Street 1, Testville (found)' }, { type: 'layers', ids: ['soil'] }]);
});

test('data_at: coordinates skip the lookup; unknown datasets are reported, not fatal', async () => {
  const api = fakeApi();
  const { content } = await makeTools(api).run('data_at', { lat: 50.1, lon: 4.2, datasets: ['soil', 'magic'] });
  assert.equal(api.calls[0][0], 'query', 'no geocoding');
  assert.deepEqual(content.unknown_datasets, ['magic']);
  const bad = await makeTools(api).run('data_at', { address: 'x', datasets: ['magic'] });
  assert.match(bad.content.error, /No known dataset.*soil, flood/);
  assert.deepEqual(bad.actions, []);
});

test('an address the city suffix cannot find is tried as written', async () => {
  const api = fakeApi({ geocodeFails: true });
  const { content } = await makeTools(api).run('find_address', { address: 'Main Square' });
  assert.deepEqual(api.calls.map((c) => c[1]), ['Main Square, Testville', 'Main Square']);
  assert.equal(content.lat, 50.5);
  assert.equal(inCity('Main Square 3, Elsewhere', 'Testville'), 'Main Square 3, Elsewhere', 'a written town is kept');
  assert.equal(inCity('testville station', 'Testville'), 'testville station');
});

test('a misspelled street: the close match is used and said; several are offered; another town is left alone', async () => {
  const street = (name, off) => ({ name, area: 'North', lat: 50.4, lon: 4.4, number: '67', off });
  const withStreets = (list, known) => {
    const api = fakeApi(); const { geocode } = api;
    api.similarStreets = async () => list;
    api.geocode = async (q) => { const hit = await geocode(q); if (!known.includes(q)) throw new Error('no match'); return hit; };
    return api;
  };
  const one = await makeTools(withStreets([street('Mill Street', 1), street('Hill Street', 2)], ['Mill Street 67, Testville'])).run('find_address', { address: 'mil street 67' });
  assert.match(one.content.address, /^Mill Street 67/);
  assert.match(one.content.corrected, /"mil street 67" is not a known address.*"Mill Street 67" \(North\)/);
  const noNumber = await makeTools(withStreets([street('Mill Street', 1)], [])).run('find_address', { address: 'mil street 67' });
  assert.equal(noNumber.content.lat, 50.4);
  assert.match(noNumber.content.corrected, /house number was not found/);
  const two = await makeTools(withStreets([street('Mill Street', 1), street('Hill Street', 1)], [])).run('find_address', { address: 'ill street 67' });
  assert.match(two.content.error, /similar name: Mill Street \(North\), Hill Street/);
  const away = await makeTools(withStreets([street('Mill Street', 1)], ['mil street 67, Elsewhere'])).run('find_address', { address: 'mil street 67, Elsewhere' });
  assert.equal(away.content.corrected, undefined);
});

test('nearest_places: counts and the closest few, radius kept in bounds', async () => {
  const api = fakeApi();
  const { content } = await makeTools(api).run('nearest_places', { address: 'a', kinds: ['playground', 'unicorn'], radius_m: 99999 });
  const q = api.calls.find((c) => c[0] === 'query')[2];
  assert.deepEqual(q.places, ['playground']);
  assert.equal(q.radius, 3000);
  assert.equal(content.kinds.playground.count, 4);
  assert.deepEqual(content.kinds.playground.nearest[0], { name: 'Park', distance_m: 120, lat: 50.50123, lon: 4.5 });
});

test('nearest_places: shown on the map, private ones left out, unnamed ones near a street', async () => {
  const api = fakeApi(); api.nearestStreet = async () => 'Mill Street';
  const { content, actions } = await makeTools(api).run('nearest_places', { address: 'a', kinds: ['playground'] });
  assert.deepEqual(actions.at(-1), { type: 'layers', ids: ['playground'] });
  assert.match(content.map, /\|playground$/);
  assert.equal(content.kinds.playground.nearest[0].near_street, undefined, 'a name is enough');
  assert.equal(content.kinds.playground.nearest[1].near_street, 'Mill Street');
  const item = (access, distance_m) => ({ name: '', distance_m, lat: 1, lon: 2, tags: access ? { access } : {} });
  const k = compactKinds({ p: { name: 'P', count: 5, items: [item('private', 1), item('no', 2), item('customers', 3), item('yes', 4), item(null, 5)] } }).p;
  assert.equal(k.count, 3); assert.equal(k.private_left_out, 2);
  assert.deepEqual(k.nearest.map((i) => [i.distance_m, i.access]), [[3, 'customers'], [4, undefined], [5, undefined]]);
});

test('the map shows the layers of a small question, not of a report about everything', async () => {
  const looked = (...ids) => ({ type: 'layers', ids }); const asked = (...ids) => ({ ...looked(...ids), asked: true });
  const focus = { type: 'focus', lat: 1, lon: 2, label: 'x' }; const pin = { type: 'focus', lat: 1, lon: 2 };
  assert.deepEqual(mapActions([focus, looked('soil')]), [pin, looked('soil')]);
  assert.deepEqual(mapActions([focus, looked('a', 'b')]), [pin, looked('a', 'b')]);
  assert.deepEqual(mapActions([focus, looked('a'), focus, looked('b', 'c')]), [pin], 'counted over the whole answer');
  assert.deepEqual(mapActions([focus, looked('a', 'b', 'c'), asked('noise')]), [pin, looked('noise')], 'what was asked for is always shown');
  assert.deepEqual(mapActions([asked('a', 'b', 'c')]), [looked('a', 'b', 'c')]);
  assert.deepEqual(mapActions([]), []);
  // Many kinds in one lookup: no layers, and none in the link an agent gets either.
  const tools = createTools({ api: fakeApi(), city: CITYX, placeKinds: ['playground', 'bus_stop', 'toilets'].map((id) => ({ id, name: id })), mapUrl: ({ layers }) => `map:${layers.join(',')}` });
  const r = await tools.run('nearest_places', { address: 'a', kinds: ['playground', 'bus_stop', 'toilets'] });
  assert.deepEqual(mapActions(r.actions).map((a) => a.type), ['focus']);
  const soil = await makeTools().run('data_at', { address: 'a', datasets: ['soil'] });
  assert.deepEqual(mapActions([...r.actions, ...soil.actions]).map((a) => a.type), ['focus'], 'one more small lookup does not change that');
  assert.equal(r.content.map, 'map:');
});

test('list_datasets fits in one tool answer, so the layers and places are not cut off', async () => {
  const { cityTools } = await import('../lib/chat/index.js');
  const { content } = await cityTools().run('list_datasets', {});
  assert.ok(JSON.stringify(content).length < MAX_TOOL_CHARS, `${JSON.stringify(content).length} characters`);
  assert.ok(content.map_layers.length && content.place_kinds.length);
});

test('show_on_map: layers for the whole city, and nothing invented', async () => {
  const tools = makeTools();
  const r = await tools.run('show_on_map', { layers: ['noise', 'lava'] });
  assert.deepEqual(r.actions, [{ type: 'layers', ids: ['noise'], asked: true }]);
  assert.equal(r.content.shown_layers[0].name, 'Noise');
  assert.match((await tools.run('show_on_map', {})).content.error, /Name a layer/);
  assert.match((await tools.run('fly', {})).content.error, /Unknown tool/);
});

test('compactResult keeps failures short and readable', () => {
  assert.deepEqual(compactResult('soil', { ok: false, error: 'live lookup HTTP 503' }, { title: 'Soil' }), { dataset: 'soil', title: 'Soil', ok: false, error: 'live lookup HTTP 503' });
  assert.equal(compactResult('soil', undefined).ok, false);
});

// ---------- the loop ----------

/** A fake model that plays back a script of messages and records what it was sent. */
function scriptedClient(script) {
  const sent = [];
  return { sent, async chat({ messages, tools }) { sent.push({ messages: structuredClone(messages), tools }); const m = script.shift(); if (m instanceof Error) throw m; return m; } };
}

test('runAgent: model asks a tool, gets its answer, then answers in words', async () => {
  const client = scriptedClient([
    { role: 'assistant', content: null, tool_calls: [{ id: 'abc123xyz', type: 'function', function: { name: 'data_at', arguments: '{"address":"Station Street 1","datasets":["soil"]}' } }] },
    { role: 'assistant', content: 'The soil is **dry loam** (Aba), says Survey.' },
  ]);
  const steps = [];
  const out = await runAgent({ client, tools: makeTools(), system: 'SYS', question: 'soil at Station Street 1?', onStep: (s) => steps.push(s.type === 'tool' ? s.name : s.type) });
  assert.equal(out.text, 'The soil is **dry loam** (Aba), says Survey.');
  assert.deepEqual(steps, ['thinking', 'data_at', 'thinking']);
  assert.deepEqual(out.actions.map((a) => a.type), ['focus', 'layers']);
  assert.equal(out.sources[0].publisher, 'Survey');
  const second = client.sent[1].messages;
  assert.equal(second[0].role, 'system');
  assert.equal(second[2].tool_calls[0].id, 'abc123xyz', 'the tool call is passed back as the model sent it');
  assert.equal(second[3].role, 'tool');
  assert.equal(second[3].tool_call_id, 'abc123xyz');
  assert.equal(second[3].name, 'data_at');
  assert.match(second[3].content, /dry loam/);
  assert.equal(out.history.at(-1).content, out.text, 'history ends with the answer');
  assert.equal(out.history[0].role, 'user', 'history has no system prompt');
});

test('runAgent: tool calls without ids, arguments as objects or broken JSON', async () => {
  const client = scriptedClient([
    { role: 'assistant', content: '', tool_calls: [{ function: { name: 'show_on_map', arguments: { layers: ['soil'] } } }, { function: { name: 'data_at', arguments: '{oops' } }] },
    { role: 'assistant', content: 'Done.' },
  ]);
  const out = await runAgent({ client, tools: makeTools(), system: 'S', question: 'q' });
  const msgs = client.sent[1].messages;
  const ids = msgs[2].tool_calls.map((c) => c.id);
  assert.ok(ids.every((id) => /^[a-z0-9]{9}$/i.test(id)), `nine-character ids: ${ids}`);
  assert.deepEqual(msgs.slice(3).map((m) => m.tool_call_id), ids);
  assert.match(msgs[4].content, /not valid JSON/);
  assert.deepEqual(out.actions, [{ type: 'layers', ids: ['soil'], asked: true }]);
});

test('runAgent: gives up after too many steps, and passes errors on', async () => {
  const loop = { role: 'assistant', content: '', tool_calls: [{ id: 'a', function: { name: 'list_datasets', arguments: '{}' } }] };
  await assert.rejects(runAgent({ client: scriptedClient(Array(9).fill(loop)), tools: makeTools(), system: 'S', question: 'q', maxSteps: 3 }), (e) => e.code === 'bad_answer');
  await assert.rejects(runAgent({ client: scriptedClient([new ChatError('auth', 'no')]), tools: makeTools(), system: 'S', question: 'q' }), (e) => e.code === 'auth');
  const ac = new AbortController(); ac.abort();
  await assert.rejects(runAgent({ client: scriptedClient([]), tools: makeTools(), system: 'S', question: 'q', signal: ac.signal }), (e) => e.code === 'aborted');
});

test('history is trimmed to whole turns', () => {
  const h = [];
  for (let i = 0; i < 9; i++) h.push({ role: 'user', content: `q${i}` }, { role: 'assistant', content: `a${i}` });
  const t = trimHistory(h, 3);
  assert.equal(t[0].content, 'q6');
  assert.equal(t.length, 6);
  assert.deepEqual(parseArgs('{"a":1}'), { a: 1 });
  assert.equal(parseArgs('[1'), null);
  assert.deepEqual(parseArgs(''), {});
});

// ---------- providers ----------

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    calls.push({ url, opts });
    const r = routes(url, opts);
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.body ?? r), { status: r.status || 200, headers: { 'content-type': 'application/json' } });
  };
  fn.calls = calls;
  return fn;
}

test('Mistral: the key goes only in the Authorization header, and only tool-capable models are offered', async () => {
  const fetch = fakeFetch((url) => (url.endsWith('/models')
    ? { data: [
      { id: 'mistral-small-latest', capabilities: { completion_chat: true, function_calling: true } },
      { id: 'codestral-embed', capabilities: { completion_chat: false, function_calling: false } },
      { id: 'old', capabilities: { completion_chat: true, function_calling: true }, deprecation: '2025-01-01' },
      { id: 'leaving', capabilities: { completion_chat: true, function_calling: true }, deprecation: '2999-01-01' },
      { id: 'mistral-large-latest', capabilities: { completion_chat: true, function_calling: true }, deprecation: null },
      { id: 'mistral-large-latest', capabilities: { completion_chat: true, function_calling: true } },
    ] }
    : { choices: [{ message: { role: 'assistant', content: 'hi' } }] }));
  const c = makeClient({ provider: 'mistral', apiKey: 'sk-1', model: 'mistral-small-latest', fetch });
  assert.deepEqual((await c.listModels()).map((m) => m.id), ['leaving', 'mistral-large-latest', 'mistral-small-latest'], 'every usable model once; retired ones left out');
  const msg = await c.chat({ messages: [{ role: 'user', content: 'x' }], tools: [{ type: 'function', function: { name: 'f' } }] });
  assert.equal(msg.content, 'hi');
  const post = fetch.calls[1];
  assert.equal(post.url, 'https://api.mistral.ai/v1/chat/completions');
  assert.equal(post.opts.headers.authorization, 'Bearer sk-1');
  const body = JSON.parse(post.opts.body);
  assert.equal(body.model, 'mistral-small-latest');
  assert.equal(body.tool_choice, 'auto');
  assert.ok(!post.opts.body.includes('sk-1'), 'the key is never in the body');
  await assert.rejects(makeClient({ provider: 'mistral', fetch }).listModels(), (e) => e.code === 'auth', 'no key, no call');
});

test('local: no key unless given, Ollama models say whether they can use tools', async () => {
  const fetch = fakeFetch((url, opts) => {
    if (url.endsWith('/v1/models')) return { data: [{ id: 'qwen3' }, { id: 'tiny' }] };
    if (url.endsWith('/api/show')) return { capabilities: JSON.parse(opts.body).model === 'qwen3' ? ['completion', 'tools'] : ['completion'] };
    return { status: 404 };
  });
  const c = makeClient({ provider: 'local', fetch });
  assert.deepEqual(await c.listModels(), [{ id: 'qwen3', tools: true }, { id: 'tiny', tools: false }]);
  assert.equal(fetch.calls[0].opts.headers.authorization, undefined);
  assert.equal(fetch.calls[1].url, 'http://localhost:11434/api/show');
  const lm = fakeFetch(() => ({ data: [{ id: 'some-model' }] }));
  assert.deepEqual(await makeClient({ provider: 'local', baseUrl: 'http://localhost:1234/v1/', fetch: lm }).listModels(), [{ id: 'some-model', tools: null }]);
  assert.equal(lm.calls[0].url, 'http://localhost:1234/v1/models', 'trailing slash removed; no Ollama-only call');
  assert.deepEqual(PROVIDERS.local.presets.map((p) => p.id), ['ollama', 'lmstudio', 'llamacpp']);
});

test('failures come back with a code the interface can explain', async () => {
  const codeOf = async (routes, opts = {}) => {
    try { await makeClient({ provider: 'local', model: 'm', fetch: fakeFetch(routes), ...opts }).chat({ messages: [] }); return 'none'; } catch (e) { assert.ok(e instanceof ChatError); return e.code; }
  };
  assert.equal(await codeOf(() => new TypeError('Failed to fetch')), 'unreachable');
  assert.equal(await codeOf(() => ({ status: 401, body: { message: 'Unauthorized' } })), 'auth');
  assert.equal(await codeOf(() => ({ status: 402, body: { message: 'You need a subscription to access this API.' } })), 'billing');
  assert.equal(await codeOf(() => ({ status: 429, body: {} })), 'rate');
  assert.equal(await codeOf(() => ({ status: 404, body: { error: { message: 'model "x" not found' } } })), 'model');
  assert.equal(await codeOf(() => ({ status: 500, body: {} })), 'server');
  assert.equal(await codeOf(() => ({ choices: [] })), 'bad_answer');
  assert.equal(await codeOf(() => ({}), { model: '' }), 'model');
});

/** A server that streams these events, cut into small pieces of bytes. */
const streamFetch = (events, { end = '' } = {}) => async () => {
  const bytes = new TextEncoder().encode(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + end);
  let i = 0;
  const body = new ReadableStream({ pull(c) { if (i >= bytes.length) c.close(); else { c.enqueue(bytes.slice(i, i + 7)); i += 7; } } });
  return new Response(body, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
};
const delta = (d, finish_reason = null) => ({ choices: [{ delta: d, finish_reason }] });
const streamed = (fetch, onText = () => {}) => makeClient({ provider: 'local', model: 'm', fetch }).chat({ messages: [], onText });

test('a streamed answer arrives piece by piece and ends up whole', async () => {
  const seen = [];
  const msg = await streamed(streamFetch([delta({ role: 'assistant', content: '' }), delta({ content: 'Één ' }), delta({ content: [{ type: 'thinking', thinking: [] }, { type: 'text', text: 'loam' }] }), delta({}, 'stop')], { end: 'data: [DONE]\n\n' }), (t) => seen.push(t));
  assert.deepEqual(seen, ['Één ', 'Één loam']);
  assert.equal(msg.role, 'assistant');
  assert.equal(msg.content, 'Één loam', 'the text without the reasoning');
  assert.equal(contentText([{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'a' }]), 'a', 'reasoning is not shown');
  assert.equal(contentText(null), '');
});

test('streamed tool calls: in pieces, whole, or all numbered 0', async () => {
  const pieces = await streamed(streamFetch([delta({ tool_calls: [{ index: 0, id: 'a', function: { name: 'data_at', arguments: '{"x"' } }] }), delta({ tool_calls: [{ index: 0, function: { arguments: ':1}' } }] }, 'tool_calls')]));
  assert.deepEqual(pieces.tool_calls, [{ id: 'a', type: 'function', function: { name: 'data_at', arguments: '{"x":1}' } }]);
  const zero = await streamed(streamFetch([delta({ tool_calls: [{ index: 0, id: 'a', function: { name: 'f', arguments: '{}' } }, { index: 0, id: 'b', function: { name: 'g', arguments: '{}' } }] }, 'tool_calls')]));
  assert.deepEqual(zero.tool_calls.map((c) => c.function.name), ['f', 'g']);
});

test('a stream that stops halfway or reports an error is a failure, not an answer', async () => {
  await assert.rejects(streamed(streamFetch([delta({ content: 'The soil is' })])), (e) => e.code === 'server' && /cut off/.test(e.message));
  await assert.rejects(streamed(streamFetch([{ error: { message: 'overloaded' } }])), (e) => e.code === 'server' && e.message === 'overloaded');
});

test('a model that sets its own temperature is asked again without one, and only once', async () => {
  const bodies = [];
  const fetch = async (url, o) => {
    const b = JSON.parse(o.body); bodies.push(b);
    return 'temperature' in b
      ? new Response(JSON.stringify({ message: 'temperature is controlled by reasoning_effort for this model; omit it or use 1.0.' }), { status: 400 })
      : new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
  };
  const ask = () => makeClient({ provider: 'mistral', apiKey: 'k', model: 'own-temperature', fetch }).chat({ messages: [] });
  assert.equal((await ask()).content, 'ok');
  assert.equal((await ask()).content, 'ok');
  assert.deepEqual(bodies.map((b) => b.temperature), [0.2, undefined, undefined], 'remembered for the next question');
  let n = 0;
  const other = async () => { n++; return new Response('{"message":"bad messages"}', { status: 400 }); };
  await assert.rejects(makeClient({ provider: 'local', model: 'm', fetch: other }).chat({ messages: [] }));
  assert.equal(n, 1, 'any other refusal is not repeated');
});

test("a model's reasoning goes back with the conversation but is not shown", async () => {
  const think = (text) => ({ type: 'thinking', thinking: [{ type: 'text', text }] });
  const replies = [
    [delta({ content: [think('Look ')] }), delta({ content: [think('it up.')] }), delta({ tool_calls: [{ index: 0, id: 'abc123xyz', function: { name: 'show_on_map', arguments: '{"layers":["soil"]}' } }] }, 'tool_calls')],
    [delta({ content: [think('Done.'), { type: 'text', text: 'It is ' }] }), delta({ content: 'loam.' }, 'stop')],
  ];
  const bodies = [];
  const fetch = async (url, o) => { bodies.push(JSON.parse(o.body)); return streamFetch(replies.shift())(); };
  const out = await runAgent({ client: makeClient({ provider: 'local', model: 'm', fetch }), tools: makeTools(), system: 'S', question: 'q' });
  assert.equal(out.text, 'It is loam.');
  assert.deepEqual(bodies[1].messages[2].content, [think('Look it up.')]);
  assert.deepEqual(out.history.at(-1).content, [think('Done.'), { type: 'text', text: 'It is loam.' }]);
});

// ---------- choosing a model ----------

const TABLE = [
  { ids: ['small-2603', 'small-latest'], name: 'Small 4', usd: [0.1, 0.4], speed: 1, quality: 0.75, size: 119, active: 6.5, special: false },
  { ids: ['large-4', 'large-latest'], name: 'Large 4', usd: [1, 4], speed: 0.5, quality: 1, size: 1050, active: 52, special: false },
  { ids: ['code-1'], name: 'Code 1', usd: [0.01, 0.01], speed: 0.75, quality: 0.5, size: null, active: null, special: true },
];
const LISTED = [{ id: 'code-1', tools: true }, { id: 'large-4', tools: true }, { id: 'large-latest', tools: true, names: ['large-4'] }, { id: 'new-model', tools: true }, { id: 'small-2603', tools: true, leaves: null }, { id: 'small-latest', tools: true }];
const rowsFor = (o) => modelRows('mistral', LISTED, { table: TABLE, start: 'small-latest', ...o });

test('model list: one row per model, unknown ones without numbers, the chosen name kept', () => {
  const rows = rowsFor();
  assert.deepEqual(rows.map((r) => r.id).sort(), ['code-1', 'large-latest', 'new-model', 'small-latest']);
  const fresh = rows.find((r) => r.id === 'new-model');
  assert.deepEqual([fresh.cost, fresh.speed, fresh.quality, fresh.size], [null, null, null, null], 'never a guess');
  assert.equal(rowsFor({ chosen: 'large-4' }).find((r) => r.name === 'Large 4').id, 'large-4');
  assert.ok(rowsFor({ chosen: 'typed-name' }).some((r) => r.id === 'typed-name'));
  // "-latest" moved on before the table did: the dated name the API gives decides.
  const moved = modelRows('mistral', [{ id: 'small-latest', tools: true, names: ['large-4'] }], { table: TABLE });
  assert.equal(moved[0].name, 'Large 4');
  assert.equal(modelRows('local', [{ id: 'qwen3', tools: true, size: '8.2B' }])[0].sizeText, '8.2B');
});

test('model list: order and search', () => {
  const ids = (by) => sortRows(rowsFor(), by).map((r) => r.id);
  assert.deepEqual(ids('suggested'), ['small-latest', 'large-latest', 'new-model', 'code-1']);
  assert.deepEqual(ids('cost'), ['code-1', 'small-latest', 'large-latest', 'new-model']);
  assert.deepEqual(ids('speed'), ['small-latest', 'code-1', 'large-latest', 'new-model']);
  assert.deepEqual(ids('quality'), ['large-latest', 'small-latest', 'code-1', 'new-model']);
  const found = (q) => rowsFor().filter((r) => matches(r, q)).map((r) => r.id);
  assert.deepEqual(found('LARGE'), ['large-latest']);
  assert.deepEqual(found('4 small'), ['small-latest']);
  assert.deepEqual(found('2603'), ['small-latest'], 'any of its names');
  assert.equal(found('').length, 4);
  assert.deepEqual(found('zzz'), []);
  assert.equal(costPer1000(null), null);
  assert.ok(Math.abs(costPer1000([1, 4]) - 4.5) < 1e-9);
});

test("the table of Mistral's models is sound and has the suggested one", () => {
  const ids = MISTRAL_MODELS.flatMap((m) => m.ids);
  assert.equal(new Set(ids).size, ids.length, 'no name in two rows');
  assert.ok(ids.includes(PROVIDERS.mistral.defaultModel));
  for (const m of MISTRAL_MODELS) {
    assert.ok(m.usd === null || (m.usd.length === 2 && m.usd.every((n) => n >= 0 && n < 100)), m.name);
    for (const k of ['speed', 'quality']) assert.ok(m[k] === null || (m[k] >= 0 && m[k] <= 1), `${m.name} ${k}`);
  }
});

// ---------- settings ----------

function fakeStore() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('settings: the key stays in the tab unless remembered; nothing works before set-up', () => {
  const local = fakeStore(); const session = fakeStore();
  const s = chatSettings({ local, session });
  assert.equal(s.client(), null, 'nothing chosen yet');
  s.set({ provider: 'mistral' });
  assert.equal(s.client(), null, 'Mistral needs a key');
  s.setKey('mistral', 'sk-9');
  assert.equal(session.m.get('citycore.chat.key.mistral'), 'sk-9');
  assert.equal(local.m.has('citycore.chat.key.mistral'), false);
  assert.ok(![...local.m.values()].some((v) => v.includes('sk-9')), 'the key is never in the saved settings');
  assert.deepEqual(s.client(), { provider: 'mistral', baseUrl: 'https://api.mistral.ai/v1', apiKey: 'sk-9', model: 'mistral-small-latest' });
  s.setKey('mistral', 'sk-9', true);
  assert.equal(local.m.get('citycore.chat.key.mistral'), 'sk-9');
  assert.equal(session.m.has('citycore.chat.key.mistral'), false);
  s.forgetKey('mistral');
  assert.equal(s.key('mistral'), '');
});

test('settings: the privacy notice is asked once per version, and only for remote models', () => {
  const s = chatSettings({ local: fakeStore(), session: fakeStore() });
  assert.equal(s.consented('local'), true);
  assert.equal(s.consented('mistral'), false);
  s.consent('mistral');
  assert.equal(s.get().consent.mistral, CONSENT_VERSION);
  assert.equal(s.consented('mistral'), true);
  s.set({ provider: 'local', local: { model: 'qwen3' } });
  assert.equal(s.client().baseUrl, 'http://localhost:11434/v1');
  s.set({ local: { baseUrl: 'http://127.0.0.1:8087/v1' } });
  assert.equal(s.consented('local'), true, 'another port is still this computer');
  s.set({ local: { baseUrl: 'https://models.example.org/v1' } });
  assert.equal(s.leaves('local'), true);
  assert.equal(s.consented('local'), false, 'a "local" server elsewhere gets the notice too');
  s.consent('local');
  assert.equal(s.consented('local'), true);
  s.set({ local: { baseUrl: 'https://other.example.org/v1' } });
  assert.equal(s.consented('local'), false, 'a yes is for one server');
  const broken = fakeStore(); broken.setItem('citycore.chat.v1', '{not json');
  assert.equal(chatSettings({ local: broken }).get().provider, null, 'a broken save is ignored');
  assert.equal(chatSettings({}).client(), null, 'no storage at all still works');
});

test('only this computer counts as this computer', () => {
  for (const u of ['http://localhost:11434/v1', 'http://127.0.0.1:8087/v1', 'http://[::1]:8080/v1', 'http://LOCALHOST:1/v1', 'http://ai.localhost/v1']) assert.equal(onThisComputer(u), true, u);
  for (const u of ['https://api.example.org/v1', 'http://192.168.1.20:8080/v1', 'http://localhost.example.org/v1', 'http://127.0.0.1.example.org/v1', 'http://localhost@example.org/v1', 'localhost:8080/v1', '', undefined]) assert.equal(onThisComputer(u), false, String(u));
});

test('every local server has its own name and help in every language', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const l of ['en', 'nl', 'fr', 'el']) {
    const texts = JSON.parse(await readFile(new URL(`../locales/${l}.json`, import.meta.url), 'utf8'));
    for (const p of PROVIDERS.local.presets) for (const k of ['preset', 'help']) assert.ok(texts[`chat.${k}_${p.id}`], `${l}: chat.${k}_${p.id}`);
  }
});

// ---------- answer HTML and prompt ----------

test('answers are escaped before a little Markdown is put back', () => {
  const html = renderAnswer('**Loam** <script>alert(1)</script>\n\n- one [docs](https://example.org/a)\n- `code`\n\n1. first\nsee https://example.org/b.');
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<strong>Loam<\/strong>/);
  assert.match(html, /<ul><li>one <a href="https:\/\/example.org\/a" target="_blank" rel="noopener noreferrer">docs<\/a><\/li><li><code>code<\/code><\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><\/ol>/);
  assert.match(html, /<a href="https:\/\/example.org\/b"[^>]*>https:\/\/example.org\/b<\/a>\./, 'a full stop after a link stays outside it');
  assert.ok(!renderAnswer('[x](javascript:alert(1))').includes('href'), 'only http links');
});

test('the rules given to the model', () => {
  const p = systemPrompt({ city: CITYX, language: 'nl', today: '2026-12-17' });
  assert.match(p, /Testville \(Testland\)/);
  assert.match(p, /Never guess or invent/);
  assert.match(p, /"nl"/);
  assert.match(p, /2026-12-17/);
});

// ---------- MCP server ----------

test('the MCP server answers initialize, tools/list and tools/call over stdio', async () => {
  const child = spawn(process.execPath, [new URL('../cli/citycore-mcp.js', import.meta.url).pathname], { env: { ...process.env, CITYCORE_CACHE_DIR: 'off' }, stdio: ['pipe', 'pipe', 'pipe'] });
  const lines = [];
  let buf = '';
  const got = new Promise((resolve) => {
    child.stdout.on('data', (d) => {
      buf += d;
      const parts = buf.split('\n'); buf = parts.pop();
      lines.push(...parts.filter(Boolean).map((l) => JSON.parse(l)));
      if (lines.length >= 5) resolve();
    });
  });
  const send = (m) => child.stdin.write(`${JSON.stringify(m)}\n`);
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list_datasets', arguments: {} } });
  send({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'nope', arguments: {} } });
  send({ jsonrpc: '2.0', id: 5, method: 'what' });
  await Promise.race([got, new Promise((_, no) => setTimeout(() => no(new Error(`timeout; got ${JSON.stringify(lines)}`)), 15000))]);
  child.kill();
  const byId = Object.fromEntries(lines.map((l) => [l.id, l]));
  assert.equal(byId[1].result.protocolVersion, '2025-03-26', 'the client\'s version when known');
  assert.equal(byId[1].result.serverInfo.name, 'citycore');
  assert.ok(byId[1].result.capabilities.tools);
  assert.deepEqual(byId[2].result.tools.map((t) => t.name), ['find_address', 'data_at', 'nearest_places', 'list_datasets', 'show_on_map']);
  assert.equal(byId[2].result.tools[1].inputSchema.type, 'object');
  assert.equal(byId[3].result.isError, false);
  assert.ok(JSON.parse(byId[3].result.content[0].text).datasets.length > 3);
  assert.equal(byId[4].error.code, -32602);
  assert.equal(byId[5].error.code, -32601);
  assert.equal(lines.length, 5, 'no answer to a notification');
});

// ---------- removable ----------

test('the chat stays removable: no mention outside its own files and its hooks', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const root = new URL('..', import.meta.url).pathname;
  const own = new Set(['js/chat.js', 'js/chat-panel.js', 'css/chat.css', 'cli/citycore-mcp.js', 'scripts/fetch-chat-models.mjs', 'test/chat.test.js']);
  const files = [];
  for (const dir of ['js', 'lib', 'css', 'cli', 'scripts', 'cities', 'test']) {
    const walk = async (d) => {
      for (const e of await readdir(join(root, d), { withFileTypes: true })) {
        const rel = `${d}/${e.name}`;
        if (e.isDirectory()) { if (rel !== 'lib/chat') await walk(rel); } else if (/\.(js|mjs|css|html)$/.test(e.name)) files.push(rel);
      }
    };
    await walk(dir);
  }
  files.push('index.html', 'city.html');
  const stray = [];
  for (const f of files) {
    if (own.has(f)) continue;
    let text = await readFile(join(root, f), 'utf8');
    if (f === 'js/main.js') {
      const a = text.indexOf('// >>> chat'); const b = text.indexOf('// <<< chat');
      assert.ok(a >= 0 && b > a, 'js/main.js keeps the feature between its markers');
      text = text.slice(0, a) + text.slice(b + '// <<< chat'.length);
    }
    if (f === 'js/site.js') text = text.replace(/ \*  chat: [\s\S]*?\*\//, '*/').replace(/, chat: (true|false)/, '');
    if (/chat-panel|lib\/chat|chat\.css|initChat|citycore-mcp|features\.chat|'chat\./.test(text)) stray.push(f);
  }
  assert.deepEqual(stray, [], 'mention the chat only in its own files, the js/main.js block and the js/site.js flag');
});
