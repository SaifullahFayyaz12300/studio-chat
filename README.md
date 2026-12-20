# Studio Chat

Live repo: https://github.com/SaifullahFayyaz12300/studio-chat

A chat website where you bring your own API key and a crew of named AI
agents makes your film plan together — live, in front of you.

**Phase 1 (this version):** Boss (Producer), Vision (Director) and
Judge (QC). Give the studio a film idea: Boss writes the production
plan and greenlights it, Vision locks the shot list, Judge stamps
PASS or FAIL with specific defects. Every agent produces a document
the next one gates — documents, not theatre.

No API key? **Demo mode** runs the full crew with simulated responses,
zero network requests, so you can see the live animation and flow
immediately.

## Run it

No build step. Either open `index.html` in a browser, or serve the
folder:

```bash
cd studio-chat
python3 -m http.server 8000
# open http://localhost:8000
```

## Bring your own API

Pick your provider by its official name, paste your key, choose a model:

| Provider | Where to get a key | Default model |
|---|---|---|
| OpenAI API | platform.openai.com → API keys | `gpt-4o-mini` |
| Anthropic API | console.anthropic.com → API Keys | `claude-sonnet-4-5` |
| Google Gemini API | aistudio.google.com → Get API key | `gemini-2.5-flash` |
| xAI API | console.x.ai | `grok-4-fast` |
| DeepSeek API | platform.deepseek.com → API keys | `deepseek-chat` |
| OpenRouter | openrouter.ai → Keys | `openai/gpt-4o-mini` |
| Custom endpoint | any OpenAI-compatible `/v1` base URL | you set it |

Model names are editable — providers rename models often, so type the
exact model your account can use. Responses stream into the live
document window line by line where the provider supports streaming.

### Security: your key stays in your browser

- The key is stored **only in your browser's localStorage** on this device.
- It is sent **only to the provider you selected**, directly from your
  browser. There is no Studio Chat server to receive it.
- Use **Clear saved key** to remove it from the browser at any time.
- Never paste your key into chat, screenshots, or issues. Anyone with
  the key can spend your API credit.
- Cost shown in the app is a **rough estimate** from token counts, not
  your provider's bill. Check your provider dashboard for real usage.

## Features in Phase 1

- **Live studio window** — agents at their desks with live animation:
  thinking, typing, document handoffs, Judge's PASS/FAIL stamp.
- **Live document window** — plan, shot list and QC gate appear line
  by line as each agent writes.
- **Activity feed** — who is doing what, in plain words.
- **Thinking level per agent** — Low / Medium / High, set per agent
  according to the API you bring.
- **Cost meter** — estimated tokens and cost per agent, live.
- **Infinite agents** — add unlimited custom agents (name, job, rules,
  thinking level). They join the sequence before Judge, so everything
  still gets gated. No hard limit; more agents simply cost more API
  usage, shown on the meter.
- **Copy / download** the full production pack as Markdown.
- **English only, universal** — any film, genre, model, user.

## The crew (full studio)

Boss (Producer) · Vision (Director) · Lens (Camera) · Cut (Editor) ·
Memory (Continuity) · Judge (QC). Phase 1 ships Boss, Vision and
Judge; the rest join in later phases, and custom agents already work.

## Roadmap

- **Phase 2:** full crew (Lens, Cut, Memory), agent memory across
  sessions, reward system (Judge awards stars), live preview
  storyboard, export pack, share studio crew setups, voice mode.
- **Phase 3:** MCP option — agents connect to MCP servers (files,
  GitHub, search, media tools) with per-agent permissions, shown live.
- **Our own MCP server:** a filmmaking MCP exposing the
  [filmmaking-skills](https://github.com/SaifullahFayyaz12300/filmmaking-skills)
  methods (credit-saver check, style presets, continuity lock, QC
  gate, shot-list builder) to any MCP client such as Claude or Cursor,
  installable via
  [skillpack](https://github.com/SaifullahFayyaz12300/skillpack).
- Proof sample videos made through the studio, published in this repo.

Built one phase at a time, no rush, rechecked before publishing.
Companion repos: filmmaking-skills (the brain) and skillpack (the
delivery tool); every improvement cycle improves all three together.

## License

MIT
