// The tools a language model may call to answer questions about the city: one small set, shared by
// the chat bubble on the map (js/chat.js) and the MCP server for agents (cli/citycore-mcp.js).
//
// Every tool answers with short, plain JSON built from the library's own answers (lib/index.js), never
// from anything the model wrote, plus the sources to credit. Map actions ("put a pin here", "switch on
// the soil layer") travel next to the answer as `actions`, so the map can follow and an agent can get a
// link instead. Nothing here touches the page or the network directly: the caller hands in `api`, which
// makes the tools easy to test and to run anywhere.
//
//   const tools = createTools({ api, city, overlays, placeKinds, mapUrl });
//   tools.definitions                       // for the model: [{ type: 'function', function: { name, description, parameters } }]
//   const { content, actions } = await tools.run('data_at', { address: 'Main Street 1', datasets: ['soil'] });

import { foldText } from '../../js/text.js';

/** Longest text kept from one value in a tool answer, so a model's context stays small. */
const MAX_TEXT = 240;
/** Most feature fields passed on per dataset. */
const MAX_FIELDS = 8;
export const DEFAULT_PLACE_RADIUS = 1000;
export const MAX_PLACE_RADIUS = 3000;
/** Places asked per kind: all of them in practice, so private ones can be left out and the rest counted. */
const MAX_ITEMS = 5000;

/** A lookup shows its layers on the map only when it is about this few; a report about everything is just text. */
export const MAX_LOOKUP_LAYERS = 2;

/**
 * What the map should do after an answer: go to the last spot, and switch on the layers worth showing.
 * Layers the visitor asked to see (show_on_map, `asked`) always count. Layers that only come with a lookup
 * count when the whole answer needed few of them, or a question about everything would fill the map.
 */
export function mapActions(actions) {
  const focus = actions.filter((a) => a.type === 'focus').pop();
  const ids = (asked) => [...new Set(actions.filter((a) => a.type === 'layers' && Boolean(a.asked) === asked).flatMap((a) => a.ids))];
  const looked = ids(false);
  const layers = [...new Set([...ids(true), ...(looked.length <= MAX_LOOKUP_LAYERS ? looked : [])])];
  return [...(focus ? [{ type: 'focus', lat: focus.lat, lon: focus.lon }] : []), ...(layers.length ? [{ type: 'layers', ids: layers }] : [])];
}

const clip = (v, max = MAX_TEXT) => (typeof v === 'string' && v.length > max ? `${v.slice(0, max - 1)}…` : v);
const round = (n, d = 5) => Math.round(n * 10 ** d) / 10 ** d;

/** A feature's first few fields, long texts clipped. */
function trimFeature(f) {
  return Object.fromEntries(Object.entries(f || {}).filter(([, v]) => v != null && v !== '').slice(0, MAX_FIELDS).map(([k, v]) => [k, clip(v)]));
}

/** One dataset's answer, made short: what a model needs to answer. Without the link to check it: too long to pass on whole. */
export function compactResult(id, r, meta = {}) {
  const base = { dataset: id, title: meta.title || id };
  if (!r) return { ...base, ok: false, error: 'not asked' };
  if (!r.ok) return { ...base, ok: false, error: clip(String(r.error || 'no answer')) };
  const out = { ...base, ok: true };
  for (const [k, v] of Object.entries(r)) {
    if (['ok', 'layer', 'features', 'area', 'kinds', 'check'].includes(k) || v == null) continue;
    out[k] = typeof v === 'object' ? JSON.parse(JSON.stringify(v, (_, x) => clip(x))) : clip(v);
  }
  if (Array.isArray(r.features)) out.details = r.features.slice(0, 2).map(trimFeature);
  if (r.kinds) out.kinds = compactKinds(r.kinds);
  if ('found' in r && r.found === false) out.note = 'Nothing is mapped at this spot in this dataset. That is an answer, not an error.';
  return out;
}

/** Not for visitors, says OpenStreetMap: a playground in a private garden, a closed car park. */
const isPrivate = (i) => ['private', 'no'].includes(i.tags?.access);

/**
 * Places per kind: how many, and the nearest few with their distance. Private ones are left out and
 * counted apart; any other limit on who may enter ("customers", "permit") is passed on as `access`.
 */
