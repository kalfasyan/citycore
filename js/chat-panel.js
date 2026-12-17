// The "Ask the map" panel (loaded by js/chat.js on the first press): the set-up form, the privacy notice
// for Mistral, the conversation, and the map following the answers. Everything that does not need the
// page lives in lib/chat/; this file only draws and wires.

import { cityTools, systemPrompt, makeClient, runAgent, PROVIDERS, ChatError } from '../lib/chat/index.js';
import { chatSettings } from '../lib/chat/settings.js';
import { renderAnswer } from '../lib/chat/render.js';
import { t, lang } from './i18n.js';
import { esc } from './dom.js';

const ICON = {
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  fresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>',
};

/** A place name from the city's "try here" list without its emoji and note: "🏛️ Main square (centre)" -> "Main square". */
const plainName = (s) => String(s || '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s*\(.*\)\s*$/, '').trim();

export function createChatPanel({ drill, showLayer, isPhone, city, button }) {
  const settings = chatSettings({ local: safeStore('localStorage'), session: safeStore('sessionStorage') });
  const tools = cityTools({ base: `${location.origin}${location.pathname}` });
  const spot = plainName(city.tryHere?.[0]?.name) || city.name;
  const privacyHref = `privacy.html#${lang === 'nl' ? 'chat-nl' : 'chat'}`;
  let history = []; let running = null; let view = 'chat';

  const el = document.createElement('section');
  el.id = 'chat'; el.className = 'chat'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'chat-title');
  el.innerHTML = `
    <header class="chat-head">
      <h2 id="chat-title">${esc(t('chat.title'))}</h2>
      <button type="button" class="chat-icon" data-act="new" title="${esc(t('chat.new'))}" aria-label="${esc(t('chat.new'))}">${ICON.fresh}</button>
      <button type="button" class="chat-icon" data-act="settings" title="${esc(t('chat.settings'))}" aria-label="${esc(t('chat.settings'))}">${ICON.gear}</button>
      <button type="button" class="chat-icon" data-act="close" title="${esc(t('chat.close'))}" aria-label="${esc(t('chat.close'))}">${ICON.close}</button>
    </header>
    <div class="chat-body">
      <div class="chat-log" aria-live="polite"></div>
      <form class="chat-setup" hidden novalidate></form>
      <div class="chat-consent" hidden></div>
    </div>
    <form class="chat-ask">
      <textarea rows="1" placeholder="${esc(t('chat.placeholder'))}" aria-label="${esc(t('chat.placeholder'))}" maxlength="1000"></textarea>
      <button type="submit" class="chat-send" title="${esc(t('chat.send'))}" aria-label="${esc(t('chat.send'))}">${ICON.send}</button>
    </form>
    <p class="chat-foot">${esc(t('chat.disclaimer'))} <a href="${privacyHref}" target="_blank" rel="noopener">${esc(t('chat.privacy'))}</a></p>`;
  document.body.append(el);
  const log = el.querySelector('.chat-log');
  const ask = el.querySelector('.chat-ask');
  const input = ask.querySelector('textarea');
  const send = ask.querySelector('.chat-send');
  const setup = el.querySelector('.chat-setup');
  const consent = el.querySelector('.chat-consent');

  // ---------- views ----------
  function show(next) {
    view = next;
    setup.hidden = next !== 'setup';
    consent.hidden = next !== 'consent';
    log.hidden = next !== 'chat';
    ask.hidden = next !== 'chat';
    if (next === 'setup') drawSetup();
    if (next === 'consent') drawConsent();
    if (next === 'chat' && !log.childElementCount) drawWelcome();
    (el.querySelector(next === 'chat' ? 'textarea' : `.chat-${next} input, .chat-${next} button`))?.focus();
  }
  /** Where to start: the set-up until a model is chosen, the notice until it is accepted, else the chat. */
  const start = () => {
    const c = settings.client();
    show(!c ? 'setup' : !settings.consented(c.provider) ? 'consent' : 'chat');
  };

  function toggle(open = el.hidden) {
    el.hidden = !open;
    button?.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('chat-open', open);
    if (open) start();
  }

  el.querySelector('.chat-head').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') toggle(false);
    if (act === 'settings') show(view === 'setup' && settings.client() ? 'chat' : 'setup');
    if (act === 'new') { running?.abort(); history = []; log.replaceChildren(); start(); }
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); button?.focus(); } });

  // ---------- welcome and examples ----------
  function drawWelcome() {
    const examples = [t('chat.example_soil', { spot }), t('chat.example_flood', { spot }), t('chat.example_places', { spot }), t('chat.example_city', { city: city.name })];
    const c = settings.client();
    const who = c ? (c.provider === 'mistral' ? `Mistral · ${c.model}` : `${t('chat.provider_local')} · ${c.model}`) : '';
    log.insertAdjacentHTML('beforeend', `
      <div class="chat-welcome">
        <p>${esc(t('chat.intro'))}</p>
        ${who ? `<p class="chat-who">${esc(who)}</p>` : ''}
        <div class="chat-examples">${examples.map((x) => `<button type="button" class="chat-chip">${esc(x)}</button>`).join('')}</div>
      </div>`);
  }
  log.addEventListener('click', (e) => {
    const chip = e.target.closest('.chat-chip');
    if (chip) { input.value = chip.textContent; ask.requestSubmit(); return; }
    const go = e.target.closest('[data-show]');
    if (go) { applyActions(JSON.parse(go.dataset.show)); if (isPhone()) toggle(false); return; }
    if (e.target.closest('[data-act="settings"]')) show('setup');
  });

  // ---------- set-up ----------
  function drawSetup() {
    const s = settings.get();
    const provider = s.provider || (isPhone() ? 'mistral' : 'local');
    const presets = PROVIDERS.local.presets;
    const preset = presets.find((p) => p.id === s.local.preset) ? s.local.preset : 'custom';
    setup.innerHTML = `
      <h3>${esc(t('chat.setup_title'))}</h3>
      <p class="chat-note">${esc(t('chat.setup_lead'))}</p>
      <fieldset class="chat-choice">
        <legend class="sr-only">${esc(t('chat.setup_title'))}</legend>
        ${['mistral', 'local'].map((p) => `
          <label class="chat-option"><input type="radio" name="provider" value="${p}"${p === provider ? ' checked' : ''}>
            <span><b>${esc(t(`chat.provider_${p}`))}</b><small>${esc(t(`chat.provider_${p}_note`))}</small></span></label>`).join('')}
      </fieldset>
      <div class="chat-fields" data-for="mistral">
        <label>${esc(t('chat.key'))} <a href="${PROVIDERS.mistral.keyUrl}" target="_blank" rel="noopener">${esc(t('chat.key_get'))}</a>
          <input name="mistral_key" type="password" autocomplete="off" spellcheck="false" value="${esc(settings.key('mistral'))}" placeholder="••••••••"></label>
        <label class="chat-check"><input name="remember" type="checkbox"${s.remember ? ' checked' : ''}> ${esc(t('chat.remember'))}</label>
        <p class="chat-note">${esc(t('chat.remember_note'))}</p>
        ${modelField('mistral', s.mistral.model)}
        ${settings.key('mistral') ? `<button type="button" class="chat-link" data-act="forget">${esc(t('chat.forget'))}</button>` : ''}
      </div>
      <div class="chat-fields" data-for="local">
        ${isPhone() ? `<p class="chat-warn">${esc(t('chat.phone_local'))}</p>` : ''}
        <label>${esc(t('chat.server'))}
          <select name="preset">${presets.map((p) => `<option value="${p.id}"${p.id === preset ? ' selected' : ''}>${esc(t(`chat.preset_${p.id}`))}</option>`).join('')}
            <option value="custom"${preset === 'custom' ? ' selected' : ''}>${esc(t('chat.server_custom'))}</option></select></label>
        <label>${esc(t('chat.address'))}<input name="base" type="url" spellcheck="false" value="${esc(s.local.baseUrl)}"></label>
        <details><summary>${esc(t('chat.local_key'))}</summary>
          <label>${esc(t('chat.key'))}<input name="local_key" type="password" autocomplete="off" spellcheck="false" value="${esc(settings.key('local'))}"></label></details>
        ${modelField('local', s.local.model)}
        <p class="chat-note">${esc(t('chat.local_help', { origin: location.origin }))}
          <a href="${esc(presets.find((p) => p.id === preset)?.help || presets[0].help)}" target="_blank" rel="noopener" data-help>${esc(t('chat.help'))}</a></p>
      </div>
      <p class="chat-error" role="alert" hidden></p>
      <button type="submit" class="chat-primary">${esc(t('chat.save'))}</button>`;
    syncProvider();
  }
  function modelField(p, value) {
    return `<label>${esc(t('chat.model'))}<span class="chat-row">
      <input name="${p}_model" list="chat-models-${p}" spellcheck="false" value="${esc(value)}" placeholder="${esc(PROVIDERS[p].defaultModel || 'qwen3')}">
      <button type="button" class="chat-small" data-load="${p}">${esc(t('chat.model_load'))}</button></span>
      <datalist id="chat-models-${p}"></datalist></label>`;
  }
  const field = (name) => setup.elements[name];
  const chosen = () => setup.querySelector('input[name="provider"]:checked')?.value;
  function syncProvider() {
    for (const f of setup.querySelectorAll('.chat-fields')) f.hidden = f.dataset.for !== chosen();
  }
  const setupError = (msg) => { const p = setup.querySelector('.chat-error'); p.hidden = !msg; p.textContent = msg || ''; };

  setup.addEventListener('change', (e) => {
    if (e.target.name === 'provider') { syncProvider(); setupError(''); }
    if (e.target.name === 'preset') {
      const p = PROVIDERS.local.presets.find((x) => x.id === e.target.value);
      if (p) field('base').value = p.baseUrl;
      setup.querySelector('[data-help]').href = (p || PROVIDERS.local.presets[0]).help;
    }
  });
  setup.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="forget"]')) { settings.forgetKey('mistral'); field('mistral_key').value = ''; e.target.remove(); return; }
    const load = e.target.closest('[data-load]');
    if (!load) return;
    const p = load.dataset.load;
    setupError(''); load.disabled = true; load.textContent = '…';
    try {
      const models = await clientFor(p, { model: 'x' }).listModels();
      const list = setup.querySelector(`#chat-models-${p}`);
      list.innerHTML = models.map((m) => `<option value="${esc(m.id)}">${m.tools === false ? esc(t('chat.model_notools')) : ''}</option>`).join('');
      const usable = models.filter((m) => m.tools !== false);
      const box = field(`${p}_model`);
      if (!usable.length) setupError(t(models.length ? 'chat.model_none_tools' : 'chat.model_none'));
      else if (!box.value || !models.some((m) => m.id === box.value)) box.value = usable[0].id;
      box.focus();
    } catch (err) { setupError(explain(err, p)); } finally { load.disabled = false; load.textContent = t('chat.model_load'); }
  });
  setup.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = chosen();
    const remember = field('remember').checked;
    settings.set({ remember });
    if (p === 'mistral') {
      const key = field('mistral_key').value.trim();
      if (!key) { setupError(t('chat.err_need_key')); field('mistral_key').focus(); return; }
      settings.setKey('mistral', key, remember);
      settings.set({ provider: p, mistral: { model: field('mistral_model').value.trim() || PROVIDERS.mistral.defaultModel } });
    } else {
      const model = field('local_model').value.trim();
      if (!model) { setupError(t('chat.err_need_model')); field('local_model').focus(); return; }
      settings.setKey('local', field('local_key').value.trim(), remember);
      settings.set({ provider: p, local: { preset: field('preset').value, baseUrl: field('base').value.trim() || PROVIDERS.local.baseUrl, model } });
    }
    log.replaceChildren(); history = [];
    start();
  });
  /** A client from what is typed in the form, before it is saved (for "Load models"). */
  function clientFor(p, { model } = {}) {
    return makeClient({
      provider: p,
      baseUrl: p === 'local' ? field('base').value.trim() : settings.get().mistral.baseUrl,
      apiKey: field(`${p}_key`)?.value.trim() || '',
      model,
    });
  }

  // ---------- privacy notice (Mistral) ----------
  function drawConsent() {
    consent.innerHTML = `
      <h3>${esc(t('chat.consent_title'))}</h3>
      <p>${esc(t('chat.consent_body'))}</p>
      <p><a href="${PROVIDERS.mistral.privacyUrl}" target="_blank" rel="noopener">${esc(t('chat.consent_link'))}</a> ·
         <a href="${privacyHref}" target="_blank" rel="noopener">${esc(t('chat.privacy'))}</a></p>
      <div class="chat-row"><button type="button" class="chat-primary" data-ok>${esc(t('chat.consent_ok'))}</button>
        <button type="button" class="chat-link" data-back>${esc(t('chat.consent_back'))}</button></div>`;
  }
  consent.addEventListener('click', (e) => {
    if (e.target.closest('[data-ok]')) { settings.consent(settings.get().provider); start(); }
    if (e.target.closest('[data-back]')) show('setup');
  });

  // ---------- the conversation ----------
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask.requestSubmit(); } });
  function grow() { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 140)}px`; }

  ask.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (running) { running.abort(); return; }
    const question = input.value.trim();
    const cfg = settings.client();
    if (!question) return;
    if (!cfg) { show('setup'); return; }
    input.value = ''; grow();
    log.querySelector('.chat-welcome')?.remove();
    add('user', `<p>${esc(question)}</p>`);
    const status = add('status', `<span class="chat-dots" aria-hidden="true"></span><span>${esc(t('chat.working'))}</span>`);
    running = new AbortController();
    busy(true);
    try {
      const out = await runAgent({
        client: makeClient(cfg), tools, question, history, signal: running.signal,
        system: systemPrompt({ city, language: lang }),
        onStep: (s) => { status.querySelector('span:last-child').textContent = stepText(s); scroll(); },
      });
      history = out.history;
      status.remove();
      answer(out);
    } catch (err) {
      status.remove();
      if (err?.code !== 'aborted') add('error', `${renderAnswer(explain(err, cfg.provider))}${['auth', 'model'].includes(err?.code) ? `<button type="button" class="chat-small" data-act="settings">${esc(t('chat.settings'))}</button>` : ''}`);
    } finally { running = null; busy(false); input.focus(); }
  });

  function busy(on) {
    send.innerHTML = on ? ICON.stop : ICON.send;
    send.title = t(on ? 'chat.stop' : 'chat.send'); send.setAttribute('aria-label', send.title);
    el.classList.toggle('chat-busy', on);
  }
  function add(kind, html) {
    const m = document.createElement('div');
    m.className = `chat-msg chat-${kind}`; m.innerHTML = html;
    log.append(m); scroll();
    return m;
  }
  const scroll = () => { log.scrollTop = log.scrollHeight; };

  function answer({ text, actions, sources }) {
    const acts = summarize(actions);
    const src = sources.length ? `<details class="chat-sources"><summary>${esc(t('chat.sources'))} (${sources.length})</summary><ul>${sources.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.publisher || s.title)}</a>` : esc(s.publisher || s.title)}${s.licence ? ` · ${esc(s.licence)}` : ''}</li>`).join('')}</ul></details>` : '';
    const go = acts.length ? `<button type="button" class="chat-small chat-go" data-show="${esc(JSON.stringify(acts))}">${ICON.pin}${esc(t('chat.show'))}</button>` : '';
    add('bot', `${renderAnswer(text || t('chat.empty'))}${go}${src}`);
    // On a computer the map has room to follow at once; on a phone the panel would hide it, so it waits for the button.
    if (acts.length && !isPhone()) applyActions(acts);
  }

  /** Only what is worth doing once: the last spot, and every layer asked for. */
  function summarize(actions) {
    const focus = actions.filter((a) => a.type === 'focus').pop();
    const layers = [...new Set(actions.filter((a) => a.type === 'layers').flatMap((a) => a.ids))];
    return [...(focus ? [{ type: 'focus', lat: focus.lat, lon: focus.lon }] : []), ...(layers.length ? [{ type: 'layers', ids: layers }] : [])];
  }
  function applyActions(acts) {
    for (const a of acts) {
      if (a.type === 'layers') a.ids.forEach((id) => showLayer(id));
      if (a.type === 'focus') drill(a.lat, a.lon, { pan: true });
    }
  }

  function stepText(s) {
    if (s.type !== 'tool') return t('chat.working');
    const what = [].concat(s.args.datasets || s.args.kinds || s.args.layers || s.args.address || []).join(', ');
    const key = `chat.tool_${s.name}`;
    const text = t(key, { what: what || '…' });
    return text === key ? t('chat.working') : text;
  }

  /** A failure in words the visitor can act on. */
  function explain(err, provider) {
    const code = err instanceof ChatError ? err.code : 'other';
    if (code === 'unreachable') {
      return provider === 'mistral' ? t('chat.err_unreachable_mistral')
        : t('chat.err_unreachable_local', { url: settings.get().local.baseUrl, origin: location.origin });
    }
    if (code === 'auth') return t(provider === 'mistral' ? 'chat.err_auth' : 'chat.err_auth_local');
    // Mistral's free tier has low limits: say how to get more, and that the key stays the same.
    if (code === 'rate') return provider === 'mistral' ? t('chat.err_rate_mistral', { url: PROVIDERS.mistral.limitsUrl }) : t('chat.err_rate');
    if (code === 'model') return t('chat.err_model', { detail: err.message });
    return t('chat.err_other', { detail: err?.message || String(err) });
  }

  return { toggle };
}

function safeStore(name) {
  try { const s = window[name]; s.getItem('x'); return s; } catch { return null; }
}
