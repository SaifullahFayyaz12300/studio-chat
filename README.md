# Studio Chat

Live repo: https://github.com/SaifullahFayyaz12300/studio-chat

Live demo (GitHub Pages, no key needed):
https://saifullahfayyaz12300.github.io/studio-chat/

A chat website where you bring your own API key and a crew of named AI
agents makes your film plan together — live, in front of you.

**Phase 2 (this version): the full crew.** Boss (Producer), Vision
(Director), Lens (Camera / DP), Cut (Editor), Memory (Continuity) and
Judge (QC). Give the studio a film idea and the crew works in order:
Boss writes the production plan and greenlights it, Vision locks the
shot list, Lens writes the camera + lighting spec for every locked
shot, Cut plans the edit (pacing, captions, sound, exports), Memory
locks continuity (identity, light, motion), and Judge stamps PASS or
FAIL with specific defects. Every agent produces a document the next
one gates — documents, not theatre.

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
- **Project memory never contains your key.** It holds only the last
  project's idea, chat and documents, in this browser; secret-looking
  fields are stripped by construction before anything is stored or
  restored.
- **Setup export never contains your key.** Exported JSON holds only
  provider, model, custom endpoint (credentials/query stripped),
  thinking levels and custom agents. Importing a setup never overwrites
  or clears the key saved in your browser, and secret-looking fields in
  an imported file are stripped and ignored.
- Never paste your key into chat, screenshots, or issues. Anyone with
  the key can spend your API credit.
- Cost shown in the app is a **rough estimate** from token counts, not
  your provider's bill. Check your provider dashboard for real usage.

## Features in Phase 2

- **Live studio window** — agents at their desks with live animation:
  thinking, typing, document handoffs, Judge's PASS/FAIL stamp.
- **Full builtin crew** — Boss → Vision → Lens → Cut → Memory →
  Judge, each with fixed rules and one gated document (production
  plan, shot list, camera + lighting spec, edit plan, continuity lock
  sheet, QC gate).
- **Live document window** — every document appears line by line as
  each agent writes it.
- **Activity feed** — who is doing what, in plain words.
- **Thinking level per agent** — Low / Medium / High, set per agent
  according to the API you bring.
- **Cost meter** — estimated tokens and cost per agent, live.
- **Infinite agents** — add unlimited custom agents (name, job, rules,
  thinking level). They join the sequence after Memory and before
  Judge, so everything still gets gated. No hard limit; more agents simply cost more API
  usage, shown on the meter.
- **Share / backup studio setup** — export provider, model, endpoint,
  thinking levels and custom agents as JSON, and import it back with
  validation (schema/version checked, custom agents capped and cleaned,
  secret-looking fields stripped). The API key is never exported and
  never touched by import.
- **Project memory across sessions** — your last project (film idea,
  chat, documents, and Judge's verdict when present) is saved
  automatically as each document finishes, in this browser only under a
  separate storage key from your settings, and restored on your next
  visit: idea, chat log and documents come back in place. Sizes are
  capped, restored text is escaped (never injected as HTML), and the
  **Clear project memory** button removes it. **Your API key is never
  stored in project memory.**
- **Copy documents / download the conversation + documents pack** as
  Markdown.
- **English only, universal** — any film, genre, model, user.

## The crew

| Agent | Job | Document they gate |
|---|---|---|
| Boss | Producer — budget, schedule, greenlight | Production Plan |
| Vision | Director — story, hook, shot list lock | Shot List |
| Lens | Camera / DP — angles, movement, lighting | Camera + Lighting Spec |
| Cut | Editor — pacing, captions, sound, exports | Edit Plan |
| Memory | Continuity — identity, light, motion locks | Continuity Lock Sheet |
| Judge | QC — pass/fail gate, no rubber stamps | QC Gate |

Production order: Boss → Vision → Lens → Cut → Memory → your custom
agents → Judge. Nobody adds or drops locked shots after Vision; Lens
specs them, Cut times them, Memory locks them, Judge gates the pack.

## Roadmap

- **Phase 2 (done):** full crew — Lens, Cut and Memory joined Boss,
  Vision and Judge; setup export/import; project memory across
  sessions (browser-local, no API key).
- **Next:** reward system (Judge awards stars), live preview
  storyboard, voice mode.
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
