# Ask the map: a chat that answers from the map's data

Ask in your own words, about one address or the whole city:

- *What kind of soil is under Station Street 20?*
- *Can my street flood?*
- *Where are the nearest playgrounds to the station?*
- *Show me the road traffic noise across the city.*

A language model reads the question, looks things up with the map's own tools, and answers in a few
sentences with the publishers it used. The map follows: it drops a pin, opens the core sample and switches
the right layer on.

**CityCore ships no AI, no server and no key.** You bring the model, in one of two ways:

| | Mistral (your API key) | A model on your own computer |
|---|---|---|
| What you need | A [Mistral API key](https://console.mistral.ai/api-keys) | Ollama, LM Studio, llama.cpp, or any server with the OpenAI-compatible API |
| Works on | Any device, phones too | A laptop or desktop running the server |
| Your questions go to | Mistral AI, on your account (you see a notice first) | Only the program on your computer |
| Cost | Mistral's prices, on your account | Free |

There is also a third way for people who use an AI agent anyway: [the MCP server](#for-agents-mistral-vibe-and-other-mcp-clients).

## Using it

Press the round chat button on the map (bottom left on a computer, bottom right on a phone), or open the
map with `?ask`. The first time, it asks which model to use.

### With Mistral

1. Make a key at [console.mistral.ai](https://console.mistral.ai/api-keys).
2. Give your Mistral account API use: at [admin.mistral.ai](https://admin.mistral.ai/) open **Billing**, add
   credits, and turn on pay-as-you-go under **Subscription**. Mistral's Free mode
   [includes no API use](https://docs.mistral.ai/admin/billing-usage/usage-limits), so a key alone is not enough.
   A plan with a monthly API allowance works too.
3. In the chat's set-up, pick **Mistral** and paste the key. The list fills with every model your account
   offers that can use tools. Search it, or sort it by cost, speed or quality; `mistral-small-latest` is a good, cheap start. **Another model…** lets you type
   a name that is not listed.
4. Read the notice and accept it. Ask away.

When the chat says you've reached your plan's limits, see and raise them at
[admin.mistral.ai](https://admin.mistral.ai/plateforme/limits): the limits belong to your Mistral workspace, so the same key keeps working and nothing changes in the chat.
Use a key made in the Mistral console; a key from Vibe's own plan settings runs on the Vibe budget instead.

The key stays in your browser, for the open tab only, unless you tick *Remember the key on this device*.
It is only ever sent to Mistral, in the `Authorization` header. *Forget my key* removes it.

### With a model on your own computer

The page runs in your browser, so your browser talks straight to the server on your computer. You only
have to let this site in once.

**Ollama**

```sh
ollama pull qwen3            # or llama3.1, mistral-small3.2: any model that can use tools
```

Tell Ollama to accept requests from the map, then restart it ([Ollama's guide](https://docs.ollama.com/faq#how-can-i-allow-additional-web-origins-to-access-ollama)):

| System | How |
|---|---|
| macOS | `launchctl setenv OLLAMA_ORIGINS "https://citycore.dev"`, then quit and reopen Ollama |
| Linux (systemd) | `sudo systemctl edit ollama.service`, add `Environment="OLLAMA_ORIGINS=https://citycore.dev"` under `[Service]`, then `sudo systemctl restart ollama` |
| Windows | Add a user environment variable `OLLAMA_ORIGINS` = `https://citycore.dev`, then quit and reopen Ollama |

Use your own site's address instead of `https://citycore.dev` if you run a copy (the chat's set-up shows
the exact value). In the chat, pick **A model on this computer**, server **Ollama**, press **List models**
and choose one. Models that cannot use tools are marked; they will not work well.

**LM Studio**: load a model, start the server (Developer tab), and turn on CORS in its server settings.
Server **LM Studio** (`http://localhost:1234/v1`).

**llama.cpp**: `llama-server -m model.gguf --jinja` (tools need `--jinja`). Server **llama.cpp**
(`http://localhost:8080/v1`; change the port if you started it with another `--port`).

**Anything else** (vLLM, LocalAI, Jan, LiteLLM, ...): choose **Another address** and type its base URL,
ending in `/v1`. If it asks for a key, open *Does your server ask for a key?*.
When the address is not on your own computer, your questions go to whoever runs that server: the chat says so first.

Chrome, and other browsers in time, ask once whether the site may connect to devices on your own
computer or network. Allow it, or the chat cannot reach the server.

### If it does not answer

| The chat says | Do this |
|---|---|
| Could not reach `http://localhost:...` | Is the server running, and on that port? Is `OLLAMA_ORIGINS` (or the server's CORS setting) set to the map's address, and was the server restarted? Did you allow the browser's prompt? |
| Could not reach Mistral | Check your connection. If it keeps failing on every network, your browser is refusing the request: see [For keepers](#for-keepers). |
| You've reached your Mistral plan's limits | Wait a moment, or raise your limits at [admin.mistral.ai](https://admin.mistral.ai/plateforme/limits); the same key keeps working. Use a key made in the console, not a Vibe plan key. |
| Your Mistral account does not include API use yet (Mistral: "You need a subscription to access this API") | Add credits and turn on pay-as-you-go at [admin.mistral.ai](https://admin.mistral.ai/), under Billing. The same key then works. |
| It takes long | The seconds next to "Thinking…" count from your question. Each question takes two or more calls to the model, so try a smaller or faster one in the settings. |
| The key was refused | Check the key in the settings; make sure your Mistral plan is active. |
| The model could not be used | Pick another model with **List models**. |
| Answers are vague or wrong | Use a bigger model, or one marked as able to use tools. Small models (under about 7B) often fail to call tools. |

## What it can answer

The tools are the same for every city, built on [the library](API.md):

| Tool | What it does |
|---|---|
| `data_at` | What datasets say at one address or spot: soil, floods, zoning, noise, heritage, terrain, land cover, groundwater, weather, ... |
| `nearest_places` | The nearest everyday places of some kinds around an address; one or two kinds are also shown on the map. Read from the weekly OpenStreetMap copy (live near the city's edge); private places are left out, unnamed ones get the nearest street |
| `show_on_map` | Switches on map layers for the whole city (and/or puts a pin) |
| `list_datasets` | What the map knows, so the model can pick the right dataset |
| `find_address` | An address to coordinates (the other tools take an address directly) |

Every answer the model gets is short JSON made from the publishers' own answers, with the sources. The
model is told to answer only from that, never to guess, and to name the publisher; the chat lists the
sources under each answer. Still, a model can misread: check the sources before relying on an answer.

Questions about the whole city switch the layer on and explain it. A question about one spot shows its layer too, but an
answer that needed more than two layers (a report on everything) only moves the map to the spot. The next answer switches off the layers the
chat had put on; layers you ticked yourself stay. Numbers for the whole city ("what
share is flood-prone?") would need figures worked out ahead of time; they are not there yet.

## For agents: Mistral Vibe and other MCP clients

`cli/citycore-mcp.js` serves the same tools over the [Model Context Protocol](https://modelcontextprotocol.io)
(stdio, no dependencies). Each answer carries a `map` link that opens the CityCore map at the spot with
the layer on.

```sh
git clone https://github.com/kalfasyan/citycore
node citycore/cli/citycore-mcp.js --city <id>     # or CITYCORE_CITY=<id>; default: the site's default city
```

If `git clone` says *destination path 'citycore' already exists*, you already have a copy: skip the clone,
run `cd citycore && git pull`, and use that folder.

**Mistral Vibe**: add this to `~/.vibe/config.toml` (or `.vibe/config.toml` in a project), then `/mcp` in a
session lists the tools ([Vibe's MCP guide](https://docs.mistral.ai/vibe/code/cli/mcp-servers)):

```toml
[[mcp_servers]]
name = "citycore"
transport = "stdio"
command = "node"
args = ["/path/to/citycore/cli/citycore-mcp.js", "--city", "<id>"]
```

Other clients take the same command and arguments. After `npm install -g github:kalfasyan/citycore`
the command is simply `citycore-mcp`. Pass `--user-agent "my-app/1.0 (+contact)"` if you make many
requests (see "Being a good API citizen" in [API.md](API.md)).

## For keepers

**Switch it off**: `features: { chat: false }` in `js/site.js`. **Remove it**: the header of `js/chat.js`
lists every file and hook; `test/chat.test.js` fails if a mention is left behind.

**How it is built**

```
js/chat.js            the button; loads the rest on the first press
js/chat-panel.js      set-up form, privacy notice, conversation, map actions
css/chat.css          styles
lib/chat/tools.js     the tools and their short answers (shared with the MCP server)
lib/chat/prompt.js    the rules the model is given
lib/chat/providers.js Mistral and local servers: one OpenAI-compatible client
lib/chat/agent.js     the loop: model, tools, model, ... answer
lib/chat/models.js    the model list: cost, speed, quality, search and order
lib/chat/mistral-models.js  Mistral's prices and ratings (written by scripts/fetch-chat-models.mjs)
lib/chat/settings.js  what the browser remembers (never the questions)
lib/chat/render.js    the model's Markdown as safe HTML
lib/chat/index.js     the parts wired to the library and the chosen city
cli/citycore-mcp.js   the MCP server
```

- **Prices and ratings in the model list** are Mistral's own, from [its documentation](https://docs.mistral.ai/models),
  with the date they were read. Refresh them with `node scripts/fetch-chat-models.mjs`. The cost per 1,000 questions is an
  estimate for a usual question (`USUAL_QUESTION` in `lib/chat/models.js`). A model that is not in the file is listed without numbers.
- **Another local server**: add a preset to `PROVIDERS.local.presets` in `lib/chat/providers.js`, and its
  `chat.preset_<id>` and `chat.help_<id>` texts to every locale.
- **Another tool**: add it to `createTools()` in `lib/chat/tools.js` (description, JSON schema, `run`
  returning `{ content, actions }`), a `chat.tool_<name>` progress text, and a test. Both the chat and the
  MCP server get it.
- **Mistral refuses requests from browsers?** Browsers only allow a page to call an API that says so
  (CORS). If Mistral's API stops allowing it, set `PROVIDERS.mistral.baseUrl` to a small pass-through that
  forwards `POST /v1/chat/completions` and `GET /v1/models` to `https://api.mistral.ai`, with the
  visitor's `Authorization` header, adds `Access-Control-Allow-Origin` for your site only, and stores and
  logs nothing. That is a server you run and must describe in `privacy.html`; the default needs none.
- **Privacy**: the notice texts are `chat.consent_body` (Mistral) and `chat.consent_body_server` (a server elsewhere) in the locales and the "Ask the map" sections of
  `privacy.html`. If you change what is sent where, change both and bump `CONSENT_VERSION` in
  `lib/chat/settings.js` so everyone sees the notice again.
