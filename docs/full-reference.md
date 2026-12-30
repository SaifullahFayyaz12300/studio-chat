# Studio Chat

![Studio crew making a film — proof](assets/proof.gif)

*Proof: the crew at work, rendered by reelcrew. [Try the live demo](https://saifullahfayyaz12300.github.io/studio-chat/) — no key needed.*

Live repo: https://github.com/SaifullahFayyaz12300/studio-chat

Live demo (GitHub Pages, no key needed):
https://saifullahfayyaz12300.github.io/studio-chat/

A chat website where you bring your own API key and a crew of named AI
agents makes your film plan together — live, in front of you.

Boss, Vision, Lens, Cut, Memory and Judge plan your film in order, each checking the last.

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
  project's idea, chat, documents and custom agents, in this browser;
  secret-looking fields are stripped by construction before anything is
  stored or restored.
- **Setup export never contains your key.** Exported JSON holds only
  provider, model, custom endpoint (credentials/query stripped),
  thinking levels and custom agents (name, role, system prompt, text
  label, colour, thinking level, run inclusion). Importing a setup never overwrites
  or clears the key saved in your browser, and secret-looking fields in
  an imported file are stripped and ignored.
- Never paste your key into chat, screenshots, or issues. Anyone with
  the key can spend your API credit.
- Cost shown in the app is a **rough estimate** (characters ÷ 4 token
  heuristic), not your provider's bill. Check your provider dashboard
  for real usage.
- **Usage prices never contain your key.** The optional input/output
  prices are stored only in this browser under a separate storage key
  from your settings, and are never included in setup exports or
  project memory.
- **Reward stars never contain your key.** Stars are project memory
  stored only in this browser under their own storage key. They are
  included in the downloaded Markdown pack, and deliberately never
  included in the shareable setup export.
- **Production pack downloads never contain your key.** The pack builder
  picks only known display fields (custom title, private note, status, priority,
  deadline, idea, date, mode, provider label, model name, verdict, tags, conversation,
  documents, usage estimate, stars) — titles, notes and tags are
  cleaned on the way in,
  secret-looking ones dropped/redacted, only fixed allowlisted
  statuses and priorities kept, and a deadline kept only when it is
  a real calendar date in YYYY-MM-DD form;
  key/secret/token fields and the custom endpoint are ignored by
  construction, so they cannot reach the downloaded Markdown file.
- **Production history never contains your key.** Past productions
  (idea, date, Demo/Live mode with provider name and, for Live runs,
  the model name and that production's estimated token usage,
  conversation, documents, custom agents, the pinned/favourite flag,
  any custom title you set, any private note you write, any workflow
  status you set, any priority you set, any deadline you set and any tags you add) are stored
  only in this browser under their own storage key, capped at 12 with
  pinned entries kept ahead of unpinned ones; secret-looking fields
  are stripped by construction before anything is stored or restored.
  History — pins, custom titles, private notes, statuses, priorities, deadlines and tags
  included — is
  deliberately never included in the shareable setup export, and importing a setup never touches it.
- **Production history backup never contains your key.** The separate
  history backup JSON (export/import in the Production history panel,
  for moving past productions between browsers) holds only cleaned
  history entries — custom title, private note, status, priority, deadline, idea, date,
  mode/provider name, conversation, documents, custom agents, verdict,
  stars, pins and tags (cleaned: trimmed, capped, secret-looking
  titles/notes/tags dropped or redacted whole, before any cap could
  leak a key prefix, statuses and priorities kept only when they
  match the fixed allowlists, and deadlines kept only as real
  YYYY-MM-DD calendar dates);
  entries are built
  by picking known fields only, so key/secret/token fields anywhere in
  the input are stripped by construction, and secret-looking fields in
  an imported backup are reported, stripped and ignored. Importing a
  backup never overwrites or clears the key saved in your browser and
  never touches settings, project memory or the documents on screen.

- **Production comparison never contains your key.** Comparing two
  past productions reads only cleaned history entries (known fields
  only; secret-looking provider/model/tag values dropped whole,
  secret-looking tokens in title/note/idea display text redacted) and builds its
  summary field by field (status and priority only from the fixed allowlists,
  deadline only as a real YYYY-MM-DD date), so
  key/secret/token fields anywhere in the input cannot surface. The compare selection is never stored or
  exported.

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
- **Usage / cost meter** — estimated input and output tokens per agent
  and in total for the session (since the last reset), live as each
  agent works. Tokens are a rough characters ÷ 4 estimate per agent
  message, clearly labelled as an estimate. Enter your own price per
  1M input and output tokens (optional; blank uses a rough blended
  provider estimate, and 0 is respected for free/local models) to see
  the estimated cost, and use **Reset meter** to start counting from
  zero. Demo mode shows the same estimates while staying free and
  making zero network requests.
- **Custom agents (infinite crew)** — add, edit and remove unlimited
  custom agents: name, role, system prompt, a short emoji-free text
  label badge with your chosen colour, thinking level, and whether the
  agent is included in the run. Enabled custom agents join the sequence
  after Memory and before Judge (Move up/down sets their order; pause
  one to keep it in the crew but out of a run), so everything still
  gets gated. Editing keeps the agent's place in the order. They are
  stored only in this browser, travel in the setup export/import
  (secret fields stripped) and in project memory (restore brings back
  any missing from settings without overwriting later edits), and in
  Demo mode each produces a sample document built from its role and
  system prompt with zero network requests — try **Add sample agent
  (Sound)**. No hard limit; more agents simply cost more API usage,
  shown on the meter.
- **Share / backup studio setup** — export provider, model, endpoint,
  thinking levels and custom agents as JSON, and import it back with
  validation (schema/version checked, custom agents capped and cleaned,
  secret-looking fields stripped). The API key is never exported and
  never touched by import.
- **Project memory across sessions** — your last project (film idea,
  chat, documents, custom agents, and Judge's verdict when present) is saved
  automatically as each document finishes, in this browser only under a
  separate storage key from your settings, and restored on your next
  visit: idea, chat log and documents come back in place. Sizes are
  capped, restored text is escaped (never injected as HTML), and the
  **Clear project memory** button removes it. **Your API key is never
  stored in project memory.**
- **Judge reward stars** — after Judge's QC document lands, award
  1-5 stars under each agent's document. Per-agent totals and averages
  show on the crew cards and in the stars panel, across productions;
  re-rating the same document replaces its stars instead of
  double-counting, and **Clear all stars** wipes the ledger. Stars are
  project memory: stored only in this browser (the current project's
  ratings also ride in project memory, so they restore next visit),
  included in the Markdown pack, and never included in the setup
  export. Awarding stars is local-only, so demo mode still makes zero
  network requests.
- **Production history** — every production, finished or stopped, is
  saved automatically as its documents land (one entry per production,
  updated in place, never duplicated): film idea, date, mode (Demo, or
  Live with the provider name), conversation, documents/pack summary
  (document titles, agents, Judge verdict, stars awarded) and custom
  agents. The list is pinned first, then newest, and capped at 12 past
  productions — sizes are capped per entry. **Pin / Unpin** marks a
  favourite: pinned productions sort to the top (newest pinned first)
  and are kept ahead of unpinned ones when the cap trims, so the oldest
  unpinned fall off first and a pinned favourite is not silently
  evicted while any unpinned entry remains; only if pinned entries
  alone fill all 12 slots does the oldest pinned fall off (unpin or
  delete one to make room for new productions). The pinned flag is
  stored in the same browser-local history store, cleaned to a strict
  boolean, and is never in the setup export. **Restore**
  puts a past production back on screen (idea, chat and documents,
  missing custom agents brought back, Judge stamp shown) and makes it
  the project restored next visit, without changing your settings or
  saved key and without reordering history; **Delete** removes one
  entry and **Clear all history** removes them all, leaving the
  documents on screen, project memory, stars and your key untouched.
  Pin/restore/delete/clear are paused while a production is running;
  **Download pack (.md)** is read-only, so it works any time and
  changes neither history nor the documents on screen.
  **Reuse as new draft** starts again from a past production without
  restoring it: its film idea is loaded into the composer as a fresh
  draft to edit and run, plus its provider and model when that
  production recorded them (history stores no format choice or custom
  endpoint, so neither is invented or restored; the provider must match
  a known provider by its stored name, a recorded model is only applied
  with that provider, and when the original recorded no model that
  provider's default model is used and said so; Demo productions and
  unknown providers change only the idea). The original production is
  clearly not modified or deleted, the documents on screen, project
  memory, stars, your saved API key and any custom endpoint are
  untouched, and no API key is ever restored — the draft is built from
  the cleaned history entry only, secret-looking provider/model values
  are dropped whole and secret-looking tokens in the idea are redacted.
  Reusing asks before replacing a different idea already in the
  composer, is paused while a production runs, and is local-only, so
  Demo mode still makes zero network requests.
  **Rename** a past production with the custom-title box on its
  entry: type a title and **Save title** (or press Enter), and the
  title heads the entry in the list — with the film idea shown under
  it, unchanged — and in search results, Compare and Markdown exports
  (bulk index, each pack's Title line, and the pack filename slug).
  Titles are cleaned on save (whitespace collapsed, max 80
  characters, secret-looking text dropped/redacted whole before the
  cap — a wholly secret-looking title is rejected and the entry left
  unchanged; never paste a key as a title), stored only in this
  browser with the history entry, and they travel in the history
  backup (a merge never strips a title: a newer copy's title wins, an
  untitled copy adopts the other copy's) and in that production's
  pack download — never in the setup export. **Clear title** (or
  saving a blank box) removes the custom title and restores the film
  idea as the heading. Renaming changes nothing else — idea,
  documents, pin, tags, dates and order are untouched, re-running or
  re-rating never wipes a title, it is paused while a production
  runs, and it is local-only, so Demo mode still makes zero network
  requests.
  **Private note** on a past production: type your own note in the
  note box on its entry (a few lines, max 500 characters) and
  **Save note** (or Ctrl+Enter); **Clear note** (or saving a blank
  box) removes it. The note shows on the entry in the list, is found
  by search, and shows in Compare and Markdown exports (a note
  excerpt in the bulk index, a Private note section in each pack).
  Notes are cleaned on save exactly like custom titles (line breaks
  kept, spacing collapsed, max 500 characters, secret-looking text
  dropped/redacted whole before the cap — a wholly secret-looking
  note is rejected and the entry left unchanged; never paste a key
  in a note), stored only in this browser with the history entry,
  and they travel in the history backup (a merge never strips a
  note: a newer copy's note wins, a noteless copy adopts the other
  copy's) and in that production's pack download — never in the
  setup export, and never sent to a provider. Editing a note
  changes nothing else — idea, title, documents, pin, tags, dates
  and order are untouched, re-running or re-rating never wipes a
  note, it is paused while a production runs, and it is local-only,
  so Demo mode still makes zero network requests.
  **Status** tracks where a production sits in your workflow: pick
  **Idea**, **In progress**, **Ready to shoot**, **Shooting**,
  **Editing**, **Done** or **Shelved** in the Status dropdown on its
  entry (**No status** clears it). The status shows as a badge on the
  entry, is found by search (search the status name), limits the list
  via the **Status** filter (one status, or **No status set** —
  combining with search, mode, Pinned only and tag), is totalled in
  the History summary, and shows in Compare and Markdown exports
  (bulk index and each pack's Status line). Only those fixed statuses
  are ever stored: the value is cleaned everywhere it is read against
  an allowlist (a few plain aliases like "ready to shoot", "wip" and
  "finished" are accepted; unknown words, non-string values and
  secret-looking text — never paste a key as a status — clean to no
  status set). Statuses are stored only in this browser with the
  history entry, travel in the history backup (a merge never strips
  a status: a newer copy's status wins, an unset copy adopts the
  other copy's) and in that production's pack download — never in
  the setup export, and never sent to a provider. Changing a status
  changes nothing else — idea, title, note, documents, pin, tags,
  dates and order are untouched, re-running or re-rating never wipes
  a status, it is paused while a production runs, and it is
  local-only, so Demo mode still makes zero network requests.
  **Priority** marks how much a production matters right now: pick
  **Low**, **Normal**, **High** or **Urgent** in the Priority
  dropdown on its entry (**No priority** clears it). The priority
  shows as a badge on the entry, is found by search (search the
  priority name), limits the list via the **Priority** filter (one
  priority, or **No priority set** — combining with search, mode,
  Pinned only, tag and status), is totalled in the History summary,
  and shows in Compare and Markdown exports (bulk index and each
  pack's Priority line). Only those fixed priorities are ever
  stored: the value is cleaned everywhere it is read against an
  allowlist (a few plain aliases like "medium", "important" and
  "critical" are accepted; unknown words, non-string values and
  secret-looking text — never paste a key as a priority — clean to
  no priority set). Priorities are stored only in this browser with
  the history entry, travel in the history backup (a merge never
  strips a priority: a newer copy's priority wins, an unset copy
  adopts the other copy's) and in that production's pack download —
  never in the setup export, and never sent to a provider. Changing
  a priority changes nothing else — idea, title, note, status,
  documents, pin, tags, dates and order are untouched, re-running
  or re-rating never wipes a priority, it is paused while a
  production runs, and it is local-only, so Demo mode still makes
  zero network requests.
  **Deadline** sets when a production is due: pick a date in the
  Deadline date input on its entry (**Clear**, or an empty date,
  removes it). The entry shows a badge — **Overdue**, **Due today**,
  or **Due** with the date, worked out against your local calendar
  day — it is found by search (search the date, or "overdue"), limits
  the list via the **Deadline** filter (**Overdue**, **Due today**,
  **Upcoming**, or **No deadline** — combining with search, mode,
  Pinned only, tag, status and priority, and **Clear search** resets
  it), is totalled in the History summary, and shows in Compare and
  Markdown exports (bulk index and each pack's Deadline line). Only
  a real calendar date in exact YYYY-MM-DD form is ever stored: the
  value is cleaned everywhere it is read, so other formats,
  datetimes, impossible dates, non-string values and secret-looking
  text — never paste a key as a deadline — clean to no deadline.
  Deadlines are stored only in this browser with the history entry,
  travel in the history backup (a merge never strips a deadline: a
  newer copy's deadline wins, an unset copy adopts the other
  copy's) and in that production's pack download — never in the
  setup export, and never sent to a provider. Changing a deadline
  changes nothing else — idea, title, note, status, priority,
  documents, pin, tags, dates and order are untouched, re-running
  or re-rating never wipes a deadline, it is paused while a
  production runs, and it is local-only, so Demo mode still makes
  zero network requests.
  **Progress** shows how far a production has got: type a whole
  percent from 0 to 100 in the Progress % input on its entry
  (**Clear**, or an empty input, removes it; 0 means not started and
  is kept as a real value, different from no progress set). The
  entry shows a badge — **Progress: 0% (not started)**, the percent,
  or **Progress: 100% (complete)** — it is found by search (search
  the percent, or "progress"), limits the list via the **Progress**
  filter (**Not started**, **In progress**, **Complete**, or **No
  progress set** — combining with search, mode, Pinned only, tag,
  status, priority and deadline, and **Clear search** resets it),
  is totalled in the History summary (with the average percent),
  and shows in Compare and Markdown exports (bulk index and each
  pack's Progress line). Only a whole percent from 0 to 100 is ever
  stored: the value is cleaned everywhere it is read, so decimals,
  negatives, over-100 values, non-number values and secret-looking
  text — never paste a key as progress — clean to no progress set.
  Progress is stored only in this browser with the history entry,
  travels in the history backup (a merge never strips progress: a
  newer copy's progress wins, an unset copy adopts the other
  copy's, and 0 counts as set) and in that production's pack
  download — never in the setup export, and never sent to a
  provider. Changing progress changes nothing else — idea, title,
  note, status, priority, deadline, documents, pin, tags, dates and
  order are untouched, re-running or re-rating never wipes
  progress, it is paused while a production runs, and it is
  local-only, so Demo mode still makes zero network requests.
  **Assignee** says who is responsible for a production: type a
  name or role (for example "Ali — editor") in the Assignee box on
  its entry and **Save assignee** (or Enter); **Clear**, or saving a
  blank box, removes it. The entry shows an **Assignee: name**
  badge, it is found by search (search the name, or "assignee"),
  limits the list via the **Assignee** filter (every assignee in
  use, or **No assignee set** — combining with search, mode, Pinned
  only, tag, status, priority, deadline and progress, and **Clear
  search** resets it), is totalled in the History summary (each
  assignee, plus how many have no assignee set), and shows in
  Compare and Markdown exports (bulk index and each pack's Assignee
  line). Assignees are cleaned everywhere they are read: whitespace
  is collapsed, the name is capped at 60 characters, and
  non-string values and secret-looking text — never paste a key as
  an assignee — clean to no assignee set. Assignees are stored only
  in this browser with the history entry, travel in the history
  backup (a merge never strips an assignee: a newer copy's assignee
  wins, an unset copy adopts the other copy's) and in that
  production's pack download — never in the setup export, and never
  sent to a provider. Changing an assignee changes nothing else —
  idea, title, note, status, priority, deadline, progress,
  documents, pin, tags, dates and order are untouched, re-running
  or re-rating never wipes an assignee, it is paused while a
  production runs, and it is local-only, so Demo mode still makes
  zero network requests.
  **Budget** says how much money a production is budgeted at: type
  an amount and a three-letter currency code (for example 50000 and
  PKR) in the Budget boxes on its entry and **Save budget** (or
  Enter); **Clear**, or saving both boxes blank, removes it, and a
  zero amount is kept as a real zero budget, different from no
  budget set. The entry shows a **Budget: PKR 50,000.00** badge, it
  is found by search (search the amount, the currency, or
  "budget"), limits the list via the **Budget** filter (**Budget
  set**, **No budget set**, or one currency in use — combining with
  search, mode, Pinned only, tag, status, priority, deadline,
  progress and assignee, and **Clear search** resets it), is
  totalled in the History summary (totals per currency only —
  amounts in different currencies are never added together or
  converted — plus how many have no budget set), and shows in
  Compare and Markdown exports (bulk index and each pack's Budget
  line). Only a finite non-negative amount up to 1,000,000,000,000
  (rounded to cents) with an allowlisted three-letter currency code
  is ever stored: the value is cleaned everywhere it is read, so
  negatives, over-cap or non-numeric amounts, missing or
  non-allowlisted currencies, non-object values and secret-looking
  text — never paste a key as a budget — clean to no budget set.
  Budgets are stored only in this browser with the history entry,
  travel in the history backup (a merge never strips a budget: a
  newer copy's budget wins, an unset copy adopts the other copy's,
  and a zero amount counts as set) and in that production's pack
  download — never in the setup export, and never sent to a
  provider. Changing a budget changes nothing else — idea, title,
  note, status, priority, deadline, progress, assignee, location,
  documents, pin, tags, dates and order are untouched, re-running
  or re-rating never wipes a budget, it is paused while a production runs, and
  it is local-only, so Demo mode still makes zero network requests.
  **Location** says where a production is set or shot: type a
  place name (for example "Lake Lucerne, Switzerland") in the
  Location box on its entry and **Save location** (or Enter);
  **Clear**, or saving a blank box, removes it. The entry shows a
  **Location: place** badge, it is found by search (search the place
  name, or "location"), limits the list via the **Location** filter
  (every location in use, or **No location set** — combining with
  search, mode, Pinned only, tag, status, priority, deadline,
  progress, assignee and budget, and **Clear search** resets it), is
  totalled in the History summary (each location, plus how many have
  no location set), and shows in Compare and Markdown exports (bulk
  index and each pack's Location line). Locations are cleaned
  everywhere they are read: whitespace is collapsed, the place name
  is capped at 80 characters, and non-string values and
  secret-looking text — never paste a key as a location — clean to
  no location set. Locations are stored only in this browser with
  the history entry, travel in the history backup (a merge never
  strips a location: a newer copy's location wins, an unset copy
  adopts the other copy's) and in that production's pack download —
  never in the setup export, and never sent to a provider. Changing
  a location changes nothing else — idea, title, note, status,
  priority, deadline, progress, assignee, budget, documents, pin,
  tags, dates and order are untouched, re-running or re-rating never
  wipes a location, it is paused while a production runs, and it is
  local-only, so Demo mode still makes zero network requests.
  **Client** says who a production is for: type a client name
  (for example "City Bakery") in the Client box on its entry and
  **Save client** (or Enter); **Clear**, or saving a blank box,
  removes it. The entry shows a **Client: name** badge, it is found
  by search (search the client name, or "client"), limits the list
  via the **Client** filter (every client in use, or **No client
  set** — combining with search, mode, Pinned only, tag, status,
  priority, deadline, progress, assignee, budget and location, and
  **Clear search** resets it), is totalled in the History summary
  (each client, plus how many have no client set), and shows in
  Compare and Markdown exports (bulk index and each pack's Client
  line). Clients are cleaned everywhere they are read: whitespace
  is collapsed, the name is capped at 80 characters, and non-string
  values and secret-looking text — never paste a key as a client —
  clean to no client set. Clients are stored only in this browser
  with the history entry, travel in the history backup (a merge
  never strips a client: a newer copy's client wins, an unset copy
  adopts the other copy's) and in that production's pack download —
  never in the setup export, and never sent to a provider. Changing
  a client changes nothing else — idea, title, note, status,
  priority, deadline, progress, assignee, budget, location,
  documents, pin, tags, dates and order are untouched, re-running
  or re-rating never wipes a client, it is paused while a
  production runs, and it is local-only, so Demo mode still makes
  zero network requests.
  **Tags** group productions your way: each entry has a tag box —
  type short labels comma-separated and **Save tags** to add or edit
  them, × on a tag chip removes one tag, and clicking a chip filters
  by it. Tags are cleaned on save (trimmed, de-duplicated
  case-insensitively, max 8 per production, max 24 characters each,
  secret-looking tags dropped whole — never paste a key as a tag),
  shown as chips on the entry, stored only in this browser with the
  history entry, and they travel in the history backup and in that
  production's pack download — never in the setup export. Re-running
  or re-rating a production never wipes its tags. Tagging is paused
  while a production is running and is local-only.
  **Search / filter history** finds a past production fast: type words
  (every word must match — searched across the custom title, film
  idea, private
  note, status, priority, deadline, progress, assignee, budget, location, client, agents, document titles and text, conversation, custom
  agents, Judge verdict
  PASS/FAIL, provider name, tags and date) and/or limit the list to
  Demo only or Live only, **Pinned only**, one **Tag** from the
  dropdown of tags in use, one **Status** (or **No status set**)
  and/or one **Priority** (or **No priority set**) and/or one
  **Deadline** (**Overdue**, **Due today**, **Upcoming** or **No
  deadline**), one **Progress** (**Not started**, **In progress**,
  **Complete** or **No progress set**), one **Assignee**
  (every assignee in use, or **No assignee set**) and/or one
  **Budget** (**Budget set**, **No budget set**, or one currency
  in use) and/or one **Location** (every location in use, or **No
  location set**) (search, mode, pinned-only, tag, status, priority,
  deadline, progress, assignee, budget, location and client combine — all
  must pass),
  with a live "showing X of Y" count and a **Clear search** button
  that also clears the pinned-only tick, the tag filter, the status
  filter, the priority filter, the deadline filter, the progress
  filter, the assignee filter, the budget filter and the location
  filter.
  Filtering is view-only — it never deletes or changes stored
  history, project memory, settings or your key, the search text itself
  is never saved anywhere, and it works in Demo mode with zero network
  requests. Pinning/unpinning is likewise local-only.
  **Sort history** reorders what is shown: **Pinned first** (the stored
  order, the default), **Newest first**, **Oldest first**, **Judge
  verdict** (PASS, then FAIL, then not recorded), **Most documents** or
  **Longest idea**, **Deadline soonest** (no deadline last),
  **Highest progress** (unset last; 0% ranks above unset) or
  **Highest priority** (urgent first, unset last), **Assignee A–Z**,
  **Client A–Z** or **Location A–Z** (unset last in each, cleaned
  fields only), **Lowest budget** or **Highest budget** (no budget
  last, a zero budget ranks above unset; amounts are compared only
  within the same currency — currencies group A–Z and are never
  converted, exactly like the per-currency summary totals),
  **Status (workflow order)** (idea → in progress → ready to shoot →
  shooting → editing → done → shelved, no status last, cleaned status
  only), **Most tags** (cleaned-tag count, highest first, entries
  with no tags last), **Most characters** or **Fewest characters**
  (total characters across the cleaned documents only — exactly the
  character count Compare shows; chat/conversation, idea, titles and
  agent names are not counted, and secret-looking extra fields are
  dropped by cleaning as everywhere else. Every production has a real
  count, so zero-character productions rank last for Most and first
  for Fewest, plain numeric order both ways), **Most words** or
  **Fewest words** (total words across the cleaned documents only, a
  word being one whitespace-separated token in the cleaned document
  text — runs of whitespace are one separator, and punctuation
  attached to a token, or standing alone as its own token, counts as
  that one word; chat/conversation, idea, titles and agent names are
  not counted, and secret-looking extra fields are dropped by
  cleaning as everywhere else. Every production has a real count, so
  zero-word productions rank last for Most and first for Fewest,
  plain numeric order both ways), **Most sentences** or
  **Fewest sentences** (total sentences across the cleaned documents
  only, a sentence being a segment of the cleaned document text that
  contains a letter or digit and ends with a terminator run — one or
  more of `.` `!` `?` `…`, so `...`, `!!` and `?!` each end one
  sentence, never several — optionally followed by closing quotes or
  brackets, where the run is followed by whitespace or the end of
  the text. A final fragment with a letter or digit but no
  terminator still counts as one sentence; empty or
  punctuation-only text counts zero. A decimal point between digits
  (`3.14`) is never a terminator, and neither is a terminator run
  glued to the next word (`hello.world` is one fragment);
  abbreviations are not special-cased beyond that, so `e.g. this` is
  two segments, and semicolons, colons and commas do not end
  sentences. Chat/conversation, idea, titles and agent names are not
  counted, and secret-looking extra fields are dropped by cleaning
  as everywhere else. Every production has a real count, so
  zero-sentence productions rank last for Most and first for
  Fewest, plain numeric order both ways), **Most paragraphs** or
  **Fewest paragraphs** (total paragraphs across the cleaned
  documents only, a paragraph being a block of the cleaned document
  text separated from the next block by one or more blank lines — a
  line holding only spaces or tabs counts as blank, CRLF line
  endings work the same, and a single newline never starts a new
  paragraph. A block counts only when it contains a letter or
  digit, so empty, whitespace-only or punctuation-only blocks (a
  lone `***` divider, say) count zero, and each document is counted
  on its own so paragraphs never merge across documents.
  Chat/conversation, idea, titles and agent names are not counted,
  and secret-looking extra fields are dropped by cleaning as
  everywhere else. Every production has a real count, so
  zero-paragraph productions rank last for Most and first for
  Fewest, plain numeric order both ways), **Most lines** or
  **Fewest lines** (total lines across the cleaned documents only,
  a line being one row of the cleaned document text: CRLF and lone
  CR line endings are normalized to LF, then the text is split on
  LF, so a trailing newline never adds an extra empty line.
  Consistent with the paragraph definition, a line counts only
  when it contains a letter or digit, so empty, whitespace-only or
  punctuation-only lines (a lone `***` divider, say) count zero,
  an empty document counts zero, and each document is counted on
  its own so lines never merge across documents.
  Chat/conversation, idea, titles and agent names are not counted,
  and secret-looking extra fields are dropped by cleaning as
  everywhere else. Every production has a real count, so zero-line
  productions rank last for Most and first for Fewest, plain
  numeric order both ways), **Most headings** or
  **Fewest headings** (total headings across the cleaned documents
  only, a heading being a line of the cleaned document text whose
  trimmed text starts with one to six `#` characters followed by
  whitespace, with a letter or digit somewhere after the hashes:
  seven or more hashes, `#nospace` (no whitespace after the
  hashes) and a lone `#` or hashes with only punctuation after
  them never count. Line endings are normalized as for lines, and
  each document is counted on its own so headings never merge
  across documents. Chat/conversation, idea, titles and agent
  names are not counted, and secret-looking extra fields are
  dropped by cleaning as everywhere else. Every production has a
  real count, so zero-heading productions rank last for Most and
  first for Fewest, plain numeric order both ways), **Most list
  items** or **Fewest list items** (total list items across the
  cleaned documents only, a list item being a line of the cleaned
  document text whose trimmed text starts with a bullet marker
  (`-`, `*` or `+`) or a numbered marker (digits then `.` or `)`,
  like `1.` or `2)`), followed by whitespace, with a letter or
  digit somewhere after the marker: a checkbox item (`- [ ] text`)
  is one item, counted once, while horizontal rules (`---`,
  `***`, `- - -`), emphasis-only lines (`**bold**`, `*italic*`),
  a lone marker (`-`, `*`, `+`, `1.`) and markers with only
  punctuation after them never count. Line endings are normalized
  as for lines, and each document is counted on its own so list
  items never merge across documents. Chat/conversation, idea,
  titles and agent names are not counted, and secret-looking extra
  fields are dropped by cleaning as everywhere else. Every
  production has a real count, so zero-list-item productions rank
  last for Most and first for Fewest, plain numeric order both
  ways).
  Sorting combines with search, Demo/Live,
  Pinned-only, tag, status, priority, deadline, progress, assignee,
  budget, location and client (filters pick the set, sort orders it).
  Newest/Oldest are pure date order — a pinned favourite keeps its
  PINNED badge but not the top slot, so use Pinned first or Pinned only
  to keep favourites on top — while verdict/documents/idea/deadline/progress/priority/assignee/client/location/budget/status/tags/characters/words/sentences/paragraphs/lines/headings/list-items sorts keep
  pinned productions ahead inside each group, then newest. Sorting is
  view-only: the sort choice lives only in the dropdown and is never
  stored in history, the history backup or the setup export (never a
  key), the stored pinned-first order and the max-12 cap are unchanged,
  entries are cleaned before sorting so secret-looking fields cannot
  surface, and **Clear search** also resets the sort to Pinned first.
  **History summary** totals the productions currently shown — total,
  Demo vs Live, pinned, tagged (with distinct-tag count), with a private note, workflow
  statuses (in workflow order, plus how many have no status set),
  priorities (low to urgent, plus how many have no priority set),
  deadlines (overdue, due today, upcoming, and how many have no deadline),
  progress (not started, in progress, complete, no progress set,
  plus the average percent), assignees (each assignee in use, plus
  how many have no assignee set), budgets (totals per currency,
  plus how many have no budget set), locations (each location in
  use, plus how many have no location set), Judge
  PASS/FAIL/not-recorded with pass rate, provider and model
  breakdowns, top tags, document count, estimated tokens total (only
  from productions that recorded usage; older ones count as not
  recorded, never invented) and date range — and while a search/filter
  is active it also gives the all-history totals separately, so
  shown vs all is never confused. Live productions now record their
  model name and per-production estimated usage (session-meter delta
  for that run, chars ÷ 4) so the summary and history packs can show
  them; Demo productions record neither. Stats are computed locally
  from cleaned history only (secret-looking provider/model/tag values
  are dropped whole), are never stored or exported, and the setup
  export still excludes history entirely.
  **Compare productions** puts any two past productions side by
  side: press **Compare** on two entries (picking a third replaces
  the oldest pick, **Clear comparison** resets) to see each custom
  title (or film idea), private note, status, priority, deadline,
  progress, assignee, budget, location and idea,
  date, mode/provider/model, Judge verdict and tags, plus the
  differences — verdict, status, priority, deadline, progress,
  assignee, budget and location same/different, document and
  character
  counts, stars awarded, estimated usage (a delta only when both
  productions recorded usage, never invented), shared vs unique
  tags, agents, document titles and custom agents, idea wording
  overlap (shared distinct words) and how many days apart they were
  made. Comparing is read-only and works while a production runs;
  the selection is view-only (never stored or exported), it is
  computed locally from cleaned history only with secret-looking
  provider/model/tag values dropped, status and priority kept only
  from the fixed allowlists, deadlines kept only as real YYYY-MM-DD
  dates and secret-looking tokens in
  title/note/idea display text redacted — **never your API key** — and the setup
  export still excludes history entirely.
  **Bulk actions** tick several past productions at once (checkbox
  on each entry, or **Select shown** to tick everything the current
  search/filter/sort shows — selections accumulate across filters,
  **Clear selection** resets): **Export selected (.md)** saves the
  ticked productions as one Markdown file with an index plus each
  full pack in stored order, and **Delete selected** removes only
  the ticked entries after asking. The tick selection is view-only
  (never stored in history, the history backup or the setup export),
  export reads cleaned history only — **never your API key**,
  secret-looking fields dropped — and bulk actions are local-only,
  so Demo mode still makes zero network requests.
  **Date groups** head the list when sorting by Pinned first, Newest
  or Oldest: a Pinned favourites group first (Pinned-first sort only),
  then Today / Yesterday, weekday-and-date groups inside the last
  week, and month groups for anything older, each heading counting
  the productions under it. Grouping follows the current
  search/filter/sort exactly, is view-only (headings are never stored
  in history, the history backup or the setup export), and the
  verdict/documents/idea sorts stay a flat list so headings never
  repeat or mislead.
  History is stored only in this browser under its own storage key,
  restored text is escaped (never injected as HTML), **your API key is
  never stored in it**, it is **never included in the setup export**,
  and recording/restoring is local-only, so Demo mode still makes zero
  network requests.
- **Production pack download** — **⬇ Download production pack (.md)**
  under the document window saves the production on screen as one
  Markdown file: film idea, date, mode, provider and model (captured at
  run start; Demo packs say no provider), Judge verdict, any workflow
  status, priority, deadline and any tags set on that production up top,
  conversation, every agent document numbered in production order
  (with any stars awarded), a usage-summary estimate (per agent and
  total, session meter since the last reset, clearly labelled an
  estimate, not a bill) and the stars summary. When the production
  on screen was renamed in Production history, its custom title is
  in the pack too, and a private note on that production is in the
  pack as its own section. The filename is slugified from the custom
  title (or the idea) and date, e.g.
  `studio-chat-lighthouse-keeper-2026-12-23.md` (accents folded, capped
  length, `production` fallback). Every entry in Production history
  also has its own **Download pack (.md)** button, so a past production
  can be downloaded without restoring it — its pack includes the model
  and estimated usage only when that production recorded them (older
  entries stored neither, so theirs honestly omits them instead of
  inventing values).
  **Your API key is never included** (nor your endpoint): the builder
  picks only known display fields and ignores key/secret/token fields
  by construction. Downloading is a local Blob, so Demo mode still
  makes zero network requests. **Copy all documents** remains for a
  quick clipboard copy.
- **Production history backup export/import** — **Export history
  backup (.json, no key)** in the Production history panel saves every
  past production (pins, custom titles, private notes, statuses,
  priorities, deadlines, progress, assignees, budgets, locations
  and tags included) as one validated JSON file
  (`studio-chat-history-backup-YYYY-MM-DD.json`), and **Import history
  backup** brings it into another browser. This is a separate,
  deliberate file: history is still never in the shareable setup
  export. Import is schema/version checked (max 100 productions per
  file, 5 MB), invalid entries are skipped with a warning, and it
  **merges instead of replacing** — existing productions stay,
  duplicates are skipped so importing the same backup twice changes
  nothing, a newer copy of a production updates the older one while
  keeping any pin, a custom title is never stripped (a newer copy's
  title wins; an untitled copy adopts the other copy's title), a
  private note is never stripped either (same rule), a workflow
  status is never stripped either (same rule), a priority is never
  stripped either (same rule), a deadline is never stripped either
  (same rule), progress is never stripped either (same rule), an
  assignee is never stripped either (same rule), a budget is never
  stripped either (same rule), a location is never stripped either
  (same rule), tags
  from either copy are kept (union, cleaned and capped), and only the
  max-12 cap trims (oldest unpinned
  first, pinned kept). The import reports honest counts (new /
  updated / duplicates skipped / dropped by cap) and any
  secret-looking fields it stripped. **Your API key is never included
  and never touched**; settings, project memory and the documents on
  screen are unchanged, custom agents inside imported productions come
  back when you Restore one, and export/import are local-only, so Demo
  mode still makes zero network requests. Export is read-only and
  works while a production runs; import waits until the run stops.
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

Production order: Boss → Vision → Lens → Cut → Memory → your enabled
custom agents (in your chosen order) → Judge. Nobody adds or drops locked shots after Vision; Lens
specs them, Cut times them, Memory locks them, Judge gates the pack.

## Roadmap

- **Phase 2 (done):** full crew — Lens, Cut and Memory joined Boss,
  Vision and Judge; setup export/import; project memory across
  sessions (browser-local, no API key); usage / cost meter with
  per-agent estimated input/output tokens, your own optional prices
  (browser-local only) and a reset; Judge reward stars (1-5 per agent
  document after Judge's gate, per-agent totals/averages, browser-local
  project memory, in the Markdown pack but never the setup export).
- **Done:** live preview storyboard — shot cards (number, timing, label, sources) built live from Vision/Lens documents as they stream, demo included, zero network.
- **Done:** custom agents — add/edit/remove your own named agents (name, role, system prompt, emoji-free label badge + colour, thinking level, in-run toggle, move up/down order), browser-local only, in setup export/import and project-memory restore, with a sample Sound agent and demo sample documents (zero network).
- **Done:** production history — past productions (idea, date, Demo/Live mode, documents/pack summary) saved browser-local only, capped at 12, with restore + delete + clear-all, never storing the API key and never in the setup export, demo included with zero network.
- **Done:** production history search/filter — word search (all words must match) across idea, agents, documents, chat, verdict, provider and date, plus Demo-only/Live-only filter, showing-X-of-Y count and clear-search; view-only, search text never saved, browser-local, demo included with zero network.
- **Done:** pin/favourite production history — pin/unpin a past production, pinned sort first (then newest) with a PINNED badge, Pinned-only filter combining with search + Demo/Live, pinned flag persisted browser-local in the history store (strict-boolean cleaned, secret fields still stripped, never in the setup export, never a key), cap keeps pinned ahead of unpinned (oldest pinned only falls off if pins alone fill all 12), demo included with zero network.
- **Done:** production pack download — the production on screen or any
  saved history production as one Markdown file (idea, date, mode,
  provider/model and usage estimate when present, Judge verdict,
  conversation, documents in order, stars), filename slugified from
  idea + date, API key and endpoint never included by construction,
  demo included with zero network.
- **Done:** production history backup export/import — all past
  productions (pins included) as one validated JSON file for moving
  between browsers, separate from the setup export (which still never
  contains history); import merges (duplicates skipped, newer copy
  updates, pins kept, max-12 cap trims oldest unpinned first) with
  honest counts, secret-looking fields stripped and reported, API key
  never included or touched, demo included with zero network.
- **Done:** tags for production history — add/edit/remove short tags
  on any past production (comma-separated tag box + Save tags, × on a
  chip removes one, chips shown on the entry), cleaned everywhere they
  are read (trimmed, de-duplicated case-insensitively, max 8 tags of
  24 characters, secret-looking tags dropped whole so a pasted key can
  never leak as a truncated tag, non-string tag values ignored),
  filter history by one tag from the dropdown of tags in use or by
  clicking a chip (combines with word search + Demo/Live + Pinned
  only, view-only), tags included in the history backup export/import
  (union on merge, idempotent re-import) and in the production pack
  download, browser-local only, never the API key, setup export still
  excludes history and tags, demo included with zero network.
- **Done:** production history summary/stats — a History summary
  panel in Production history totalling the productions shown (total,
  Demo vs Live, pinned, tagged, Judge verdict breakdown with pass
  rate, provider/model breakdowns, top tags, documents, estimated
  tokens total when usage was recorded, date range), with separate
  all-history totals while a filter is active so shown vs all is
  clear; Live productions now record model + per-production estimated
  usage (meter delta) in browser-local history for the stats and
  history packs, secret-looking provider/model/tag values dropped
  whole, empty history handled honestly, setup export still excludes
  history, demo included with zero network.
- **Done:** compare two past productions — Compare button on each
  history entry (pick two, third pick replaces the oldest, clear
  resets) with a side-by-side panel: idea/date/mode/provider/model/
  verdict/tags per production plus verdict same/different, document/
  character/star deltas, estimated-usage delta only when both
  recorded usage, shared vs unique tags/agents/titles/custom
  agents, idea wording overlap and days apart; selection view-only
  (never stored/exported), computed locally from cleaned history
  with secret-looking values dropped/redacted, never the API key,
  setup export still excludes history, demo included with zero
  network.
- **Done:** production history sorting — Sort dropdown (Pinned first
  default/stored order, Newest, Oldest, Judge verdict PASS→FAIL→not
  recorded, Most documents, Longest idea, Deadline soonest,
  Highest progress, Highest priority, Assignee A–Z, Client A–Z,
  Location A–Z, Lowest budget, Highest budget, Status (workflow
  order), Most tags, Most characters, Fewest characters, Most words, Fewest words, Most sentences, Fewest sentences, Most paragraphs, Fewest paragraphs, Most lines, Fewest lines, Most headings, Fewest headings, Most list items, Fewest list items) combining
  with word search +
  Demo/Live + Pinned only + tag filters; Newest/Oldest are pure date
  order (pinned badge kept, top slot not), other sorts keep pinned
  ahead inside each group then newest, deterministic tie-breaks;
  view-only (sort choice never stored in history/backup/setup export,
  stored order and cap unchanged, cleaned entries only, never the API
  key), Clear search resets sort, demo included with zero network.
- **Done:** bulk history actions — tick several past productions
  (checkbox per entry, Select shown accumulates across
  search/filter/sort, Clear selection), Export selected saves them
  as one Markdown file (index + each full pack, stored order),
  Delete selected removes only ticked entries after confirming;
  selection view-only, never stored/exported, cleaned entries only,
  never API key, setup export excludes history, demo zero network.
- **Done:** production history date groups — Pinned favourites, then
  Today/Yesterday/weekday/month headings with counts under the
  Pinned-first, Newest and Oldest sorts, following search/filter/sort;
  view-only, never stored/exported, cleaned entries only, never the
  API key, demo zero network.
- **Done:** reuse a past production as a new draft — Reuse as new
  draft button on each history entry loads its cleaned film idea into
  the composer as a fresh draft, plus its recorded provider/model when
  the provider is a known one (provider-default model when none was
  recorded; Demo/unknown-provider entries change only the idea; no
  format or endpoint is stored, so none is restored), asks before
  replacing a different composer idea, and never modifies, restores or
  deletes the original, the documents on screen, project memory, the
  saved key or any custom endpoint; secret-looking values dropped/
  redacted, never the API key, paused while running, demo zero network.
- **Done:** rename a past production — custom-title box on each
  history entry (Save title / Enter, Clear title restores the film
  idea as the heading), title cleaned everywhere it is read
  (whitespace collapsed, max 80 characters, secret-looking text
  dropped/redacted whole before the cap, non-string values ignored,
  wholly secret-looking titles rejected), shown as the heading in
  the list (idea under it), search, Compare and Markdown exports
  (bulk index, pack Title line, pack filename slug), preserved on
  re-record/re-rate, included in the history backup export/import
  (merge never strips a title), browser-local only, never the API
  key, setup export still excludes history and titles, paused while
  running, demo included with zero network.
- **Done:** private note per past production — note box on each
  history entry (Save note / Ctrl+Enter, Clear note or blank
  removes it), note cleaned everywhere it is read (line breaks
  kept, max 500 characters, secret-looking text dropped/redacted
  whole before the cap, non-string values ignored, wholly
  secret-looking notes rejected), shown on the entry in the list,
  in search, Compare and Markdown exports (bulk index excerpt,
  pack Private note section), preserved on re-record/re-rate,
  included in the history backup export/import (merge never strips
  a note), browser-local only, never sent to a provider, never the
  API key, setup export still excludes history and notes, paused
  while running, demo included with zero network.
- **Done:** workflow status per past production — Status dropdown on
  each history entry (Idea / In progress / Ready to shoot / Shooting /
  Editing / Done / Shelved, No status clears it), badge on the entry,
  Status filter (one status or No status set, combining with search +
  Demo/Live + Pinned only + tag), status in search, History summary,
  Compare and Markdown exports (bulk index, pack Status line),
  cleaned everywhere it is read against a fixed allowlist (plain
  aliases accepted; unknown, non-string and secret-looking values
  clean to no status), preserved on re-record/re-rate, included in
  the history backup export/import (merge never strips a status),
  browser-local only, never sent to a provider, never the API key,
  setup export still excludes history and statuses, paused while
  running, demo included with zero network.
- **Done:** priority per past production — Priority dropdown on
  each history entry (Low / Normal / High / Urgent, No priority
  clears it), badge on the entry, Priority filter (one priority or
  No priority set, combining with search + Demo/Live + Pinned only +
  tag + status, Clear search resets it), priority in search,
  History summary, Compare and Markdown exports (bulk index, pack
  Priority line), cleaned everywhere it is read against a fixed
  allowlist (plain aliases accepted; unknown, non-string and
  secret-looking values clean to no priority), preserved on
  re-record/re-rate, included in the history backup export/import
  (merge never strips a priority), browser-local only, never sent
  to a provider, never the API key, setup export still excludes
  history and priorities, paused while running, demo included with
  zero network.
- **Done:** due date / deadline per past production — Deadline date
  input on each history entry (Clear removes it), badge showing
  Overdue / Due today / Due with the date, Deadline filter
  (Overdue / Due today / Upcoming / No deadline, combining with
  search + Demo/Live + Pinned only + tag + status + priority, Clear
  search resets it), deadline in search, History summary counts,
  Compare and Markdown exports (bulk index, pack Deadline line),
  cleaned everywhere it is read (only real YYYY-MM-DD calendar
  dates accepted; invalid, non-string and secret-looking values
  clean to no deadline), preserved on re-record/re-rate, included
  in the history backup export/import (merge never strips a
  deadline), browser-local only, never sent to a provider, never
  the API key, setup export still excludes history and deadlines,
  paused while running, demo included with zero network.
- **Done:** progress percent per past production — Progress %
  number input on each history entry (0-100, Clear removes it, 0
  kept as not started), badge, Progress filter (Not started / In
  progress / Complete / No progress set, combining with search +
  Demo/Live + Pinned only + tag + status + priority + deadline,
  Clear search resets it), progress in search, History summary
  counts with average, Compare and Markdown exports (bulk index,
  pack Progress line), cleaned everywhere it is read (only whole
  percents 0-100 accepted; invalid, non-number and secret-looking
  values clean to no progress set), preserved on re-record/re-rate,
  included in the history backup export/import (merge never strips
  progress), browser-local only, never sent to a provider, never
  the API key, setup export still excludes history and progress,
  paused while running, demo included with zero network.
- **Done:** assignee per past production — Assignee text input on
  each history entry (name or role, Save assignee / Enter, Clear
  removes it), badge on the entry, Assignee filter (every assignee
  in use or No assignee set, combining with search + Demo/Live +
  Pinned only + tag + status + priority + deadline + progress,
  Clear search resets it), assignee in search, History summary
  counts, Compare and Markdown exports (bulk index, pack Assignee
  line), cleaned everywhere it is read (whitespace collapsed, max
  60 characters; non-string and secret-looking values clean to no
  assignee set), preserved on re-record/re-rate, included in the
  history backup export/import (merge never strips an assignee),
  browser-local only, never sent to a provider, never the API key,
  setup export still excludes history and assignees, paused while
  running, demo included with zero network.
- **Done:** budget per past production — Budget amount + currency
  inputs on each history entry (Save budget / Enter, Clear removes
  it, zero kept as a real zero budget), badge on the entry, Budget
  filter (Budget set / No budget set / one currency in use,
  combining with search + Demo/Live + Pinned only + tag + status +
  priority + deadline + progress + assignee, Clear search resets
  it), budget in search, History summary totals per currency,
  Compare and Markdown exports (bulk index, pack Budget line),
  cleaned everywhere it is read (finite non-negative amount up to
  1,000,000,000,000 rounded to cents, allowlisted three-letter
  currency; invalid, non-object and secret-looking values clean to
  no budget set), preserved on re-record/re-rate, included in the
  history backup export/import (merge never strips a budget),
  browser-local only, never sent to a provider, never the API key,
  setup export still excludes history and budgets, paused while
  running, demo included with zero network.
- **Done:** location per past production — Location text input on
  each history entry (place name, Save location / Enter, Clear
  removes it), badge on the entry, Location filter (every location
  in use or No location set, combining with search + Demo/Live +
  Pinned only + tag + status + priority + deadline + progress +
  assignee + budget, Clear search resets it), location in search,
  History summary counts, Compare and Markdown exports (bulk index,
  pack Location line), cleaned everywhere it is read (whitespace
  collapsed, max 80 characters; non-string and secret-looking values
  clean to no location set), preserved on re-record/re-rate,
  included in the history backup export/import (merge never strips
  a location), browser-local only, never sent to a provider, never
  the API key, setup export still excludes history and locations,
  paused while running, demo included with zero network.
- **Next:** voice mode.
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
