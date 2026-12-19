// Where the language model runs. Two tracks, one wire format:
//
//   mistral  Mistral's own API, with the visitor's Mistral API key (https://console.mistral.ai/).
//   local    A model served on the visitor's own computer by anything that speaks the OpenAI-compatible
//            chat API: Ollama, LM Studio, llama.cpp's server, vLLM, LocalAI, Jan, ... Nothing leaves the computer.
//
// Both take the same request (POST <base>/chat/completions with `tools`), so the rest of the chat never
// needs to know which one it talks to. To support another server, add a preset below; to support another
// cloud provider, add a provider with its base URL and how to read its model list.

export const PROVIDERS = {
  mistral: {
    id: 'mistral',
    remote: true,          // questions leave the visitor's computer: the app shows the privacy notice first
    needsKey: true,
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    keyUrl: 'https://console.mistral.ai/api-keys',
    privacyUrl: 'https://legal.mistral.ai/terms/privacy-policy',
    limitsUrl: 'https://admin.mistral.ai/plateforme/limits', // where a visitor sees their plan's limits and can upgrade
    billingUrl: 'https://admin.mistral.ai/', // where a visitor adds credits and turns on pay-as-you-go
    timeoutMs: 60_000,
    /** Every chat model of the account that can call tools (the map needs that) and has not been retired. */
    readModels: (j) => (j.data || [])
      .filter((m) => m.capabilities?.completion_chat !== false && m.capabilities?.function_calling)
      .filter((m) => !m.deprecation || Date.parse(m.deprecation) > Date.now()) // announced, but it still answers
      .filter((m, i, all) => m.id && all.findIndex((x) => x.id === m.id) === i)
      .map((m) => ({ id: m.id, tools: true, names: [m.name, ...(m.aliases || [])].filter(Boolean), leaves: m.deprecation || null }))
      .sort((a, b) => a.id.localeCompare(b.id, 'en')),
  },
  local: {
    id: 'local',
    remote: false,
    needsKey: false,       // a key is only sent when the visitor fills one in (vLLM and LiteLLM can ask for one)
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: '',
    timeoutMs: 180_000,    // a laptop can take a while for the first answer
    presets: [
      { id: 'ollama', baseUrl: 'http://localhost:11434/v1', help: 'https://docs.ollama.com/faq#how-can-i-allow-additional-web-origins-to-access-ollama' },
      { id: 'lmstudio', baseUrl: 'http://localhost:1234/v1', help: 'https://lmstudio.ai/docs/app/api' },
      { id: 'llamacpp', baseUrl: 'http://localhost:8080/v1', help: 'https://github.com/ggml-org/llama.cpp/tree/master/tools/server' },
    ],
    readModels: (j) => (j.data || j.models || []).map((m) => ({ id: m.id || m.name || m.model, tools: null })).filter((m) => m.id),
  },
};

/**
 * Does this address stay on the visitor's own computer? Anything else, also another computer at home and
 * an address that cannot be read, counts as elsewhere: the visitor sees a notice first.
 */
export function onThisComputer(url) {
  let host; try { host = new URL(url).hostname; } catch { return false; }
  return /^(.+\.)?localhost$/.test(host) || /^127\.\d+\.\d+\.\d+$/.test(host) || host === '[::1]';
}

/** Why a call failed, in a form the interface can turn into a helpful message. */
export class ChatError extends Error {
  /** @param code 'unreachable' | 'auth' | 'billing' | 'rate' | 'model' | 'server' | 'bad_answer' | 'aborted' */
  constructor(code, message, { status } = {}) {
    super(message);
    this.name = 'ChatError';
    this.code = code;
    this.status = status;
  }
}

/** A message's text. Reasoning models send a list of parts; only the text parts are the answer. */
export function contentText(content) {
  if (Array.isArray(content)) return content.filter((p) => p?.type === 'text').map((p) => p.text || '').join('');
  return content == null ? '' : String(content);
}

/**
 * A reasoning model's content as parts, pieces of the same kind joined; null for plain text. Mistral asks for
 * the reasoning to be sent back with the conversation: without it the next answers get worse.
 */
