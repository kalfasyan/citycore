// The conversation loop: ask the model, run the tools it asks for, give it their answers, repeat until
// it answers in words. Knows nothing of the page or of which provider runs the model.
//
//   const out = await runAgent({ client, tools, system, history, question, onStep });
//   out.text      the model's answer
//   out.actions   map actions gathered from the tools, in order ([{ type: 'focus', ... }, { type: 'layers', ... }])
//   out.sources   every source the tools used, once each
//   out.history   the conversation to pass next time (without the system prompt)

import { ChatError } from './providers.js';

export const MAX_STEPS = 6;
/** Longest tool answer passed back to the model, in characters: room for a report on some thirty datasets. */
export const MAX_TOOL_CHARS = 14000;
/** Said when it did not fit, so the model does not fill in what it never saw. */
const CUT = '… (cut here: the rest did not fit and is unknown to you. Ask again for fewer datasets or kinds at a time, and never guess what is missing.)';

/** Tool-call arguments arrive as a JSON string (OpenAI, Mistral) or an object (some local servers). */
export function parseArgs(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (!raw) return {};
  try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : {}; } catch { return null; }
}

/** Keep the last few turns only, starting at a visitor's question, so a long chat stays cheap and valid. */
export function trimHistory(history, maxTurns = 6) {
  const starts = history.map((m, i) => (m.role === 'user' ? i : -1)).filter((i) => i >= 0);
  return starts.length > maxTurns ? history.slice(starts[starts.length - maxTurns]) : history;
}

/**
 * @param client    from makeClient() (lib/chat/providers.js)
 * @param tools     from createTools() (lib/chat/tools.js)
 * @param system    the system prompt (lib/chat/prompt.js)
 * @param history   earlier messages of this chat, as returned by the last call
 * @param question  the visitor's new question
 * @param onStep    optional ({ type: 'tool', name, args } | { type: 'thinking' } | { type: 'text', text }) => void, for
 *                  "looking up soil…" and for showing the answer (text: all of it so far) as it is written
 * @param signal    an AbortSignal to stop
 */
export async function runAgent({ client, tools, system, history = [], question, onStep = () => {}, signal, maxSteps = MAX_STEPS }) {
  const convo = [...trimHistory(history), { role: 'user', content: String(question) }];
  const actions = [];
  const sources = new Map();

  for (let step = 0; step < maxSteps; step++) {
    if (signal?.aborted) throw new ChatError('aborted', 'Stopped.');
    onStep({ type: 'thinking' });
    const msg = await client.chat({ messages: [{ role: 'system', content: system }, ...convo], tools: tools.definitions, signal, onText: (text) => onStep({ type: 'text', text }) });
    // Some local servers send tool calls without ids; give each one, since the answers must point back to it.
    // Nine letters and digits, the shape Mistral asks for.
    const calls = (msg.tool_calls || []).filter((c) => c?.function?.name)
      .map((c, i) => (c.id ? c : { ...c, id: `call${step}${i}`.padEnd(9, '0'), type: c.type || 'function' }));
    // Keep exactly what the model said (with its tool calls), so the next request is valid.
    convo.push({ role: 'assistant', content: msg.parts || msg.content || '', ...(calls.length ? { tool_calls: calls } : {}) });
    if (!calls.length) {
      return { text: String(msg.content || '').trim(), actions, sources: [...sources.values()], history: convo };
    }
    for (const c of calls) {
      const name = c.function.name;
      const args = parseArgs(c.function.arguments);
      onStep({ type: 'tool', name, args: args || {} });
      const res = args === null
        ? { content: { error: 'The arguments were not valid JSON. Send them again as a JSON object.' }, actions: [] }
        : await tools.run(name, args);
      actions.push(...(res.actions || []));
      for (const s of res.content?.sources || []) sources.set(s.publisher || s.title, s);
      let text = JSON.stringify(res.content);
      if (text.length > MAX_TOOL_CHARS) text = text.slice(0, MAX_TOOL_CHARS) + CUT;
      convo.push({ role: 'tool', tool_call_id: c.id, name, content: text });
    }
  }
  throw new ChatError('bad_answer', `No answer after ${maxSteps} steps.`);
}
