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
    timeoutMs: 60_000,
    /** Mistral's model list says which models can call tools: offer only those. */
    readModels: (j) => (j.data || [])
      .filter((m) => m.capabilities?.completion_chat !== false && m.capabilities?.function_calling)
      .filter((m) => !m.deprecation)
      .map((m) => ({ id: m.id, tools: true })),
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

/** Why a call failed, in a form the interface can turn into a helpful message. */
export class ChatError extends Error {
  /** @param code 'unreachable' | 'auth' | 'rate' | 'model' | 'server' | 'bad_answer' | 'aborted' */
  constructor(code, message, { status } = {}) {
    super(message);
    this.name = 'ChatError';
    this.code = code;
    this.status = status;
  }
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

  async function call(path, { method = 'GET', body, signal } = {}) {
    if (P.needsKey && !apiKey) throw new ChatError('auth', 'An API key is needed.');
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(new ChatError('server', 'The model took too long to answer.')), P.timeoutMs);
    const onAbort = () => ctl.abort(new ChatError('aborted', 'Stopped.'));
    signal?.addEventListener('abort', onAbort, { once: true });
    let r;
    try {
      r = await fetch(`${base}${path}`, { method, headers: headers(), body: body && JSON.stringify(body), signal: ctl.signal });
    } catch (e) {
      if (ctl.signal.aborted) throw ctl.signal.reason instanceof ChatError ? ctl.signal.reason : new ChatError('aborted', 'Stopped.');
      // A browser says only "Failed to fetch" both when nothing listens there and when the server does
      // not allow this site (CORS). The interface explains both.
      throw new ChatError('unreachable', `Could not reach ${base}.`);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    if (!r.ok) {
      let detail = '';
      try { const j = await r.json(); detail = j.error?.message || j.message || j.detail || JSON.stringify(j).slice(0, 200); } catch { /* no JSON body */ }
      const code = r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'rate' : r.status === 404 || /model/i.test(detail) ? 'model' : 'server';
      throw new ChatError(code, detail || `HTTP ${r.status}`, { status: r.status });
    }
    try { return await r.json(); } catch { throw new ChatError('bad_answer', 'The server did not answer with JSON.'); }
  }

  return {
    provider: P,
    baseUrl: base,
    model,

    /** The models this server offers, [{ id, tools }]; `tools` is true, false, or null when the server does not say. */
    async listModels({ signal } = {}) {
      const models = P.readModels(await call('/models', { signal }));
      const root = ollamaRoot(base);
      if (!root) return models;
      // Ollama: ask each model's capabilities, so the picker can leave out models that cannot use tools.
      return Promise.all(models.map(async (m) => {
        try {
          const r = await fetch(`${root}/api/show`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: m.id }), signal });
          const caps = r.ok ? (await r.json()).capabilities : null;
          return { ...m, tools: Array.isArray(caps) ? caps.includes('tools') : null };
        } catch { return m; }
      }));
    },

    /** One step of the conversation: the model's next message ({ role, content, tool_calls? }). */
    async chat({ messages, tools, signal, temperature = 0.2 }) {
      if (!model) throw new ChatError('model', 'Choose a model first.');
      const j = await call('/chat/completions', { method: 'POST', signal, body: { model, messages, ...(tools?.length ? { tools, tool_choice: 'auto' } : {}), temperature, stream: false } });
      const msg = j.choices?.[0]?.message;
      if (!msg) throw new ChatError('bad_answer', 'The model sent no message.');
      return msg;
    },
  };
}