export function compactKinds(kinds, few = 3) {
  return Object.fromEntries(Object.entries(kinds || {}).map(([id, k]) => {
    const open = (k.items || []).filter((i) => !isPrivate(i));
    const hidden = (k.items || []).length - open.length;
    return [id, {
      name: k.name, count: k.count - hidden, ...(hidden ? { private_left_out: hidden } : {}),
      nearest: open.slice(0, few).map((i) => ({
        name: i.name || null, distance_m: i.distance_m, lat: round(i.lat), lon: round(i.lon),
        ...(i.tags?.access && i.tags.access !== 'yes' ? { access: i.tags.access } : {}),
      })),
    }];
  }));
}

/** The sources an answer used, ready to show under it. */
export const compactSources = (sources) => Object.values(sources || {}).map((s) => ({ title: s.title, publisher: s.publisher, licence: s.licence, url: s.url })).filter((s) => s.publisher || s.title);

/** "Main Street 1" becomes "Main Street 1, <city>" so the address is looked for in the city first. */
export function inCity(text, cityName) {
  const q = String(text || '').trim();
  if (!cityName || !q || q.includes(',') || foldText(q).includes(foldText(cityName))) return q;
  return `${q}, ${cityName}`;
}

/**
 * The tool set.
 * @param api         { query, geocode, listDatasets, resolveDatasets } from lib/index.js, and optionally
 *                    nearestStreet and similarStreets from lib/saved.js (or fakes in tests)
 * @param city        { name, region, bounds } (CITY in js/config.js)
 * @param overlays    the map's layers, [{ id, name, group }] (OVERLAYS): what show_on_map may switch on
 * @param placeKinds  [{ id, name }] (listPlaceKinds()): what nearest_places may look for
 * @param mapUrl      ({ point, layers }) => a link that opens the map there (agents get it in every answer)
 */
