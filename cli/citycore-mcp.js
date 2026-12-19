#!/usr/bin/env node
// CityCore as an MCP server: the same tools as the map's "Ask the map" chat (lib/chat/tools.js), for any
// agent that speaks the Model Context Protocol over stdio: Mistral Vibe, and other MCP clients.
// No dependencies; JSON-RPC 2.0, one message per line. Every answer carries a link that opens the map there.
//
//   node cli/citycore-mcp.js [--city <id>] [--user-agent "my-app/1.0 (+contact)"]
//
// Mistral Vibe (~/.vibe/config.toml or ./.vibe/config.toml):
//   [[mcp_servers]]
//   name = "citycore"
//   transport = "stdio"
//   command = "node"
//   args = ["/path/to/citycore/cli/citycore-mcp.js", "--city", "<id>"]
//
// Guide: docs/CHAT.md. Logs go to stderr; stdout carries only protocol messages.

import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline';

const { values: opts } = parseArgs({ options: { city: { type: 'string' }, 'user-agent': { type: 'string' }, help: { type: 'boolean', short: 'h' } }, strict: false });
if (opts.help) {
  process.stderr.write('Usage: citycore-mcp [--city <id>] [--user-agent TEXT]\nAn MCP server over stdio. See docs/CHAT.md.\n');
  process.exit(0);
}
// The city is picked when js/config.js loads, so set it before importing anything that reads it.
if (opts.city) process.env.CITYCORE_CITY = opts.city;

const { CITY } = await import('../js/config.js');
const { cityTools } = await import('../lib/chat/index.js');
const { setUserAgent, VERSION } = await import('../lib/index.js');
if (opts['user-agent']) setUserAgent(opts['user-agent']);

/** Protocol versions this server speaks; it answers with the client's when it knows it. */
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const tools = cityTools();
const INSTRUCTIONS = [
  `Open public data about any spot in ${CITY.name}${CITY.region ? ` (${CITY.region})` : ''}: soil, floods, zoning, noise, heritage, terrain, land cover, weather, and the nearest everyday places.`,
  'Answer only from what the tools return, and name the publisher of each fact (from "sources").',
  'found: false means nothing of that kind is mapped at the spot; it is an answer, not an error.',
  'Values often come in the publisher\'s own language: explain them, keeping the original in brackets.',
  'Each answer has a "map" link that opens the CityCore map at the spot with the layer on: offer it to the user.',
].join(' ');

function result(id, value) { return { jsonrpc: '2.0', id, result: value }; }
function failure(id, code, message) { return { jsonrpc: '2.0', id, error: { code, message } }; }

/** One request in, one response out (or null for a notification). */
async function handle(msg) {
  const { id, method, params = {} } = msg || {};
  const isRequest = id !== undefined && id !== null;
  if (!method) return isRequest ? failure(id, -32600, 'Invalid request') : null;
  if (method.startsWith('notifications/')) return null;
  switch (method) {
    case 'initialize':
      return result(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'citycore', title: `CityCore: ${CITY.name}`, version: VERSION },
        instructions: INSTRUCTIONS,
      });
    case 'ping':
      return result(id, {});
    case 'tools/list':
      return result(id, {
        tools: tools.definitions.map(({ function: f }) => ({
          name: f.name, description: f.description, inputSchema: f.parameters,
          annotations: { readOnlyHint: true, openWorldHint: true },
        })),
      });
    case 'tools/call': {
      if (!tools.names.includes(params.name)) return failure(id, -32602, `Unknown tool: ${params.name}`);
      const { content } = await tools.run(params.name, params.arguments || {});
      return result(id, { content: [{ type: 'text', text: JSON.stringify(content, null, 1) }], isError: Boolean(content?.error) });
    }
    default:
      return isRequest ? failure(id, -32601, `Method not found: ${method}`) : null;
  }
}

// Read requests line by line; answer each as soon as it is done (tools may take a few seconds).
const out = (m) => { if (m) process.stdout.write(`${JSON.stringify(m)}\n`); };
const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { out(failure(null, -32700, 'Parse error')); return; }
  try { out(await handle(msg)); } catch (e) {
    process.stderr.write(`citycore-mcp: ${e?.stack || e}\n`);
    if (msg?.id != null) out(failure(msg.id, -32603, e?.message || 'Internal error'));
  }
});
process.stderr.write(`citycore-mcp ${VERSION}: ${CITY.name}, ${tools.names.length} tools, waiting on stdin\n`);
