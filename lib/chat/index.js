// The chat's parts wired to the real library and the chosen city. The map's chat bubble (js/chat.js) and
// the MCP server (cli/citycore-mcp.js) both start here; tests use the parts directly with fakes.
//
//   lib/chat/tools.js      the tools a model may call, and their short answers
//   lib/chat/prompt.js     the rules the model is given
//   lib/chat/providers.js  Mistral's API or a local server (Ollama, LM Studio, llama.cpp, ...)
//   lib/chat/agent.js      the loop: model, tools, model, ... answer

import { CITY, OVERLAYS } from '../../js/config.js';
import { SITE } from '../../js/site.js';
import { query, geocode, listDatasets, listPlaceKinds, resolveDatasets } from '../index.js';
import { nearestStreet, similarStreets } from '../saved.js';
import { createTools } from './tools.js';

export { createTools, mapActions } from './tools.js';
export { systemPrompt } from './prompt.js';
export { PROVIDERS, makeClient, onThisComputer, ChatError } from './providers.js';
export { runAgent } from './agent.js';

/** A link that opens the map at a spot, with layers on: the map's own address format (js/url-state.js). */
export function mapLink({ point, layers = [] } = {}, base = SITE.url) {
  if (!base) return null;
  const hash = new URLSearchParams();
  if (point) hash.set('p', `${point.lat.toFixed(5)},${point.lon.toFixed(5)}`);
  if (layers.length) hash.set('l', layers.join(','));
  const u = new URL(base);
  u.searchParams.set('city', CITY.id);
  const h = hash.toString().replace(/%2C/g, ',');
  return `${u}${h ? `#${h}` : ''}`;
}

/** The tools for the chosen city. `base` is where map links point (the page itself, in a browser). */
export function cityTools({ base = SITE.url } = {}) {
  return createTools({
    api: { query, geocode, listDatasets, resolveDatasets, nearestStreet, similarStreets },
    city: CITY,
    overlays: OVERLAYS.filter((o) => o.kind !== 'vehicles').map((o) => ({ id: o.id, name: o.name, group: o.group })),
    placeKinds: listPlaceKinds(),
    mapUrl: (where) => mapLink(where, base),
  });
}