export function createTools({ api, city, overlays = [], placeKinds = [], mapUrl = () => null }) {
  const datasets = api.listDatasets();
  const datasetIds = datasets.map((d) => d.id).filter((id) => !['places', 'reach'].includes(id));
  const layerIds = overlays.map((o) => o.id);
  const kindIds = placeKinds.map((k) => k.id);
  const meta = Object.fromEntries(datasets.map((d) => [d.id, d]));

  // Where a question is about: an address to look up, or coordinates the model already has.
  async function where(args) {
    const lat = Number(args.lat); const lon = Number(args.lon);
    if (Number.isFinite(lat) && Number.isFinite(lon) && (args.lat ?? '') !== '' && (args.lon ?? '') !== '') return { lat, lon, label: args.address || null };
    if (!args.address) throw new Error('Give an address, or lat and lon.');
    const found = (hit, more) => ({ lat: hit.lat, lon: hit.lon, label: hit.display_name || args.address, ...more });
    try { return found(await api.geocode(inCity(args.address, city.name))); } catch { /* try harder below */ }
    // A slip of the pen: the address search wants the exact name, the city's own street list does not.
    // Before looking outside the city, where the same words could be found in another town.
    const town = String(args.address).split(',').slice(1).join(' ');
    const near = !town || foldText(town).includes(foldText(city.name)) ? await Promise.resolve(api.similarStreets?.(args.address)).catch(() => null) || [] : [];
    const [best, next] = near;
    if (best && best.off <= 2 && (!next || next.off > best.off)) {
      const written = [best.name, best.number].filter(Boolean).join(' ');
      const corrected = `"${args.address}" is not a known address; used the closest street name, "${written}"${best.area ? ` (${best.area})` : ''}`;
      try { return found(await api.geocode(inCity(written, city.name)), { corrected: `${corrected}.` }); } catch {
        return { lat: best.lat, lon: best.lon, label: [best.name, best.area, city.name].filter(Boolean).join(', '), corrected: `${corrected}${best.number ? ', and the middle of the street, because the house number was not found' : ''}.` };
      }
    }
    if (near.length) throw new Error(`"${args.address}" was not found in ${city.name}. Streets with a similar name: ${near.map((s) => `${s.name}${s.area ? ` (${s.area})` : ''}`).join(', ')}.`);
    return found(await api.geocode(args.address));
  }

  // Dataset names as the model wrote them, each turned into ids the library knows. Unknown ones are
  // reported back instead of failing the whole call, so the model can correct itself.
  function pickDatasets(list) {
    const ok = new Set(); const unknown = [];
    for (const name of [].concat(list || [])) {
      const id = String(name).trim().toLowerCase();
      try { api.resolveDatasets([id]).filter((d) => datasetIds.includes(d)).forEach((d) => ok.add(d)); } catch { unknown.push(name); }
    }
    return { ids: [...ok], unknown };
  }

  const spot = (p) => ({ lat: round(p.lat), lon: round(p.lon), ...(p.label ? { address: p.label } : {}), ...(p.corrected ? { corrected: p.corrected } : {}) });
  const focus = (p) => ({ type: 'focus', lat: p.lat, lon: p.lon, label: p.label || null });

  const TOOLS = {
    find_address: {
      description: `Look up a street address or a named place in ${city.name} and get its coordinates. Usually not needed: the other tools accept an address directly.`,
      parameters: { type: 'object', properties: { address: { type: 'string', description: 'Street and house number, or a place name, e.g. "Station Street 12".' } }, required: ['address'] },
      async run(args) {
        const p = await where({ address: args.address });
        return { content: { ...spot(p), map: mapUrl({ point: p }) }, actions: [focus(p)] };
      },
    },

    data_at: {
      description: `What public datasets say about one spot in ${city.name}: soil, flood risk, zoning, noise, heritage, terrain height, land cover, groundwater, weather and more. Give an address (or lat/lon) and the dataset ids. Use list_datasets when unsure of an id.`,
      parameters: {
        type: 'object',
        properties: {
          address: { type: 'string', description: 'Street and house number, or a place name.' },
          lat: { type: 'number' }, lon: { type: 'number' },
          datasets: { type: 'array', items: { type: 'string', enum: datasetIds }, description: 'Dataset ids, e.g. ["soil"] or ["flood", "floodrain"].' },
        },
        required: ['datasets'],
      },
      async run(args) {
        const { ids, unknown } = pickDatasets(args.datasets);
        if (!ids.length) throw new Error(`No known dataset in ${JSON.stringify(args.datasets)}. Known ids: ${datasetIds.join(', ')}.`);
        const p = await where(args);
        const r = await api.query(p, { datasets: ids });
        // The map gets every layer of a big lookup, so mapActions() can tell that it is one; a link gets none.
        const own = ids.filter((id) => layerIds.includes(id));
        const few = ids.length <= MAX_LOOKUP_LAYERS;
        const layers = few ? own.slice(0, 1) : own;
        return {
          content: {
            spot: spot(p),
            results: ids.map((id) => compactResult(id, r.results[id], meta[id])),
            sources: compactSources(r.sources),
            ...(r.warnings?.length ? { warnings: r.warnings } : {}),
            ...(unknown.length ? { unknown_datasets: unknown } : {}),
            map: mapUrl({ point: p, layers: few ? layers : [] }),
          },
          actions: [focus(p), ...(layers.length ? [{ type: 'layers', ids: layers }] : [])],
        };
      },
    },

    nearest_places: {
      description: `Find the nearest everyday places of some kinds (playgrounds, toilets, bus stops, pharmacies, ...) around an address in ${city.name}; one or two kinds are also shown on the map. Private ones are left out.`,
      parameters: {
        type: 'object',
        properties: {
          address: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' },
          kinds: { type: 'array', items: { type: 'string', enum: kindIds }, description: 'Place kind ids, e.g. ["playground", "bus_stop"].' },
          radius_m: { type: 'number', description: `Search radius in metres, default ${DEFAULT_PLACE_RADIUS}, at most ${MAX_PLACE_RADIUS}.` },
        },
        required: ['kinds'],
      },
      async run(args) {
        const kinds = [].concat(args.kinds || []).map(String).filter((k) => kindIds.includes(k));
        if (!kinds.length) throw new Error(`No known place kind in ${JSON.stringify(args.kinds)}. Known kinds: ${kindIds.join(', ')}.`);
        const radius = Math.min(MAX_PLACE_RADIUS, Math.max(50, Number(args.radius_m) || DEFAULT_PLACE_RADIUS));
        const layers = kinds.length <= MAX_LOOKUP_LAYERS ? kinds : [];
        const p = await where(args);
        const r = await api.query(p, { datasets: ['places'], places: kinds, radius, limit: MAX_ITEMS, saved: true });
        const res = r.results.places;
        const found = res?.ok ? compactKinds(res.kinds) : null;
        // Many places have no name on OpenStreetMap: say which street they are near instead.
        for (const i of Object.values(found || {}).flatMap((k) => k.nearest)) {
          const street = i.name ? null : await Promise.resolve(api.nearestStreet?.(i)).catch(() => null);
          if (street) i.near_street = street;
        }
        return {
          content: { spot: spot(p), radius_m: radius, ...(found ? { kinds: found } : { error: res?.error || 'no answer' }),
            ...(res?.as_of ? { as_of: res.as_of.slice(0, 10) } : {}), ...(res?.partial ? { partial: res.partial } : {}),
            sources: compactSources(r.sources), map: mapUrl({ point: p, layers }) },
          actions: [focus(p), ...(found ? [{ type: 'layers', ids: kinds }] : [])],
        };
      },
    },

    list_datasets: {
      description: 'List the datasets data_at can answer from, and the map layers show_on_map can switch on, with what each one is.',
      parameters: { type: 'object', properties: {} },
      async run() {
        return {
          content: {
            city: city.name,
            // One short line each: the whole list must fit in one answer (MAX_TOOL_CHARS in agent.js), or the
            // end of it, the layers and the places, is cut off and the model does not know they exist.
            datasets: datasets.filter((d) => datasetIds.includes(d.id)).map((d) => `${d.id}: ${clip(d.title, 70)}`),
            map_layers: overlays.map((o) => (datasetIds.includes(o.id) ? o.id : `${o.id}: ${clip(o.name, 50)}`)),
            place_kinds: placeKinds.map((k) => `${k.id}: ${k.name}`),
          },
          actions: [],
        };
      },
    },

    show_on_map: {
      description: `Show something on the map for the whole of ${city.name} (switch on map layers, e.g. ["soil"] to see the soil map everywhere), and/or put a pin at an address. Use it for questions about the whole city rather than one spot.`,
      parameters: {
        type: 'object',
        properties: {
          layers: { type: 'array', items: { type: 'string', enum: layerIds }, description: 'Map layer ids to switch on.' },
          address: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' },
        },
      },
      async run(args) {
        const layers = [].concat(args.layers || []).map(String).filter((id) => layerIds.includes(id));
        const p = args.address || (args.lat != null && args.lon != null) ? await where(args) : null;
        if (!layers.length && !p) throw new Error(`Name a layer (${layerIds.join(', ')}) or a place.`);
        const shown = overlays.filter((o) => layers.includes(o.id)).map((o) => ({ id: o.id, name: o.name, about: clip(meta[o.id]?.about || '') }));
        return {
          content: { shown_layers: shown, ...(p ? { spot: spot(p) } : {}), map: mapUrl({ point: p, layers }) },
          actions: [...(p ? [focus(p)] : []), ...(layers.length ? [{ type: 'layers', ids: layers, asked: true }] : [])],
        };
      },
    },
  };

  return {
    names: Object.keys(TOOLS),
    /** Tool definitions in the shape OpenAI-compatible chat APIs take (Mistral, Ollama, LM Studio, llama.cpp, vLLM). */
    definitions: Object.entries(TOOLS).map(([name, t]) => ({ type: 'function', function: { name, description: t.description, parameters: t.parameters } })),
    /** Run a tool. Never throws: a failure comes back as { content: { error }, actions: [] } for the model to read. */
    async run(name, args = {}) {
      const tool = TOOLS[name];
      if (!tool) return { content: { error: `Unknown tool "${name}". Tools: ${Object.keys(TOOLS).join(', ')}.` }, actions: [] };
      try {
        return await tool.run(args && typeof args === 'object' ? args : {});
      } catch (e) {
        return { content: { error: clip(e?.message || String(e), 1200) }, actions: [] };
      }
    },
  };
}
