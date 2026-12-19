// "Ask the map": a chat bubble, an optional feature. The visitor asks in their own words ("what is the soil
// at <address>?", "show me the noise map") and a language model answers from the map's own data, with its
// sources, and moves the map. The site ships no model and no key: the visitor brings one, either
//   Mistral, with their own API key (questions go to Mistral, after a privacy notice), or
//   a model on their own computer: Ollama, LM Studio, llama.cpp, ... (nothing leaves the computer).
// This small file is all the page loads up front: the round button. The first press loads the panel
// (js/chat-panel.js), its styles (css/chat.css) and the library parts (lib/chat/). Guide: docs/CHAT.md.
//
// The feature is self-contained:
//   js/chat.js              this entry: the button, loading the rest
//   js/chat-panel.js        the panel: set-up form, privacy notice, conversation, map actions
//   lib/chat/               no browser: tools (tools.js), rules for the model (prompt.js), providers (providers.js),
//                           the loop (agent.js), saved settings (settings.js), safe answer HTML (render.js), wiring (index.js)
//                           the model list (models.js) and Mistral's prices and ratings (mistral-models.js)
//   scripts/fetch-chat-models.mjs  refreshes those prices and ratings
//   cli/citycore-mcp.js     the same tools for agents (Mistral Vibe and any MCP client); uses lib/chat/ only
//   css/chat.css            its styles
//   test/chat.test.js       its tests (and the check that it stays removable)
//   docs/CHAT.md            set-up for visitors and keepers
//   locales/*.json          its texts, every key starting with "chat."
// and touches the rest of the site in a few places only: `features.chat` in js/site.js, the block between
// `// >>> chat` and `// <<< chat` in js/main.js, the "Ask the map" sections of privacy.html, the
// `citycore-mcp` line in package.json, and its lines in AGENTS.md, README.md and docs/PRIVACY.md.
//
// To switch it off: set `features: { chat: false }` in js/site.js.
// To remove it: delete the files above, the block in js/main.js, the `chat` line in js/site.js, the
// "chat." keys from every locale, the privacy.html sections, the package.json line and the lines in AGENTS.md, README.md and docs/PRIVACY.md.
// test/chat.test.js lists every other mention, so nothing is left behind.

import { t } from './i18n.js';

const CSS = new URL('../css/chat.css', import.meta.url).href;
const BUBBLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z"/><path d="M8.5 8.5h7M8.5 11.5h4.5"/></svg>';

function addStyles() {
  if (document.querySelector(`link[href="${CSS}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = CSS;
  document.head.append(link);
}

/**
 * @param ctx.L, ctx.map   Leaflet and the map, for the button
 * @param ctx.drill        (lat, lon, { pan }) => open the core sample there
 * @param ctx.showLayer    (id, on = true) => switch a map layer on or off, as if ticked in the Layers drawer;
 *                         true when that changed something
 * @param ctx.isPhone      () => boolean
 * @param ctx.city         CITY (name, tryHere)
 */
export function initChat(ctx) {
  const { L, map } = ctx;
  addStyles(); // small, and the button needs it
  let panel = null; // Promise of the panel, once opened
  const phone = window.matchMedia('(max-width: 760px)');
  let btn;

  async function toggle() {
    btn.disabled = true;
    try {
      panel ||= import('./chat-panel.js').then(({ createChatPanel }) => createChatPanel({ ...ctx, button: btn }));
      (await panel).toggle();
    } catch (e) {
      panel = null;
      console.warn('CityCore chat could not load', e);
    } finally { btn.disabled = false; }
  }

  const Control = L.Control.extend({
    options: { position: phone.matches ? 'bottomright' : 'bottomleft' }, // with my-location and the 3D button
    onAdd() {
      btn = L.DomUtil.create('button', 'chat-btn');
      btn.id = 'btn-chat'; btn.type = 'button';
      btn.title = t('chat.open');
      btn.setAttribute('aria-label', t('chat.open'));
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = BUBBLE;
      L.DomEvent.disableClickPropagation(btn);
      btn.addEventListener('click', toggle);
      return btn;
    },
  });
  const control = new Control().addTo(map);
  phone.addEventListener('change', () => control.setPosition(phone.matches ? 'bottomright' : 'bottomleft'));
  // ?ask opens the chat straight away (a link from docs/CHAT.md or a shared page).
  if (new URLSearchParams(location.search).has('ask')) toggle();
}
