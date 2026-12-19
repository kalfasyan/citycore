// What the chat remembers between visits, in the visitor's own browser only: which model and server,
// and whether they accepted the privacy notice. The API key is kept apart, for this tab only
// (sessionStorage) unless the visitor ticks "remember" (then localStorage). The questions and answers are
// never stored. Storage is passed in, so the tests can run without a browser.

import { PROVIDERS, onThisComputer } from './providers.js';

export const SETTINGS_KEY = 'citycore.chat.v1';
const keyName = (provider) => `citycore.chat.key.${provider}`;
/** Bump when the privacy notice changes in substance, so every visitor sees it again. */
export const CONSENT_VERSION = 1;

export const DEFAULTS = Object.freeze({
  provider: null, // nothing chosen yet: the panel opens on the set-up form
  mistral: { model: PROVIDERS.mistral.defaultModel, baseUrl: '' },
  local: { preset: 'ollama', baseUrl: PROVIDERS.local.baseUrl, model: '' },
  remember: false,
  consent: {},
});

function read(store, key) {
  try { return store?.getItem(key) ?? null; } catch { return null; }
}
function write(store, key, value) {
  try { if (value == null || value === '') store?.removeItem(key); else store?.setItem(key, value); } catch { /* private mode, full storage: keep going */ }
}

/**
 * @param local    localStorage (or a fake)
 * @param session  sessionStorage (or a fake)
 */
export function chatSettings({ local, session } = {}) {
  const load = () => {
    let saved = {};
    try { saved = JSON.parse(read(local, SETTINGS_KEY) || '{}') || {}; } catch { saved = {}; }
    return {
      ...DEFAULTS, ...saved,
      mistral: { ...DEFAULTS.mistral, ...saved.mistral },
      local: { ...DEFAULTS.local, ...saved.local },
      consent: { ...saved.consent },
      provider: PROVIDERS[saved.provider] ? saved.provider : null,
    };
  };
  let s = load();
  const addressOf = (p) => s[p]?.baseUrl || PROVIDERS[p]?.baseUrl;
  // "local" is whatever address the visitor typed. When that is not this computer, each server needs its own yes.
  const consentKey = (p) => (p === 'local' ? `local ${addressOf(p)}` : p);

  return {
    get: () => s,
    /** Merge and save (never the key: see setKey). */
    set(patch) {
      s = { ...s, ...patch, mistral: { ...s.mistral, ...patch.mistral }, local: { ...s.local, ...patch.local }, consent: { ...s.consent, ...patch.consent } };
      write(local, SETTINGS_KEY, JSON.stringify(s));
      return s;
    },
    key: (provider) => read(session, keyName(provider)) || read(local, keyName(provider)) || '',
    /** Keep the key for this tab, or on this device when `remember`; the other store is cleared. */
    setKey(provider, value, remember = s.remember) {
      write(remember ? local : session, keyName(provider), value || null);
      write(remember ? session : local, keyName(provider), null);
    },
    forgetKey(provider) { write(local, keyName(provider), null); write(session, keyName(provider), null); },
    /** Do the questions leave this computer? */
    leaves: (provider) => Boolean(PROVIDERS[provider]?.remote) || (provider === 'local' && !onThisComputer(addressOf(provider))),
    consented(provider) { return !this.leaves(provider) || s.consent[consentKey(provider)] === CONSENT_VERSION; },
    consent(provider) { return this.set({ consent: { [consentKey(provider)]: CONSENT_VERSION } }); },
    /** Everything needed by makeClient(), or null when the set-up is not finished. */
    client() {
      const p = s.provider; if (!p) return null;
      const c = s[p];
      const apiKey = this.key(p);
      if (PROVIDERS[p].needsKey && !apiKey) return null;
      if (!c.model) return null;
      return { provider: p, baseUrl: c.baseUrl || PROVIDERS[p].baseUrl, apiKey, model: c.model };
    },
  };
}