function joinParts(pieces) {
  if (!pieces.some((p) => p?.type === 'thinking')) return null;
  const out = [];
  for (const p of pieces) {
    const last = out.at(-1);
    if (p?.type === 'thinking') {
      const text = contentText(p.thinking);
      if (last?.type === 'thinking') Object.assign(last, p, { thinking: [{ type: 'text', text: last.thinking[0].text + text }] });
      else out.push({ ...p, thinking: [{ type: 'text', text }] });
    } else if (p?.type === 'text' && p.text) {
      if (last?.type === 'text') last.text += p.text; else out.push({ type: 'text', text: p.text });
    }
  }
  return out;
}
const asPieces = (content) => (Array.isArray(content) ? content : content ? [{ type: 'text', text: String(content) }] : []);
const withParts = (msg, pieces) => { const parts = joinParts(pieces); return parts ? { ...msg, parts } : msg; };

/** Models that refused a temperature, as "<address> <model>": not sent to them again while the page is open. */
const ownTemperature = new Set();

/** Server-sent events: calls `onData` with each event's data, as text. */
async function readEvents(body, onData) {
  const reader = body.getReader(); const decoder = new TextDecoder();
  let buf = '';
  const line = (l) => { if (l.startsWith('data:')) onData(l.slice(5).trim()); };
  for (;;) {
    const { done, value } = await reader.read();
    buf += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buf.split(/\r?\n/);
    buf = done ? '' : lines.pop();
    lines.forEach(line);
    if (done) return;
  }
}

/** Puts a streamed answer back together: add() each event, then message. */
function collector(onText) {
  const msg = { role: 'assistant', content: '' }; const calls = []; const pieces = [];
  let complete = false;
  const addCall = (tc, n) => {
    const id = tc.id && tc.id !== 'null' ? tc.id : undefined;
    const index = tc.index ?? n;
    let cur = calls.findLast((c) => c.index === index);
    // A new id is a new call, even at the same index (some local servers number every call 0).
    if (!cur || (id && cur.id && cur.id !== id)) { cur = { index, id, name: '', args: '' }; calls.push(cur); }
    cur.id ||= id;
    cur.name ||= tc.function?.name || '';
    const a = tc.function?.arguments;
    if (a && typeof a === 'object') cur.args = JSON.stringify(a); else if (a) cur.args += a;
  };
  return {
    add(data) {
      if (data === '[DONE]') { complete = true; return; }
      let j; try { j = JSON.parse(data); } catch { return; }
      if (j.error) throw new ChatError('server', j.error.message || String(j.error));
      const c = j.choices?.[0]; if (!c) return;
      pieces.push(...asPieces(c.delta?.content));
      const text = contentText(c.delta?.content);
      if (text) { msg.content += text; onText(msg.content); }
      (c.delta?.tool_calls || []).forEach(addCall);
      if (c.finish_reason) complete = true;
    },
    get message() {
      if (!complete) throw new ChatError('server', 'The answer was cut off.');
      if (calls.length) msg.tool_calls = calls.map((c) => ({ ...(c.id ? { id: c.id } : {}), type: 'function', function: { name: c.name, arguments: c.args } }));
      return withParts(msg, pieces);
    },
  };
}

const trimSlash = (u) => String(u || '').trim().replace(/\/+$/, '');

/** Ollama answers its native API next to /v1; its model details say whether a model can call tools. */
const ollamaRoot = (baseUrl) => (/:11434(\/|$)/.test(baseUrl) ? baseUrl.replace(/\/v1$/, '') : null);

/**
 * A client for one provider, one server, one key, one model.
 * @param provider  'mistral' | 'local'
 * @param baseUrl   overrides the provider's (a local server on another port, or a pass-through for Mistral)
 * @param apiKey    the visitor's key; sent only as `Authorization: Bearer`, only to baseUrl
 * @param model     model id
 * @param fetch     injectable, for tests
 */
export function makeClient({ provider = 'local', baseUrl, apiKey = '', model = '', fetch = globalThis.fetch } = {}) {
  const P = PROVIDERS[provider];
  if (!P) throw new Error(`Unknown provider "${provider}". Choose one of: ${Object.keys(PROVIDERS).join(', ')}.`);
  const base = trimSlash(baseUrl || P.baseUrl);
  const headers = () => ({ 'content-type': 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) });

  async function call(path, { method = 'GET', body, signal, onData } = {}) {
    if (P.needsKey && !apiKey) throw new ChatError('auth', 'An API key is needed.');
    const ctl = new AbortController();
    // The longest silence, not the longest answer: every piece of a streamed answer starts it again.
    let timer;
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(new ChatError('server', 'The model took too long to answer.')), P.timeoutMs); };
    wait();
    const onAbort = () => ctl.abort(new ChatError('aborted', 'Stopped.'));
    signal?.addEventListener('abort', onAbort, { once: true });
    const stopped = () => (ctl.signal.reason instanceof ChatError ? ctl.signal.reason : new ChatError('aborted', 'Stopped.'));
    const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); };
    let r;
    try {
      r = await fetch(`${base}${path}`, { method, headers: headers(), body: body && JSON.stringify(body), signal: ctl.signal });
    } catch (e) {
      done();
      if (ctl.signal.aborted) throw stopped();
      // A browser says only "Failed to fetch" both when nothing listens there and when the server does
      // not allow this site (CORS). The interface explains both.
      throw new ChatError('unreachable', `Could not reach ${base}.`);
    }
    try {
      return await answerOf(r, { wait, onData });
    } catch (e) {
      if (ctl.signal.aborted) throw stopped();
      throw e instanceof ChatError ? e : new ChatError('server', 'The connection was lost before the answer was complete.');
    } finally { done(); }
  }

  /** The answer's JSON, or null when it came as a stream (its events went to onData). */
  async function answerOf(r, { wait, onData }) {
    if (!r.ok) {
      let detail = '';
      try { const j = await r.json(); detail = j.error?.message || j.message || j.detail || JSON.stringify(j).slice(0, 200); } catch { /* no JSON body */ }
      const code = r.status === 401 || r.status === 403 ? 'auth' : r.status === 402 ? 'billing' : r.status === 429 ? 'rate' : r.status === 404 || /model/i.test(detail) ? 'model' : 'server';
      throw new ChatError(code, detail || `HTTP ${r.status}`, { status: r.status });
    }
    if (onData && /event-stream/.test(r.headers.get('content-type') || '')) {
      await readEvents(r.body, (data) => { wait(); onData(data); });
      return null;
    }
    const text = await r.text();
    try { return JSON.parse(text); } catch { throw new ChatError('bad_answer', 'The server did not answer with JSON.'); }
  }

  return {
    provider: P,
    baseUrl: base,
    model,

    /**
     * The models this server offers, [{ id, tools }]; `tools` is true, false, or null when the server does not
     * say. Mistral's also have `names` (other names of the same model) and `leaves` (the date it is retired),
     * Ollama's a `size` such as "8.2B".
     */
    async listModels({ signal } = {}) {
      const models = P.readModels(await call('/models', { signal }));
      const root = ollamaRoot(base);
      if (!root) return models;
      // Ollama: ask each model's capabilities, so the picker can leave out models that cannot use tools.
      return Promise.all(models.map(async (m) => {
        try {
          const r = await fetch(`${root}/api/show`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: m.id }), signal });
          const j = r.ok ? await r.json() : {};
          const size = j.details?.parameter_size;
          return { ...m, tools: Array.isArray(j.capabilities) ? j.capabilities.includes('tools') : null, ...(size ? { size } : {}) };
        } catch { return m; }
      }));
    },

    /**
     * One step of the conversation: the model's next message ({ role, content, tool_calls? }).
     * A reasoning model's also has `parts`, its content with the reasoning, to send back in place of `content`.
     * With `onText`, the answer is streamed: onText(text so far) is called as it is written.
     */
    async chat({ messages, tools, signal, onText, temperature = 0.2 }) {
      if (!model) throw new ChatError('model', 'Choose a model first.');
      const key = `${base} ${model}`;
      const body = { model, messages, ...(tools?.length ? { tools, tool_choice: 'auto' } : {}), stream: Boolean(onText) };
      let streamed;
      const send = (extra) => {
        streamed = onText ? collector(onText) : null;
        return call('/chat/completions', { method: 'POST', signal, onData: streamed?.add, body: { ...body, ...extra } });
      };
      let j;
      try { j = await send(ownTemperature.has(key) ? {} : { temperature }); } catch (e) {
        // Some reasoning models set their own temperature and refuse the request when one is given.
        if (ownTemperature.has(key) || ![400, 422].includes(e.status) || !/temperature/i.test(e.message)) throw e;
        ownTemperature.add(key);
        j = await send({});
      }
      if (!j) return streamed.message;
      const msg = j.choices?.[0]?.message;
      if (!msg) throw new ChatError('bad_answer', 'The model sent no message.');
      return withParts({ ...msg, content: contentText(msg.content) }, asPieces(msg.content));
    },
  };
}
