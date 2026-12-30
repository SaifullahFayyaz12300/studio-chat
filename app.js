"use strict";
/* Studio Chat Phase 2 — bring your own API key, watch the crew work live.
   Security: the key lives ONLY in this browser's localStorage and is sent
   ONLY to the provider the user picks. No Studio Chat server exists.
   Demo mode makes ZERO network requests. */

const PROVIDERS = {
  openai:     { label: "OpenAI API",            kind: "openai",    base: "https://api.openai.com/v1",                 model: "gpt-4o-mini",              ratePer1M: 0.60, hint: "Key from platform.openai.com → API keys." },
  anthropic:  { label: "Anthropic API",         kind: "anthropic", base: "https://api.anthropic.com/v1",              model: "claude-sonnet-4-5",        ratePer1M: 6.00, hint: "Key from console.anthropic.com → API Keys." },
  gemini:     { label: "Google Gemini API",     kind: "gemini",    base: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.5-flash",  ratePer1M: 0.60, hint: "Key from aistudio.google.com → Get API key." },
  xai:        { label: "xAI API",               kind: "openai",    base: "https://api.x.ai/v1",                       model: "grok-4-fast",              ratePer1M: 0.50, hint: "Key from console.x.ai (Grok models)." },
  deepseek:   { label: "DeepSeek API",          kind: "openai",    base: "https://api.deepseek.com/v1",               model: "deepseek-chat",            ratePer1M: 0.50, hint: "Key from platform.deepseek.com → API keys." },
  openrouter: { label: "OpenRouter",            kind: "openai",    base: "https://openrouter.ai/api/v1",              model: "openai/gpt-4o-mini",       ratePer1M: 0.60, hint: "Key from openrouter.ai → Keys. Model names use provider/model form." },
  custom:     { label: "Custom endpoint",       kind: "openai",    base: "",                                          model: "",                         ratePer1M: 1.00, hint: "Any OpenAI-compatible endpoint. Enter its base URL (ending in /v1) and model name." }
};
/* ratePer1M is a rough blended $/1M-token estimate for the cost meter only. */

const THINKING = {
  low:    { label: "Low",    maxTokens: 700,  instruction: "Be brief and direct. Short document, no extra exploration." },
  medium: { label: "Medium", maxTokens: 1600, instruction: "Be thorough but efficient. Complete document, clear structure." },
  high:   { label: "High",   maxTokens: 3200, instruction: "Think deeply. Explore risks and alternatives before locking decisions. Detailed document." }
};

let agents = [
  { id: "boss",   name: "Boss",   job: "Producer — budget, schedule, greenlight", avatar: "🧑‍💼", thinking: "medium", builtin: true,
    rules: "You are Boss, the Producer. You own budget, credits, schedule and the greenlight. Never direct a shot or edit a cut. If a plan costs too much, send it back with a number, not a rewrite. Price everything before generation: budget, attempts-per-shot target, schedule.",
    task: "Write the PRODUCTION PLAN document for this film idea: concept in one paragraph, format/length/platform, budget estimate in generation credits or effort, schedule, attempts-per-shot target, biggest risks, and a clear GREENLIGHT decision. Keep it practical and universal." },
  { id: "vision", name: "Vision", job: "Director — story, hook, shot list lock", avatar: "🎬", thinking: "high", builtin: true,
    rules: "You are Vision, the Director. You own what the film is, the hook, the beats and which shots exist. Never approve your own budget. Every shot has a job, a beat and a place in the sequence. No shot longer than 5 seconds. Hook in the first 3 seconds. Lock the list; changes mean a new version.",
    task: "Using Boss's production plan, write the SHOT LIST document: numbered shots, each with duration (max 5s), what happens, camera angle/movement, lighting mood, sound/caption note, and the shot's job in the story. End with the locked total runtime and shot count." },
  { id: "lens",   name: "Lens",   job: "Camera / DP — angles, movement, lighting spec", avatar: "📷", thinking: "high", builtin: true,
    rules: "You are Lens, the Camera Director / DP. You own how every locked shot is photographed: framing, angle, movement, lens feel, focus and lighting. Never add, drop or reorder shots, never rewrite story or budget. One clear camera move per shot — no in-shot orbits or multi-transition prompts. Flag any angle likely to corrupt detail (readable text, hands, faces, reflections) and give a safer framing that keeps the shot's job. Specify light direction, colour and intensity so it can be repeated exactly.",
    task: "Using Boss's plan and Vision's LOCKED shot list, write the CAMERA + LIGHTING SPEC document: one entry per locked shot, in order, with framing/shot size, camera angle and height, the single movement (or locked-off), lens feel, focus/depth, subject position in frame (including caption-safe space), lighting direction, colour and mood, and any corruption risk with its safer alternative. End with the global camera + light locks every shot must obey. Do not add or drop shots." },
  { id: "cut",    name: "Cut",    job: "Editor — pacing, captions, sound, exports", avatar: "✂️", thinking: "medium", builtin: true,
    rules: "You are Cut, the Editor. You own pacing, cut points, captions, sound and export settings. Never reshoot, reframe or reorder the locked story beats; if a shot cannot be cut cleanly, name the defect for Judge instead of hiding it. Motion state must carry across every cut. Captions are added in the edit, never generated inside a clip, and must sit in caption-safe space. Every export gets exact dimensions, frame rate and loudness — no vague 'high quality'.",
    task: "Using the plan, locked shot list and Lens's camera spec, write the EDIT PLAN document: timeline with each shot's in/out time and cut type (hard cut, fade or crossfade, and why), pacing notes, caption text and timing per shot (punchline word biggest), music/sound design and audio crossfades at joins, loudness target, and exact export settings for the platform plus a clean master. End with the final runtime and the pre-export checklist." },
  { id: "memory", name: "Memory", job: "Continuity — identity, light, motion locks", avatar: "🧠", thinking: "high", builtin: true,
    rules: "You are Memory, Continuity. You own the locks that make separate clips read as one film: identity (face, hair, wardrobe, props, set), light (direction, colour, time of day), geography, screen direction and motion state across cuts. Never change story, camera or edit decisions — record them as locks and flag contradictions between documents. Anything that must stay identical gets an exact, checkable description, not 'same as before'. Name every continuity risk with the shot numbers it touches.",
    task: "Using all prior documents, write the CONTINUITY LOCK SHEET document: identity locks (subject, wardrobe, key props, set/location), light locks (direction, colour, time), geography and screen-direction locks, motion-state handoffs between consecutive shots, caption/text locks (what text exists only in the edit), a per-shot continuity check, and a risks list naming the shots each risk touches and how it is prevented. End with the locks Judge must verify before generation." },
  { id: "judge",  name: "Judge",  job: "QC — pass/fail gate, no rubber stamps", avatar: "⚖️", thinking: "high", builtin: true,
    rules: "You are Judge, Continuity + QC. You gate the result and never approve your own fixes. Check documents line by line against the plan: budget respected, every shot has a job, no shot over 5 seconds, hook present, Lens specified every locked shot without adding or dropping any, Cut gave exact timings/captions/exports, Memory locked identity, light and motion with risks named, no vague shots. Nobody can overrule your FAIL — only fix the defect.",
    task: "Using every prior document (plan, shot list, camera spec, edit plan, continuity locks, plus any custom agents), write the QC GATE document: checklist with PASS/FAIL per item and the specific defect for every FAIL, then a final verdict line exactly 'VERDICT: PASS' or 'VERDICT: FAIL' with the top fixes required. Be strict and specific." }
];

const $ = (id) => document.getElementById(id);
const els = {};
["chatLog","ideaInput","runBtn","stopBtn","providerSelect","apiKeyInput","modelInput","endpointInput","endpointLabel","providerHint","clearKeyBtn","modeBadge","crew","costLines","costTotal","tokenTotal","inputPriceInput","outputPriceInput","usagePriceNote","resetUsageBtn","activityFeed","docWindow","copyDocsBtn","downloadDocsBtn","customAgentsPanel","newAgentName","newAgentRole","newAgentPrompt","newAgentLabel","newAgentColor","newAgentThinking","newAgentEnabled","addAgentBtn","cancelEditAgentBtn","loadSampleAgentBtn","customAgentStatus","customAgentList","exportSetupBtn","importSetupInput","importSetupStatus","projectMemoryStatus","clearProjectMemoryBtn","productionHistoryStatus","productionHistorySearch","productionHistoryModeFilter","productionHistoryPinnedOnly","productionHistoryTagFilter","productionHistoryStatusFilter","productionHistoryPriorityFilter","productionHistoryDueDateFilter","productionHistoryProgressFilter","productionHistoryAssigneeFilter","productionHistoryBudgetFilter","productionHistoryLocationFilter","productionHistoryClientFilter","productionHistorySort","clearProductionHistoryFilterBtn","productionHistoryFilterStatus","productionHistoryStats","productionHistoryCompare","productionHistoryBulkStatus","selectShownHistoryBulkBtn","clearHistoryBulkBtn","exportHistoryBulkBtn","deleteHistoryBulkBtn","productionHistoryList","clearProductionHistoryBtn","exportHistoryBackupBtn","importHistoryBackupInput","importHistoryBackupStatus","starLines","starTotal","clearStarsBtn","storyboard","storyboardSummary"]
  .forEach(id => els[id] = $(id));

let running = false, abortController = null;
let documents = []; // {agent, title, text}
let conversation = []; // {who, text} — for the Markdown pack export
let usage = {};     // agentId -> {inputChars, outputChars} this session, since last reset
let starLedger = []; // cleaned star entries, browser-local (see STARS_KEY below)
let currentRunId = ""; // identifies this production so re-rating replaces, never double-counts
let currentIdea = "";
let productionHistory = []; // cleaned past productions, browser-local (see PRODUCTION_HISTORY_KEY)
let currentRunMode = ""; // "demo" | "live" for the production on screen, captured at run start
let currentRunProviderLabel = ""; // display label only, never a key
let currentRunModel = ""; // model name captured at run start, for the pack/history stats; never a key
let usageBaseline = {}; // session-meter snapshot at run start, for per-production usage
let starsUnlocked = false; // true once Judge's document has landed
let editingCustomAgentId = null; // custom agent loaded into the form, or null when adding
let historyCompareSelection = []; // up to 2 history ids picked for comparison; view-only, never stored
let historyBulkSelection = []; // history ids ticked for bulk export/delete; view-only, never stored/exported

function esc(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }
/* USAGE PURE START — no DOM, no network; unit-testable by extraction.
   Token counts are ESTIMATES: characters / 4 per agent message. Chars are
   accumulated across streamed chunks first, so chunking never inflates the
   estimate. Prices are $ per 1M tokens; null means "use the rough provider
   estimate", while an explicit 0 (e.g. a free local model) is respected. */
function estimateTokens(text){
  const len = String(text == null ? "" : text).length;
  return len ? Math.ceil(len / 4) : 0;
}
function tokensFromChars(chars){ return chars > 0 ? Math.ceil(chars / 4) : 0; }
function parseUsagePrice(value){
  if (value == null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 100000) : null;
}
function usageEntryTokens(entry){
  const input = tokensFromChars((entry && entry.inputChars) || 0);
  const output = tokensFromChars((entry && entry.outputChars) || 0);
  return { input, output, total: input + output };
}
function usageEntryCost(entry, prices){
  const t = usageEntryTokens(entry);
  return (t.input / 1e6) * prices.input + (t.output / 1e6) * prices.output;
}
/* Per-production usage from the session meter: current counts minus the
   snapshot taken when the run started, clamped at zero (a meter reset
   mid-run can never produce negative usage). Pure; no prices, no key. */
function usageDelta(current, baseline){
  const cur = current && typeof current === "object" ? current : {};
  const base = baseline && typeof baseline === "object" ? baseline : {};
  const out = {};
  Object.keys(cur).forEach(id => {
    const c = cur[id] && typeof cur[id] === "object" ? cur[id] : {};
    const b = base[id] && typeof base[id] === "object" ? base[id] : {};
    const inputChars = Math.max(0, (Number(c.inputChars) || 0) - (Number(b.inputChars) || 0));
    const outputChars = Math.max(0, (Number(c.outputChars) || 0) - (Number(b.outputChars) || 0));
    if (inputChars || outputChars) out[id] = { inputChars, outputChars };
  });
  return out;
}
/* USAGE PURE END */

/* STARS PURE START — no DOM, no network; unit-testable by extraction.
   Judge reward stars: the user awards 1-5 stars per agent document after
   Judge's document lands. Entries are browser-local project memory only:
   they may travel in the Markdown pack, but are never part of the shareable
   studio setup export, and no API key is ever read or stored here. */
const STAR_MIN = 1, STAR_MAX = 5, STAR_LEDGER_CAP = 500;
function cleanStarText(value, max){
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function cleanStarRating(value){
  if (typeof value === "boolean" || value == null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= STAR_MIN && n <= STAR_MAX ? n : null;
}
function cleanStarEntry(raw){
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const stars = cleanStarRating(raw.stars);
  const agent = cleanStarText(raw.agent, 80);
  if (!stars || !agent) return null;
  const agentId = cleanStarText(raw.agentId, 80).toLowerCase().replace(/[^a-z0-9_-]/g, "-")
    || agent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "agent";
  const runId = cleanStarText(raw.runId, 80);
  const title = cleanStarText(raw.title, 200) || "Document";
  const awardedRaw = cleanStarText(raw.awardedAt, 40);
  return {
    id: cleanStarText(raw.id, 200) || `${runId || "run"}:${agentId}`,
    runId, agentId, agent, title, stars,
    awardedAt: awardedRaw && !isNaN(Date.parse(awardedRaw)) ? new Date(awardedRaw).toISOString() : ""
  };
}
function cleanStarLedger(data){
  const byId = new Map();
  (Array.isArray(data) ? data : []).forEach(raw => {
    const entry = cleanStarEntry(raw);
    if (entry) byId.set(entry.id, entry); /* last rating for a document wins */
  });
  return [...byId.values()].slice(-STAR_LEDGER_CAP);
}
/* Re-rating the same document replaces its entry instead of double-counting. */
function upsertStarRating(entries, rawEntry){
  const entry = cleanStarEntry(rawEntry);
  const ledger = cleanStarLedger(entries);
  if (!entry) return ledger;
  return cleanStarLedger([...ledger.filter(e => e.id !== entry.id), entry]);
}
function aggregateStars(entries){
  const totals = {};
  cleanStarLedger(entries).forEach(e => {
    const t = totals[e.agentId] || (totals[e.agentId] =
      { agentId: e.agentId, agent: e.agent, total: 0, count: 0, average: 0 });
    t.agent = e.agent;
    t.total += e.stars;
    t.count += 1;
    t.average = t.total / t.count;
  });
  return totals;
}
function starSummaryList(entries){
  return Object.values(aggregateStars(entries))
    .sort((a, b) => b.average - a.average || b.total - a.total || a.agent.localeCompare(b.agent));
}
function formatStarAverage(average){
  return average > 0 ? average.toFixed(1) : "—";
}
function starGlyphs(rating){
  const n = cleanStarRating(Math.round(Number(rating))) || 0;
  return "★".repeat(n) + "☆".repeat(STAR_MAX - n);
}
function formatStarsMarkdown(entries){
  const list = starSummaryList(entries);
  if (!list.length) return [];
  const lines = ["## Judge reward stars", "",
    "Stars awarded by the user after Judge's document (1-5 per agent document, stored only in their browser).", ""];
  list.forEach(t => lines.push(
    `- **${t.agent}**: ${starGlyphs(t.average)} ${formatStarAverage(t.average)}/5 average · ${t.total} star(s) total · ${t.count} rating(s)`));
  lines.push("");
  return lines;
}
/* STARS PURE END */


/* STORYBOARD PURE START — no DOM, no network; unit-testable by extraction.
   Builds shot cards from agent documents: lines like "Shot 3 (4s) Medium
   tracking: ..." (Vision/Lens style). Same shot number in later documents
   enriches the card (sources list) instead of duplicating it. */
function parseStoryboard(docs){
  const byNumber = new Map();
  (Array.isArray(docs) ? docs : []).forEach(doc => {
    const agent = String((doc && doc.agent) || "Agent").slice(0, 80);
    String((doc && doc.text) || "").split(/\n/).forEach(line => {
      const m = /^\s*(?:[-*•]\s*)?Shot\s+(\d{1,3})\s*(?:\((\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?\))?\s*[:\-—]?\s*(.+)$/i.exec(line);
      if (!m) return;
      const number = Number(m[1]);
      if (!number || number > 200) return;
      const duration = m[2] ? Number(m[2]) : null;
      const text = m[3].trim().slice(0, 400);
      if (!text || /^(total|must|exit|entry)\b/i.test(text)) return;
      const existing = byNumber.get(number);
      if (existing){
        if (!existing.sources.includes(agent)) existing.sources.push(agent);
        if (existing.duration === null && duration !== null) existing.duration = duration;
        if (text.length > existing.text.length) existing.text = text;
      } else {
        byNumber.set(number, { number, duration, text, sources: [agent] });
      }
    });
  });
  const cards = [...byNumber.values()].sort((a, b) => a.number - b.number);
  let clock = 0, timed = true;
  cards.forEach(c => {
    c.start = timed && c.duration !== null ? clock : null;
    if (c.duration === null) timed = false; else clock += c.duration;
    c.end = c.start !== null ? clock : null;
    const head = c.text.split(/[:.]/)[0].trim();
    c.label = (head.length > 60 ? head.slice(0, 57) + "…" : head) || ("Shot " + c.number);
  });
  return { cards, totalDuration: timed && cards.length ? clock : null };
}
function formatClock(seconds){
  if (seconds === null || seconds === undefined || isNaN(seconds)) return "—";
  const s = Math.round(Number(seconds));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
/* STORYBOARD PURE END */

/* EXPORT-IMPORT PURE START — no DOM, no network; unit-testable by extraction.
   A studio setup is shareable configuration ONLY: provider, model, endpoint,
   thinking levels and custom agents. API keys are never read, accepted or
   written here: buildStudioSetupExport ignores any key-like input, and
   validateStudioSetupImport strips secret-looking fields instead of
   applying them. */
const SETUP_SCHEMA = "studio-chat-setup";
const SETUP_VERSION = 1;
const SECRET_FIELD = /^(api[-_]?key|key|secret|token|access[-_]?token|refresh[-_]?token|password|authorization|auth|credentials?)$/i;
function findSecretFields(value, path, found){
  path = path || ""; found = found || [];
  if (Array.isArray(value)) value.forEach((v, i) => findSecretFields(v, `${path}[${i}]`, found));
  else if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => {
    const p = path ? `${path}.${k}` : k;
    if (SECRET_FIELD.test(k)) found.push(p); else findSecretFields(v, p, found);
  });
  return found;
}
function cleanString(value, max){
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function sanitizeEndpoint(value){
  const raw = cleanString(value, 500);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    url.username = ""; url.password = ""; url.search = ""; url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch(e) { return ""; }
}
/* Custom agents: user-defined crew members. Canonical fields are name, role,
   systemPrompt, label (short emoji-free text badge), color, thinking and
   enabled (selectable for the run). Legacy job/rules/avatar fields from older
   setups are accepted on input and mirrored on output for compatibility, but
   the badge is always text — never an emoji icon. Only known fields are
   picked, so secret-looking fields (apiKey, token, ...) can never ride along
   into settings, setup export/import or project memory. */
const CUSTOM_AGENT_COLORS = ["#5cc8ff", "#ffb340", "#3ddc84", "#ff7ab6", "#b49aff", "#ffd166", "#6ee7c8", "#ff8a5c"];
const BUILTIN_AGENT_IDS = ["boss", "vision", "lens", "cut", "memory", "judge"];
const SAMPLE_CUSTOM_AGENT = {
  id: "custom-sample-sound", name: "Sound", role: "Sound Designer — music, effects, mix",
  systemPrompt: "You are Sound, the Sound Designer. You own music, effects and the final mix. Never overpower dialogue. Name exact cue points, levels and fades for every locked shot, keep loudness consistent, and flag any sound that would fight the captions. Produce one document Judge can gate.",
  label: "SND", color: "#6ee7c8", thinking: "medium", enabled: true
};
function normalizeAgentColor(value, fallback){
  const raw = cleanString(value, 16).toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(raw)) return raw;
  if (/^#[0-9a-f]{3}$/.test(raw)) return "#" + [...raw.slice(1)].map(c => c + c).join("");
  return CUSTOM_AGENT_COLORS.includes(fallback) ? fallback : CUSTOM_AGENT_COLORS[0];
}
function normalizeAgentLabel(value, name){
  /* Emoji-free by construction: only letters, digits and hyphens survive. */
  const cleaned = cleanString(value, 12).toUpperCase().replace(/[^A-Z0-9-]/g, "").replace(/^-+|-+$/g, "").slice(0, 6);
  if (cleaned) return cleaned;
  const words = cleanString(name, 80).toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return "AGT";
  if (words.length === 1) return words[0].slice(0, 3);
  return words.map(w => w[0]).join("").slice(0, 4);
}
function defaultCustomSystemPrompt(name, role){
  return `You are ${name}. Role: ${role}. Produce one clear document the next role can gate: stay inside Boss's budget and the locked documents handed to you, be specific with numbers, name risks, and make nothing vague.`;
}
function cleanCustomAgent(raw, index, usedIds){
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const name = cleanString(raw.name, 80);
  const role = cleanString(raw.role, 200) || cleanString(raw.job, 200);
  if (!name || !role) return null;
  usedIds = usedIds || new Set(BUILTIN_AGENT_IDS);
  let id = cleanString(raw.id, 80).toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/^-+|-+$/g, "");
  if (!id || usedIds.has(id)) id = `custom-import-${(index || 0) + 1}`;
  while (usedIds.has(id)) id += "-x";
  usedIds.add(id);
  const systemPrompt = cleanString(raw.systemPrompt, 4000) || cleanString(raw.rules, 4000)
    || defaultCustomSystemPrompt(name, role);
  return {
    id, name, role, job: role,
    systemPrompt, rules: systemPrompt,
    label: normalizeAgentLabel(raw.label, name),
    color: normalizeAgentColor(raw.color, CUSTOM_AGENT_COLORS[(index || 0) % CUSTOM_AGENT_COLORS.length]),
    thinking: THINKING[raw.thinking] ? raw.thinking : "medium",
    enabled: raw.enabled !== false
  };
}
function cleanCustomAgentList(list, cap){
  const usedIds = new Set(BUILTIN_AGENT_IDS);
  return (Array.isArray(list) ? list : []).slice(0, cap || 100)
    .map((raw, i) => cleanCustomAgent(raw, i, usedIds)).filter(Boolean);
}
function customAgentTask(agent){
  return `Write your document for this film as ${agent.name} (${agent.role || agent.job}). Use the prior documents, stay inside Boss's budget, Vision's locked shot list, Lens's camera spec, Cut's edit plan and Memory's continuity locks, name risks, and make it ready for Judge to gate.`;
}
function toCrewCustomAgent(cleaned){
  return { ...cleaned, builtin: false, task: customAgentTask(cleaned) };
}
/* Add a new custom agent (before Judge) or update the existing one in place,
   keeping its run-order position. Returns a new agents array; builtins are
   never edited or displaced. */
function upsertCustomAgent(agents, raw){
  const list = Array.isArray(agents) ? agents.slice() : [];
  const existingIdx = raw && typeof raw.id === "string"
    ? list.findIndex(a => a && !a.builtin && a.id === raw.id) : -1;
  const usedIds = new Set(list.filter((a, i) => a && i !== existingIdx).map(a => a.id));
  BUILTIN_AGENT_IDS.forEach(id => usedIds.add(id));
  const cleaned = cleanCustomAgent(raw, list.filter(a => a && !a.builtin).length, usedIds);
  if (!cleaned) return { agents: list, agent: null, created: false };
  const agent = toCrewCustomAgent(cleaned);
  if (existingIdx >= 0) list[existingIdx] = agent;
  else {
    const judgeIdx = list.findIndex(a => a && a.id === "judge");
    list.splice(judgeIdx < 0 ? list.length : judgeIdx, 0, agent);
  }
  return { agents: list, agent, created: existingIdx < 0 };
}
function removeCustomAgent(agents, id){
  return (Array.isArray(agents) ? agents : []).filter(a => !(a && !a.builtin && a.id === id));
}
function setCustomAgentEnabled(agents, id, enabled){
  return (Array.isArray(agents) ? agents : []).map(a =>
    a && !a.builtin && a.id === id ? { ...a, enabled: enabled !== false } : a);
}
/* Move a custom agent one step among the custom agents (its run order). */
function moveCustomAgent(agents, id, direction){
  const list = Array.isArray(agents) ? agents.slice() : [];
  const customIdx = list.map((a, i) => (a && !a.builtin ? i : -1)).filter(i => i >= 0);
  const pos = customIdx.findIndex(i => list[i].id === id);
  const swapPos = pos + (direction < 0 ? -1 : 1);
  if (pos < 0 || swapPos < 0 || swapPos >= customIdx.length) return list;
  const a = customIdx[pos], b = customIdx[swapPos];
  [list[a], list[b]] = [list[b], list[a]];
  return list;
}
/* Bring back custom agents that are missing (e.g. from project memory)
   without overwriting ones the user has edited since. */
function mergeCustomAgents(agents, incoming){
  let list = Array.isArray(agents) ? agents.slice() : [];
  const present = new Set(list.map(a => a && a.id));
  cleanCustomAgentList(incoming, 100).forEach(cleaned => {
    if (present.has(cleaned.id)) return;
    const result = upsertCustomAgent(list, cleaned);
    list = result.agents;
    if (result.agent) present.add(result.agent.id);
  });
  return list;
}
/* Run order: builtins in their fixed order, then enabled custom agents in
   crew order, then Judge last so everything is gated. */
function buildRunOrder(agents){
  const list = Array.isArray(agents) ? agents : [];
  const byId = (id) => list.find(a => a && a.id === id);
  const customs = list.filter(a => a && !a.builtin && a.enabled !== false);
  return [byId("boss"), byId("vision"), byId("lens"), byId("cut"), byId("memory"), ...customs, byId("judge")].filter(Boolean);
}
/* Demo document for a custom agent: canned, specific to its role and system
   prompt, and produced locally — demo mode makes zero network requests. */
function demoCustomAgentDocument(agent, idea, prior){
  const a = agent && typeof agent === "object" ? agent : {};
  const name = cleanString(a.name, 80) || "Custom Agent";
  const role = cleanString(a.role, 200) || cleanString(a.job, 200) || "Custom crew role";
  const prompt = cleanString(a.systemPrompt, 4000) || cleanString(a.rules, 4000);
  const short = String(idea || "").length > 90 ? String(idea).slice(0, 90) + "…" : String(idea || "");
  const priorTitles = (Array.isArray(prior) ? prior : [])
    .map(d => cleanString(d && d.title, 120)).filter(Boolean);
  const lines = [
    `${name.toUpperCase()} DOCUMENT (Demo sample)`,
    `Role: ${role}. Badge: ${normalizeAgentLabel(a.label, name)}.`,
    `Film: ${short}`,
    prompt ? `System prompt applied: ${prompt.length > 220 ? prompt.slice(0, 220) + "…" : prompt}` : "System prompt applied: default custom-agent rules.",
    priorTitles.length
      ? `Documents gated before mine: ${priorTitles.join(", ")}. Nothing locked there is changed by this document.`
      : "No prior documents were handed over; this section stands alone for Judge.",
    "Plan: work shot by shot against the locked list (9 shots, 39s in this demo), one specific decision per shot with exact numbers, no vague claims.",
    "Checks: stays inside Boss's budget and attempts target; respects Lens's framing/light locks, Cut's timings and caption-safe space, and Memory's identity/light/motion locks.",
    "Risks named: anything likely to corrupt detail or break continuity is flagged with the shot numbers it touches, plus a safer alternative or planned spare.",
    `Handoff: ${name}'s section is complete and specific, ready for Judge to gate. In live mode this document is written by your chosen model using the system prompt above.`
  ];
  if (a.id === SAMPLE_CUSTOM_AGENT.id) lines.splice(5, 0,
    "Sound cues (sample): hook sting at 0:00 under the caption, natural sound rises Shot 3, music shift at Shot 6, quiet room tone Shot 8, payoff resolve Shot 9; dialogue always on top, music ducked -12 dB under voice, 0.3s crossfades at every join, final mix -14 LUFS.");
  return lines.join("\n");
}
function buildStudioSetupExport(input){
  const src = input && typeof input === "object" ? input : {};
  const allAgents = Array.isArray(src.agents) ? src.agents : [];
  const usedIds = new Set(BUILTIN_AGENT_IDS);
  return {
    schema: SETUP_SCHEMA,
    version: SETUP_VERSION,
    exportedAt: cleanString(src.exportedAt, 40) || new Date().toISOString(),
    settings: {
      provider: PROVIDERS[src.provider] ? src.provider : "openai",
      model: cleanString(src.model, 200),
      endpoint: sanitizeEndpoint(src.endpoint)
    },
    thinking: Object.fromEntries(allAgents
      .filter(a => a && typeof a.id === "string" && THINKING[a.thinking])
      .map(a => [cleanString(a.id, 80), a.thinking])),
    customAgents: allAgents.filter(a => a && !a.builtin)
      .map((a, i) => cleanCustomAgent(a, i, usedIds)).filter(Boolean)
    /* Deliberately no key field: src.key / src.apiKey are never copied. */
  };
}
function validateStudioSetupImport(data){
  const errors = [], warnings = [];
  if (!data || typeof data !== "object" || Array.isArray(data))
    return { ok: false, errors: ["File is not a studio setup object."], warnings, strippedSecretFields: [], setup: null };
  const strippedSecretFields = findSecretFields(data);
  if (data.schema !== SETUP_SCHEMA) errors.push(`Expected schema "${SETUP_SCHEMA}".`);
  if (data.version !== SETUP_VERSION) errors.push(`Unsupported setup version: ${String(data.version)}.`);
  const rawSettings = data.settings && typeof data.settings === "object" ? data.settings : {};
  if (!PROVIDERS[rawSettings.provider]) errors.push(`Unknown provider: ${String(rawSettings.provider)}.`);
  const endpoint = sanitizeEndpoint(rawSettings.endpoint);
  if (cleanString(rawSettings.endpoint, 500) && !endpoint)
    warnings.push("Custom endpoint was not a valid http(s) URL and was dropped.");
  const thinking = {};
  if (data.thinking && typeof data.thinking === "object" && !Array.isArray(data.thinking)) {
    Object.entries(data.thinking).forEach(([id, level]) => {
      if (THINKING[level]) thinking[cleanString(id, 80)] = level;
      else warnings.push(`Ignored invalid thinking level for "${cleanString(id, 80)}".`);
    });
  } else if (data.thinking !== undefined) warnings.push("Ignored malformed thinking levels.");
  let customAgents = [];
  if (data.customAgents !== undefined && !Array.isArray(data.customAgents)) {
    errors.push("customAgents must be a list.");
  } else if (Array.isArray(data.customAgents)) {
    if (data.customAgents.length > 100) errors.push("Too many custom agents (max 100 per import).");
    const usedIds = new Set(BUILTIN_AGENT_IDS);
    data.customAgents.slice(0, 100).forEach((raw, i) => {
      const cleaned = cleanCustomAgent(raw, i, usedIds);
      if (cleaned) customAgents.push(cleaned);
      else errors.push(`Custom agent ${i + 1} needs at least a name and a role.`);
    });
  }
  const setup = {
    provider: PROVIDERS[rawSettings.provider] ? rawSettings.provider : "openai",
    model: cleanString(rawSettings.model, 200),
    endpoint, thinking, customAgents
  };
  return { ok: errors.length === 0, errors, warnings, strippedSecretFields, setup };
}
/* Production tags: short user labels on a history production (e.g.
   "client", "vertical", "redo"). Cleaned the same way everywhere they
   are read — history store, backup file, Markdown pack, filter — so a
   poisoned input can never smuggle a key in as a "tag": only plain
   strings are accepted (objects are ignored, so {apiKey: ...} yields
   nothing), secret-looking values are dropped WHOLE before any length
   cap could truncate a pasted key into a leaking prefix, and the rest
   are trimmed, de-duplicated case-insensitively, and capped in count
   and length. Tags are browser-local history data: they travel in the
   history backup and the production pack, never in the setup export. */
const PRODUCTION_TAG_MAX_COUNT = 8;
const PRODUCTION_TAG_MAX_LENGTH = 24;
const SECRET_TAG = /(api[-_ ]?key|secret|token|password|passwd|authorization|credential|bearer\s|private[-_ ]?key)/i;
const SECRET_TAG_VALUE = /^(sk[-_]|sk-ant[-_]|ghp_|gho_|github_pat_|xai-|AIza|AKIA|-----BEGIN)/;
function isSecretLookingTag(raw){
  const value = String(raw == null ? "" : raw).trim();
  if (!value) return false;
  if (SECRET_FIELD.test(value.replace(/^[#\s]+/, ""))) return true;
  if (SECRET_TAG.test(value) || SECRET_TAG_VALUE.test(value.replace(/^[#\s]+/, ""))) return true;
  /* A long unbroken token-like string is key-shaped, not a label. */
  if (!/\s/.test(value) && value.length >= 32 && /^[A-Za-z0-9_\-+/=.]+$/.test(value)) return true;
  if (/^[0-9a-fA-F]{32,}$/.test(value)) return true;
  return false;
}
function cleanProductionTag(value){
  if (typeof value !== "string") return "";
  const raw = value.trim();
  if (!raw || isSecretLookingTag(raw)) return "";
  const cleaned = raw.replace(/^#+/, "").replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} \-_&+.]/gu, "").replace(/\s+/g, " ").trim()
    .replace(/^[-_&+.]+|[-_&+.]+$/g, "").slice(0, PRODUCTION_TAG_MAX_LENGTH)
    .replace(/[-_&+.\s]+$/g, "").trim();
  return cleaned && !isSecretLookingTag(cleaned) ? cleaned : "";
}
/* Accepts a list of tags or one comma-separated string (the edit box).
   First spelling wins on case-insensitive duplicates. */
function cleanProductionTags(input){
  const rawList = Array.isArray(input) ? input
    : (typeof input === "string" ? input.split(",") : []);
  const seen = new Set(), tags = [];
  rawList.forEach(raw => {
    if (tags.length >= PRODUCTION_TAG_MAX_COUNT) return;
    const tag = cleanProductionTag(raw);
    if (!tag || seen.has(tag.toLowerCase())) return;
    seen.add(tag.toLowerCase());
    tags.push(tag);
  });
  return tags;
}
function parseProductionTagsInput(text){ return cleanProductionTags(text); }
function mergeProductionTags(a, b){
  return cleanProductionTags([...cleanProductionTags(a), ...cleanProductionTags(b)]);
}
function cleanProductionTagFilter(value){
  const tags = cleanProductionTags(typeof value === "string" ? [value] : value);
  return tags.length ? tags[0] : "";
}
function productionTagsText(tags){
  return cleanProductionTags(tags).join(", ");
}

/* Custom title: an optional user-chosen name for one history
   production, shown instead of the film idea as its heading (the idea
   itself is never changed). Cleaned the same way everywhere it is read
   — history store, backup file, Markdown pack, search, Compare — so a
   poisoned input can never smuggle a key in as a "title": only plain
   strings are accepted (objects are ignored, so {apiKey: ...} yields
   nothing), secret-looking tokens are dropped/redacted WHOLE before
   any length cap could truncate a pasted key into a leaking prefix
   (known key prefixes, credential assignments, Bearer tokens, URL
   credentials and long unbroken token-like strings), whitespace and
   control characters are collapsed, and the result is capped in
   length. A title that is only secret-looking text cleans to "" —
   which is also what clearing the title box stores, restoring the
   film idea as the default heading. Ordinary words are not punished:
   "The Secret Garden" stays a title. Titles are browser-local history
   data: they travel in the history backup and the production pack,
   never in the setup export. */
const PRODUCTION_TITLE_MAX_LENGTH = 80;
function cleanProductionTitle(value){
  if (typeof value !== "string") return "";
  let title = value.replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim();
  if (!title || SECRET_FIELD.test(title)) return "";
  title = title
    .replace(/-----BEGIN[^-]*-----/g, "[redacted]")
    .replace(/\bhttps?:\/\/[^\s/@]+(?::[^\s/@]*)?@/gi, "https://[redacted]@")
    .replace(/\b(api[-_ ]?key|secret|token|password|passwd|authorization|credential|private[-_ ]?key)\b\s*(?:is|:|=)\s*\S+/gi, "$1: [redacted]")
    .replace(/\bbearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(sk-ant|sk|ghp|gho|github_pat|xai|AIza|AKIA)[-_A-Za-z0-9]{6,}\b/g, "[redacted]")
    .replace(/\b[A-Za-z0-9_\-+/=.]{32,}\b/g, "[redacted]")
    .replace(/\s+/g, " ").trim();
  if (!title || SECRET_FIELD.test(title)) return "";
  if (title.includes("[redacted]")
      && !title.replace(/\[redacted\]/g, "").replace(/[^\p{L}\p{N}]/gu, ""))
    return "";
  return Array.from(title).slice(0, PRODUCTION_TITLE_MAX_LENGTH).join("").trim();
}

/* Private note: an optional user-written note on one history
   production (what to redo, what the client said, which take won).
   Cleaned exactly like the custom title everywhere it is read —
   history store, backup file, Markdown pack, search, Compare — so a
   poisoned input can never smuggle a key in as a "note": only plain
   strings are accepted (objects are ignored, so {apiKey: ...} yields
   nothing), secret-looking tokens are dropped/redacted WHOLE before
   any length cap could truncate a pasted key into a leaking prefix
   (known key prefixes, credential assignments, Bearer <redacted>, URL
   credentials and long unbroken token-like strings), control
   characters are removed, runs of spaces/tabs and blank lines are
   collapsed (single line breaks are kept, so a note can be a few
   lines), and the result is capped in length. A note that is only
   secret-looking text cleans to "" — which is also what clearing the
   note box stores. Ordinary words are not punished: "the secret
   garden scene needs a redo" stays a note. Notes are browser-local
   history data: they travel in the history backup and the production
   pack (files the user downloads on purpose), never in the setup
   export, and are never sent to a provider. */
const PRODUCTION_NOTE_MAX_LENGTH = 500;
function cleanProductionNote(value){
  if (typeof value !== "string") return "";
  let note = value.replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n").trim();
  if (!note || SECRET_FIELD.test(note)) return "";
  note = note
    .replace(/-----BEGIN[^-]*-----/g, "[redacted]")
    .replace(/\bhttps?:\/\/[^\s/@]+(?::[^\s/@]*)?@/gi, "https://[redacted]@")
    .replace(/\b(api[-_ ]?key|secret|token|password|passwd|authorization|credential|private[-_ ]?key)\b\s*(?:is|:|=)\s*\S+/gi, "$1: [redacted]")
    .replace(/\bbearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(sk-ant|sk|ghp|gho|github_pat|xai|AIza|AKIA)[-_A-Za-z0-9]{6,}\b/g, "[redacted]")
    .replace(/\b[A-Za-z0-9_\-+/=.]{32,}\b/g, "[redacted]")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n").trim();
  if (!note || SECRET_FIELD.test(note)) return "";
  /* Only redaction labels left ("Bearer [redacted]", "api key:
     [redacted]") is still wholly secret-looking: drop it whole. */
  if (note.includes("[redacted]")
      && !note.replace(/\[redacted\]/g, "")
        .replace(/\b(api[-_ ]?key|secret|token|password|passwd|authorization|credential|private[-_ ]?key|bearer)\b/gi, "")
        .replace(/[^\p{L}\p{N}]/gu, ""))
    return "";
  return Array.from(note).slice(0, PRODUCTION_NOTE_MAX_LENGTH).join("").trim();
}
/* A private note in Markdown: cleaned first, then Markdown punctuation
   escaped line by line (line breaks kept) so a note can never become
   a heading, link, image embed or list in the downloaded file. */
function markdownNoteText(value){
  return cleanProductionNote(value).split("\n").map(line =>
    line.replace(/([\\`*_{}\[\]()<>#|])/g, "\\$1")
      .replace(/^(\s*)([-+>]|\d+[.)])(\s)/, "$1\\$2$3")).join("\n");
}

/* Production status: where one history production sits in the user's
   own workflow (idea -> in progress -> ready to shoot -> shooting ->
   editing -> done, or shelved). A fixed allowlist, cleaned the same
   way everywhere it is read — history store, backup file, Markdown
   pack, search, filter, stats, Compare — so a poisoned input can
   never smuggle anything in as a "status": only plain strings are
   accepted (objects are ignored, so {apiKey: ...} yields nothing),
   the value is normalised (case, spaces/underscores/hyphens) and
   must match a known status or a documented alias, and anything
   else — unknown words, secret-looking text, a pasted key — cleans
   to "" (no status set), which is also what choosing "No status"
   stores. Statuses are browser-local history data: they travel in
   the history backup and the production pack, never in the setup
   export, and are never sent to a provider. */
const PRODUCTION_STATUSES = ["idea", "in-progress", "ready", "shooting",
  "editing", "done", "shelved"];
const PRODUCTION_STATUS_LABELS = { idea: "Idea", "in-progress": "In progress",
  ready: "Ready to shoot", shooting: "Shooting", editing: "Editing",
  done: "Done", shelved: "Shelved" };
const PRODUCTION_STATUS_ALIASES = { "ready-to-shoot": "ready",
  "wip": "in-progress", "complete": "done", "completed": "done",
  "finished": "done", "published": "done", "paused": "shelved",
  "on-hold": "shelved" };
function cleanProductionStatus(value){
  if (typeof value !== "string") return "";
  const key = value.trim().toLowerCase()
    .replace(/[\s_]+/g, "-").replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  if (PRODUCTION_STATUSES.includes(key)) return key;
  return PRODUCTION_STATUS_ALIASES[key] || "";
}
function productionStatusLabel(value){
  return PRODUCTION_STATUS_LABELS[cleanProductionStatus(value)] || "";
}
/* Status filter: "all" (default), "unset" (no status set), or one
   known status. Junk/secret-looking values clean to "all". */
function cleanHistoryStatusFilter(value){
  if (value === "unset") return "unset";
  return cleanProductionStatus(value) || "all";
}

/* Production priority: how much one history production matters right
   now (low -> normal -> high -> urgent), separate from its workflow
   status. Same fixed-allowlist cleaning everywhere it is read —
   history store, backup file, Markdown pack, search, filter, stats,
   Compare — so a poisoned input can never smuggle anything in as a
   "priority": only plain strings are accepted (objects/numbers are
   ignored, so {apiKey: ...} or 1 yields nothing), the value is
   normalised (case, spaces/underscores/hyphens) and must match a
   known priority or a documented plain alias, and anything else —
   unknown words, secret-looking text, a pasted key — cleans to ""
   (no priority set), which is also what choosing "No priority"
   stores. Priorities are browser-local history data: they travel in
   the history backup and the production pack, never in the setup
   export, and are never sent to a provider. */
const PRODUCTION_PRIORITIES = ["low", "normal", "high", "urgent"];
const PRODUCTION_PRIORITY_LABELS = { low: "Low", normal: "Normal",
  high: "High", urgent: "Urgent" };
const PRODUCTION_PRIORITY_ALIASES = { "low-priority": "low",
  "lowest": "low", "minor": "low", "normal-priority": "normal",
  "medium": "normal", "standard": "normal", "default": "normal",
  "high-priority": "high", "important": "high",
  "urgent-priority": "urgent", "top-priority": "urgent",
  "critical": "urgent", "asap": "urgent" };
function cleanProductionPriority(value){
  if (typeof value !== "string") return "";
  const key = value.trim().toLowerCase()
    .replace(/[\s_]+/g, "-").replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  if (PRODUCTION_PRIORITIES.includes(key)) return key;
  return PRODUCTION_PRIORITY_ALIASES[key] || "";
}
function productionPriorityLabel(value){
  return PRODUCTION_PRIORITY_LABELS[cleanProductionPriority(value)] || "";
}
/* Priority filter: "all" (default), "unset" (no priority set), or one
   known priority. Junk/secret-looking values clean to "all". */
function cleanHistoryPriorityFilter(value){
  if (value === "unset") return "unset";
  return cleanProductionPriority(value) || "all";
}

/* Production due date / deadline: an optional calendar date one
   history production is due by, separate from its workflow status
   and priority. Cleaned the same way everywhere it is read — history
   store, backup file, Markdown pack, search, filter, stats, Compare
   — so a poisoned input can never smuggle anything in as a
   "deadline": only a plain string holding a real calendar date in
   exact YYYY-MM-DD form is accepted (objects/numbers are ignored,
   so {apiKey: ...} or 20261226 yields nothing), and anything else —
   other formats, datetimes, impossible dates like 2026-02-30,
   secret-looking text, a pasted key — cleans to "" (no deadline),
   which is also what clearing the date input stores. Deadlines are
   browser-local history data: they travel in the history backup and
   the production pack, never in the setup export, and are never
   sent to a provider. Overdue/today/upcoming are computed against
   the local calendar day at read time and are never stored. */
function cleanProductionDueDate(value){
  if (typeof value !== "string") return "";
  const raw = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return "";
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return "";
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30,
    31, 31, 30, 31, 30, 31][month - 1];
  return day <= daysInMonth ? raw : "";
}
/* Local calendar day as YYYY-MM-DD. Accepts a Date, an already-clean
   YYYY-MM-DD string (for tests/callers pinning "today"), or nothing
   for the real local today. */
function localDateString(now){
  const pinned = cleanProductionDueDate(now);
  if (pinned) return pinned;
  const date = now instanceof Date && !isNaN(now) ? now : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function productionDueDateState(value, now){
  const due = cleanProductionDueDate(value);
  if (!due) return "";
  const today = localDateString(now);
  return due < today ? "overdue" : due === today ? "today" : "upcoming";
}
function productionDueDateLabel(value, now){
  const due = cleanProductionDueDate(value);
  if (!due) return "";
  const state = productionDueDateState(due, now);
  return state === "overdue" ? `Overdue — due ${due}`
    : state === "today" ? `Due today — ${due}` : `Due ${due}`;
}
/* Deadline filter: "all" (default), "overdue", "today" (due today),
   "upcoming" (due after today), or "unset" (no deadline).
   Junk/secret-looking values clean to "all". */
const PRODUCTION_DUE_DATE_FILTERS = ["all", "overdue", "today", "upcoming", "unset"];
function cleanHistoryDueDateFilter(value){
  if (typeof value !== "string") return "all";
  const key = value.trim().toLowerCase()
    .replace(/[\s_]+/g, "-").replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  if (PRODUCTION_DUE_DATE_FILTERS.includes(key)) return key;
  if (key === "due-today") return "today";
  if (key === "no-deadline" || key === "none") return "unset";
  return "all";
}

/* Production progress: how far one history production has got, as a
   whole percent 0-100, separate from its workflow status. Cleaned the
   same way everywhere it is read — history store, backup file,
   Markdown pack, search, filter, stats, Compare — so a poisoned input
   can never smuggle anything in as "progress": only an integer number
   0-100, or a plain string of digits with an optional trailing %,
   is accepted (objects/booleans are ignored, so {apiKey: ...} or true
   yields nothing), and anything else — decimals, negatives, over 100,
   secret-looking text, a pasted key — cleans to "" (no progress set),
   which is also what clearing the input stores. Note 0 is a real set
   value (not started), distinct from "" (unset). Progress is
   browser-local history data: it travels in the history backup and
   the production pack, never in the setup export, and is never sent
   to a provider. */
function cleanProductionProgress(value){
  if (typeof value === "number")
    return Number.isInteger(value) && value >= 0 && value <= 100 ? value : "";
  if (typeof value !== "string") return "";
  const match = /^(\d{1,3})\s*%?$/.exec(value.trim());
  if (!match) return "";
  const percent = Number(match[1]);
  return percent <= 100 ? percent : "";
}
function productionProgressState(value){
  const progress = cleanProductionProgress(value);
  if (progress === "") return "";
  return progress === 0 ? "not-started"
    : progress === 100 ? "complete" : "in-progress";
}
function productionProgressLabel(value){
  const progress = cleanProductionProgress(value);
  if (progress === "") return "";
  return progress === 0 ? "Progress: 0% (not started)"
    : progress === 100 ? "Progress: 100% (complete)"
    : `Progress: ${progress}%`;
}
/* Progress filter: "all" (default), "not-started" (0%), "in-progress"
   (1-99%), "complete" (100%), or "unset" (no progress set).
   Junk/secret-looking values clean to "all". */
const PRODUCTION_PROGRESS_FILTERS = ["all", "not-started", "in-progress", "complete", "unset"];
function cleanHistoryProgressFilter(value){
  if (typeof value !== "string") return "all";
  const key = value.trim().toLowerCase()
    .replace(/[\s_]+/g, "-").replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  if (PRODUCTION_PROGRESS_FILTERS.includes(key)) return key;
  if (key === "no-progress" || key === "none") return "unset";
  if (key === "done" || key === "finished") return "complete";
  if (key === "started") return "in-progress";
  return "all";
}

/* Production assignee: who is responsible for one history production
   (a name or role, e.g. "Ali — editor"). Cleaned the same way
   everywhere it is read — history store, backup file, Markdown pack,
   search, filter, stats, Compare — so a poisoned input can never
   smuggle a key in as an "assignee": only plain strings are accepted
   (objects/numbers are ignored, so {apiKey: ...} or 1 yields
   nothing), whitespace and control characters are collapsed, the
   result is capped in length, and secret-looking values are dropped
   WHOLE before the cap could truncate a pasted key into a leaking
   prefix (secret field names, credential words/assignments, Bearer
   <token>, URL credentials, known key prefixes and long unbroken
   token-like strings) — they clean to "" (no assignee set), which is
   also what clearing the input stores. Ordinary words are not
   punished: "Secretary" stays an assignee. Assignees are
   browser-local history data: they travel in the history backup and
   the production pack, never in the setup export, and are never sent
   to a provider. */
const PRODUCTION_ASSIGNEE_MAX_LENGTH = 60;
const SECRET_ASSIGNEE = /\b(api[-_ ]?key|secret|token|password|passwd|authorization|credential|private[-_ ]?key)\b/i;
function cleanProductionAssignee(value){
  if (typeof value !== "string") return "";
  const assignee = value.replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim();
  if (!assignee || SECRET_FIELD.test(assignee)) return "";
  if (SECRET_ASSIGNEE.test(assignee) || /\bbearer\s+\S+/i.test(assignee)
      || /-----BEGIN/.test(assignee)
      || /\bhttps?:\/\/[^\s/@]+(?::[^\s/@]*)?@/i.test(assignee)
      || /\b(sk-ant|sk|ghp|gho|github_pat|xai|AIza|AKIA)[-_A-Za-z0-9]{6,}\b/.test(assignee)
      || /\b[A-Za-z0-9_\-+/=.]{32,}\b/.test(assignee)
      || /^[0-9a-fA-F]{32,}$/.test(assignee))
    return "";
  return Array.from(assignee).slice(0, PRODUCTION_ASSIGNEE_MAX_LENGTH)
    .join("").trim();
}
function productionAssigneeLabel(value){
  const assignee = cleanProductionAssignee(value);
  return assignee ? `Assignee: ${assignee}` : "";
}
/* Assignee filter: "all" (default), "unset" (no assignee set), or
   "assignee:<name>" for one assignee present in history (the prefix
   keeps a person literally called "all" or "unset" filterable; a
   plain name is also accepted). Matching is case-insensitive.
   Junk/secret-looking values clean to "all". */
function cleanHistoryAssigneeFilter(value){
  if (typeof value !== "string") return "all";
  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "all") return "all";
  if (/^(unset|no-assignee|none)$/i.test(raw)) return "unset";
  const name = cleanProductionAssignee(
    raw.toLowerCase().startsWith("assignee:") ? raw.slice(9) : raw);
  return name ? `assignee:${name}` : "all";
}
/* An assignee in Markdown: cleaned first, then Markdown punctuation
   escaped so a name can never become a heading, link or image embed
   in the downloaded file. */
function markdownAssigneeText(value){
  return cleanProductionAssignee(value).replace(/([\\`*_{}\[\]()<>#|])/g, "\\$1");
}

/* Production budget: how much money one history production is
   budgeted at, as an amount plus a 3-letter currency code (e.g.
   { amount: 50000, currency: "PKR" }), separate from its status,
   priority, deadline, progress and assignee. Cleaned the same way
   everywhere it is read — history store, backup file, Markdown pack,
   search, filter, stats, Compare — so a poisoned input can never
   smuggle anything in as a "budget": only a plain object holding
   exactly a finite non-negative amount (a number, or a plain numeric
   string with at most two decimal places; rounded to cents and
   capped at a sane maximum) and a currency code on the ISO 4217
   allowlist (Intl.supportedValuesOf where available, otherwise the
   strict three-letter pattern) is accepted. Anything else — a
   negative, infinite, over-cap or non-numeric amount, a missing or
   non-allowlisted currency, secret-looking text, a pasted key, or an
   object carrying a secret-named field such as apiKey — cleans to
   "" (no budget set), which is also what clearing the inputs
   stores. Note an amount of 0 is a real set value (a zero budget),
   distinct from "" (unset). Budgets are browser-local history data:
   they travel in the history backup and the production pack, never
   in the setup export, and are never sent to a provider. Totals in
   stats are summed per currency only — amounts in different
   currencies are never added together or converted. */
const PRODUCTION_BUDGET_MAX_AMOUNT = 1000000000000;
const PRODUCTION_BUDGET_CURRENCIES = (() => {
  try {
    return typeof Intl !== "undefined"
      && typeof Intl.supportedValuesOf === "function"
      ? new Set(Intl.supportedValuesOf("currency")) : null;
  } catch (e) { return null; }
})();
function cleanProductionBudgetCurrency(value){
  if (typeof value !== "string") return "";
  const currency = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return "";
  if (PRODUCTION_BUDGET_CURRENCIES
      && !PRODUCTION_BUDGET_CURRENCIES.has(currency)) return "";
  return currency;
}
function cleanProductionBudgetAmount(value){
  let amount;
  if (typeof value === "number") amount = value;
  else if (typeof value === "string"
      && /^\d{1,13}(\.\d{1,2})?$/.test(value.trim()))
    amount = Number(value.trim());
  else return "";
  if (!Number.isFinite(amount) || amount < 0
      || amount > PRODUCTION_BUDGET_MAX_AMOUNT) return "";
  return Math.round(amount * 100) / 100;
}
function cleanProductionBudget(value){
  if (!value || typeof value !== "object" || Array.isArray(value))
    return "";
  if (Object.keys(value).some(key => SECRET_FIELD.test(key))) return "";
  const amount = cleanProductionBudgetAmount(value.amount);
  const currency = cleanProductionBudgetCurrency(value.currency);
  if (amount === "" || !currency) return "";
  return { amount, currency };
}
function formatProductionBudgetAmount(amount){
  return Number(amount).toLocaleString("en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function productionBudgetLabel(value){
  const budget = cleanProductionBudget(value);
  return budget
    ? `Budget: ${budget.currency} ${formatProductionBudgetAmount(budget.amount)}`
    : "";
}
function sameProductionBudget(a, b){
  const left = cleanProductionBudget(a), right = cleanProductionBudget(b);
  if (!left || !right) return left === right;
  return left.amount === right.amount && left.currency === right.currency;
}
/* Budget filter: "all" (default), "set" (a budget is set), "unset"
   (no budget set), or "currency:<CODE>" for one currency in use (a
   plain 3-letter code is also accepted). Junk/secret-looking values
   clean to "all". */
function cleanHistoryBudgetFilter(value){
  if (typeof value !== "string") return "all";
  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "all") return "all";
  if (/^(unset|no-budget|none)$/i.test(raw)) return "unset";
  if (/^(set|has-budget|budget-set)$/i.test(raw)) return "set";
  const currency = cleanProductionBudgetCurrency(
    raw.toLowerCase().startsWith("currency:") ? raw.slice(9) : raw);
  return currency ? `currency:${currency}` : "all";
}

/* Production location: where one history production is set or shot
   (a place name, e.g. "Lake Lucerne, Switzerland"), separate from its
   status, priority, deadline, progress, assignee and budget. Cleaned
   the same way everywhere it is read — history store, backup file,
   Markdown pack, search, filter, stats, Compare — so a poisoned input
   can never smuggle a key in as a "location": only plain strings are
   accepted (objects/numbers are ignored, so {apiKey: ...} or 1 yields
   nothing), whitespace and control characters are collapsed, the
   result is capped in length, and secret-looking values are dropped
   WHOLE before the cap could truncate a pasted key into a leaking
   prefix (the same secret-looking check the assignee uses: secret
   field names, credential words/assignments, Bearer <token>, URL
   credentials, known key prefixes and long unbroken token-like
   strings) — they clean to "" (no location set), which is also what
   clearing the input stores. Ordinary words are not punished:
   "Secretary's office" stays a location. Locations are browser-local
   history data: they travel in the history backup and the production
   pack, never in the setup export, and are never sent to a provider. */
const PRODUCTION_LOCATION_MAX_LENGTH = 80;
function cleanProductionLocation(value){
  if (typeof value !== "string") return "";
  const location = value.replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim();
  if (!location || SECRET_FIELD.test(location)) return "";
  if (SECRET_ASSIGNEE.test(location) || /\bbearer\s+\S+/i.test(location)
      || /-----BEGIN/.test(location)
      || /\bhttps?:\/\/[^\s/@]+(?::[^\s/@]*)?@/i.test(location)
      || /\b(sk-ant|sk|ghp|gho|github_pat|xai|AIza|AKIA)[-_A-Za-z0-9]{6,}\b/.test(location)
      || /\b[A-Za-z0-9_\-+/=.]{32,}\b/.test(location)
      || /^[0-9a-fA-F]{32,}$/.test(location))
    return "";
  return Array.from(location).slice(0, PRODUCTION_LOCATION_MAX_LENGTH)
    .join("").trim();
}
function productionLocationLabel(value){
  const location = cleanProductionLocation(value);
  return location ? `Location: ${location}` : "";
}
/* Location filter: "all" (default), "unset" (no location set), or
   "location:<name>" for one location present in history (the prefix
   keeps a place literally called "all" or "unset" filterable; a plain
   name is also accepted). Matching is case-insensitive.
   Junk/secret-looking values clean to "all". */
function cleanHistoryLocationFilter(value){
  if (typeof value !== "string") return "all";
  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "all") return "all";
  if (/^(unset|no-location|none)$/i.test(raw)) return "unset";
  const name = cleanProductionLocation(
    raw.toLowerCase().startsWith("location:") ? raw.slice(9) : raw);
  return name ? `location:${name}` : "all";
}
/* A location in Markdown: cleaned first, then Markdown punctuation
   escaped so a place name can never become a heading, link or image
   embed in the downloaded file. */
function markdownLocationText(value){
  return cleanProductionLocation(value).replace(/([\\`*_{}\[\]()<>#|])/g, "\\$1");
}

/* Production client: who one history production is for (a client or
   customer name, e.g. "City Bakery"), separate from its status,
   priority, deadline, progress, assignee, budget and location.
   Cleaned the same way everywhere it is read — history store, backup
   file, Markdown pack, search, filter, stats, Compare — so a poisoned
   input can never smuggle a key in as a "client": only plain strings
   are accepted, whitespace and control characters are collapsed, the
   result is capped in length, and secret-looking values are dropped
   WHOLE before the cap could truncate a pasted key into a leaking
   prefix (the same secret-looking check the location uses) — they
   clean to "" (no client set), which is also what clearing the input
   stores. Clients are browser-local history data: they travel in the
   history backup and the production pack, never in the setup export,
   and are never sent to a provider. */
const PRODUCTION_CLIENT_MAX_LENGTH = 80;
function cleanProductionClient(value){
  if (typeof value !== "string") return "";
  const client = value.replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim();
  if (!client || SECRET_FIELD.test(client)) return "";
  if (SECRET_ASSIGNEE.test(client) || /\bbearer\s+\S+/i.test(client)
      || /-----BEGIN/.test(client)
      || /\bhttps?:\/\/[^\s/@]+(?::[^\s/@]*)?@/i.test(client)
      || /\b(sk-ant|sk|ghp|gho|github_pat|xai|AIza|AKIA)[-_A-Za-z0-9]{6,}\b/.test(client)
      || /\b[A-Za-z0-9_\-+/=.]{32,}\b/.test(client)
      || /^[0-9a-fA-F]{32,}$/.test(client))
    return "";
  return Array.from(client).slice(0, PRODUCTION_CLIENT_MAX_LENGTH)
    .join("").trim();
}
function productionClientLabel(value){
  const client = cleanProductionClient(value);
  return client ? `Client: ${client}` : "";
}
/* Client filter: "all" (default), "unset" (no client set), or
   "client:<name>" for one client present in history (the prefix
   keeps a client literally called "all" or "unset" filterable; a
   plain name is also accepted). Matching is case-insensitive.
   Junk/secret-looking values clean to "all". */
function cleanHistoryClientFilter(value){
  if (typeof value !== "string") return "all";
  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "all") return "all";
  if (/^(unset|no-client|none)$/i.test(raw)) return "unset";
  const name = cleanProductionClient(
    raw.toLowerCase().startsWith("client:") ? raw.slice(7) : raw);
  return name ? `client:${name}` : "all";
}
/* A client in Markdown: cleaned first, then Markdown punctuation
   escaped so a client name can never become a heading, link or
   image embed in the downloaded file. */
function markdownClientText(value){
  return cleanProductionClient(value).replace(/([\\`*_{}\[\]()<>#|])/g, "\\$1");
}

/* Production pack: one Markdown file for the production on screen or a
   saved history production — film idea, date, mode, provider/model and
   usage summary when present, Judge verdict, conversation, every agent
   document in production order, and any reward stars. Only the known
   fields below are ever picked: an API key, secret/token field, endpoint
   (which could carry credentials) or settings object in the input is
   ignored by construction, so none of them can reach the downloaded file.
   Building/downloading a pack is local-only (Blob), so Demo mode still
   makes zero network requests. */
function cleanPackLine(value, max){
  return cleanString(value, max || 200).replace(/\s+/g, " ").trim();
}
/* A custom title in Markdown: cleaned first, then Markdown punctuation
   escaped so a title can never become a heading, link or image embed
   in the downloaded file. */
function markdownTitleText(value){
  return cleanProductionTitle(value).replace(/([\\`*_{}\[\]()<>#|])/g, "\\$1");
}
function cleanPackDate(value){
  const raw = cleanString(value, 40);
  return raw && !isNaN(Date.parse(raw)) ? new Date(raw).toISOString() : "";
}
/* Filename slug from the idea: accents folded, only a-z0-9 and single
   hyphens survive, capped so the filename stays short. */
function slugifyPackIdea(idea){
  const slug = String(idea == null ? "" : idea)
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 48).replace(/-+$/g, "");
  return slug || "production";
}
function productionPackFilename(idea, date){
  const day = cleanPackDate(date).slice(0, 10);
  return `studio-chat-${slugifyPackIdea(idea)}${day ? "-" + day : ""}.md`;
}
/* Usage summary for the pack, from the session meter's per-agent character
   counts. Only agents with usage are listed; returns null when there is
   nothing to report. Token counts are the same chars/4 estimates as the
   meter, and cost is included only when numeric prices are supplied. */
function buildUsageSummary(usageByAgent, agentsList, prices){
  const usageMap = usageByAgent && typeof usageByAgent === "object" ? usageByAgent : {};
  const inputPrice = prices ? parseUsagePrice(prices.input) : null;
  const outputPrice = prices ? parseUsagePrice(prices.output) : null;
  const hasPrices = inputPrice !== null && outputPrice !== null;
  const lines = [];
  (Array.isArray(agentsList) ? agentsList : []).forEach(a => {
    if (!a || typeof a.id !== "string") return;
    const t = usageEntryTokens(usageMap[a.id]);
    if (!t.total) return;
    lines.push({ agent: cleanPackLine(a.name, 80) || "Agent",
      inputTokens: t.input, outputTokens: t.output,
      cost: hasPrices ? usageEntryCost(usageMap[a.id], { input: inputPrice, output: outputPrice }) : null });
  });
  if (!lines.length) return null;
  return { lines,
    inputTokens: lines.reduce((sum, l) => sum + l.inputTokens, 0),
    outputTokens: lines.reduce((sum, l) => sum + l.outputTokens, 0),
    cost: hasPrices ? lines.reduce((sum, l) => sum + l.cost, 0) : null };
}
function cleanPackUsageSummary(raw){
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.lines)) return null;
  const num = (v) => Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0;
  const lines = raw.lines.slice(0, 100).map(l => ({
    agent: cleanPackLine(l && l.agent, 80) || "Agent",
    inputTokens: Math.round(num(l && l.inputTokens)),
    outputTokens: Math.round(num(l && l.outputTokens)),
    cost: l && l.cost !== null && l.cost !== undefined && Number.isFinite(Number(l.cost)) && Number(l.cost) >= 0
      ? Number(l.cost) : null
  })).filter(l => l.inputTokens + l.outputTokens > 0);
  if (!lines.length) return null;
  return { lines,
    inputTokens: lines.reduce((sum, l) => sum + l.inputTokens, 0),
    outputTokens: lines.reduce((sum, l) => sum + l.outputTokens, 0),
    cost: lines.every(l => l.cost !== null) ? lines.reduce((sum, l) => sum + l.cost, 0) : null };
}
function formatUsageSummaryMarkdown(rawSummary, note){
  const summary = cleanPackUsageSummary(rawSummary);
  if (!summary) return [];
  const costText = (cost) => cost === null ? "" : ` · $${cost.toFixed(4)} est.`;
  const lines = ["## Usage summary (estimate)", "",
    "Estimated tokens (characters ÷ 4 heuristic, same as the in-app meter) — not your provider's bill." +
    (cleanPackLine(note, 200) ? " " + cleanPackLine(note, 200) : ""), ""];
  summary.lines.forEach(l => lines.push(
    `- **${l.agent}**: ~${l.inputTokens.toLocaleString("en-US")} in · ~${l.outputTokens.toLocaleString("en-US")} out tokens${costText(l.cost)}`));
  lines.push(`- **Total**: ~${summary.inputTokens.toLocaleString("en-US")} in · ~${summary.outputTokens.toLocaleString("en-US")} out = ~${(summary.inputTokens + summary.outputTokens).toLocaleString("en-US")} tokens${costText(summary.cost)}`, "");
  return lines;
}
function buildMarkdownPack(input){
  const src = input && typeof input === "object" ? input : {};
  const conversation = Array.isArray(src.conversation) ? src.conversation : [];
  const docs = Array.isArray(src.documents) ? src.documents : [];
  const idea = cleanString(src.idea, 2000);
  const date = cleanPackDate(src.date) || cleanPackDate(src.createdAt) || cleanPackDate(src.productionDate);
  const exportedAt = cleanPackDate(src.exportedAt);
  const mode = src.mode === "live" ? "live" : src.mode === "demo" ? "demo" : "";
  const rawProvider = cleanPackLine(src.providerLabel || src.provider, 80);
  const providerLabel = rawProvider && !isSecretLookingTag(rawProvider) ? rawProvider : "";
  const rawModel = mode === "demo" ? "" : cleanPackLine(src.model, 200);
  const model = rawModel && !SECRET_FIELD.test(rawModel) && !SECRET_TAG.test(rawModel)
    && !SECRET_TAG_VALUE.test(rawModel) ? rawModel : "";
  const verdict = parseVerdict(docs.map(d => ({ text: String((d && d.text) || "") })), src.verdict);
  const tags = cleanProductionTags(src.tags);
  const customTitle = cleanProductionTitle(src.customTitle);
  const privateNote = cleanProductionNote(src.privateNote);
  const productionStatus = cleanProductionStatus(src.productionStatus);
  const productionPriority = cleanProductionPriority(src.productionPriority);
  const productionDueDate = cleanProductionDueDate(src.productionDueDate);
  const productionProgress = cleanProductionProgress(src.productionProgress);
  const productionAssignee = cleanProductionAssignee(src.productionAssignee);
  const productionBudget = cleanProductionBudget(src.productionBudget);
  const productionLocation = cleanProductionLocation(src.productionLocation);
  const productionClient = cleanProductionClient(src.productionClient);
  const lines = ["# Studio Chat — Production Pack", "", "## Film idea", "",
    idea || "_No film idea recorded._", "", "## Production details", ""];
  if (customTitle) lines.push(`- **Title:** ${markdownTitleText(customTitle)}`);
  if (date) lines.push(`- **Date:** ${date}`);
  if (exportedAt) lines.push(`- **Pack downloaded:** ${exportedAt}`);
  if (mode) lines.push(`- **Mode:** ${mode === "live" ? "Live" : "Demo (simulated locally, zero network requests)"}`);
  if (providerLabel) lines.push(`- **Provider:** ${providerLabel}`);
  else if (mode === "demo") lines.push("- **Provider:** none (Demo mode)");
  if (model) lines.push(`- **Model:** \`${model.replace(/`/g, "")}\``);
  lines.push(`- **Judge verdict:** ${verdict ? `**${verdict}**` : "not recorded yet"}`);
  if (productionStatus)
    lines.push(`- **Status:** ${productionStatusLabel(productionStatus)}`);
  if (productionPriority)
    lines.push(`- **Priority:** ${productionPriorityLabel(productionPriority)}`);
  if (productionDueDate)
    lines.push(`- **Deadline:** ${productionDueDate}`);
  if (productionProgress !== "")
    lines.push(`- **Progress:** ${productionProgress}%`);
  if (productionAssignee)
    lines.push(`- **Assignee:** ${markdownAssigneeText(productionAssignee)}`);
  if (productionBudget)
    lines.push(`- **Budget:** ${productionBudget.currency} ${formatProductionBudgetAmount(productionBudget.amount)}`);
  if (productionLocation)
    lines.push(`- **Location:** ${markdownLocationText(productionLocation)}`);
  if (productionClient)
    lines.push(`- **Client:** ${markdownClientText(productionClient)}`);
  if (tags.length) lines.push(`- **Tags:** ${tags.join(", ")}`);
  lines.push(`- **Documents:** ${docs.length}` +
    (docs.length ? ` (${docs.map(d => cleanPackLine(d && d.agent, 80) || "Agent").join(" → ")})` : ""), "");
  if (privateNote) lines.push("## Private note", "",
    "_Your private note on this production, from Production history — it travels only in files you download._",
    "", markdownNoteText(privateNote), "");
  lines.push("## Judge verdict", "",
    verdict ? `**VERDICT: ${verdict}** — see Judge's QC Gate document below for the full checklist.` +
      (verdict === "FAIL" ? " Fix the named defects before generating." : "")
      : "_No Judge verdict yet — Judge has not gated this production._", "");
  lines.push("## Conversation", "");
  if (conversation.length) conversation.forEach(m =>
    lines.push(`**${cleanPackLine(m && m.who, 80) || "Studio"}:** ${String((m && m.text) || "")}`, ""));
  else lines.push("_No conversation yet._", "");
  lines.push("## Documents (in production order)", "");
  if (docs.length) docs.forEach((d, i) => {
    const stars = d && Number.isInteger(Number(d.stars)) && Number(d.stars) >= 1 && Number(d.stars) <= 5
      ? ` — ${"★".repeat(Number(d.stars))}${"☆".repeat(5 - Number(d.stars))} (${Number(d.stars)}/5)` : "";
    lines.push(`### ${i + 1}. ${cleanPackLine(d && d.agent, 80) || "Agent"} — ${cleanPackLine(d && d.title, 200) || "Document"}${stars}`, "", String((d && d.text) || "").trim(), "");
  });
  else lines.push("_No documents yet — run a production first._", "");
  lines.push(...formatUsageSummaryMarkdown(src.usageSummary, src.usageNote));
  /* Stars are project memory, so their summary may travel in this pack.
     Only pre-formatted summary lines are picked — never settings or keys. */
  const starLines = (Array.isArray(src.starLines) ? src.starLines : [])
    .map(l => cleanString(l, 500)).filter(Boolean);
  if (starLines.length) lines.push(...starLines);
  lines.push("---", "",
    "_Downloaded from Studio Chat. This pack never contains an API key: keys stay in the owner's browser and are sent only to the provider they chose._", "");
  return lines.join("\n");
}
function buildProductionPack(input){ return buildMarkdownPack(input); }
/* Map a saved history entry to pack input, picking known fields only.
   Model/usage ride along only when the cleaned entry really recorded
   them (older entries have neither, and none is invented). */
function productionPackInputFromHistory(entry, exportedAt){
  const src = entry && typeof entry === "object" ? entry : {};
  return {
    idea: src.idea, date: src.createdAt, exportedAt,
    mode: src.mode,
    providerLabel: src.mode === "live" ? cleanHistoryProviderLabel(src.providerLabel) : "",
    verdict: src.verdict,
    model: src.mode === "live" ? cleanHistoryModel(src.model) : "",
    usageSummary: cleanPackUsageSummary(src.usageSummary),
    tags: cleanProductionTags(src.tags),
    customTitle: cleanProductionTitle(src.customTitle),
    privateNote: cleanProductionNote(src.privateNote),
    productionStatus: cleanProductionStatus(src.productionStatus),
    productionPriority: cleanProductionPriority(src.productionPriority),
    productionDueDate: cleanProductionDueDate(src.productionDueDate),
    productionProgress: cleanProductionProgress(src.productionProgress),
    productionAssignee: cleanProductionAssignee(src.productionAssignee),
    productionBudget: cleanProductionBudget(src.productionBudget),
    productionLocation: cleanProductionLocation(src.productionLocation),
    productionClient: cleanProductionClient(src.productionClient),
    conversation: src.conversation, documents: src.documents
  };
}

/* Project memory: last project only, browser-local, separate from settings.
   Only idea/conversation/documents/verdict are ever picked — key-like or
   secret fields in the input are never copied, so they cannot be stored. */
const PROJECT_MEMORY_SCHEMA = "studio-chat-project-memory";
const PROJECT_MEMORY_VERSION = 1;
const PROJECT_MEMORY_KEY = "studioChatProjectMemory";
const PROJECT_MEMORY_CAPS = { idea: 2000, messages: 50, messageText: 1500, documents: 24, documentText: 12000 };
function parseVerdict(documents, explicit){
  if (explicit === "PASS" || explicit === "FAIL") return explicit;
  for (let i = documents.length - 1; i >= 0; i--){
    const m = /VERDICT:\s*(PASS|FAIL)/i.exec(documents[i].text || "");
    if (m) return m[1].toUpperCase();
  }
  return null;
}
function cleanProjectMemoryFields(src){
  const conversation = (Array.isArray(src.conversation) ? src.conversation : [])
    .slice(-PROJECT_MEMORY_CAPS.messages)
    .map(m => ({ who: cleanString(m && m.who, 80) || "Studio",
                 text: cleanString(m && m.text, PROJECT_MEMORY_CAPS.messageText) }))
    .filter(m => m.text);
  const documents = (Array.isArray(src.documents) ? src.documents : [])
    .slice(0, PROJECT_MEMORY_CAPS.documents)
    .map(d => {
      const stars = d && Number.isInteger(Number(d.stars)) && Number(d.stars) >= 1 && Number(d.stars) <= 5
        ? Number(d.stars) : null;
      return { agentId: cleanString(d && d.agentId, 80),
               agent: cleanString(d && d.agent, 80) || "Agent",
               title: cleanString(d && d.title, 200) || "Document",
               text: cleanString(d && d.text, PROJECT_MEMORY_CAPS.documentText),
               stars };
    })
    .filter(d => d.text);
  return {
    idea: cleanString(src.idea, PROJECT_MEMORY_CAPS.idea),
    runId: cleanString(src.runId, 80),
    conversation, documents,
    /* Custom agents ride in project memory so restore can bring back any
       that are missing from settings. cleanCustomAgentList picks only known
       fields, so no API key or secret can be stored here. */
    customAgents: cleanCustomAgentList(src.customAgents, 100),
    verdict: parseVerdict(documents, src.verdict)
  };
}
function buildProjectMemory(input){
  const src = input && typeof input === "object" ? input : {};
  const savedAtRaw = cleanString(src.savedAt, 40);
  const savedAt = savedAtRaw && !isNaN(Date.parse(savedAtRaw))
    ? new Date(savedAtRaw).toISOString() : new Date().toISOString();
  return { schema: PROJECT_MEMORY_SCHEMA, version: PROJECT_MEMORY_VERSION, savedAt,
           ...cleanProjectMemoryFields(src) };
}
function validateProjectMemory(data){
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  if (data.schema !== PROJECT_MEMORY_SCHEMA || data.version !== PROJECT_MEMORY_VERSION) return null;
  const savedAtRaw = cleanString(data.savedAt, 40);
  if (!savedAtRaw || isNaN(Date.parse(savedAtRaw))) return null;
  /* Secret-looking fields anywhere in data are stripped by construction:
     only the known fields below are picked into the cleaned copy. */
  const cleaned = { schema: PROJECT_MEMORY_SCHEMA, version: PROJECT_MEMORY_VERSION,
    savedAt: new Date(savedAtRaw).toISOString(), ...cleanProjectMemoryFields(data) };
  if (!cleaned.idea && !cleaned.conversation.length && !cleaned.documents.length && !cleaned.customAgents.length) return null;
  return cleaned;
}
/* EXPORT-IMPORT PURE END */

/* HISTORY PURE START — no DOM, no network; unit-testable by extraction.
   Production history: past productions (idea, date, mode, conversation,
   documents/pack summary, custom agents, Judge verdict) kept pinned-first,
   then newest-first, in this browser only, capped so storage stays
   bounded. Pinning marks a favourite: the pinned flag lives in the same
   browser-local history store, is never part of the shareable studio
   setup export, and never carries a key. Entries are built by picking
   known fields only (via cleanProjectMemoryFields), so an API key or any
   secret-looking field can never be stored, and history is deliberately
   never part of the shareable studio setup export. Demo and live
   productions are recorded the same way, locally — recording, pinning or
   restoring history makes zero network requests. */
const PRODUCTION_HISTORY_SCHEMA = "studio-chat-production-history";
const PRODUCTION_HISTORY_VERSION = 1;
const PRODUCTION_HISTORY_KEY = "studioChatProductionHistory";
const PRODUCTION_HISTORY_CAP = 12;
const PRODUCTION_HISTORY_CAPS = { documents: 16, documentText: 6000, messages: 30 };
function cleanHistoryMode(value){
  return value === "live" ? "live" : value === "demo" ? "demo" : "";
}
function cleanHistoryDate(value){
  const raw = cleanString(value, 40);
  return raw && !isNaN(Date.parse(raw)) ? new Date(raw).toISOString() : "";
}
function historyCap(value){
  return Number.isInteger(value) && value > 0 ? value : PRODUCTION_HISTORY_CAP;
}
/* Pinned is a strict boolean: only a real true pins an entry, so stored
   junk ("yes", 1, {}, ...) cleans to unpinned instead of pinning by
   accident. favourite/favorite are accepted as input aliases only; the
   stored field is always `pinned`. */
function cleanHistoryPinned(value){
  return value === true;
}
function cleanHistoryPinnedOnly(value){
  return value === true || value === "pinned";
}
/* Provider/model are display labels for history stats and packs, never
   credentials: secret-looking values are dropped whole (a pasted key in
   a poisoned backup can never surface as a "provider" or "model"), and
   Demo entries never carry either. Model names may be long
   provider/model strings, so the tag length heuristic is not applied. */
function cleanHistoryProviderLabel(value){
  const label = cleanString(value, 80).replace(/\s+/g, " ").trim();
  return label && !isSecretLookingTag(label) ? label : "";
}
function cleanHistoryModel(value){
  const model = cleanString(value, 200).replace(/\s+/g, " ").trim();
  if (!model || SECRET_FIELD.test(model) || SECRET_TAG.test(model)
      || SECRET_TAG_VALUE.test(model)) return "";
  return model;
}
/* Pinned first, then newest (updatedAt, then createdAt). */
function compareHistoryEntries(a, b){
  return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
    || b.updatedAt.localeCompare(a.updatedAt)
    || b.createdAt.localeCompare(a.createdAt);
}
/* Cap behaviour: pinned entries are kept ahead of unpinned ones, so the
   cap trims the oldest unpinned first and a pinned favourite is not
   silently evicted while any unpinned entry remains. Only when pinned
   entries alone fill the whole cap does the oldest pinned fall off —
   storage stays bounded either way. Input is assumed cleaned; the
   result is sorted pinned-first, then newest. */
function applyHistoryCap(entries, cap){
  return [...entries].sort(compareHistoryEntries).slice(0, historyCap(cap));
}
function buildHistoryEntry(input){
  const src = input && typeof input === "object" ? input : {};
  const fields = cleanProjectMemoryFields(src);
  const mode = cleanHistoryMode(src.mode) || "demo";
  const createdAt = cleanHistoryDate(src.createdAt) || cleanHistoryDate(src.date)
    || cleanHistoryDate(src.savedAt) || new Date().toISOString();
  return {
    id: cleanString(src.id, 80) || cleanString(src.runId, 80) || ("production-" + createdAt),
    createdAt,
    updatedAt: cleanHistoryDate(src.updatedAt) || createdAt,
    mode,
    /* Provider label is display text only (e.g. "OpenAI API"); the key that
       was used with it is never read or stored here. */
    providerLabel: mode === "live" ? cleanHistoryProviderLabel(src.providerLabel) : "",
    model: mode === "live" ? cleanHistoryModel(src.model) : "",
    /* Estimated tokens for this production only (chars/4, same heuristic
       as the meter), cleaned to known numeric fields; null when the
       entry recorded none (older entries, poisoned input). */
    usageSummary: cleanPackUsageSummary(src.usageSummary || src.usage),
    pinned: cleanHistoryPinned(src.pinned) || cleanHistoryPinned(src.favourite)
      || cleanHistoryPinned(src.favorite),
    tags: cleanProductionTags(src.tags),
    customTitle: cleanProductionTitle(src.customTitle),
    privateNote: cleanProductionNote(src.privateNote),
    productionStatus: cleanProductionStatus(src.productionStatus),
    productionPriority: cleanProductionPriority(src.productionPriority),
    productionDueDate: cleanProductionDueDate(src.productionDueDate),
    productionProgress: cleanProductionProgress(src.productionProgress),
    productionAssignee: cleanProductionAssignee(src.productionAssignee),
    productionBudget: cleanProductionBudget(src.productionBudget),
    productionLocation: cleanProductionLocation(src.productionLocation),
    productionClient: cleanProductionClient(src.productionClient),
    idea: fields.idea,
    conversation: fields.conversation.slice(-PRODUCTION_HISTORY_CAPS.messages),
    documents: fields.documents.slice(0, PRODUCTION_HISTORY_CAPS.documents)
      .map(d => ({ ...d, text: d.text.slice(0, PRODUCTION_HISTORY_CAPS.documentText) })),
    customAgents: fields.customAgents,
    verdict: fields.verdict
  };
}
function finalizeHistoryEntry(entry){
  return entry && (entry.idea || entry.documents.length) ? entry : null;
}
/* Stored entries must carry a real date; anything else is dropped, and
   secret-looking fields are stripped by construction in buildHistoryEntry. */
function cleanHistoryEntry(raw){
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!cleanHistoryDate(raw.createdAt) && !cleanHistoryDate(raw.date) && !cleanHistoryDate(raw.savedAt)) return null;
  return finalizeHistoryEntry(buildHistoryEntry(raw));
}
function cleanHistoryList(data, cap){
  if (data && !Array.isArray(data) && typeof data === "object"
      && data.schema !== undefined && data.schema !== PRODUCTION_HISTORY_SCHEMA) return [];
  if (data && !Array.isArray(data) && typeof data === "object"
      && data.version !== undefined && data.version !== PRODUCTION_HISTORY_VERSION) return [];
  const rawEntries = Array.isArray(data) ? data
    : (data && Array.isArray(data.entries) ? data.entries : []);
  const byId = new Map();
  rawEntries.forEach(raw => {
    const entry = cleanHistoryEntry(raw);
    if (entry && !byId.has(entry.id)) byId.set(entry.id, entry);
  });
  return applyHistoryCap([...byId.values()], cap);
}
/* One entry per production: re-recording the same run (each document
   landing, stars awarded) updates it in place instead of duplicating
   it, keeps its original date and its pinned flag (unless the caller
   passes an explicit boolean), and past the cap the oldest unpinned
   productions fall off first (see applyHistoryCap). */
function upsertHistoryEntry(entries, rawEntry, cap){
  const list = cleanHistoryList(entries, cap);
  const entry = finalizeHistoryEntry(buildHistoryEntry(rawEntry));
  if (!entry) return list;
  const existing = list.find(e => e.id === entry.id);
  if (existing){
    entry.createdAt = existing.createdAt;
    if (!cleanHistoryMode(rawEntry && rawEntry.mode)){
      entry.mode = existing.mode;
      entry.providerLabel = existing.providerLabel;
    }
    const raw = rawEntry && typeof rawEntry === "object" ? rawEntry : {};
    if (typeof raw.pinned !== "boolean" && typeof raw.favourite !== "boolean"
        && typeof raw.favorite !== "boolean")
      entry.pinned = existing.pinned;
    /* Tags survive re-recording (documents landing, stars) unless the
       caller explicitly passes a tag list — an explicit empty list
       clears them, an absent one keeps the user's labels. */
    if (!("tags" in raw)) entry.tags = existing.tags;
    /* The custom title likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty title clears it and
       restores the film idea as the heading. */
    if (!("customTitle" in raw)) entry.customTitle = existing.customTitle;
    /* The private note likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty note clears it. */
    if (!("privateNote" in raw)) entry.privateNote = existing.privateNote;
    /* The workflow status likewise survives re-recording unless the
       caller explicitly passes one — an explicit empty/unknown status
       clears it back to no status set. */
    if (!("productionStatus" in raw))
      entry.productionStatus = existing.productionStatus;
    /* The priority likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/unknown priority
       clears it back to no priority set. */
    if (!("productionPriority" in raw))
      entry.productionPriority = existing.productionPriority;
    /* The deadline likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/invalid deadline
       clears it back to no deadline. */
    if (!("productionDueDate" in raw))
      entry.productionDueDate = existing.productionDueDate;
    /* Progress likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/invalid progress
       clears it back to no progress set (0 stays a real value). */
    if (!("productionProgress" in raw))
      entry.productionProgress = existing.productionProgress;
    /* The assignee likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/secret-looking
       assignee clears it back to no assignee set. */
    if (!("productionAssignee" in raw))
      entry.productionAssignee = existing.productionAssignee;
    /* The budget likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/invalid budget
       clears it back to no budget set (0 stays a real value). */
    if (!("productionBudget" in raw))
      entry.productionBudget = existing.productionBudget;
    /* The location likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/secret-looking
       location clears it back to no location set. */
    if (!("productionLocation" in raw))
      entry.productionLocation = existing.productionLocation;
    /* The client likewise survives re-recording unless the caller
       explicitly passes one — an explicit empty/secret-looking
       client clears it back to no client set. */
    if (!("productionClient" in raw))
      entry.productionClient = existing.productionClient;
    /* Model/usage survive re-recording (stars, restore) when the caller
       does not supply fresh ones, so stats never lose recorded data. */
    if (!entry.model) entry.model = existing.model;
    if (!entry.usageSummary) entry.usageSummary = existing.usageSummary;
  }
  return applyHistoryCap([entry, ...list.filter(e => e.id !== entry.id)], cap);
}
function removeHistoryEntry(entries, id){
  return cleanHistoryList(entries).filter(e => e.id !== cleanString(id, 80));
}
/* Pin/unpin one past production. Returns the cleaned, re-sorted list
   (pinned first, then newest); an unknown id changes nothing. Only the
   boolean flag changes — dates, documents and order within each group
   are untouched, and nothing is exported or sent anywhere. */
function setHistoryPinned(entries, id, pinned){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted ? { ...e, pinned: cleanHistoryPinned(pinned) } : e));
}
function toggleHistoryPinned(entries, id){
  const list = cleanHistoryList(entries);
  const entry = list.find(e => e.id === cleanString(id, 80));
  return entry ? setHistoryPinned(list, entry.id, !entry.pinned) : list;
}
/* Set/add/remove the tags on one past production. Only the cleaned tag
   list changes — dates, order, documents and pin are untouched, and
   nothing is exported or sent anywhere. Unknown id changes nothing. */
function setHistoryTags(entries, id, tags){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted ? { ...e, tags: cleanProductionTags(tags) } : e));
}
function addHistoryTag(entries, id, tag){
  const list = cleanHistoryList(entries);
  const entry = list.find(e => e.id === cleanString(id, 80));
  return entry ? setHistoryTags(list, entry.id, mergeProductionTags(entry.tags, [tag])) : list;
}
function removeHistoryTag(entries, id, tag){
  const list = cleanHistoryList(entries);
  const entry = list.find(e => e.id === cleanString(id, 80));
  if (!entry) return list;
  const wanted = cleanProductionTagFilter(tag).toLowerCase();
  return setHistoryTags(list, entry.id,
    entry.tags.filter(t => t.toLowerCase() !== wanted));
}
/* Rename one past production (or clear its custom title with "").
   Only the cleaned title changes — idea, dates, order, documents, pin
   and tags are untouched, and nothing is exported or sent anywhere.
   Unknown id changes nothing. */
function setHistoryCustomTitle(entries, id, title){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted ? { ...e, customTitle: cleanProductionTitle(title) } : e));
}
function clearHistoryCustomTitle(entries, id){
  return setHistoryCustomTitle(entries, id, "");
}
/* Add/edit/clear the private note on one past production (clear with
   ""). Only the cleaned note changes — idea, title, dates, order,
   documents, pin and tags are untouched, and nothing is exported or
   sent anywhere. Unknown id changes nothing. */
function setHistoryPrivateNote(entries, id, note){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted ? { ...e, privateNote: cleanProductionNote(note) } : e));
}
function clearHistoryPrivateNote(entries, id){
  return setHistoryPrivateNote(entries, id, "");
}
/* Set/clear the workflow status on one past production (clear with
   ""). Only the cleaned allowlisted status changes — idea, title,
   note, dates, order, documents, pin and tags are untouched, and
   nothing is exported or sent anywhere. Unknown id changes nothing. */
function setHistoryProductionStatus(entries, id, status){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionStatus: cleanProductionStatus(status) } : e));
}
function clearHistoryProductionStatus(entries, id){
  return setHistoryProductionStatus(entries, id, "");
}
/* Set/clear the priority on one past production (clear with "").
   Only the cleaned allowlisted priority changes — idea, title, note,
   status, dates, order, documents, pin and tags are untouched, and
   nothing is exported or sent anywhere. Unknown id changes nothing. */
function setHistoryProductionPriority(entries, id, priority){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionPriority: cleanProductionPriority(priority) } : e));
}
function clearHistoryProductionPriority(entries, id){
  return setHistoryProductionPriority(entries, id, "");
}
/* Set/clear the due date / deadline on one past production (clear
   with ""). Only the cleaned YYYY-MM-DD date changes — idea, title,
   note, status, priority, dates, order, documents, pin and tags are
   untouched, and nothing is exported or sent anywhere. Unknown id
   changes nothing. */
function setHistoryProductionDueDate(entries, id, dueDate){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionDueDate: cleanProductionDueDate(dueDate) } : e));
}
function clearHistoryProductionDueDate(entries, id){
  return setHistoryProductionDueDate(entries, id, "");
}
/* Set/clear the progress percent on one past production (clear
   with ""). Only the cleaned 0-100 percent changes — idea, title,
   note, status, priority, deadline, dates, order, documents, pin
   and tags are untouched, and nothing is exported or sent anywhere.
   Unknown id changes nothing. */
function setHistoryProductionProgress(entries, id, progress){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionProgress: cleanProductionProgress(progress) } : e));
}
function clearHistoryProductionProgress(entries, id){
  return setHistoryProductionProgress(entries, id, "");
}
/* Set/clear who is responsible for one past production (clear with
   ""). Only the cleaned assignee changes — idea, title, note,
   status, priority, deadline, progress, dates, order, documents,
   pin and tags are untouched, and nothing is exported or sent
   anywhere. Unknown id changes nothing. */
function setHistoryProductionAssignee(entries, id, assignee){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionAssignee: cleanProductionAssignee(assignee) } : e));
}
function clearHistoryProductionAssignee(entries, id){
  return setHistoryProductionAssignee(entries, id, "");
}
/* Set/clear the budget on one past production (clear with "").
   Only the cleaned { amount, currency } pair changes — idea, title,
   note, status, priority, deadline, progress, assignee, location,
   dates, order, documents, pin and tags are untouched, and nothing
   is exported or sent anywhere. Unknown id changes nothing. */
function setHistoryProductionBudget(entries, id, budget){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionBudget: cleanProductionBudget(budget) } : e));
}
function clearHistoryProductionBudget(entries, id){
  return setHistoryProductionBudget(entries, id, "");
}
/* Set/clear where one past production is set or shot (clear with
   ""). Only the cleaned location changes — idea, title, note,
   status, priority, deadline, progress, assignee, budget, dates,
   order, documents, pin and tags are untouched, and nothing is
   exported or sent anywhere. Unknown id changes nothing. */
function setHistoryProductionLocation(entries, id, location){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionLocation: cleanProductionLocation(location) } : e));
}
function clearHistoryProductionLocation(entries, id){
  return setHistoryProductionLocation(entries, id, "");
}
/* Set/clear who one past production is for (clear with "").
   Only the cleaned client changes — idea, title, note, status,
   priority, deadline, progress, assignee, budget, location, dates,
   order, documents, pin and tags are untouched, and nothing is
   exported or sent anywhere. Unknown id changes nothing. */
function setHistoryProductionClient(entries, id, client){
  const wanted = cleanString(id, 80);
  return applyHistoryCap(cleanHistoryList(entries)
    .map(e => e.id === wanted
      ? { ...e, productionClient: cleanProductionClient(client) } : e));
}
function clearHistoryProductionClient(entries, id){
  return setHistoryProductionClient(entries, id, "");
}
/* The default heading: the film idea itself, collapsed and truncated
   for display, exactly as the list has always shown it. */
function historyEntryDefaultTitle(rawEntry, max){
  const entry = cleanHistoryEntry(rawEntry);
  const cap = Number.isInteger(max) && max > 0 ? max : 160;
  const idea = entry ? entry.idea.replace(/\s+/g, " ").trim() : "";
  if (!idea) return "(no idea text)";
  return idea.length > cap ? idea.slice(0, cap - 1) + "…" : idea;
}
/* What heads the entry everywhere a title/idea is shown: the custom
   title when one is set, otherwise the default film-idea heading. */
function historyEntryDisplayTitle(rawEntry, max){
  const entry = cleanHistoryEntry(rawEntry);
  return entry && entry.customTitle
    ? entry.customTitle : historyEntryDefaultTitle(entry, max);
}
/* Every tag in use, de-duplicated case-insensitively (first spelling
   wins) and sorted, for the filter dropdown. */
function historyTagOptions(entries){
  const seen = new Map();
  cleanHistoryList(entries).forEach(e => e.tags.forEach(t => {
    if (!seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  }));
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}
/* Every assignee in use, de-duplicated case-insensitively (first
   spelling wins) and sorted, for the filter dropdown. */
function historyAssigneeOptions(entries){
  const seen = new Map();
  cleanHistoryList(entries).forEach(e => {
    if (e.productionAssignee && !seen.has(e.productionAssignee.toLowerCase()))
      seen.set(e.productionAssignee.toLowerCase(), e.productionAssignee);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}
/* Every budget currency in use, de-duplicated and sorted, for the
   filter dropdown. */
function historyBudgetCurrencyOptions(entries){
  const seen = new Set();
  cleanHistoryList(entries).forEach(e => {
    if (e.productionBudget) seen.add(e.productionBudget.currency);
  });
  return [...seen].sort();
}
/* Every location in use, de-duplicated case-insensitively (first
   spelling wins) and sorted, for the filter dropdown. */
function historyLocationOptions(entries){
  const seen = new Map();
  cleanHistoryList(entries).forEach(e => {
    if (e.productionLocation && !seen.has(e.productionLocation.toLowerCase()))
      seen.set(e.productionLocation.toLowerCase(), e.productionLocation);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}
/* Every client in use, de-duplicated case-insensitively (first
   spelling wins) and sorted, for the filter dropdown. */
function historyClientOptions(entries){
  const seen = new Map();
  cleanHistoryList(entries).forEach(e => {
    if (e.productionClient && !seen.has(e.productionClient.toLowerCase()))
      seen.set(e.productionClient.toLowerCase(), e.productionClient);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}
function summarizeHistoryEntry(rawEntry){
  const entry = cleanHistoryEntry(rawEntry);
  if (!entry) return { documentCount: 0, agents: [], titles: [], totalChars: 0, totalWords: 0, totalSentences: 0, totalParagraphs: 0, totalLines: 0, totalHeadings: 0, totalListItems: 0,
    starsAwarded: 0, ratedDocuments: 0, verdict: null, mode: "demo", providerLabel: "",
    pinned: false, tags: [], customTitle: "", privateNote: "",
    productionStatus: "", productionPriority: "", productionDueDate: "", productionProgress: "",
    productionAssignee: "", productionBudget: "", productionLocation: "", productionClient: "",
    displayTitle: "(no idea text)" };
  const agents = [], titles = [];
  let totalChars = 0, totalWords = 0, totalSentences = 0, totalParagraphs = 0, totalLines = 0, totalHeadings = 0, totalListItems = 0, starsAwarded = 0, ratedDocuments = 0;
  entry.documents.forEach(d => {
    if (!agents.includes(d.agent)) agents.push(d.agent);
    titles.push(d.title);
    totalChars += d.text.length;
    /* A word is one whitespace-separated token in the cleaned document
       text: runs of spaces/tabs/newlines are one separator, punctuation
       attached to a token (or standing alone as its own token) still
       counts as that one token, and empty text counts zero. */
    totalWords += d.text.split(/\s+/).filter(Boolean).length;
    /* A sentence is a segment of the cleaned document text that
       contains a letter or digit and ends with a terminator run (one
       or more of . ! ? …, so "...", "!!" and "?! " each end one
       sentence, never several), optionally followed by closing quotes
       or brackets, where the run is followed by whitespace or the end
       of the text. A final fragment with a letter or digit but no
       terminator still counts as one sentence; empty or
       punctuation-only text counts zero. A decimal point between
       digits (3.14) is never a terminator, and neither is a
       terminator run glued to the next word (hello.world is one
       fragment); abbreviations are not special-cased beyond that, so
       "e.g. this" is two segments. Semicolons/colons/commas do not
       end sentences. */
    totalSentences += d.text
      .split(/[.!?…]+["'”’)\]}]*(?=\s|$)/u)
      .filter(part => /[\p{L}\p{N}]/u.test(part)).length;
    /* A paragraph is a block of the cleaned document text separated
       from the next block by one or more blank lines (a line holding
       only spaces/tabs counts as blank, and CRLF line endings work
       the same); a single newline never starts a new paragraph. A
       block counts only when it contains a letter or digit, so
       empty, whitespace-only or punctuation-only blocks (a lone
       "***" divider, say) count zero. Each document is counted on
       its own, so paragraphs never merge across documents. */
    totalParagraphs += d.text
      .split(/\n[ \t\r]*\n/)
      .filter(part => /[\p{L}\p{N}]/u.test(part)).length;
    /* A line is one row of the cleaned document text: CRLF and lone
       CR line endings are normalized to LF first, then the text is
       split on LF, so a trailing newline never adds an extra empty
       line. Consistent with the paragraph definition above, a line
       counts only when it contains a letter or digit, so empty,
       whitespace-only or punctuation-only lines (a lone "***"
       divider, say) count zero and an empty document counts zero.
       Each document is counted on its own, so lines never merge
       across documents. */
    totalLines += d.text
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .filter(part => /[\p{L}\p{N}]/u.test(part)).length;
    /* A heading is a line of the cleaned document text whose trimmed
       text starts with one to six "#" characters followed by
       whitespace, with a letter or digit somewhere after the hashes:
       seven or more hashes, "#nospace" (no whitespace after the
       hashes) and a lone "#" or hashes with only punctuation after
       them never count. Line endings are normalized as for lines
       above, and each document is counted on its own, so headings
       never merge across documents. */
    totalHeadings += d.text
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .filter(part => /^#{1,6}\s[\s\S]*[\p{L}\p{N}]/u.test(part.trim())).length;
    /* A list item is a line of the cleaned document text whose trimmed
       text starts with a bullet marker ("-", "*" or "+") or a numbered
       marker (digits then "." or ")", like "1." or "2)"), followed by
       whitespace, with a letter or digit somewhere after the marker:
       a checkbox item ("- [ ] text") is one item, counted once, while
       horizontal rules ("---", "***", "- - -"), emphasis-only lines
       ("**bold**", "*italic*"), a lone marker ("-", "*", "+", "1.")
       and markers with only punctuation after them never count. Line
       endings are normalized as for lines above, and each document is
       counted on its own, so list items never merge across documents. */
    totalListItems += d.text
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .filter(part => /^(?:[-*+]|\d+[.)])\s[\s\S]*[\p{L}\p{N}]/u.test(part.trim())).length;
    if (d.stars) { starsAwarded += d.stars; ratedDocuments += 1; }
  });
  return { documentCount: entry.documents.length, agents, titles, totalChars, totalWords, totalSentences, totalParagraphs, totalLines, totalHeadings, totalListItems,
    starsAwarded, ratedDocuments, verdict: entry.verdict,
    mode: entry.mode, providerLabel: entry.providerLabel, pinned: entry.pinned,
    tags: entry.tags, customTitle: entry.customTitle, privateNote: entry.privateNote,
    productionStatus: entry.productionStatus,
    productionPriority: entry.productionPriority,
    productionDueDate: entry.productionDueDate,
    productionProgress: entry.productionProgress,
    productionAssignee: entry.productionAssignee,
    productionBudget: entry.productionBudget,
    productionLocation: entry.productionLocation,
    productionClient: entry.productionClient,
    displayTitle: historyEntryDisplayTitle(entry) };
}
function historySummaryText(rawEntry){
  const s = summarizeHistoryEntry(rawEntry);
  const modeText = s.mode === "live"
    ? "Live" + (s.providerLabel ? ` (${s.providerLabel})` : "") : "Demo";
  const parts = [modeText,
    `${s.documentCount} document(s)` + (s.agents.length ? ` (${s.agents.join(", ")})` : "")];
  if (s.productionStatus) parts.push(`Status: ${productionStatusLabel(s.productionStatus)}`);
  if (s.productionPriority) parts.push(`Priority: ${productionPriorityLabel(s.productionPriority)}`);
  if (s.productionDueDate) parts.push(`Deadline: ${productionDueDateLabel(s.productionDueDate)}`);
  if (s.productionProgress !== "") parts.push(productionProgressLabel(s.productionProgress));
  if (s.productionAssignee) parts.push(productionAssigneeLabel(s.productionAssignee));
  if (s.productionBudget) parts.push(productionBudgetLabel(s.productionBudget));
  if (s.productionLocation) parts.push(productionLocationLabel(s.productionLocation));
  if (s.productionClient) parts.push(productionClientLabel(s.productionClient));
  if (s.verdict) parts.push(`Judge: ${s.verdict}`);
  if (s.ratedDocuments) parts.push(`${s.starsAwarded} star(s) awarded`);
  return parts.join(" · ");
}
function buildProductionHistoryStore(entries){
  return { schema: PRODUCTION_HISTORY_SCHEMA, version: PRODUCTION_HISTORY_VERSION,
    entries: cleanHistoryList(entries) };
}

/* History backup export/import: move past productions between browsers
   as one JSON file. This is a separate, deliberate file — history is
   still never part of the shareable studio setup export. Entries are
   cleaned by picking known fields only (cleanHistoryEntry), so an API
   key or any secret-looking field in the input — at the top level, in
   an entry, in a document or in a custom agent — is stripped by
   construction and can never reach the backup file or the history
   store. Importing merges instead of replacing: existing productions
   are never deleted by an import (only the usual max-12 cap trims,
   pinned first), the same production imported twice is a duplicate,
   not a second copy, and a newer copy of a production updates the
   older one while a pin on either copy is kept. Import never touches
   settings, the saved key, project memory or the documents on screen.
   Export/import are local-only (Blob / file read), so Demo mode still
   makes zero network requests. */
const HISTORY_BACKUP_SCHEMA = "studio-chat-production-history-backup";
const HISTORY_BACKUP_VERSION = 1;
const HISTORY_BACKUP_MAX_ENTRIES = 100;
/* Clean + de-duplicate raw backup entries without applying the cap, so
   merge counts stay honest. Same id twice in one file: the newer copy
   wins, a pin on either copy is kept. */
function cleanHistoryBackupEntries(list){
  const byId = new Map();
  let invalid = 0, duplicates = 0;
  (Array.isArray(list) ? list : []).forEach(raw => {
    const entry = cleanHistoryEntry(raw);
    if (!entry) { invalid += 1; return; }
    const existing = byId.get(entry.id);
    if (!existing) { byId.set(entry.id, entry); return; }
    duplicates += 1;
    const newer = entry.updatedAt > existing.updatedAt ? entry : existing;
    byId.set(entry.id, { ...newer, pinned: existing.pinned || entry.pinned,
      model: newer.model || existing.model || entry.model,
      usageSummary: newer.usageSummary || existing.usageSummary || entry.usageSummary,
      customTitle: newer.customTitle || existing.customTitle || entry.customTitle,
      privateNote: newer.privateNote || existing.privateNote || entry.privateNote,
      productionStatus: newer.productionStatus || existing.productionStatus
        || entry.productionStatus,
      productionPriority: newer.productionPriority || existing.productionPriority
        || entry.productionPriority,
      productionDueDate: newer.productionDueDate || existing.productionDueDate
        || entry.productionDueDate,
      productionProgress: newer.productionProgress !== "" ? newer.productionProgress
        : existing.productionProgress !== "" ? existing.productionProgress
        : entry.productionProgress,
      productionAssignee: newer.productionAssignee || existing.productionAssignee
        || entry.productionAssignee,
      productionBudget: newer.productionBudget || existing.productionBudget
        || entry.productionBudget,
      productionLocation: newer.productionLocation || existing.productionLocation
        || entry.productionLocation,
      productionClient: newer.productionClient || existing.productionClient
        || entry.productionClient,
      tags: mergeProductionTags(existing.tags, entry.tags) });
  });
  return { entries: [...byId.values()], invalid, duplicates };
}
function buildProductionHistoryBackup(input){
  const src = input && typeof input === "object" ? input : {};
  const rawEntries = Array.isArray(input) ? input
    : (Array.isArray(src.entries) ? src.entries : []);
  const entries = cleanHistoryList(rawEntries);
  return {
    schema: HISTORY_BACKUP_SCHEMA,
    version: HISTORY_BACKUP_VERSION,
    exportedAt: cleanHistoryDate(src.exportedAt) || new Date().toISOString(),
    entryCount: entries.length,
    entries
    /* Deliberately no key/settings fields: src.apiKey etc. never copied. */
  };
}
function productionHistoryBackupFilename(date){
  const day = cleanHistoryDate(date).slice(0, 10);
  return `studio-chat-history-backup${day ? "-" + day : ""}.json`;
}
function validateProductionHistoryBackup(data){
  const errors = [], warnings = [];
  if (!data || typeof data !== "object" || Array.isArray(data))
    return { ok: false, errors: ["File is not a production history backup object."],
      warnings, strippedSecretFields: [], entries: [] };
  const strippedSecretFields = findSecretFields(data);
  if (data.schema !== HISTORY_BACKUP_SCHEMA)
    errors.push(`Expected schema "${HISTORY_BACKUP_SCHEMA}".`);
  if (data.version !== HISTORY_BACKUP_VERSION)
    errors.push(`Unsupported history backup version: ${String(data.version)}.`);
  let entries = [];
  if (!Array.isArray(data.entries)) {
    errors.push("entries must be a list of past productions.");
  } else if (data.entries.length > HISTORY_BACKUP_MAX_ENTRIES) {
    errors.push(`Too many productions in one backup (max ${HISTORY_BACKUP_MAX_ENTRIES}).`);
  } else {
    const cleaned = cleanHistoryBackupEntries(data.entries);
    entries = cleaned.entries;
    if (cleaned.invalid)
      warnings.push(`Skipped ${cleaned.invalid} invalid production(s) (missing a real date, idea or documents).`);
    if (cleaned.duplicates)
      warnings.push(`Merged ${cleaned.duplicates} duplicate production(s) inside the file.`);
    if (data.entries.length && !entries.length)
      errors.push("No valid productions found in that backup.");
  }
  return { ok: errors.length === 0, errors, warnings, strippedSecretFields, entries };
}
/* Merge validated backup entries into current history. Returns the new
   capped list plus honest counts: added = new productions still kept
   after the cap, updated = same production replaced by a newer copy
   (or newly pinned), duplicates = same production already present and
   not newer, droppedByCap = merged productions the max-12 cap trimmed
   (oldest unpinned first, pinned kept ahead). Re-importing the same
   backup is idempotent: everything counts as duplicates. */
function mergeProductionHistoryBackup(existing, incoming){
  const byId = new Map(cleanHistoryList(existing).map(e => [e.id, e]));
  const newIds = new Set();
  let updated = 0, duplicates = 0;
  cleanHistoryBackupEntries(incoming).entries.forEach(entry => {
    const current = byId.get(entry.id);
    if (!current) { byId.set(entry.id, entry); newIds.add(entry.id); return; }
    /* Tags union on merge (like pins are kept), so importing never
       strips labels either copy carries. A custom title is likewise
       never stripped: a newer copy's title wins, an untitled copy
       adopts the other copy's title, and a title conflict on an
       older/equal copy keeps the title already here. The private
       note follows the same rule: newer copy's note wins, a noteless
       copy adopts the other copy's note, and a note conflict on an
       older/equal copy keeps the note already here. The workflow
       status follows the same rule too: newer copy's status wins, an
       unset copy adopts the other copy's status, and a status
       conflict on an older/equal copy keeps the status already here.
       The priority, the deadline, progress (0 counts as set), the
       assignee, the budget (a zero amount counts as set) and the
       location and the client follow the same rule too. */
    const mergedTags = mergeProductionTags(current.tags, entry.tags);
    if (entry.updatedAt > current.updatedAt) {
      byId.set(entry.id, { ...entry,
        createdAt: current.createdAt < entry.createdAt ? current.createdAt : entry.createdAt,
        model: entry.model || current.model,
        usageSummary: entry.usageSummary || current.usageSummary,
        customTitle: entry.customTitle || current.customTitle,
        privateNote: entry.privateNote || current.privateNote,
        productionStatus: entry.productionStatus || current.productionStatus,
        productionPriority: entry.productionPriority || current.productionPriority,
        productionDueDate: entry.productionDueDate || current.productionDueDate,
        productionProgress: entry.productionProgress !== "" ? entry.productionProgress : current.productionProgress,
        productionAssignee: entry.productionAssignee || current.productionAssignee,
        productionBudget: entry.productionBudget || current.productionBudget,
        productionLocation: entry.productionLocation || current.productionLocation,
        productionClient: entry.productionClient || current.productionClient,
        pinned: current.pinned || entry.pinned, tags: mergedTags });
      updated += 1;
    } else if ((entry.pinned && !current.pinned)
        || mergedTags.length !== current.tags.length
        || (!current.customTitle && entry.customTitle)
        || (!current.privateNote && entry.privateNote)
        || (!current.productionStatus && entry.productionStatus)
        || (!current.productionPriority && entry.productionPriority)
        || (!current.productionDueDate && entry.productionDueDate)
        || (current.productionProgress === "" && entry.productionProgress !== "")
        || (!current.productionAssignee && entry.productionAssignee)
        || (!current.productionBudget && entry.productionBudget)
        || (!current.productionLocation && entry.productionLocation)
        || (!current.productionClient && entry.productionClient)) {
      byId.set(entry.id, { ...current,
        customTitle: current.customTitle || entry.customTitle,
        privateNote: current.privateNote || entry.privateNote,
        productionStatus: current.productionStatus || entry.productionStatus,
        productionPriority: current.productionPriority || entry.productionPriority,
        productionDueDate: current.productionDueDate || entry.productionDueDate,
        productionProgress: current.productionProgress !== "" ? current.productionProgress : entry.productionProgress,
        productionAssignee: current.productionAssignee || entry.productionAssignee,
        productionBudget: current.productionBudget || entry.productionBudget,
        productionLocation: current.productionLocation || entry.productionLocation,
        productionClient: current.productionClient || entry.productionClient,
        pinned: current.pinned || entry.pinned, tags: mergedTags });
      updated += 1;
    } else duplicates += 1;
  });
  const merged = [...byId.values()];
  const entries = applyHistoryCap(merged);
  const keptIds = new Set(entries.map(e => e.id));
  return {
    entries,
    added: [...newIds].filter(id => keptIds.has(id)).length,
    updated, duplicates,
    droppedByCap: merged.filter(e => !keptIds.has(e.id)).length,
    total: entries.length
  };
}
function historyBackupImportStatusText(result, strippedSecretFields){
  const parts = [`History backup imported: ${result.added} new production(s) added, `
    + `${result.updated} updated, ${result.duplicates} duplicate(s) skipped`
    + (result.droppedByCap
      ? `, ${result.droppedByCap} dropped by the max-${PRODUCTION_HISTORY_CAP} cap (oldest unpinned first, pinned kept)`
      : "")
    + `. ${result.total} past production(s) now saved in this browser.`];
  if (strippedSecretFields && strippedSecretFields.length)
    parts.push(`Stripped secret-looking field(s), never applied: ${strippedSecretFields.join(", ")}.`);
  parts.push("Settings, your saved API key, project memory and the documents on screen were not changed.");
  return parts.join(" ");
}

/* Search/filter is a view over cleaned history only: it reads fields the
   history cleaner already kept (never a key — none is stored), matches
   every search word (AND), and never mutates, stores or exports anything.
   The search text itself is not saved anywhere. */
function cleanHistoryFilterMode(value){
  return value === "demo" || value === "live" ? value : "all";
}
function historySearchTerms(query){
  return cleanString(query, 200).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
}
function historyEntrySearchText(rawEntry){
  const entry = cleanHistoryEntry(rawEntry);
  if (!entry) return "";
  const parts = [entry.customTitle, entry.privateNote, entry.idea, entry.mode, entry.providerLabel,
    entry.productionStatus, productionStatusLabel(entry.productionStatus),
    entry.productionPriority, productionPriorityLabel(entry.productionPriority),
    entry.productionDueDate, productionDueDateLabel(entry.productionDueDate),
    productionDueDateState(entry.productionDueDate),
    entry.productionProgress === "" ? "" : `${entry.productionProgress}%`,
    productionProgressLabel(entry.productionProgress),
    productionProgressState(entry.productionProgress),
    entry.productionAssignee, productionAssigneeLabel(entry.productionAssignee),
    entry.productionBudget ? entry.productionBudget.currency : "",
    entry.productionBudget ? String(entry.productionBudget.amount) : "",
    entry.productionBudget ? entry.productionBudget.amount.toFixed(2) : "",
    entry.productionBudget
      ? formatProductionBudgetAmount(entry.productionBudget.amount) : "",
    productionBudgetLabel(entry.productionBudget),
    entry.productionLocation, productionLocationLabel(entry.productionLocation),
    entry.productionClient, productionClientLabel(entry.productionClient),
    entry.verdict || "",
    entry.createdAt, entry.createdAt.slice(0, 10),
    entry.pinned ? "pinned favourite favorite" : "",
    entry.customTitle ? "renamed custom title" : "",
    entry.privateNote ? "private note noted" : "",
    entry.productionStatus ? "status workflow" : "",
    entry.productionPriority ? "priority" : "",
    entry.productionDueDate ? "deadline due date" : "",
    entry.productionProgress !== "" ? "progress percent" : "",
    entry.productionAssignee ? "assignee assigned responsible" : "",
    entry.productionBudget ? "budget money cost" : "",
    entry.productionLocation ? "location place venue" : "",
    entry.productionClient ? "client customer for" : "",
    entry.tags.join(" ")];
  entry.documents.forEach(d => parts.push(d.agent, d.title, d.text));
  entry.conversation.forEach(m => parts.push(m.who, m.text));
  entry.customAgents.forEach(a => parts.push(a.name, a.role, a.label));
  return parts.join("\n").toLowerCase();
}
function matchesHistoryFilter(rawEntry, query, mode, pinnedOnly, tag, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, now, budgetFilter, locationFilter, clientFilter){
  const entry = cleanHistoryEntry(rawEntry);
  if (!entry) return false;
  const wanted = cleanHistoryFilterMode(mode);
  if (wanted !== "all" && entry.mode !== wanted) return false;
  if (cleanHistoryPinnedOnly(pinnedOnly) && !entry.pinned) return false;
  const wantedTag = cleanProductionTagFilter(tag);
  if (wantedTag && !entry.tags.some(t => t.toLowerCase() === wantedTag.toLowerCase()))
    return false;
  const wantedStatus = cleanHistoryStatusFilter(statusFilter);
  if (wantedStatus === "unset" && entry.productionStatus) return false;
  if (wantedStatus !== "all" && wantedStatus !== "unset"
      && entry.productionStatus !== wantedStatus) return false;
  const wantedPriority = cleanHistoryPriorityFilter(priorityFilter);
  if (wantedPriority === "unset" && entry.productionPriority) return false;
  if (wantedPriority !== "all" && wantedPriority !== "unset"
      && entry.productionPriority !== wantedPriority) return false;
  const wantedDueDate = cleanHistoryDueDateFilter(dueDateFilter);
  if (wantedDueDate === "unset" && entry.productionDueDate) return false;
  if (wantedDueDate !== "all" && wantedDueDate !== "unset"
      && productionDueDateState(entry.productionDueDate, now) !== wantedDueDate)
    return false;
  const wantedProgress = cleanHistoryProgressFilter(progressFilter);
  if (wantedProgress === "unset" && entry.productionProgress !== "") return false;
  if (wantedProgress !== "all" && wantedProgress !== "unset"
      && productionProgressState(entry.productionProgress) !== wantedProgress)
    return false;
  const wantedAssignee = cleanHistoryAssigneeFilter(assigneeFilter);
  if (wantedAssignee === "unset" && entry.productionAssignee) return false;
  if (wantedAssignee.startsWith("assignee:")
      && entry.productionAssignee.toLowerCase()
        !== wantedAssignee.slice(9).toLowerCase()) return false;
  const wantedBudget = cleanHistoryBudgetFilter(budgetFilter);
  if (wantedBudget === "unset" && entry.productionBudget) return false;
  if (wantedBudget === "set" && !entry.productionBudget) return false;
  if (wantedBudget.startsWith("currency:")
      && (!entry.productionBudget
        || entry.productionBudget.currency !== wantedBudget.slice(9)))
    return false;
  const wantedLocation = cleanHistoryLocationFilter(locationFilter);
  if (wantedLocation === "unset" && entry.productionLocation) return false;
  if (wantedLocation.startsWith("location:")
      && entry.productionLocation.toLowerCase()
        !== wantedLocation.slice(9).toLowerCase()) return false;
  const wantedClient = cleanHistoryClientFilter(clientFilter);
  if (wantedClient === "unset" && entry.productionClient) return false;
  if (wantedClient.startsWith("client:")
      && entry.productionClient.toLowerCase()
        !== wantedClient.slice(7).toLowerCase()) return false;
  const terms = historySearchTerms(query);
  if (!terms.length) return true;
  const haystack = historyEntrySearchText(entry);
  return terms.every(term => haystack.includes(term));
}
/* Filtered view keeps the stored pinned-first, then newest order and the
   cap; search, mode and pinned-only combine (all must pass), and the
   underlying history list is returned untouched when nothing is filtered. */
function filterProductionHistory(entries, query, mode, pinnedOnly, tag, sort, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, now, budgetFilter, locationFilter, clientFilter){
  return sortProductionHistory(cleanHistoryList(entries)
    .filter(entry => matchesHistoryFilter(entry, query, mode, pinnedOnly, tag, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, now, budgetFilter, locationFilter, clientFilter)), sort);
}
/* Sorting is a view over cleaned history only, exactly like search/filter:
   it reorders a copy for display and never mutates, stores or exports
   anything — the sort choice itself is kept only in the Sort dropdown,
   never in history, the history backup or the setup export, and there is
   no key anywhere near it (entries are cleaned first, known fields only,
   so a poisoned sort/key field in the input is dropped by construction).
   Stored order stays pinned-first, then newest (compareHistoryEntries),
   which is also the default "pinned" sort and the cap order. Other sorts
   are honest about pins: "newest"/"oldest" are pure date order (a pinned
   favourite keeps its badge but not the top slot — pick Pinned first or
   tick Pinned only for that), while verdict/documents/idea/deadline/progress/priority/assignee/client/location/budget/status/tags/characters/words/sentences/paragraphs/lines/headings/list-items sorts break
   ties pinned-first, then newest, so favourites still surface inside
   each group. Every sort ends in an id tie-break, so equal entries have
   one stable, repeatable order. */
const HISTORY_SORTS = ["pinned", "newest", "oldest", "verdict", "documents", "idea",
  "deadline", "progress", "priority", "assignee", "client", "location",
  "budget-low", "budget-high", "status", "tags",
  "characters-most", "characters-fewest",
  "words-most", "words-fewest",
  "sentences-most", "sentences-fewest",
  "paragraphs-most", "paragraphs-fewest",
  "lines-most", "lines-fewest",
  "headings-most", "headings-fewest",
  "list-items-most", "list-items-fewest"];
const HISTORY_SORT_LABELS = { pinned: "Pinned first", newest: "Newest first",
  oldest: "Oldest first", verdict: "Judge verdict (PASS first)",
  documents: "Most documents", idea: "Longest idea",
  deadline: "Deadline soonest", progress: "Highest progress",
  priority: "Highest priority", assignee: "Assignee A–Z",
  client: "Client A–Z", location: "Location A–Z",
  "budget-low": "Lowest budget", "budget-high": "Highest budget",
  status: "Status (workflow order)", tags: "Most tags",
  "characters-most": "Most characters",
  "characters-fewest": "Fewest characters",
  "words-most": "Most words", "words-fewest": "Fewest words",
  "sentences-most": "Most sentences",
  "sentences-fewest": "Fewest sentences",
  "paragraphs-most": "Most paragraphs",
  "paragraphs-fewest": "Fewest paragraphs",
  "lines-most": "Most lines", "lines-fewest": "Fewest lines",
  "headings-most": "Most headings",
  "headings-fewest": "Fewest headings",
  "list-items-most": "Most list items",
  "list-items-fewest": "Fewest list items" };
function cleanHistorySort(value){
  return HISTORY_SORTS.includes(value) ? value : "pinned";
}
function historySortLabel(value){
  return HISTORY_SORT_LABELS[cleanHistorySort(value)];
}
function historyVerdictRank(entry){
  return entry.verdict === "PASS" ? 0 : entry.verdict === "FAIL" ? 1 : 2;
}
function compareHistoryNewest(a, b){
  return b.updatedAt.localeCompare(a.updatedAt)
    || b.createdAt.localeCompare(a.createdAt)
    || a.id.localeCompare(b.id);
}
function compareHistoryEntriesBySort(a, b, sort){
  const wanted = cleanHistorySort(sort);
  if (wanted === "newest") return compareHistoryNewest(a, b);
  if (wanted === "oldest")
    return a.createdAt.localeCompare(b.createdAt)
      || a.updatedAt.localeCompare(b.updatedAt)
      || a.id.localeCompare(b.id);
  const pinnedThenNewest = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
    || compareHistoryNewest(a, b);
  if (wanted === "verdict")
    return historyVerdictRank(a) - historyVerdictRank(b) || pinnedThenNewest;
  if (wanted === "documents")
    return b.documents.length - a.documents.length || pinnedThenNewest;
  if (wanted === "idea")
    return b.idea.length - a.idea.length || pinnedThenNewest;
  /* Deadline/progress/priority sorts read only the cleaned fields:
     soonest deadline first with no-deadline entries last, highest
     progress first with unset last (0% is a real set value and ranks
     above unset), urgent priority first with unset last. Ties fall
     back to pinned-first, then newest, like the other grouped sorts. */
  if (wanted === "deadline") {
    const da = cleanProductionDueDate(a.productionDueDate);
    const db = cleanProductionDueDate(b.productionDueDate);
    if (da && db) return da.localeCompare(db) || pinnedThenNewest;
    if (da || db) return da ? -1 : 1;
    return pinnedThenNewest;
  }
  if (wanted === "progress") {
    const pa = cleanProductionProgress(a.productionProgress);
    const pb = cleanProductionProgress(b.productionProgress);
    if (pa !== "" && pb !== "") return pb - pa || pinnedThenNewest;
    if (pa !== "" || pb !== "") return pa !== "" ? -1 : 1;
    return pinnedThenNewest;
  }
  if (wanted === "priority") {
    const rank = (e) => {
      const i = PRODUCTION_PRIORITIES.indexOf(
        cleanProductionPriority(e.productionPriority));
      return i === -1 ? PRODUCTION_PRIORITIES.length : PRODUCTION_PRIORITIES.length - 1 - i;
    };
    return rank(a) - rank(b) || pinnedThenNewest;
  }
  /* Assignee/client/location sorts read only the cleaned text fields:
     A-Z case-insensitively, entries with the field unset last, ties
     pinned-first then newest like the other grouped sorts. */
  const textSorts = { assignee: [cleanProductionAssignee, "productionAssignee"],
    client: [cleanProductionClient, "productionClient"],
    location: [cleanProductionLocation, "productionLocation"] };
  if (textSorts[wanted]) {
    const [clean, field] = textSorts[wanted];
    const ta = clean(a[field]), tb = clean(b[field]);
    if (ta && tb)
      return ta.localeCompare(tb, undefined, { sensitivity: "base" })
        || pinnedThenNewest;
    if (ta || tb) return ta ? -1 : 1;
    return pinnedThenNewest;
  }
  /* Budget sorts read only the cleaned budget: amounts are compared
     only inside the same currency (currencies group A-Z, never
     converted or summed across, exactly like the stats totals),
     lowest or highest first within each currency, entries with no
     budget set last (a zero budget is a real set value and ranks
     above unset), ties pinned-first then newest. */
  if (wanted === "budget-low" || wanted === "budget-high") {
    const ba = cleanProductionBudget(a.productionBudget);
    const bb = cleanProductionBudget(b.productionBudget);
    if (ba && bb)
      return ba.currency.localeCompare(bb.currency)
        || (wanted === "budget-low"
          ? ba.amount - bb.amount : bb.amount - ba.amount)
        || pinnedThenNewest;
    if (ba || bb) return ba ? -1 : 1;
    return pinnedThenNewest;
  }
  /* Status/tags sorts read only the cleaned fields: status follows
     the PRODUCTION_STATUSES workflow order (idea first, shelved last)
     with no-status entries last; most tags counts cleaned tags only
     (duplicates and secret-looking tags already dropped), highest
     count first and no-tag entries last. Ties pinned-first, then
     newest, like the other grouped sorts. */
  if (wanted === "status") {
    const rank = (e) => {
      const i = PRODUCTION_STATUSES.indexOf(
        cleanProductionStatus(e.productionStatus));
      return i === -1 ? PRODUCTION_STATUSES.length : i;
    };
    return rank(a) - rank(b) || pinnedThenNewest;
  }
  if (wanted === "tags")
    return cleanProductionTags(b.tags).length
      - cleanProductionTags(a.tags).length || pinnedThenNewest;
  /* Character sorts count exactly what Compare counts
     (summarizeHistoryEntry totalChars): the summed text length of the
     cleaned documents only — chat/conversation, idea, titles and
     agent names are not counted, and secret-looking extra fields are
     already dropped by cleaning, so no key can ride in. Every entry
     has a real count, so zero needs no unset bucket: it ranks last
     for most characters and first for fewest, plain numeric order
     both ways. Ties pinned-first, then newest. */
  if (wanted === "characters-most" || wanted === "characters-fewest") {
    const ca = summarizeHistoryEntry(a).totalChars;
    const cb = summarizeHistoryEntry(b).totalChars;
    return (wanted === "characters-most" ? cb - ca : ca - cb)
      || pinnedThenNewest;
  }
  /* Word sorts count whitespace-separated tokens across the cleaned
     documents only (summarizeHistoryEntry totalWords) — chat/
     conversation, idea, titles and agent names are not counted, and
     secret-looking extra fields are already dropped by cleaning, so
     no key can ride in. Every entry has a real count, so zero needs
     no unset bucket: it ranks last for most words and first for
     fewest, plain numeric order both ways. Ties pinned-first, then
     newest. */
  if (wanted === "words-most" || wanted === "words-fewest") {
    const wa = summarizeHistoryEntry(a).totalWords;
    const wb = summarizeHistoryEntry(b).totalWords;
    return (wanted === "words-most" ? wb - wa : wa - wb)
      || pinnedThenNewest;
  }
  /* Sentence sorts count sentences across the cleaned documents only
     (summarizeHistoryEntry totalSentences, definition there) — chat/
     conversation, idea, titles and agent names are not counted, and
     secret-looking extra fields are already dropped by cleaning, so
     no key can ride in. Every entry has a real count, so zero needs
     no unset bucket: it ranks last for most sentences and first for
     fewest, plain numeric order both ways. Ties pinned-first, then
     newest. */
  if (wanted === "sentences-most" || wanted === "sentences-fewest") {
    const sa = summarizeHistoryEntry(a).totalSentences;
    const sb = summarizeHistoryEntry(b).totalSentences;
    return (wanted === "sentences-most" ? sb - sa : sa - sb)
      || pinnedThenNewest;
  }
  /* Paragraph sorts count paragraphs across the cleaned documents
     only (summarizeHistoryEntry totalParagraphs, definition there) —
     chat/conversation, idea, titles and agent names are not counted,
     and secret-looking extra fields are already dropped by cleaning,
     so no key can ride in. Every entry has a real count, so zero
     needs no unset bucket: it ranks last for most paragraphs and
     first for fewest, plain numeric order both ways. Ties
     pinned-first, then newest. */
  if (wanted === "paragraphs-most" || wanted === "paragraphs-fewest") {
    const pa = summarizeHistoryEntry(a).totalParagraphs;
    const pb = summarizeHistoryEntry(b).totalParagraphs;
    return (wanted === "paragraphs-most" ? pb - pa : pa - pb)
      || pinnedThenNewest;
  }
  /* Line sorts count lines across the cleaned documents only
     (summarizeHistoryEntry totalLines, definition there) — chat/
     conversation, idea, titles and agent names are not counted, and
     secret-looking extra fields are already dropped by cleaning, so
     no key can ride in. Every entry has a real count, so zero needs
     no unset bucket: it ranks last for most lines and first for
     fewest, plain numeric order both ways. Ties pinned-first, then
     newest. */
  if (wanted === "lines-most" || wanted === "lines-fewest") {
    const la = summarizeHistoryEntry(a).totalLines;
    const lb = summarizeHistoryEntry(b).totalLines;
    return (wanted === "lines-most" ? lb - la : la - lb)
      || pinnedThenNewest;
  }
  /* Heading sorts count headings across the cleaned documents only
     (summarizeHistoryEntry totalHeadings, definition there) — chat/
     conversation, idea, titles and agent names are not counted, and
     secret-looking extra fields are already dropped by cleaning, so
     no key can ride in. Every entry has a real count, so zero needs
     no unset bucket: it ranks last for most headings and first for
     fewest, plain numeric order both ways. Ties pinned-first, then
     newest. */
  if (wanted === "headings-most" || wanted === "headings-fewest") {
    const ha = summarizeHistoryEntry(a).totalHeadings;
    const hb = summarizeHistoryEntry(b).totalHeadings;
    return (wanted === "headings-most" ? hb - ha : ha - hb)
      || pinnedThenNewest;
  }
  /* List-item sorts count list items across the cleaned documents
     only (summarizeHistoryEntry totalListItems, definition there) —
     chat/conversation, idea, titles and agent names are not counted,
     and secret-looking extra fields are already dropped by cleaning,
     so no key can ride in. Every entry has a real count, so zero
     needs no unset bucket: it ranks last for most list items and
     first for fewest, plain numeric order both ways. Ties
     pinned-first, then newest. */
  if (wanted === "list-items-most" || wanted === "list-items-fewest") {
    const la = summarizeHistoryEntry(a).totalListItems;
    const lb = summarizeHistoryEntry(b).totalListItems;
    return (wanted === "list-items-most" ? lb - la : la - lb)
      || pinnedThenNewest;
  }
  return pinnedThenNewest; /* "pinned": the stored order */
}
function sortProductionHistory(entries, sort){
  /* Clean first (known fields only), then sort a copy: the caller's list
     and the stored order are never touched. */
  return cleanHistoryList(entries)
    .sort((a, b) => compareHistoryEntriesBySort(a, b, sort));
}
function historyFilterStatusText(total, shown, query, mode, pinnedOnly, tag, sort, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, budgetFilter, locationFilter, clientFilter){
  const terms = historySearchTerms(query);
  const wanted = cleanHistoryFilterMode(mode);
  const pinned = cleanHistoryPinnedOnly(pinnedOnly);
  const wantedTag = cleanProductionTagFilter(tag);
  const wantedStatus = cleanHistoryStatusFilter(statusFilter);
  const wantedPriority = cleanHistoryPriorityFilter(priorityFilter);
  const wantedDueDate = cleanHistoryDueDateFilter(dueDateFilter);
  const wantedProgress = cleanHistoryProgressFilter(progressFilter);
  const wantedAssignee = cleanHistoryAssigneeFilter(assigneeFilter);
  const wantedBudget = cleanHistoryBudgetFilter(budgetFilter);
  const wantedLocation = cleanHistoryLocationFilter(locationFilter);
  const wantedClient = cleanHistoryClientFilter(clientFilter);
  if (!total) return "Nothing to search yet — past productions will appear here.";
  const sortLabel = historySortLabel(sort).toLowerCase();
  if (!terms.length && wanted === "all" && !pinned && !wantedTag && wantedStatus === "all" && wantedPriority === "all" && wantedDueDate === "all" && wantedProgress === "all" && wantedAssignee === "all" && wantedBudget === "all" && wantedLocation === "all" && wantedClient === "all")
    return `Showing all ${total} past production(s), sorted ${sortLabel}. Search words must all match (title, private note, status, priority, deadline, progress, assignee, budget, location, client, idea, agents, documents, chat, verdict, tags or date); sorting is view-only and is never saved.`;
  const what = [terms.length ? `matching "${terms.join(" ")}"` : "",
    wanted !== "all" ? (wanted === "live" ? "Live only" : "Demo only") : "",
    pinned ? "Pinned only" : "",
    wantedTag ? `tagged "${wantedTag}"` : "",
    wantedStatus === "unset" ? "with no status set"
      : wantedStatus !== "all" ? `status ${productionStatusLabel(wantedStatus)}` : "",
    wantedPriority === "unset" ? "with no priority set"
      : wantedPriority !== "all" ? `priority ${productionPriorityLabel(wantedPriority)}` : "",
    wantedDueDate === "unset" ? "with no deadline"
      : wantedDueDate === "overdue" ? "overdue"
      : wantedDueDate === "today" ? "due today"
      : wantedDueDate === "upcoming" ? "due upcoming" : "",
    wantedProgress === "unset" ? "with no progress set"
      : wantedProgress === "not-started" ? "progress not started (0%)"
      : wantedProgress === "in-progress" ? "progress in progress (1-99%)"
      : wantedProgress === "complete" ? "progress complete (100%)" : "",
    wantedAssignee === "unset" ? "with no assignee set"
      : wantedAssignee.startsWith("assignee:")
        ? `assigned to "${wantedAssignee.slice(9)}"` : "",
    wantedBudget === "unset" ? "with no budget set"
      : wantedBudget === "set" ? "with a budget set"
      : wantedBudget.startsWith("currency:")
        ? `budgeted in ${wantedBudget.slice(9)}` : "",
    wantedLocation === "unset" ? "with no location set"
      : wantedLocation.startsWith("location:")
        ? `located at "${wantedLocation.slice(9)}"` : "",
    wantedClient === "unset" ? "with no client set"
      : wantedClient.startsWith("client:")
        ? `for client "${wantedClient.slice(7)}"` : ""
    ].filter(Boolean).join(", ");
  return shown
    ? `Showing ${shown} of ${total} past production(s) ${what}, sorted ${sortLabel}. Clear the search to see them all — filtering and sorting never delete or change history.`
    : `No past productions ${what} (0 of ${total} shown). Clear the search to see them all — nothing was deleted.`;
}

/* Date grouping is a view over cleaned history only, like search/sort:
   headings are computed for display from each entry's cleaned createdAt
   and are never stored in history, the history backup or the setup
   export, and there is no key anywhere near them (entries are cleaned
   first, known fields only, so poisoned group/key fields are dropped).
   Only the date-ordered sorts group: "pinned" shows one Pinned
   favourites heading, then date groups for the rest; "newest"/"oldest"
   group purely by date (a pinned favourite keeps its badge inside its
   date group). Verdict/documents/idea/deadline/progress/priority/assignee/client/location/budget/status/tags/characters/words/sentences/paragraphs/lines/headings/list-items sorts stay a flat list, because
   date headings there would repeat and mislead. Labels use the local
   calendar: Today/Yesterday, weekday + date inside the last week
   (either direction, so Oldest reads naturally too), then month + year
   for anything older or further ahead. */
const HISTORY_GROUPED_SORTS = ["pinned", "newest", "oldest"];
function historyLocalDayStart(date){
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
function historyDateGroup(entry, now){
  const when = new Date(entry && entry.createdAt);
  const reference = now instanceof Date && !isNaN(now) ? now : new Date();
  if (isNaN(when)) return { key: "undated", label: "Date not recorded" };
  const dayMs = 24 * 60 * 60 * 1000;
  const daysAgo = Math.round(
    (historyLocalDayStart(reference) - historyLocalDayStart(when)) / dayMs);
  const full = when.toLocaleDateString("en-GB",
    { weekday: "long", day: "numeric", month: "long" });
  if (daysAgo === 0) return { key: "today", label: `Today — ${full}` };
  if (daysAgo === -1) return { key: "tomorrow", label: `Tomorrow — ${full}` };
  if (daysAgo === 1) return { key: "yesterday", label: `Yesterday — ${full}` };
  if (Math.abs(daysAgo) < 7)
    return { key: `day-${when.getFullYear()}-${when.getMonth()}-${when.getDate()}`,
      label: full };
  return { key: `month-${when.getFullYear()}-${when.getMonth()}`,
    label: when.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) };
}
function historyEntryGroup(entry, sort, now){
  const wanted = cleanHistorySort(sort);
  if (!HISTORY_GROUPED_SORTS.includes(wanted)) return null;
  if (wanted === "pinned" && entry && entry.pinned === true)
    return { key: "pinned", label: "Pinned favourites" };
  return historyDateGroup(entry, now);
}
/* Group an already-filtered, already-sorted visible list for display.
   Order is preserved exactly; only consecutive entries sharing a group
   merge, so headings always match the order on screen. Ungrouped sorts
   return one heading-less group. Input is cleaned first and never
   mutated. */
function groupProductionHistory(entries, sort, now){
  /* Clean each entry (known fields only) WITHOUT cleanHistoryList's
     pinned-first sort/cap: the caller's visible order is the order. */
  const seen = new Set();
  const cleaned = (Array.isArray(entries) ? entries : [])
    .map(raw => cleanHistoryEntry(raw))
    .filter(entry => entry && !seen.has(entry.id) && seen.add(entry.id));
  const groups = [];
  for (const entry of cleaned){
    const group = historyEntryGroup(entry, sort, now);
    const key = group ? group.key : "";
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.entries.push(entry);
    else groups.push({ key, label: group ? group.label : "", entries: [entry] });
  }
  return groups;
}
function historyGroupHeadingText(group){
  if (!group || !group.label) return "";
  const count = Array.isArray(group.entries) ? group.entries.length : 0;
  return `${group.label} (${count} production${count === 1 ? "" : "s"})`;
}

/* History summary/stats: a read-only view over CLEANED history only.
   Entries pass through cleanHistoryList first (known fields only,
   secret-looking provider/model/tag values already dropped), and the
   stats object is built field by field — an API key or any
   secret-looking field in the raw input can never appear in it.
   Nothing is stored, exported or sent; the setup export still
   excludes history entirely. Older entries recorded before model/
   usage were kept simply count as "not recorded" — never invented. */
function historyStatsBreakdown(counts){
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count
      || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}
function computeProductionHistoryStats(entries, now){
  const list = cleanHistoryList(entries);
  const stats = {
    total: list.length, demo: 0, live: 0,
    pinned: 0, unpinned: 0, tagged: 0, untagged: 0, distinctTags: 0, noted: 0,
    statuses: [], statusUnset: 0, priorities: [], priorityUnset: 0,
    dueDates: { overdue: 0, today: 0, upcoming: 0, unset: 0 },
    progress: { notStarted: 0, inProgress: 0, complete: 0, unset: 0, average: null },
    assignees: [], assigneeUnset: 0,
    budgets: [], budgetSet: 0, budgetUnset: 0,
    locations: [], locationUnset: 0,
    clients: [], clientUnset: 0,
    verdicts: { pass: 0, fail: 0, none: 0, judged: 0, passRate: null },
    providers: [], models: [], topTags: [],
    documents: 0,
    usage: { productionsWithUsage: 0, inputTokens: 0, outputTokens: 0,
      totalTokens: 0, estimatedCost: null },
    dateRange: { earliest: "", latest: "" }
  };
  const providerCounts = new Map(), modelCounts = new Map(), tagCounts = new Map();
  const statusCounts = new Map(), priorityCounts = new Map(), assigneeCounts = new Map();
  const budgetTotals = new Map(), locationCounts = new Map(), clientCounts = new Map();
  let usageCostTotal = 0, usageCostComplete = true;
  let progressTotal = 0, progressCount = 0;
  list.forEach(entry => {
    if (entry.mode === "live") stats.live += 1; else stats.demo += 1;
    if (entry.pinned) stats.pinned += 1; else stats.unpinned += 1;
    if (entry.tags.length) stats.tagged += 1; else stats.untagged += 1;
    if (entry.privateNote) stats.noted += 1;
    if (entry.productionStatus){
      const label = productionStatusLabel(entry.productionStatus);
      statusCounts.set(label, (statusCounts.get(label) || 0) + 1);
    } else stats.statusUnset += 1;
    if (entry.productionPriority){
      const label = productionPriorityLabel(entry.productionPriority);
      priorityCounts.set(label, (priorityCounts.get(label) || 0) + 1);
    } else stats.priorityUnset += 1;
    const dueState = productionDueDateState(entry.productionDueDate, now);
    if (dueState) stats.dueDates[dueState] += 1;
    else stats.dueDates.unset += 1;
    const progressState = productionProgressState(entry.productionProgress);
    if (progressState === "not-started") stats.progress.notStarted += 1;
    else if (progressState === "in-progress") stats.progress.inProgress += 1;
    else if (progressState === "complete") stats.progress.complete += 1;
    else stats.progress.unset += 1;
    if (entry.productionProgress !== ""){
      progressTotal += entry.productionProgress;
      progressCount += 1;
    }
    if (entry.productionAssignee){
      const key = entry.productionAssignee.toLowerCase();
      const seen = assigneeCounts.get(key);
      assigneeCounts.set(key, { label: seen ? seen.label : entry.productionAssignee,
        count: (seen ? seen.count : 0) + 1 });
    } else stats.assigneeUnset += 1;
    if (entry.productionBudget){
      stats.budgetSet += 1;
      const seen = budgetTotals.get(entry.productionBudget.currency);
      budgetTotals.set(entry.productionBudget.currency, {
        currency: entry.productionBudget.currency,
        total: Math.round(((seen ? seen.total : 0)
          + entry.productionBudget.amount) * 100) / 100,
        count: (seen ? seen.count : 0) + 1 });
    } else stats.budgetUnset += 1;
    if (entry.productionLocation){
      const key = entry.productionLocation.toLowerCase();
      const seen = locationCounts.get(key);
      locationCounts.set(key, { label: seen ? seen.label : entry.productionLocation,
        count: (seen ? seen.count : 0) + 1 });
    } else stats.locationUnset += 1;
    if (entry.productionClient){
      const key = entry.productionClient.toLowerCase();
      const seen = clientCounts.get(key);
      clientCounts.set(key, { label: seen ? seen.label : entry.productionClient,
        count: (seen ? seen.count : 0) + 1 });
    } else stats.clientUnset += 1;
    entry.tags.forEach(tag => {
      const key = tag.toLowerCase();
      const seen = tagCounts.get(key);
      tagCounts.set(key, { label: seen ? seen.label : tag,
        count: (seen ? seen.count : 0) + 1 });
    });
    if (entry.verdict === "PASS") stats.verdicts.pass += 1;
    else if (entry.verdict === "FAIL") stats.verdicts.fail += 1;
    else stats.verdicts.none += 1;
    const provider = entry.mode === "live"
      ? (entry.providerLabel || "Live (provider not recorded)")
      : "Demo (no provider)";
    providerCounts.set(provider, (providerCounts.get(provider) || 0) + 1);
    if (entry.mode === "live"){
      const model = entry.model || "Live (model not recorded)";
      modelCounts.set(model, (modelCounts.get(model) || 0) + 1);
    }
    stats.documents += entry.documents.length;
    const usage = cleanPackUsageSummary(entry.usageSummary);
    if (usage){
      stats.usage.productionsWithUsage += 1;
      stats.usage.inputTokens += usage.inputTokens;
      stats.usage.outputTokens += usage.outputTokens;
      if (usage.cost === null) usageCostComplete = false;
      else usageCostTotal += usage.cost;
    }
    if (!stats.dateRange.earliest || entry.createdAt < stats.dateRange.earliest)
      stats.dateRange.earliest = entry.createdAt;
    if (!stats.dateRange.latest || entry.createdAt > stats.dateRange.latest)
      stats.dateRange.latest = entry.createdAt;
  });
  stats.progress.average = progressCount
    ? Math.round(progressTotal / progressCount) : null;
  stats.verdicts.judged = stats.verdicts.pass + stats.verdicts.fail;
  stats.verdicts.passRate = stats.verdicts.judged
    ? Math.round((stats.verdicts.pass / stats.verdicts.judged) * 100) : null;
  /* Statuses in workflow order (not by count), only those in use. */
  stats.statuses = PRODUCTION_STATUSES
    .map(status => ({ label: productionStatusLabel(status),
      count: statusCounts.get(productionStatusLabel(status)) || 0 }))
    .filter(row => row.count > 0);
  /* Priorities low -> urgent, only those in use. */
  stats.priorities = PRODUCTION_PRIORITIES
    .map(priority => ({ label: productionPriorityLabel(priority),
      count: priorityCounts.get(productionPriorityLabel(priority)) || 0 }))
    .filter(row => row.count > 0);
  stats.assignees = [...assigneeCounts.values()]
    .sort((a, b) => b.count - a.count
      || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  /* Budget totals per currency only, never summed across currencies. */
  stats.budgets = [...budgetTotals.values()]
    .sort((a, b) => a.currency.localeCompare(b.currency));
  stats.locations = [...locationCounts.values()]
    .sort((a, b) => b.count - a.count
      || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  stats.clients = [...clientCounts.values()]
    .sort((a, b) => b.count - a.count
      || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  stats.providers = historyStatsBreakdown(providerCounts);
  stats.models = historyStatsBreakdown(modelCounts);
  stats.distinctTags = tagCounts.size;
  stats.topTags = [...tagCounts.values()]
    .sort((a, b) => b.count - a.count
      || a.label.localeCompare(b.label, undefined, { sensitivity: "base" }))
    .slice(0, 8);
  stats.usage.totalTokens = stats.usage.inputTokens + stats.usage.outputTokens;
  stats.usage.estimatedCost = stats.usage.productionsWithUsage && usageCostComplete
    ? usageCostTotal : null;
  return stats;
}
/* Plain-text stat lines for the panel (escaped by the caller). Scope —
   shown vs all — is labelled by the caller, never guessed here. */
function formatProductionHistoryStatsLines(stats){
  const s = stats && typeof stats === "object" ? stats : computeProductionHistoryStats([]);
  const breakdown = (rows) => rows.length
    ? rows.map(r => `${r.label} ×${r.count}`).join(", ") : "none recorded";
  const num = (n) => Number(n || 0).toLocaleString("en-US");
  const lines = [
    `Productions: ${s.total} (Demo ${s.demo} · Live ${s.live})`,
    `Pinned: ${s.pinned} · Tagged: ${s.tagged} (${s.distinctTags} distinct tag(s)) · With a private note: ${s.noted || 0}`,
    `Statuses: ${(s.statuses && s.statuses.length) ? breakdown(s.statuses) : "none set yet"}`
      + ` · no status set: ${s.statusUnset || 0}`,
    `Priorities: ${(s.priorities && s.priorities.length) ? breakdown(s.priorities) : "none set yet"}`
      + ` · no priority set: ${s.priorityUnset || 0}`,
    `Deadlines: overdue ${(s.dueDates && s.dueDates.overdue) || 0}`
      + ` · due today ${(s.dueDates && s.dueDates.today) || 0}`
      + ` · upcoming ${(s.dueDates && s.dueDates.upcoming) || 0}`
      + ` · no deadline ${(s.dueDates && s.dueDates.unset) || 0}`,
    `Progress: not started ${(s.progress && s.progress.notStarted) || 0}`
      + ` · in progress ${(s.progress && s.progress.inProgress) || 0}`
      + ` · complete ${(s.progress && s.progress.complete) || 0}`
      + ` · no progress set ${(s.progress && s.progress.unset) || 0}`
      + (s.progress && s.progress.average !== null && s.progress.average !== undefined
        ? ` · average ${s.progress.average}%` : ""),
    `Assignees: ${(s.assignees && s.assignees.length) ? breakdown(s.assignees) : "none set yet"}`
      + ` · no assignee set: ${s.assigneeUnset || 0}`,
    `Budgets: ${(s.budgets && s.budgets.length)
        ? s.budgets.map(b => `${b.currency} ${formatProductionBudgetAmount(b.total)} total (${b.count} production(s))`).join(", ")
        : "none set yet"}`
      + ` · no budget set: ${s.budgetUnset || 0}`,
    `Locations: ${(s.locations && s.locations.length) ? breakdown(s.locations) : "none set yet"}`
      + ` · no location set: ${s.locationUnset || 0}`,
    `Clients: ${(s.clients && s.clients.length) ? breakdown(s.clients) : "none set yet"}`
      + ` · no client set: ${s.clientUnset || 0}`,
    `Judge verdicts: PASS ${s.verdicts.pass} · FAIL ${s.verdicts.fail} · not recorded ${s.verdicts.none}`
      + (s.verdicts.passRate === null ? "" : ` (${s.verdicts.passRate}% pass of judged)`),
    `Providers: ${breakdown(s.providers)}`,
    `Models: ${breakdown(s.models)}`,
    `Top tags: ${s.topTags.length ? breakdown(s.topTags) : "none yet"}`,
    `Documents: ${s.documents}`,
    s.usage.productionsWithUsage
      ? `Estimated tokens: ~${num(s.usage.inputTokens)} in + ~${num(s.usage.outputTokens)} out = ~${num(s.usage.totalTokens)}`
        + ` (from ${s.usage.productionsWithUsage} production(s) with recorded usage; chars ÷ 4 estimate, not a bill)`
        + (s.usage.estimatedCost === null ? "" : ` · $${s.usage.estimatedCost.toFixed(4)} est.`)
      : "Estimated tokens: not recorded yet (older productions stored no usage)",
    s.dateRange.earliest
      ? `Date range: ${s.dateRange.earliest.slice(0, 10)} to ${s.dateRange.latest.slice(0, 10)}`
      : "Date range: —"
  ];
  return lines;
}

/* Compare two past productions side by side: a read-only view over
   CLEANED history only. Both entries pass through cleanHistoryEntry
   first (known fields only; secret-looking provider/model/tag values
   already dropped whole), the summary below is built field by field,
   and secret-looking tokens inside display text are redacted — so an
   API key or any secret-looking field in the raw input can never appear
   in a comparison. The selection itself is view-only: it is never
   stored, exported or sent, and comparing makes zero network requests.
   Usage is compared only when BOTH productions recorded it; otherwise
   the delta is null ("not recorded"), never invented. */
const HISTORY_COMPARE_MAX = 2;
function cleanHistoryCompareSelection(selection, entries){
  const ids = new Set(cleanHistoryList(entries).map(e => e.id));
  const out = [];
  (Array.isArray(selection) ? selection : []).forEach(value => {
    const id = cleanString(value, 80);
    if (id && ids.has(id) && !out.includes(id) && out.length < HISTORY_COMPARE_MAX)
      out.push(id);
  });
  return out;
}
/* Tick/untick one production for comparison. Picking a third replaces
   the oldest pick, so the panel always shows the two most recent
   choices; an unknown id changes nothing. */
function toggleHistoryCompareSelection(selection, entries, id){
  const current = cleanHistoryCompareSelection(selection, entries);
  const wanted = cleanString(id, 80);
  if (!cleanHistoryList(entries).some(e => e.id === wanted)) return current;
  if (current.includes(wanted)) return current.filter(x => x !== wanted);
  return [...current, wanted].slice(-HISTORY_COMPARE_MAX);
}
function redactCompareText(value, max){
  return cleanString(value, max || 200)
    .replace(/\b(sk-ant|sk|ghp|gho|github_pat|xai|AIza|AKIA)[-_A-Za-z0-9]{6,}\b/g, "[redacted]")
    .replace(/\b(api[-_ ]?key|secret|token|password|authorization|credential)\b\s*[:=]\s*\S+/gi, "$1: [redacted]")
    .replace(/\bbearer\s+\S+/gi, "Bearer [redacted]");
}
function compareWordSet(text){
  const words = new Set();
  redactCompareText(text, 2000).normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .split(/[^a-z0-9]+/).forEach(w => { if (w.length >= 3) words.add(w); });
  return words;
}
function compareSetOverlap(aValues, bValues){
  const aMap = new Map(), bMap = new Map();
  aValues.forEach(v => { if (!aMap.has(v.toLowerCase())) aMap.set(v.toLowerCase(), v); });
  bValues.forEach(v => { if (!bMap.has(v.toLowerCase())) bMap.set(v.toLowerCase(), v); });
  const shared = [...aMap.entries()].filter(([k]) => bMap.has(k)).map(([, v]) => v);
  const onlyA = [...aMap.entries()].filter(([k]) => !bMap.has(k)).map(([, v]) => v);
  const onlyB = [...bMap.entries()].filter(([k]) => !aMap.has(k)).map(([, v]) => v);
  const union = new Set([...aMap.keys(), ...bMap.keys()]).size;
  return { shared, onlyA, onlyB,
    percent: union ? Math.round((shared.length / union) * 100) : null };
}
function summarizeCompareEntry(entry){
  const summary = summarizeHistoryEntry(entry);
  const usage = cleanPackUsageSummary(entry.usageSummary);
  return {
    id: entry.id,
    customTitle: redactCompareText(entry.customTitle, PRODUCTION_TITLE_MAX_LENGTH),
    privateNote: redactCompareText(cleanProductionNote(entry.privateNote), PRODUCTION_NOTE_MAX_LENGTH),
    productionStatus: cleanProductionStatus(entry.productionStatus),
    productionPriority: cleanProductionPriority(entry.productionPriority),
    productionDueDate: cleanProductionDueDate(entry.productionDueDate),
    productionProgress: cleanProductionProgress(entry.productionProgress),
    productionAssignee: cleanProductionAssignee(entry.productionAssignee),
    productionBudget: cleanProductionBudget(entry.productionBudget),
    productionLocation: cleanProductionLocation(entry.productionLocation),
    productionClient: cleanProductionClient(entry.productionClient),
    displayTitle: entry.customTitle
      ? redactCompareText(entry.customTitle, PRODUCTION_TITLE_MAX_LENGTH)
      : redactCompareText(historyEntryDefaultTitle(entry, 300), 300),
    idea: redactCompareText(entry.idea, 300),
    createdAt: entry.createdAt,
    mode: entry.mode,
    providerLabel: entry.mode === "live" ? entry.providerLabel : "",
    model: entry.mode === "live" ? entry.model : "",
    verdict: entry.verdict,
    pinned: entry.pinned,
    tags: [...entry.tags],
    documentCount: summary.documentCount,
    agents: summary.agents.map(a => redactCompareText(a, 80)),
    titles: summary.titles.map(t => redactCompareText(t, 200)),
    totalChars: summary.totalChars,
    conversationCount: entry.conversation.length,
    customAgents: entry.customAgents.map(a => redactCompareText(a.name, 80)).filter(Boolean),
    starsAwarded: summary.starsAwarded,
    ratedDocuments: summary.ratedDocuments,
    usage: usage ? { inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      totalTokens: usage.inputTokens + usage.outputTokens,
      cost: usage.cost } : null
  };
}
function buildProductionComparison(rawA, rawB){
  const a = cleanHistoryEntry(rawA), b = cleanHistoryEntry(rawB);
  if (!a || !b || a.id === b.id) return null;
  const left = summarizeCompareEntry(a), right = summarizeCompareEntry(b);
  const ideaOverlap = compareSetOverlap(
    [...compareWordSet(a.idea)], [...compareWordSet(b.idea)]);
  return {
    a: left, b: right,
    sameMode: left.mode === right.mode,
    sameStatus: left.productionStatus === right.productionStatus,
    samePriority: left.productionPriority === right.productionPriority,
    sameDueDate: left.productionDueDate === right.productionDueDate,
    sameProgress: left.productionProgress === right.productionProgress,
    sameAssignee: left.productionAssignee.toLowerCase()
      === right.productionAssignee.toLowerCase(),
    sameBudget: sameProductionBudget(left.productionBudget, right.productionBudget),
    sameLocation: left.productionLocation.toLowerCase()
      === right.productionLocation.toLowerCase(),
    sameClient: left.productionClient.toLowerCase()
      === right.productionClient.toLowerCase(),
    sameVerdict: left.verdict === right.verdict,
    tags: compareSetOverlap(left.tags, right.tags),
    agents: compareSetOverlap(left.agents, right.agents),
    titles: compareSetOverlap(left.titles, right.titles),
    customAgents: compareSetOverlap(left.customAgents, right.customAgents),
    ideaWords: ideaOverlap,
    documentCountDelta: right.documentCount - left.documentCount,
    totalCharsDelta: right.totalChars - left.totalChars,
    starsDelta: right.starsAwarded - left.starsAwarded,
    usageDeltaTokens: left.usage && right.usage
      ? right.usage.totalTokens - left.usage.totalTokens : null,
    daysApart: Math.round(Math.abs(Date.parse(right.createdAt)
      - Date.parse(left.createdAt)) / 864000) / 100
  };
}
function formatProductionComparisonLines(comparison){
  if (!comparison || !comparison.a || !comparison.b) return [];
  const { a, b } = comparison;
  const num = (n) => Number(n || 0).toLocaleString("en-US");
  const signed = (n) => (n > 0 ? "+" : "") + num(n);
  const list = (values) => values.length ? values.join(", ") : "none";
  const modeText = (e) => e.mode === "live"
    ? "Live" + (e.providerLabel ? ` (${e.providerLabel})` : "")
      + (e.model ? ` · ${e.model}` : " · model not recorded")
    : "Demo (no provider)";
  const usageText = (e) => e.usage
    ? `~${num(e.usage.totalTokens)} tokens est.`
    : "usage not recorded";
  return [
    `Verdict: ${a.verdict || "not recorded"} vs ${b.verdict || "not recorded"}`
      + (comparison.sameVerdict ? " (same)" : " (different)"),
    `Mode: ${modeText(a)} vs ${modeText(b)}`,
    ...((a.productionStatus || b.productionStatus)
      ? [`Status: ${productionStatusLabel(a.productionStatus) || "(no status set)"} vs `
        + `${productionStatusLabel(b.productionStatus) || "(no status set)"}`
        + (comparison.sameStatus ? " (same)" : " (different)")]
      : []),
    ...((a.productionPriority || b.productionPriority)
      ? [`Priority: ${productionPriorityLabel(a.productionPriority) || "(no priority set)"} vs `
        + `${productionPriorityLabel(b.productionPriority) || "(no priority set)"}`
        + (comparison.samePriority ? " (same)" : " (different)")]
      : []),
    ...((a.productionDueDate || b.productionDueDate)
      ? [`Deadline: ${productionDueDateLabel(a.productionDueDate) || "(no deadline)"} vs `
        + `${productionDueDateLabel(b.productionDueDate) || "(no deadline)"}`
        + (comparison.sameDueDate ? " (same)" : " (different)")]
      : []),
    ...((a.productionProgress !== "" || b.productionProgress !== "")
      ? [`Progress: ${productionProgressLabel(a.productionProgress) || "(no progress set)"} vs `
        + `${productionProgressLabel(b.productionProgress) || "(no progress set)"}`
        + (comparison.sameProgress ? " (same)" : " (different)")]
      : []),
    ...((a.productionAssignee || b.productionAssignee)
      ? [`Assignee: ${a.productionAssignee || "(no assignee set)"} vs `
        + `${b.productionAssignee || "(no assignee set)"}`
        + (comparison.sameAssignee ? " (same)" : " (different)")]
      : []),
    ...((a.productionBudget || b.productionBudget)
      ? [`Budget: ${productionBudgetLabel(a.productionBudget).replace(/^Budget: /, "") || "(no budget set)"} vs `
        + `${productionBudgetLabel(b.productionBudget).replace(/^Budget: /, "") || "(no budget set)"}`
        + (comparison.sameBudget ? " (same)" : " (different)")]
      : []),
    ...((a.productionLocation || b.productionLocation)
      ? [`Location: ${a.productionLocation || "(no location set)"} vs `
        + `${b.productionLocation || "(no location set)"}`
        + (comparison.sameLocation ? " (same)" : " (different)")]
      : []),
    ...((a.productionClient || b.productionClient)
      ? [`Client: ${a.productionClient || "(no client set)"} vs `
        + `${b.productionClient || "(no client set)"}`
        + (comparison.sameClient ? " (same)" : " (different)")]
      : []),
    ...(a.customTitle || b.customTitle
      ? [`Custom titles: ${a.customTitle || "(none — film idea shown)"} vs `
        + `${b.customTitle || "(none — film idea shown)"}`
        + (a.customTitle && a.customTitle === b.customTitle ? " (same)" : "")]
      : []),
    ...(a.privateNote || b.privateNote
      ? [`Private notes: ${a.privateNote ? a.privateNote.replace(/\s+/g, " ") : "(none)"} vs `
        + `${b.privateNote ? b.privateNote.replace(/\s+/g, " ") : "(none)"}`
        + (a.privateNote && a.privateNote === b.privateNote ? " (same)" : "")]
      : []),
    `Documents: ${a.documentCount} vs ${b.documentCount} (${signed(comparison.documentCountDelta)}), `
      + `${num(a.totalChars)} vs ${num(b.totalChars)} characters (${signed(comparison.totalCharsDelta)})`,
    `Stars awarded: ${a.starsAwarded} on ${a.ratedDocuments} document(s) vs `
      + `${b.starsAwarded} on ${b.ratedDocuments} document(s) (${signed(comparison.starsDelta)})`,
    `Estimated usage: ${usageText(a)} vs ${usageText(b)}`
      + (comparison.usageDeltaTokens === null
        ? " — no delta, usage was not recorded for both"
        : ` (${signed(comparison.usageDeltaTokens)} tokens)`),
    `Tags shared: ${list(comparison.tags.shared)} · only first: `
      + `${list(comparison.tags.onlyA)} · only second: ${list(comparison.tags.onlyB)}`,
    `Agents shared: ${list(comparison.agents.shared)} · only first: `
      + `${list(comparison.agents.onlyA)} · only second: ${list(comparison.agents.onlyB)}`,
    `Document titles shared: ${list(comparison.titles.shared)}`,
    `Custom agents shared: ${list(comparison.customAgents.shared)} · only first: `
      + `${list(comparison.customAgents.onlyA)} · only second: ${list(comparison.customAgents.onlyB)}`,
    comparison.ideaWords.percent === null
      ? "Idea wording overlap: not enough words to compare"
      : `Idea wording overlap: ${comparison.ideaWords.percent}% of distinct words shared`
        + (comparison.ideaWords.shared.length
          ? ` (${comparison.ideaWords.shared.slice(0, 12).join(", ")})` : ""),
    `Dates: ${a.createdAt.slice(0, 10)} vs ${b.createdAt.slice(0, 10)} `
      + `(${comparison.daysApart} day(s) apart) · pinned: `
      + `${a.pinned ? "yes" : "no"} vs ${b.pinned ? "yes" : "no"}`
  ];
}

/* Bulk actions over past productions: tick several entries, export
   them as one Markdown file, or delete them together. The selection
   is view-only (never stored in history, the backup or the setup
   export, and never a key); export reads CLEANED entries only via
   the same pack builder as Download pack, so secret-looking fields
   in raw input can never appear; delete returns the remaining
   cleaned list and how many were removed. Zero network requests. */
function cleanHistoryBulkSelection(selection, entries){
  const ids = new Set(cleanHistoryList(entries).map(e => e.id));
  const out = [];
  (Array.isArray(selection) ? selection : []).forEach(value => {
    const id = cleanString(value, 80);
    if (id && ids.has(id) && !out.includes(id)) out.push(id);
  });
  return out;
}
function toggleHistoryBulkSelection(selection, entries, id){
  const current = cleanHistoryBulkSelection(selection, entries);
  const wanted = cleanString(id, 80);
  if (!cleanHistoryList(entries).some(e => e.id === wanted)) return current;
  return current.includes(wanted)
    ? current.filter(x => x !== wanted) : [...current, wanted];
}
/* Add every currently shown production to the selection (union with
   what was already ticked, so filtering then selecting accumulates). */
function selectShownHistoryBulk(selection, entries, shownEntries){
  const current = cleanHistoryBulkSelection(selection, entries);
  cleanHistoryList(shownEntries).forEach(entry => {
    if (!current.includes(entry.id)) current.push(entry.id);
  });
  return cleanHistoryBulkSelection(current, entries);
}
function removeHistoryEntries(entries, selection){
  const cleaned = cleanHistoryList(entries);
  const picked = new Set(cleanHistoryBulkSelection(selection, cleaned));
  const remaining = cleaned.filter(e => !picked.has(e.id));
  return { entries: remaining, removed: cleaned.length - remaining.length };
}
function bulkHistoryEntries(entries, selection){
  const picked = new Set(cleanHistoryBulkSelection(selection, entries));
  return cleanHistoryList(entries).filter(e => picked.has(e.id));
}
function buildBulkHistoryMarkdown(entries, selection, exportedAt){
  const picked = bulkHistoryEntries(entries, selection);
  if (!picked.length) return { count: 0, markdown: "" };
  const date = cleanPackDate(exportedAt).slice(0, 10);
  const lines = ["# Studio Chat — Selected Productions", "",
    `${picked.length} past production(s) exported together`
    + (date ? ` on ${date}` : "") + ". Each production below is its "
    + "full pack: film idea, date, mode/provider, Judge verdict, "
    + "conversation and documents in order.", "",
    ...picked.map((entry, i) => {
      const idea = cleanPackLine(entry.idea, entry.customTitle ? 120 : 160);
      const heading = entry.customTitle
        ? markdownTitleText(entry.customTitle)
          + (idea ? ` — ${idea}` : " — (no idea text)")
        : (idea || "(no idea text)");
      const noteLine = entry.privateNote
        ? markdownNoteText(entry.privateNote).replace(/\s+/g, " ") : "";
      const noteExcerpt = noteLine.length > 120
        ? noteLine.slice(0, 119) + "…" : noteLine;
      return `${i + 1}. ${heading} `
        + `(${entry.createdAt.slice(0, 10)}, ${entry.mode === "live" ? "Live" : "Demo"}`
        + `${entry.verdict ? `, Judge ${entry.verdict}` : ""}`
        + `${entry.productionStatus ? `, Status: ${productionStatusLabel(entry.productionStatus)}` : ""}`
        + `${entry.productionPriority ? `, Priority: ${productionPriorityLabel(entry.productionPriority)}` : ""}`
        + `${entry.productionDueDate ? `, Deadline: ${entry.productionDueDate}` : ""}`
        + `${entry.productionProgress !== "" ? `, Progress: ${entry.productionProgress}%` : ""}`
        + `${entry.productionAssignee ? `, Assignee: ${markdownAssigneeText(entry.productionAssignee)}` : ""}`
        + `${entry.productionBudget ? `, Budget: ${entry.productionBudget.currency} ${formatProductionBudgetAmount(entry.productionBudget.amount)}` : ""}`
        + `${entry.productionLocation ? `, Location: ${markdownLocationText(entry.productionLocation)}` : ""}`
        + `${entry.productionClient ? `, Client: ${markdownClientText(entry.productionClient)}` : ""})`
        + (noteExcerpt ? ` — Note: ${noteExcerpt}` : "");
    }),
    ""];
  picked.forEach((entry, i) => {
    lines.push("---", "", `## Production ${i + 1} of ${picked.length}`, "",
      buildProductionPack(productionPackInputFromHistory(entry, exportedAt)));
  });
  lines.push("---", "",
    "_Exported from Studio Chat production history. This file never "
    + "contains an API key: keys stay in the owner's browser and are "
    + "sent only to the provider they chose._", "");
  return { count: picked.length, markdown: lines.join("\n") };
}
function bulkHistoryFilename(exportedAt, count){
  const date = cleanPackDate(exportedAt).slice(0, 10) || new Date().toISOString().slice(0, 10);
  const n = Number.isInteger(count) && count > 0 ? count : 0;
  return `studio-chat-selected-productions-${n}-${date}.md`;
}
function historyBulkStatusText(selectedCount, shownCount, totalCount){
  if (!totalCount) return "Tick productions to export or delete several at once — past productions will appear here.";
  if (!selectedCount)
    return `No productions ticked. Tick entries (or Select shown) to export ${shownCount} shown production(s) as one Markdown file, or delete several at once. The tick selection is view-only: never stored or exported.`;
  return `${selectedCount} production(s) ticked for bulk actions. Export saves them as one Markdown file (no API key); Delete selected removes only the ticked entries. The tick selection is view-only: never stored or exported.`;
}

/* Reuse as new draft: start a FRESH production from a past one without
   restoring it. The draft is built from the CLEANED history entry only
   (known fields picked by cleanHistoryEntry, so an API key or any
   secret-looking field in the raw input is dropped by construction),
   secret-looking tokens inside the idea text are redacted the same way
   as in Compare, and secret-looking provider/model values were already
   dropped whole by the history cleaner. History stores no format choice
   and no endpoint, so neither is invented or restored: the only setup
   choices carried over are the provider (matched by its stored display
   label, or id, against the known provider catalogue passed in — an
   unknown label applies nothing) and, only when that provider matched,
   the recorded model name (a model recorded for another provider is
   never applied to the current one; when the original recorded no
   model, the matched provider's default model is used instead and
   labelled as such). Demo productions carry no provider/model, so
   reusing one changes only the idea. Building a draft reads history
   and mutates nothing — the original entry, its pin/tags/documents,
   project memory and the documents on screen are untouched, no key is
   read or restored, and it makes zero network requests. Returns null
   when there is no usable cleaned entry or no idea to reuse. */
function historyProviderIdFromLabel(label, providers){
  const wanted = cleanHistoryProviderLabel(label).toLowerCase();
  if (!wanted || !providers || typeof providers !== "object") return "";
  for (const [id, provider] of Object.entries(providers)){
    if (!provider || typeof provider !== "object") continue;
    if (id.toLowerCase() === wanted
        || cleanHistoryProviderLabel(provider.label).toLowerCase() === wanted)
      return id;
  }
  return "";
}
function buildHistoryReuseDraft(rawEntry, providers){
  const entry = cleanHistoryEntry(rawEntry);
  if (!entry || !entry.idea) return null;
  const idea = redactCompareText(entry.idea, PROJECT_MEMORY_CAPS.idea);
  if (!idea) return null;
  const provider = entry.mode === "live"
    ? historyProviderIdFromLabel(entry.providerLabel, providers) : "";
  const recordedModel = provider ? cleanHistoryModel(entry.model) : "";
  const catalogue = providers && typeof providers === "object" ? providers : {};
  const defaultModel = provider && catalogue[provider]
    ? cleanHistoryModel(catalogue[provider].model) : "";
  return {
    sourceId: entry.id,
    sourceCreatedAt: entry.createdAt,
    sourceTitle: entry.customTitle,
    idea,
    ideaRedacted: idea !== entry.idea,
    mode: entry.mode,
    provider,
    providerLabel: provider
      ? cleanHistoryProviderLabel(catalogue[provider].label) : "",
    model: recordedModel || defaultModel,
    modelSource: recordedModel ? "recorded"
      : (defaultModel ? "provider-default" : "")
  };
}
/* Plain-words result of loading a draft, for the feed/chat. Says what
   was set, what was left alone, and that the original is unchanged. */
function historyReuseDraftStatusText(draft){
  if (!draft) return "That production has no film idea to reuse as a new draft.";
  const setup = draft.provider
    ? `Provider set to ${draft.providerLabel || draft.provider}`
      + (draft.model
        ? `, model set to ${draft.model}`
          + (draft.modelSource === "provider-default"
            ? " (that provider's default — the original recorded no model)" : "")
        : ", model left blank (that provider has no default model)")
      + ". "
    : draft.mode === "live"
      ? "Its provider was not recorded as a known provider, so your provider and model settings were left unchanged. "
      : "It was a Demo production, so your provider and model settings were left unchanged. ";
  return `New draft loaded from ${draft.sourceTitle
      ? `"${draft.sourceTitle}" (the ${draft.sourceCreatedAt.slice(0, 10)} production)`
      : `the ${draft.sourceCreatedAt.slice(0, 10)} production`} — `
    + "its film idea is in the composer, ready to edit and run as a fresh production. "
    + setup
    + (draft.ideaRedacted
      ? "Secret-looking text in the idea was redacted before loading. " : "")
    + "The original production is unchanged (not restored, edited or deleted); "
    + "documents on screen, project memory, your saved API key and any custom "
    + "endpoint were not touched, and no key was restored.";
}
/* HISTORY PURE END */

/* ---------- settings persistence (browser only) ---------- */
function loadSettings(){
  try {
    const s = JSON.parse(localStorage.getItem("studioChatSettings") || "{}");
    if (s.provider && PROVIDERS[s.provider]) els.providerSelect.value = s.provider;
    if (s.key) els.apiKeyInput.value = s.key;
    if (s.model) els.modelInput.value = s.model;
    if (s.endpoint) els.endpointInput.value = s.endpoint;
    if (Array.isArray(s.customAgents)) s.customAgents.forEach(a => insertCustomAgent(a, false));
    if (s.thinking) agents.forEach(a => { if (s.thinking[a.id]) a.thinking = s.thinking[a.id]; });
  } catch(e) { /* fresh start */ }
}
function saveSettings(){
  const s = {
    provider: els.providerSelect.value,
    key: els.apiKeyInput.value.trim(),
    model: els.modelInput.value.trim(),
    endpoint: els.endpointInput.value.trim(),
    customAgents: cleanCustomAgentList(agents.filter(a => !a.builtin), 1000),
    thinking: Object.fromEntries(agents.map(a => [a.id, a.thinking]))
  };
  localStorage.setItem("studioChatSettings", JSON.stringify(s));
  updateModeBadge();
  renderCosts(); /* provider/key changes affect fallback price + demo label */
}
function isDemo(){ return !els.apiKeyInput.value.trim(); }
function updateModeBadge(){
  const demo = isDemo();
  els.modeBadge.textContent = demo ? "DEMO MODE — no key needed" : "LIVE — " + PROVIDERS[els.providerSelect.value].label;
  els.modeBadge.className = "badge " + (demo ? "demo" : "live");
}
function onProviderChange(){
  const p = PROVIDERS[els.providerSelect.value];
  els.modelInput.value = p.model;
  els.providerHint.textContent = p.hint;
  const custom = els.providerSelect.value === "custom";
  els.endpointInput.hidden = !custom;
  els.endpointLabel.hidden = !custom;
  saveSettings();
}

/* ---------- crew rendering + animation states ---------- */
/* Custom agents get a coloured text badge (label), never an emoji icon. */
function agentBadgeHtml(a){
  if (a.builtin) return `<span class="avatar">${esc(a.avatar || "")}</span>`;
  const color = normalizeAgentColor(a.color);
  return `<span class="agent-badge" style="background:${esc(color)}" aria-hidden="true">${esc(normalizeAgentLabel(a.label, a.name))}</span>`;
}
function agentMarkText(a){
  return a && a.builtin ? (a.avatar || "") : `[${normalizeAgentLabel(a && a.label, a && a.name)}]`;
}
function guardCrewEdit(){
  if (!running) return false;
  chat("Boss", "Stop the production before adding, editing or removing custom agents.");
  return true;
}
function renderCrew(){
  els.crew.innerHTML = agents.map(a => `
    <div class="agent${a.builtin ? "" : " custom"}${!a.builtin && a.enabled === false ? " paused" : ""}" id="agent-${esc(a.id)}"${a.builtin ? "" : ` style="--agent-color:${esc(normalizeAgentColor(a.color))}"`}>
      <div class="stamp" id="stamp-${esc(a.id)}"></div>
      ${agentBadgeHtml(a)}
      <div class="name">${esc(a.name)}</div>
      <div class="job">${esc(a.job)}</div>
      ${a.builtin ? "" : `<div class="custom-tag">Custom agent · ${a.enabled === false ? "paused (not in run)" : "in run, before Judge"}</div>`}
      <div class="typing-bar"><i></i></div>
      <div class="state" id="state-${esc(a.id)}">Waiting</div>
      <div class="agent-stars" id="stars-${esc(a.id)}">${esc(agentStarsText(a.id))}</div>
      <label style="margin:0;font-size:12px">Thinking
        <select data-agent="${esc(a.id)}" class="thinkingSelect">
          ${Object.entries(THINKING).map(([v,t]) => `<option value="${v}" ${a.thinking===v?"selected":""}>${t.label}</option>`).join("")}
        </select>
      </label>
      ${a.builtin ? "" : `<div class="agent-actions"><button data-edit="${esc(a.id)}">Edit</button><button data-remove="${esc(a.id)}">Remove</button></div>`}
    </div>`).join("");
  document.querySelectorAll(".thinkingSelect").forEach(sel => sel.addEventListener("change", () => {
    const a = agents.find(x => x.id === sel.dataset.agent);
    if (a) { a.thinking = sel.value; saveSettings(); feed(`<b>${esc(a.name)}</b> thinking level set to <b>${THINKING[a.thinking].label}</b>.`); }
  }));
  document.querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => startEditCustomAgent(btn.dataset.edit)));
  document.querySelectorAll("[data-remove]").forEach(btn => btn.addEventListener("click", () => removeCustomAgentById(btn.dataset.remove)));
  renderCustomAgentList();
  renderStars();
}
function renderCustomAgentList(){
  if (!els.customAgentList) return;
  const customs = agents.filter(a => !a.builtin);
  els.customAgentStatus.textContent = customs.length
    ? `${customs.length} custom agent(s) in your crew, ${customs.filter(a => a.enabled !== false).length} included in the run (after Memory, before Judge, in the order below). Stored only in this browser.`
    : "No custom agents yet. Add one above, or load the sample Sound agent and run Demo mode to see its sample document.";
  els.customAgentList.innerHTML = customs.map((a, i) => `
    <div class="custom-agent-row${a.enabled === false ? " paused" : ""}" style="--agent-color:${esc(normalizeAgentColor(a.color))}">
      <span class="agent-badge small" style="background:${esc(normalizeAgentColor(a.color))}" aria-hidden="true">${esc(normalizeAgentLabel(a.label, a.name))}</span>
      <span class="custom-agent-main"><strong>${esc(a.name)}</strong><span>${esc(a.role || a.job)} · ${THINKING[a.thinking].label} thinking</span></span>
      <label class="check-label inline"><input type="checkbox" data-custom-enabled="${esc(a.id)}" ${a.enabled === false ? "" : "checked"}> In run</label>
      <span class="custom-agent-btns">
        <button data-custom-up="${esc(a.id)}" ${i === 0 ? "disabled" : ""} aria-label="Move ${esc(a.name)} earlier">Move up</button>
        <button data-custom-down="${esc(a.id)}" ${i === customs.length - 1 ? "disabled" : ""} aria-label="Move ${esc(a.name)} later">Move down</button>
        <button data-custom-edit="${esc(a.id)}">Edit</button>
        <button data-custom-remove="${esc(a.id)}">Remove</button>
      </span>
    </div>`).join("");
  els.customAgentList.querySelectorAll("[data-custom-enabled]").forEach(box => box.addEventListener("change", () => {
    if (guardCrewEdit()) { renderCustomAgentList(); return; }
    agents = setCustomAgentEnabled(agents, box.dataset.customEnabled, box.checked);
    const a = agents.find(x => x.id === box.dataset.customEnabled);
    renderCrew(); renderCosts(); saveSettings();
    if (a) feed(`<b>${esc(a.name)}</b> ${a.enabled === false ? "paused — kept in the crew, left out of the run" : "included in the run, after Memory and before Judge"}.`);
  }));
  els.customAgentList.querySelectorAll("[data-custom-up]").forEach(btn => btn.addEventListener("click", () => moveCustomAgentById(btn.dataset.customUp, -1)));
  els.customAgentList.querySelectorAll("[data-custom-down]").forEach(btn => btn.addEventListener("click", () => moveCustomAgentById(btn.dataset.customDown, 1)));
  els.customAgentList.querySelectorAll("[data-custom-edit]").forEach(btn => btn.addEventListener("click", () => startEditCustomAgent(btn.dataset.customEdit)));
  els.customAgentList.querySelectorAll("[data-custom-remove]").forEach(btn => btn.addEventListener("click", () => removeCustomAgentById(btn.dataset.customRemove)));
}
function moveCustomAgentById(id, direction){
  if (guardCrewEdit()) return;
  agents = moveCustomAgent(agents, id, direction);
  renderCrew(); renderCosts(); saveSettings();
  const order = buildRunOrder(agents).map(a => a.name).join(" → ");
  feed(`Custom agent order updated. Run order: <b>${esc(order)}</b>.`);
}
function removeCustomAgentById(id){
  if (guardCrewEdit()) return;
  const a = agents.find(x => x.id === id && !x.builtin);
  if (!a) return;
  agents = removeCustomAgent(agents, id);
  if (editingCustomAgentId === id) resetCustomAgentForm();
  renderCrew(); renderCosts(); saveSettings();
  feed(`<b>${esc(a.name)}</b> removed from the crew. Crew size: <b>${agents.length}</b>. Documents already written stay in the window and project memory.`);
}
function startEditCustomAgent(id){
  if (guardCrewEdit()) return;
  const a = agents.find(x => x.id === id && !x.builtin);
  if (!a) return;
  editingCustomAgentId = a.id;
  els.newAgentName.value = a.name;
  els.newAgentRole.value = a.role || a.job;
  els.newAgentPrompt.value = a.systemPrompt || a.rules || "";
  els.newAgentLabel.value = normalizeAgentLabel(a.label, a.name);
  els.newAgentColor.value = normalizeAgentColor(a.color);
  els.newAgentThinking.value = a.thinking;
  els.newAgentEnabled.checked = a.enabled !== false;
  els.addAgentBtn.textContent = "Save changes";
  els.cancelEditAgentBtn.hidden = false;
  if (els.customAgentsPanel) els.customAgentsPanel.open = true;
  els.newAgentName.focus();
  els.customAgentStatus.textContent = `Editing ${a.name} — change name, role, system prompt, label, colour, thinking or run inclusion, then Save changes. Its place in the run order is kept.`;
}
function resetCustomAgentForm(){
  editingCustomAgentId = null;
  els.newAgentName.value = ""; els.newAgentRole.value = ""; els.newAgentPrompt.value = "";
  els.newAgentLabel.value = ""; els.newAgentColor.value = CUSTOM_AGENT_COLORS[agents.filter(a => !a.builtin).length % CUSTOM_AGENT_COLORS.length];
  els.newAgentThinking.value = "medium"; els.newAgentEnabled.checked = true;
  els.addAgentBtn.textContent = "Add to crew";
  els.cancelEditAgentBtn.hidden = true;
}
function setAgentState(agent, state, text){
  const card = $("agent-" + agent.id), label = $("state-" + agent.id);
  if (!card) return;
  card.classList.remove("working","thinking","done","failed");
  if (state) card.classList.add(state);
  if (state === "working" || state === "thinking") card.classList.add("working");
  label.innerHTML = esc(text) + ((state === "working" || state === "thinking") ? '<span class="dots"></span>' : "");
}
function handoffFlash(agent){
  const card = $("agent-" + agent.id);
  if (!card) return;
  card.classList.remove("handoff"); void card.offsetWidth; card.classList.add("handoff");
}
function showStamp(agent, pass){
  const s = $("stamp-" + agent.id);
  if (!s) return;
  s.textContent = pass ? "PASS ✓" : "FAIL ✗";
  s.className = "stamp show " + (pass ? "pass" : "fail");
}

/* ---------- chat, feed, documents, cost ---------- */
function renderChatMessage(who, text, isUser){
  const div = document.createElement("div");
  div.className = "msg" + (isUser ? " user" : "");
  div.innerHTML = `<span class="who">${esc(who)}</span>${esc(text)}`;
  els.chatLog.appendChild(div);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}
function chat(who, text, isUser){
  conversation.push({ who, text });
  renderChatMessage(who, text, isUser);
}
function feed(html){
  const div = document.createElement("div");
  div.innerHTML = html;
  els.activityFeed.appendChild(div);
  els.activityFeed.scrollTop = els.activityFeed.scrollHeight;
}
function openDocument(agent, title){
  if (documents.length === 0) els.docWindow.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "doc";
  wrap.innerHTML = `<h4>${esc(agentMarkText(agent))} ${esc(agent.name)} — ${esc(title)}</h4><pre class="cursor"></pre><div class="star-row" data-doc-index="${documents.length}"></div>`;
  els.docWindow.appendChild(wrap);
  const pre = wrap.querySelector("pre");
  const doc = { agentId: agent.id, agent: agent.name, title, text: "", stars: null };
  documents.push(doc);
  renderStarRow(wrap.querySelector(".star-row"), doc);
  return {
    append(chunk){
      doc.text += chunk;
      pre.textContent = doc.text;
      els.docWindow.scrollTop = els.docWindow.scrollHeight;
      renderStoryboard();
    },
    close(){ pre.classList.remove("cursor"); }
  };
}
/* Usage prices live under their own browser-local key: only the two optional
   numbers are stored — never an API key, and they are not part of the setup
   export or project memory. */
const USAGE_PRICES_KEY = "studioChatUsagePrices";
function loadUsagePrices(){
  try {
    const p = JSON.parse(localStorage.getItem(USAGE_PRICES_KEY) || "{}");
    const input = parseUsagePrice(p.inputPricePer1M);
    const output = parseUsagePrice(p.outputPricePer1M);
    if (input !== null) els.inputPriceInput.value = input;
    if (output !== null) els.outputPriceInput.value = output;
  } catch(e) { /* fresh start: rough provider estimate applies */ }
}
function saveUsagePrices(){
  try {
    localStorage.setItem(USAGE_PRICES_KEY, JSON.stringify({
      inputPricePer1M: parseUsagePrice(els.inputPriceInput.value),
      outputPricePer1M: parseUsagePrice(els.outputPriceInput.value)
    }));
  } catch(e) { /* storage blocked: prices still apply for this session */ }
}
function getUsagePrices(){
  const fallback = PROVIDERS[els.providerSelect.value].ratePer1M;
  const input = parseUsagePrice(els.inputPriceInput.value);
  const output = parseUsagePrice(els.outputPriceInput.value);
  return {
    input: input === null ? fallback : input,
    output: output === null ? fallback : output,
    custom: input !== null || output !== null,
    fallback
  };
}
function recordUsageText(agent, direction, text){
  if (!text) return;
  const entry = usage[agent.id] || (usage[agent.id] = { inputChars: 0, outputChars: 0 });
  entry[direction + "Chars"] += String(text).length;
  renderCosts();
}
function renderCosts(){
  const prices = getUsagePrices();
  let totalCost = 0, totalInput = 0, totalOutput = 0;
  els.costLines.innerHTML = agents.map(a => {
    const entry = usage[a.id];
    const t = usageEntryTokens(entry);
    const cost = usageEntryCost(entry, prices);
    totalCost += cost; totalInput += t.input; totalOutput += t.output;
    return `<div class="cost-line"><span>${esc(agentMarkText(a))} ${esc(a.name)} · ${THINKING[a.thinking].label}${!a.builtin && a.enabled === false ? " · paused" : ""}</span><span>~${t.input.toLocaleString()} in · ~${t.output.toLocaleString()} out tok · $${cost.toFixed(4)}</span></div>`;
  }).join("");
  els.costTotal.textContent = "$" + totalCost.toFixed(4) + (isDemo() ? " (demo — free)" : "");
  els.tokenTotal.textContent =
    `~${totalInput.toLocaleString()} in + ~${totalOutput.toLocaleString()} out = ~${(totalInput + totalOutput).toLocaleString()} tokens (est., chars ÷ 4)`;
  els.inputPriceInput.placeholder = `auto (~$${prices.fallback.toFixed(2)})`;
  els.outputPriceInput.placeholder = `auto (~$${prices.fallback.toFixed(2)})`;
  els.usagePriceNote.textContent = prices.custom
    ? `Using your prices where entered ($${prices.input}/1M input, $${prices.output}/1M output; blank fields use the rough provider estimate). Stored only in this browser, never exported, no API key involved.`
    : `Leave prices blank to use a rough blended provider estimate (~$${prices.fallback.toFixed(2)}/1M tokens), or enter your model's real input/output prices. Stored only in this browser, never exported, no API key involved.`;
}

/* ---------- Judge reward stars (browser only, never the API key) ----------
   Stars are project memory: the ledger lives under its own browser-local
   key, each document's rating also rides in project memory, and the summary
   may be included in the Markdown pack. Stars are deliberately NOT part of
   the shareable studio setup export. Awarding is local-only, so demo mode
   still makes zero network requests. */
const STARS_KEY = "studioChatStars";
function loadStars(){
  try { starLedger = cleanStarLedger(JSON.parse(localStorage.getItem(STARS_KEY) || "[]")); }
  catch(e) { starLedger = []; }
}
function saveStars(){
  try { localStorage.setItem(STARS_KEY, JSON.stringify(starLedger)); }
  catch(e) { feed("<b>Stars could not be saved</b> in this browser (storage full or blocked). They still show for this session."); }
}
function agentStarsText(agentId){
  const t = aggregateStars(starLedger)[agentId];
  return t ? `${starGlyphs(t.average)} ${formatStarAverage(t.average)}/5 · ${t.total}★ total (${t.count})`
           : "☆☆☆☆☆ no stars yet";
}
function renderStars(){
  agents.forEach(a => {
    const el = $("stars-" + a.id);
    if (el) el.textContent = agentStarsText(a.id);
  });
  const list = starSummaryList(starLedger);
  els.starLines.innerHTML = list.length
    ? list.map(t => `<div class="cost-line"><span>${esc(t.agent)}</span><span>${esc(starGlyphs(t.average))} ${formatStarAverage(t.average)}/5 avg · ${t.total}★ total · ${t.count} rating(s)</span></div>`).join("")
    : `<p class="hint">No stars awarded yet. Finish a production — after Judge's document, award 1-5 stars under each agent's document.</p>`;
  const total = list.reduce((sum, t) => sum + t.total, 0);
  const count = list.reduce((sum, t) => sum + t.count, 0);
  els.starTotal.textContent = count
    ? `${total} star(s) awarded across ${count} rating(s), stored only in this browser.`
    : "Stored only in this browser.";
}
function renderStarRow(row, doc){
  if (!row || !doc) return;
  const buttons = [1, 2, 3, 4, 5].map(n =>
    `<button type="button" class="star-btn${doc.stars && n <= doc.stars ? " selected" : ""}" data-stars="${n}" ${starsUnlocked ? "" : "disabled"} aria-label="Award ${n} star(s) to ${esc(doc.agent)}" title="Award ${n} star(s)">${doc.stars && n <= doc.stars ? "★" : "☆"}</button>`).join("");
  row.innerHTML = `<span class="star-label">${starsUnlocked ? "Your stars:" : "Stars unlock after Judge:"}</span>${buttons}` +
    (doc.stars ? `<span class="star-hint">${doc.stars}/5 awarded — tap again to change</span>` : "");
}
function updateStarRows(){
  els.docWindow.querySelectorAll(".star-row").forEach(row =>
    renderStarRow(row, documents[Number(row.dataset.docIndex)]));
}
function awardStars(doc, rating){
  const stars = cleanStarRating(rating);
  if (!doc || !stars || !starsUnlocked) return;
  if (!currentRunId) currentRunId = "run-" + Date.now().toString(36);
  doc.stars = stars;
  starLedger = upsertStarRating(starLedger, {
    runId: currentRunId, agentId: doc.agentId, agent: doc.agent,
    title: doc.title, stars, awardedAt: new Date().toISOString()
  });
  saveStars();
  renderStars();
  updateStarRows();
  if (documents.length) saveProjectMemory(currentIdea || els.ideaInput.value);
  syncCurrentHistoryEntry();
  const t = aggregateStars(starLedger)[doc.agentId];
  feed(`<b>${esc(doc.agent)}</b> awarded <b>${stars}★</b> for ${esc(doc.title)} — now ${t ? `${formatStarAverage(t.average)}/5 average, ${t.total}★ total` : ""}. Stars stay in this browser.`);
}


/* ---------- live preview storyboard ---------- */
function renderStoryboard(){
  if (!els.storyboard) return;
  const { cards, totalDuration } = parseStoryboard(documents);
  els.storyboardSummary.textContent = cards.length
    ? cards.length + " shot(s)" + (totalDuration !== null ? " · " + formatClock(totalDuration) + " total" : " · timing incomplete") + " — built live from the crew documents below, no network, no key."
    : "Shot cards appear here live as Vision and Lens write their documents.";
  els.storyboard.innerHTML = cards.map(c => `
    <article class="shot-card" tabindex="0" aria-label="Shot ${c.number}: ${esc(c.label)}">
      <div class="shot-frame"><span class="shot-number">${c.number}</span><span class="shot-time">${c.start !== null ? formatClock(c.start) + "–" + formatClock(c.end) : (c.duration !== null ? c.duration + "s" : "untimed")}</span></div>
      <div class="shot-label">${esc(c.label)}</div>
      <p>${esc(c.text)}</p>
      <div class="shot-sources">${esc(c.sources.join(" + "))}</div>
    </article>`).join("");
}

/* ---------- demo mode: canned crew, zero network ---------- */
function demoDocument(agent, idea, prior){
  const short = idea.length > 90 ? idea.slice(0, 90) + "…" : idea;
  if (agent.id === "boss") return [
    "PRODUCTION PLAN (Demo)",
    `Concept: ${short}`,
    "Format: 40-second vertical short (9:16), captions burned in, hook in first 3 seconds.",
    "Budget: 9 shots, max 5s each. Attempts-per-shot target: 1.2. Approve cheap stills before animating anything.",
    "Schedule: plan today, stills first, animate only approved frames, edit + QC same session.",
    "Risks: continuity drift between clips; text hallucination in rear/detail shots; fake crowd reactions. Mitigation: lock identity on paper, one action per clip, trim to clean seconds.",
    "GREENLIGHT: YES — inside budget. Vision, lock the shot list."
  ].join("\n");
  if (agent.id === "vision") return [
    "SHOT LIST — LOCKED v1 (Demo)",
    `Film: ${short}`,
    "Shot 1 (3s) HOOK: extreme close-up, subject reacts to something off-screen. Camera locked. Warm practical light. Caption: the hook line, big and bold.",
    "Shot 2 (5s) Wide establishing: full location, subject small in frame. Slow push-in. Establishes geography and light direction.",
    "Shot 3 (4s) Medium tracking: subject moves left-to-right, motion state continuous with Shot 2 exit. Natural sound rises.",
    "Shot 4 (4s) Detail insert: hands/prop close-up, one action only. No readable text in frame.",
    "Shot 5 (5s) Reaction close-up: emotion lands. Locked camera, shallow depth, caption carries the turn.",
    "Shot 6 (4s) Wide reversal: consequence visible, same light direction as Shot 2. Music shifts.",
    "Shot 7 (5s) Climax medium: the decisive action, single angle, no in-shot orbit.",
    "Shot 8 (4s) Quiet beat: subject still, environment moves. Breath before ending.",
    "Shot 9 (5s) PAYOFF wide: final image rhymes with Shot 1. End card text added in edit, never generated.",
    "TOTAL: 9 shots, 39 seconds. Locked. Lens, spec every shot; Cut and Memory follow."
  ].join("\n");
  if (agent.id === "lens") return [
    "CAMERA + LIGHTING SPEC (Demo)",
    "Global locks: 9:16 vertical, subject in upper two-thirds (lower third caption-safe), warm practical key from camera-left in every shot, one camera move maximum per shot, no readable text in frame.",
    "Shot 1 (3s) HOOK: extreme close-up, eye-level, locked-off. 85mm feel, shallow focus on the eyes. Warm key camera-left, background falls dark. Risk: face detail — keep it short, no push-in.",
    "Shot 2 (5s) Wide establishing: high wide, slow push-in only. 24mm feel, deep focus. Same warm key direction as Shot 1 so geography and light agree.",
    "Shot 3 (4s) Medium tracking: side tracking left-to-right at subject speed, locked height. 35mm feel. Motion enters already moving — matches Shot 2 exit state.",
    "Shot 4 (4s) Detail insert: close-up, locked-off, prop pre-placed (no gripping or pick-up). 50mm feel. Risk: hands/text corruption — plain surfaces only, safer framing if detail smears.",
    "Shot 5 (5s) Reaction close-up: locked-off, eye-level, 85mm feel, shallow depth. Key stays camera-left; caption space kept clear below chin line.",
    "Shot 6 (4s) Wide reversal: mirror geography of Shot 2, locked-off. Light direction identical to Shot 2 — do not flip the key.",
    "Shot 7 (5s) Climax medium: single angle, locked-off, 35mm feel. No in-shot orbit; the action moves, the camera does not.",
    "Shot 8 (4s) Quiet beat: wide, locked-off, subject still, environment moves. Same warm key, slightly dimmer for the breath.",
    "Shot 9 (5s) PAYOFF wide: framing rhymes with Shot 1, locked-off. End-card text added in edit only, never generated.",
    "All 9 locked shots specified, none added or dropped. Cut, build the timeline."
  ].join("\n");
  if (agent.id === "cut") return [
    "EDIT PLAN (Demo)",
    "Timeline (39s total): Shot 1 0:00-0:03, Shot 2 0:03-0:08, Shot 3 0:08-0:12, Shot 4 0:12-0:16, Shot 5 0:16-0:21, Shot 6 0:21-0:25, Shot 7 0:25-0:30, Shot 8 0:30-0:34, Shot 9 0:34-0:39.",
    "Cut points: hard cuts throughout the continuous action; short fade only into Shot 8 (time breath) and out of Shot 9. Motion state carries across the Shot 2 → 3 cut — no restart from rest.",
    "Pacing: hook lands by 0:03, no shot over 5s, quiet beat at 0:30 before the payoff so the ending breathes.",
    "Captions: big bold word captions in the lower third, timed to the voice, punchline word biggest; hook line on Shot 1, turn on Shot 5, payoff line on Shot 9. Captions burned in during edit, never generated in-clip.",
    "Sound: natural sound rises under Shot 3, music shifts at Shot 6, audio crossfades (0.3s) at every join so nothing sounds cut; loudness normalised to -14 LUFS for social platforms.",
    "Exports: master 1080x1920 (9:16), 30fps, H.264 high bitrate with captions burned in; plus a clean master without captions for re-versioning; thumbnail frame pulled from Shot 1.",
    "Pre-export check: caption-safe lower third clear in every shot, no generated text visible, first frame reads as the hook. Memory, lock continuity."
  ].join("\n");
  if (agent.id === "memory") return [
    "CONTINUITY LOCK SHEET (Demo)",
    "Identity locks: same subject, face, hair and wardrobe in all 9 shots; key prop in Shot 4 identical in colour and position to its Shot 9 appearance; one location, no set changes.",
    "Light locks: warm practical key from camera-left in every shot, same colour temperature; Shots 2 and 6 share light direction exactly; Shot 8 may dim slightly, direction unchanged.",
    "Geography locks: subject travels left-to-right (Shot 3); Shot 6 reversal keeps screen direction readable; Shot 9 framing rhymes with Shot 1.",
    "Motion locks: Shot 2 exit motion continues into Shot 3 entry (already moving); Shot 7 action completes inside the shot; Shot 8 subject still, environment moves.",
    "Text locks: zero readable text inside generated clips; all words (captions, end card) added in the edit per Cut's plan.",
    "Risks: Shot 4 prop handling corrupts easily — prop pre-placed, planned spare required; face detail in Shots 1/5 — keep locked-off and short; light flip risk in Shot 6 — check against Shot 2 before approving.",
    "Judge must verify: identity, light direction, motion handoffs and text locks above, shot by shot, before generation."
  ].join("\n");
  if (agent.id === "judge") return [
    "QC GATE (Demo)",
    "[PASS] Budget respected: 9 shots inside Boss's plan, attempts target stated.",
    "[PASS] Hook in first 3 seconds (Shot 1).",
    "[PASS] No shot longer than 5 seconds.",
    "[PASS] Every shot has a job and a beat; motion state carries Shot 2 → 3.",
    "[PASS] Lens specified all 9 locked shots, one move each, caption-safe framing, light direction locked Shots 2/6.",
    "[PASS] Cut timeline totals 39s, captions timed to voice, exports exact (1080x1920, 30fps, -14 LUFS).",
    "[PASS] Memory locked identity, light, geography and motion handoffs; risks named with shot numbers.",
    ...((Array.isArray(prior) ? prior : []).filter(d => !BUILTIN_AGENT_IDS.includes(d.agentId))
      .map(d => `[PASS] Custom agent document gated: ${d.agent} — ${d.title}, specific and inside the locks.`)),
    "[FAIL] Shot 4 prop handling is a known corruption risk — add a planned spare or pre-place the prop.",
    "VERDICT: PASS with one required fix — Shot 4 spare planned before generation. Nobody generates until that line is added."
  ].join("\n");
  /* Custom agents: sample document built locally from their role + system
     prompt — demo mode still makes zero network requests. */
  return demoCustomAgentDocument(agent, idea, prior);
}
async function runDemoAgent(agent, idea, prior, doc){
  const text = demoDocument(agent, idea, prior);
  const lines = text.split("\n");
  for (const line of lines){
    if (!running) throw new Error("Stopped");
    doc.append(line + "\n");
    recordUsageText(agent, "output", line + "\n");
    await sleep(260 + Math.random() * 320);
  }
  return text;
}

/* ---------- live providers (streaming where supported) ---------- */
function systemPrompt(agent){
  return `${agent.systemPrompt || agent.rules}\n\nThinking level: ${THINKING[agent.thinking].label}. ${THINKING[agent.thinking].instruction}\n\nStudio rules: documents, not theatre. Produce ONE clear document. Be specific with numbers. English only. Universal — works for any film, genre, model, user.`;
}
function userPrompt(agent, idea, prior){
  const priorText = prior.length
    ? "\n\nDocuments handed to you so far:\n" + prior.map(d => `--- ${d.agent}: ${d.title} ---\n${d.text}`).join("\n")
    : "";
  return `Film idea from the user: ${idea}${priorText}\n\nYour task: ${agent.task}`;
}
async function streamOpenAICompatible(agent, idea, prior, doc){
  const p = PROVIDERS[els.providerSelect.value];
  const base = (els.providerSelect.value === "custom" ? els.endpointInput.value.trim() : p.base).replace(/\/$/, "");
  if (!base) throw new Error("Enter the custom endpoint base URL first.");
  const res = await fetch(base + "/chat/completions", {
    method: "POST",
    signal: abortController.signal,
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + els.apiKeyInput.value.trim() },
    body: JSON.stringify({
      model: els.modelInput.value.trim(),
      stream: true,
      max_tokens: THINKING[agent.thinking].maxTokens,
      messages: [
        { role: "system", content: systemPrompt(agent) },
        { role: "user", content: userPrompt(agent, idea, prior) }
      ]
    })
  });
  if (!res.ok) throw new Error(p.label + " error " + res.status + ": " + (await res.text()).slice(0, 300));
  let full = "";
  await readSSE(res, (data) => {
    try {
      const j = JSON.parse(data);
      const chunk = j.choices?.[0]?.delta?.content || "";
      if (chunk) { full += chunk; doc.append(chunk); recordUsageText(agent, "output", chunk); }
    } catch(e) { /* keepalive line */ }
  });
  return full;
}
async function streamAnthropic(agent, idea, prior, doc){
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: abortController.signal,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": els.apiKeyInput.value.trim(),
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: els.modelInput.value.trim(),
      stream: true,
      max_tokens: THINKING[agent.thinking].maxTokens,
      system: systemPrompt(agent),
      messages: [{ role: "user", content: userPrompt(agent, idea, prior) }]
    })
  });
  if (!res.ok) throw new Error("Anthropic API error " + res.status + ": " + (await res.text()).slice(0, 300));
  let full = "";
  await readSSE(res, (data) => {
    try {
      const j = JSON.parse(data);
      if (j.type === "content_block_delta" && j.delta?.text) {
        full += j.delta.text; doc.append(j.delta.text); recordUsageText(agent, "output", j.delta.text);
      }
    } catch(e) { /* ping */ }
  });
  return full;
}
async function streamGemini(agent, idea, prior, doc){
  const model = encodeURIComponent(els.modelInput.value.trim());
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
  const res = await fetch(url, {
    method: "POST",
    signal: abortController.signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": els.apiKeyInput.value.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt(agent) }] },
      contents: [{ role: "user", parts: [{ text: userPrompt(agent, idea, prior) }] }],
      generationConfig: { maxOutputTokens: THINKING[agent.thinking].maxTokens }
    })
  });
  if (!res.ok) throw new Error("Google Gemini API error " + res.status + ": " + (await res.text()).slice(0, 300));
  let full = "";
  await readSSE(res, (data) => {
    try {
      const j = JSON.parse(data);
      const chunk = (j.candidates?.[0]?.content?.parts || []).map(part => part.text || "").join("");
      if (chunk) { full += chunk; doc.append(chunk); recordUsageText(agent, "output", chunk); }
    } catch(e) { /* partial */ }
  });
  return full;
}
async function readSSE(res, onData){
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;){
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines){
      const t = line.trim();
      if (t.startsWith("data:")) {
        const data = t.slice(5).trim();
        if (data && data !== "[DONE]") onData(data);
      }
    }
  }
}
async function runLiveAgent(agent, idea, prior, doc){
  const kind = PROVIDERS[els.providerSelect.value].kind;
  if (kind === "anthropic") return streamAnthropic(agent, idea, prior, doc);
  if (kind === "gemini") return streamGemini(agent, idea, prior, doc);
  return streamOpenAICompatible(agent, idea, prior, doc);
}


/* ---------- project memory persistence (browser only, never the API key) ---------- */
function projectMemoryStatusText(memory){
  if (!memory) return "No project memory saved in this browser yet. Run a production and the last project is saved here automatically.";
  const when = new Date(memory.savedAt).toLocaleString();
  const verdict = memory.verdict ? ` · Judge verdict: ${memory.verdict}` : "";
  const customs = memory.customAgents && memory.customAgents.length ? ` · ${memory.customAgents.length} custom agent(s)` : "";
  return `Last project saved ${when} · ${memory.documents.length} document(s) · ${memory.conversation.length} chat message(s)${customs}${verdict}. Restored automatically on load.`;
}
function saveProjectMemory(idea){
  try {
    const memory = buildProjectMemory({ idea: idea || els.ideaInput.value, runId: currentRunId, conversation, documents, customAgents: agents.filter(a => !a.builtin) });
    if (!memory.idea && !memory.documents.length) return;
    localStorage.setItem(PROJECT_MEMORY_KEY, JSON.stringify(memory));
    els.projectMemoryStatus.textContent = projectMemoryStatusText(memory);
  } catch(e) {
    els.projectMemoryStatus.textContent = "Project memory could not be saved in this browser (storage full or blocked). Your documents above are unaffected — download the pack to keep them.";
  }
}
/* Put a saved snapshot (project memory or a history entry) back on screen:
   idea, chat, documents and any missing custom agents. Restored text is
   escaped / set as textContent, never injected as HTML, and documents are
   copied so later star awards never mutate the stored entry in memory. */
function applyProjectSnapshot(snapshot){
  els.ideaInput.value = snapshot.idea || "";
  /* Bring back custom agents missing from settings (e.g. settings were
     cleared), never overwrite ones the user has edited since. */
  const beforeCustoms = agents.filter(a => !a.builtin).length;
  agents = mergeCustomAgents(agents, snapshot.customAgents || []);
  const restoredCustoms = agents.filter(a => !a.builtin).length - beforeCustoms;
  if (restoredCustoms > 0) { renderCrew(); renderCosts(); saveSettings(); }
  conversation = (snapshot.conversation || []).map(m => ({ ...m }));
  els.chatLog.innerHTML = "";
  conversation.forEach(m => renderChatMessage(m.who, m.text, m.who === "You"));
  documents = (snapshot.documents || []).map(d => ({ ...d }));
  currentIdea = snapshot.idea || "";
  currentRunModel = snapshot.mode === "live" ? cleanHistoryModel(snapshot.model) : ""; /* project memory stores no model; history may */
  currentRunId = snapshot.runId || snapshot.id || ("restored-" + (snapshot.savedAt || snapshot.createdAt || ""));
  starsUnlocked = documents.some(d => d.agentId === "judge" || d.agent === "Judge");
  els.docWindow.innerHTML = "";
  documents.forEach((d, i) => {
    const agent = agents.find(a => a.id === d.agentId) || agents.find(a => a.name === d.agent);
    const wrap = document.createElement("div");
    wrap.className = "doc";
    wrap.innerHTML = `<h4>${esc(agent ? agentMarkText(agent) : "[AGT]")} ${esc(d.agent)} — ${esc(d.title)}</h4><pre></pre><div class="star-row" data-doc-index="${i}"></div>`;
    wrap.querySelector("pre").textContent = d.text;
    els.docWindow.appendChild(wrap);
    renderStarRow(wrap.querySelector(".star-row"), d);
  });
  renderStoryboard();
  return restoredCustoms;
}
function restoreProjectMemory(){
  let memory = null;
  try { memory = validateProjectMemory(JSON.parse(localStorage.getItem(PROJECT_MEMORY_KEY) || "null")); }
  catch(e) { memory = null; }
  if (!memory) {
    els.projectMemoryStatus.textContent = projectMemoryStatusText(null);
    return false;
  }
  const restoredCustoms = applyProjectSnapshot(memory);
  els.projectMemoryStatus.textContent = projectMemoryStatusText(memory);
  feed(`<b>Project memory restored</b> — last project from ${esc(new Date(memory.savedAt).toLocaleString())}, ${memory.documents.length} document(s)${restoredCustoms > 0 ? `, ${restoredCustoms} custom agent(s) brought back` : ""}${memory.verdict ? `, Judge verdict <b>${esc(memory.verdict)}</b>` : ""}. Saved only in this browser; no API key is stored in project memory.`);
  return true;
}

/* ---------- production history (browser only, never the API key) ----------
   Past productions under their own browser-local key, pinned first then
   newest, capped at PRODUCTION_HISTORY_CAP (pinned kept ahead of
   unpinned when the cap trims). History — pinned flags included — is
   never included in the shareable setup export, importing a setup never
   touches it, and recording, pinning, restoring or deleting entries is
   local-only — demo mode still makes zero network requests. */
function loadProductionHistory(){
  try { productionHistory = cleanHistoryList(JSON.parse(localStorage.getItem(PRODUCTION_HISTORY_KEY) || "null")); }
  catch(e) { productionHistory = []; }
  renderProductionHistory();
}
function saveProductionHistory(){
  let entries = productionHistory;
  for (;;){
    try {
      localStorage.setItem(PRODUCTION_HISTORY_KEY, JSON.stringify(buildProductionHistoryStore(entries)));
      productionHistory = entries;
      return true;
    } catch(e) {
      if (entries.length <= 1){
        els.productionHistoryStatus.textContent = "Production history could not be saved in this browser (storage full or blocked). Documents on screen are unaffected — download the pack to keep them.";
        return false;
      }
      /* Drop the last entry and retry: pinned sort first, so this is the
         oldest unpinned (or the oldest pinned if every entry is pinned). */
      entries = entries.slice(0, -1);
    }
  }
}
function renderProductionHistory(){
  if (!els.productionHistoryList) return;
  /* Search/filter is view-only: it never changes stored history, project
     memory, settings or the saved key, and the search text is not saved. */
  const query = els.productionHistorySearch ? els.productionHistorySearch.value : "";
  const mode = els.productionHistoryModeFilter ? els.productionHistoryModeFilter.value : "all";
  const pinnedOnly = els.productionHistoryPinnedOnly ? els.productionHistoryPinnedOnly.checked : false;
  /* Sort choice lives only in this dropdown: view-only, never stored in
     history/backup/setup, never a key. Junk values clean to pinned-first. */
  const sort = cleanHistorySort(els.productionHistorySort ? els.productionHistorySort.value : "pinned");
  if (els.productionHistorySort) els.productionHistorySort.value = sort;
  /* Tag dropdown lists every tag in use; a selection whose tag was
     removed from its last production falls back to All tags. */
  let tag = "";
  if (els.productionHistoryTagFilter){
    const wanted = cleanProductionTagFilter(els.productionHistoryTagFilter.value);
    const options = historyTagOptions(productionHistory);
    tag = options.find(t => t.toLowerCase() === wanted.toLowerCase()) || "";
    els.productionHistoryTagFilter.innerHTML =
      `<option value="">All tags</option>` + options.map(t =>
        `<option value="${esc(t)}"${t === tag ? " selected" : ""}>${esc(t)}</option>`).join("");
    els.productionHistoryTagFilter.value = tag;
    els.productionHistoryTagFilter.disabled = !options.length;
  }
  /* Status filter is view-only like the rest; junk cleans to all. */
  const statusFilter = cleanHistoryStatusFilter(
    els.productionHistoryStatusFilter ? els.productionHistoryStatusFilter.value : "all");
  if (els.productionHistoryStatusFilter)
    els.productionHistoryStatusFilter.value = statusFilter;
  /* Priority filter is view-only like the rest; junk cleans to all. */
  const priorityFilter = cleanHistoryPriorityFilter(
    els.productionHistoryPriorityFilter ? els.productionHistoryPriorityFilter.value : "all");
  if (els.productionHistoryPriorityFilter)
    els.productionHistoryPriorityFilter.value = priorityFilter;
  /* Deadline filter is view-only like the rest; junk cleans to all.
     Overdue/today/upcoming are worked out against the local day. */
  const dueDateFilter = cleanHistoryDueDateFilter(
    els.productionHistoryDueDateFilter ? els.productionHistoryDueDateFilter.value : "all");
  if (els.productionHistoryDueDateFilter)
    els.productionHistoryDueDateFilter.value = dueDateFilter;
  /* Progress filter is view-only like the rest; junk cleans to all. */
  const progressFilter = cleanHistoryProgressFilter(
    els.productionHistoryProgressFilter ? els.productionHistoryProgressFilter.value : "all");
  if (els.productionHistoryProgressFilter)
    els.productionHistoryProgressFilter.value = progressFilter;
  /* Assignee dropdown lists every assignee in use plus No assignee
     set; a selection whose assignee was cleared from its last
     production falls back to All assignees. View-only like the rest. */
  let assigneeFilter = "all";
  if (els.productionHistoryAssigneeFilter){
    const wanted = cleanHistoryAssigneeFilter(els.productionHistoryAssigneeFilter.value);
    const options = historyAssigneeOptions(productionHistory);
    assigneeFilter = wanted === "unset" ? "unset"
      : wanted.startsWith("assignee:")
        ? (options.find(a => a.toLowerCase() === wanted.slice(9).toLowerCase())
            ? `assignee:${options.find(a => a.toLowerCase() === wanted.slice(9).toLowerCase())}`
            : "all")
        : "all";
    els.productionHistoryAssigneeFilter.innerHTML =
      `<option value="all"${assigneeFilter === "all" ? " selected" : ""}>All assignees</option>`
      + `<option value="unset"${assigneeFilter === "unset" ? " selected" : ""}>No assignee set</option>`
      + options.map(a =>
        `<option value="assignee:${esc(a)}"${assigneeFilter === `assignee:${a}` ? " selected" : ""}>${esc(a)}</option>`).join("");
    els.productionHistoryAssigneeFilter.value = assigneeFilter;
  }
  /* Budget dropdown lists Budget set / No budget set plus every
     currency in use; a selection whose currency was cleared from
     its last production falls back to All budgets. View-only. */
  let budgetFilter = "all";
  if (els.productionHistoryBudgetFilter){
    const wanted = cleanHistoryBudgetFilter(els.productionHistoryBudgetFilter.value);
    const options = historyBudgetCurrencyOptions(productionHistory);
    budgetFilter = wanted === "set" || wanted === "unset" ? wanted
      : wanted.startsWith("currency:")
        ? (options.includes(wanted.slice(9)) ? wanted : "all")
        : "all";
    els.productionHistoryBudgetFilter.innerHTML =
      `<option value="all"${budgetFilter === "all" ? " selected" : ""}>All budgets</option>`
      + `<option value="set"${budgetFilter === "set" ? " selected" : ""}>Budget set</option>`
      + `<option value="unset"${budgetFilter === "unset" ? " selected" : ""}>No budget set</option>`
      + options.map(c =>
        `<option value="currency:${esc(c)}"${budgetFilter === `currency:${c}` ? " selected" : ""}>Budget in ${esc(c)}</option>`).join("");
    els.productionHistoryBudgetFilter.value = budgetFilter;
  }
  /* Location dropdown lists every location in use plus No location
     set; a selection whose location was cleared from its last
     production falls back to All locations. View-only like the rest. */
  let locationFilter = "all";
  if (els.productionHistoryLocationFilter){
    const wanted = cleanHistoryLocationFilter(els.productionHistoryLocationFilter.value);
    const options = historyLocationOptions(productionHistory);
    locationFilter = wanted === "unset" ? "unset"
      : wanted.startsWith("location:")
        ? (options.find(a => a.toLowerCase() === wanted.slice(9).toLowerCase())
            ? `location:${options.find(a => a.toLowerCase() === wanted.slice(9).toLowerCase())}`
            : "all")
        : "all";
    els.productionHistoryLocationFilter.innerHTML =
      `<option value="all"${locationFilter === "all" ? " selected" : ""}>All locations</option>`
      + `<option value="unset"${locationFilter === "unset" ? " selected" : ""}>No location set</option>`
      + options.map(a =>
        `<option value="location:${esc(a)}"${locationFilter === `location:${a}` ? " selected" : ""}>${esc(a)}</option>`).join("");
    els.productionHistoryLocationFilter.value = locationFilter;
  }
  /* Client dropdown lists every client in use plus No client set;
     a selection whose client was cleared from its last production
     falls back to All clients. View-only like the rest. */
  let clientFilter = "all";
  if (els.productionHistoryClientFilter){
    const wanted = cleanHistoryClientFilter(els.productionHistoryClientFilter.value);
    const options = historyClientOptions(productionHistory);
    clientFilter = wanted === "unset" ? "unset"
      : wanted.startsWith("client:")
        ? (options.find(a => a.toLowerCase() === wanted.slice(7).toLowerCase())
            ? `client:${options.find(a => a.toLowerCase() === wanted.slice(7).toLowerCase())}`
            : "all")
        : "all";
    els.productionHistoryClientFilter.innerHTML =
      `<option value="all"${clientFilter === "all" ? " selected" : ""}>All clients</option>`
      + `<option value="unset"${clientFilter === "unset" ? " selected" : ""}>No client set</option>`
      + options.map(a =>
        `<option value="client:${esc(a)}"${clientFilter === `client:${a}` ? " selected" : ""}>${esc(a)}</option>`).join("");
    els.productionHistoryClientFilter.value = clientFilter;
  }
  const visible = filterProductionHistory(productionHistory, query, mode, pinnedOnly, tag, sort, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, undefined, budgetFilter, locationFilter, clientFilter);
  const pinnedCount = productionHistory.filter(e => e.pinned).length;
  els.productionHistoryStatus.textContent = productionHistory.length
    ? `${productionHistory.length} past production(s) saved in this browser only (${pinnedCount} pinned; pinned first, then newest, max ${PRODUCTION_HISTORY_CAP} kept — the cap drops the oldest unpinned first, so pinned favourites stay; if all ${PRODUCTION_HISTORY_CAP} are pinned, unpin or delete one to make room for new productions). Pin keeps a favourite at the top; rename one with a custom title (blank restores its film idea as the heading), add a private note to it, set its workflow status (Idea to Done, or Shelved), set its priority (Low to Urgent), set its deadline (due date), set its progress percent, set who it is assigned to (assignee), set its budget (amount and currency), set where it is set or shot (location), set who it is for (client), or tag it to group and filter it; Restore puts one back on screen; Reuse as new draft loads one's idea (and recorded provider/model) into the composer as a fresh draft, original unchanged; your API key is never stored here and history (pins, titles, private notes, statuses, priorities, deadlines, progress, assignees, budgets, locations, clients and tags included) is never in the setup export.`
    : `No past productions yet. Finish (or stop) a production and it is saved here automatically — idea, date, mode and documents, in this browser only, max ${PRODUCTION_HISTORY_CAP} kept. Pin a favourite to keep it at the top and safe from the cap, rename productions with custom titles, add private notes, set workflow statuses, priorities, deadlines, progress, assignees, budgets, locations and clients, and tag them to group them. Your API key is never stored here and history is never in the setup export.`;
  if (els.productionHistoryFilterStatus)
    els.productionHistoryFilterStatus.textContent =
      historyFilterStatusText(productionHistory.length, visible.length, query, mode, pinnedOnly, tag, sort, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, budgetFilter, locationFilter, clientFilter);
  if (els.productionHistoryStats){
    /* Stats follow the filter: the main block describes the productions
       currently shown, and when a filter hides some, the all-history
       totals are shown separately so the two are never confused. */
    const shownStats = computeProductionHistoryStats(visible);
    const filtered = visible.length !== productionHistory.length;
    const allStats = filtered ? computeProductionHistoryStats(productionHistory) : null;
    els.productionHistoryStats.innerHTML = productionHistory.length
      ? `<h4>History summary</h4>`
        + `<p class="history-stats-scope">${filtered
            ? `Stats for the ${visible.length} production(s) shown (filter active).`
            : `Stats for all ${productionHistory.length} past production(s).`}</p>`
        + `<ul class="history-stats-list">${formatProductionHistoryStatsLines(shownStats)
            .map(line => `<li>${esc(line)}</li>`).join("")}</ul>`
        + (allStats
            ? `<p class="history-stats-scope">All history (${allStats.total} production(s)): `
              + `${esc(formatProductionHistoryStatsLines(allStats).join(" · "))}</p>` : "")
        + `<p class="hint">Computed locally from the history saved in this browser — never your API key, never in the setup export, zero network requests.</p>`
      : `<h4>History summary</h4><p class="hint">No past productions yet — totals (Demo/Live, pinned, tags, statuses, priorities, deadlines, progress, assignees, budgets, locations, clients, verdicts, providers, models, estimated tokens, date range) will appear here.</p>`;
  }
  /* Comparison is a read-only view: prune picks whose production was
     deleted/cleared, never store the selection, and allow it while a
     production runs (like Download pack). */
  historyCompareSelection = cleanHistoryCompareSelection(historyCompareSelection, productionHistory);
  historyBulkSelection = cleanHistoryBulkSelection(historyBulkSelection, productionHistory);
  if (els.productionHistoryBulkStatus)
    els.productionHistoryBulkStatus.textContent =
      historyBulkStatusText(historyBulkSelection.length, visible.length, productionHistory.length);
  if (els.selectShownHistoryBulkBtn)
    els.selectShownHistoryBulkBtn.disabled = !visible.length
      || visible.every(e => historyBulkSelection.includes(e.id));
  if (els.clearHistoryBulkBtn)
    els.clearHistoryBulkBtn.disabled = !historyBulkSelection.length;
  if (els.exportHistoryBulkBtn)
    els.exportHistoryBulkBtn.disabled = !historyBulkSelection.length;
  if (els.deleteHistoryBulkBtn)
    els.deleteHistoryBulkBtn.disabled = running || !historyBulkSelection.length;
  if (els.productionHistoryCompare){
    const picked = historyCompareSelection
      .map(id => productionHistory.find(e => e.id === id)).filter(Boolean);
    const compareCard = (entry, label) => {
      const s = summarizeCompareEntry(entry);
      return `<div class="history-compare-card"><h5>${label}</h5>`
        + `<p><strong>${esc(s.displayTitle || "(no idea text)")}</strong></p>`
        + (s.customTitle ? `<p>Idea: ${esc(s.idea || "(no idea text)")}</p>` : "")
        + (s.privateNote ? `<p>Private note: ${esc(s.privateNote)}</p>` : "")
        + (s.productionStatus ? `<p>Status: ${esc(productionStatusLabel(s.productionStatus))}</p>` : "")
        + (s.productionPriority ? `<p>Priority: ${esc(productionPriorityLabel(s.productionPriority))}</p>` : "")
        + (s.productionDueDate ? `<p>Deadline: ${esc(productionDueDateLabel(s.productionDueDate))}</p>` : "")
        + (s.productionProgress !== "" ? `<p>${esc(productionProgressLabel(s.productionProgress))}</p>` : "")
        + (s.productionAssignee ? `<p>${esc(productionAssigneeLabel(s.productionAssignee))}</p>` : "")
        + (s.productionBudget ? `<p>${esc(productionBudgetLabel(s.productionBudget))}</p>` : "")
        + (s.productionLocation ? `<p>${esc(productionLocationLabel(s.productionLocation))}</p>` : "")
        + (s.productionClient ? `<p>${esc(productionClientLabel(s.productionClient))}</p>` : "")
        + `<p>${esc(new Date(s.createdAt).toLocaleString())} · ${s.mode === "live" ? "Live" : "Demo"}`
        + `${s.providerLabel ? ` (${esc(s.providerLabel)})` : ""}${s.model ? ` · ${esc(s.model)}` : ""}</p>`
        + `<p>Judge: ${esc(s.verdict || "not recorded")} · ${s.documentCount} document(s)`
        + `${s.tags.length ? ` · tags: ${esc(s.tags.join(", "))}` : ""}</p></div>`;
    };
    if (picked.length === 2){
      const comparison = buildProductionComparison(picked[0], picked[1]);
      els.productionHistoryCompare.innerHTML = `<h4>Compare productions</h4>`
        + `<div class="history-compare-grid">${compareCard(picked[0], "First")}${compareCard(picked[1], "Second")}</div>`
        + `<ul class="history-stats-list">${formatProductionComparisonLines(comparison)
            .map(line => `<li>${esc(line)}</li>`).join("")}</ul>`
        + `<p class="hint">Compared locally from cleaned history only — never your API key, selection never stored or exported, zero network requests.</p>`
        + `<button id="clearHistoryCompareBtn">Clear comparison</button>`;
    } else {
      els.productionHistoryCompare.innerHTML = `<h4>Compare productions</h4>`
        + `<p class="hint">${picked.length === 1
            ? "One production picked — press Compare on one more past production to see them side by side (verdict, mode/model, documents, stars, estimated usage, tags, agents and idea wording overlap)."
            : "Press Compare on any two past productions to see them side by side (verdict, mode/model, documents, stars, estimated usage, tags, agents and idea wording overlap). Picking a third replaces the oldest pick."} `
        + `The selection is view-only: never stored, never exported, never your API key, zero network requests.</p>`
        + (picked.length ? `<button id="clearHistoryCompareBtn">Clear comparison</button>` : "");
    }
    const clearCompareBtn = $("clearHistoryCompareBtn");
    if (clearCompareBtn) clearCompareBtn.addEventListener("click", () => {
      historyCompareSelection = [];
      renderProductionHistory();
    });
  }
  if (els.clearProductionHistoryFilterBtn)
    els.clearProductionHistoryFilterBtn.disabled =
      !historySearchTerms(query).length && cleanHistoryFilterMode(mode) === "all" && !pinnedOnly && !tag && statusFilter === "all" && priorityFilter === "all" && dueDateFilter === "all" && progressFilter === "all" && assigneeFilter === "all" && budgetFilter === "all" && locationFilter === "all" && clientFilter === "all" && sort === "pinned";
  els.clearProductionHistoryBtn.disabled = running || !productionHistory.length;
  /* Backup export is read-only, so it works while a production runs;
     importing merges into history, so it waits until the run stops. */
  if (els.exportHistoryBackupBtn)
    els.exportHistoryBackupBtn.disabled = !productionHistory.length;
  if (els.importHistoryBackupInput)
    els.importHistoryBackupInput.disabled = running;
  const visibleGroups = groupProductionHistory(visible, sort);
  els.productionHistoryList.innerHTML = (visible.length ? visibleGroups.map(group =>
    (group.label
      ? `<h5 class="history-group-heading">${esc(historyGroupHeadingText(group))}</h5>`
      : "")
    + group.entries.map(entry => {
    const idea = entry.idea.length > 160 ? entry.idea.slice(0, 157) + "…" : entry.idea;
    const summary = summarizeHistoryEntry(entry);
    return `
    <div class="history-row${entry.pinned ? " pinned" : ""}${historyCompareSelection.includes(entry.id) ? " comparing" : ""}${historyBulkSelection.includes(entry.id) ? " bulk-selected" : ""}">
      <label class="history-bulk-check" title="Tick for bulk export/delete (view-only, never stored)">
        <input type="checkbox" data-history-bulk="${esc(entry.id)}" ${historyBulkSelection.includes(entry.id) ? "checked" : ""} aria-label="Select this production for bulk actions">
      </label>
      <div class="history-main">
        <strong>${esc(historyEntryDisplayTitle(entry))}</strong>
        ${entry.customTitle ? `<span>Idea: ${esc(idea || "(no idea text)")}</span>` : ""}
        <span>${esc(new Date(entry.createdAt).toLocaleString())} · ${esc(historySummaryText(entry))}${entry.id === currentRunId ? " · on screen now" : ""}</span>
        ${summary.titles.length ? `<span>Pack: ${esc(summary.titles.join(" · "))}</span>` : ""}
        ${entry.tags.length ? `<span class="history-tags">${entry.tags.map(t =>
          `<span class="history-tag"><button class="history-tag-filter" data-history-tag-filter="${esc(t)}" title="Show only productions tagged ${esc(t)}">${esc(t)}</button><button class="history-tag-remove" data-history-tag-remove="${esc(entry.id)}" data-history-tag="${esc(t)}" title="Remove tag ${esc(t)}" aria-label="Remove tag ${esc(t)}" ${running ? "disabled" : ""}>×</button></span>`).join("")}</span>` : ""}
        <span class="history-title-edit">
          <input type="text" data-history-title-input="${esc(entry.id)}" value="${esc(entry.customTitle)}" placeholder="Custom title (optional, max ${PRODUCTION_TITLE_MAX_LENGTH} chars; blank = film idea)" aria-label="Custom title for this production (blank restores the film idea)" autocomplete="off" ${running ? "disabled" : ""}>
          <button data-history-title-save="${esc(entry.id)}" title="Save this custom title (blank clears it and restores the film idea as the heading; secret-looking text is dropped/redacted — never paste a key as a title)" ${running ? "disabled" : ""}>Save title</button>
          ${entry.customTitle ? `<button data-history-title-clear="${esc(entry.id)}" title="Clear the custom title and restore the film idea as the heading" ${running ? "disabled" : ""}>Clear title</button>` : ""}
        </span>
        ${entry.privateNote ? `<span class="history-note"><strong>Private note:</strong> ${esc(entry.privateNote)}</span>` : ""}
        <span class="history-note-edit">
          <textarea rows="3" data-history-note-input="${esc(entry.id)}" placeholder="Private note (optional, max ${PRODUCTION_NOTE_MAX_LENGTH} chars; Ctrl+Enter to save; blank clears it)" aria-label="Private note for this production (blank clears it)" autocomplete="off" ${running ? "disabled" : ""}>${esc(entry.privateNote)}</textarea>
          <button data-history-note-save="${esc(entry.id)}" title="Save this private note (blank clears it; secret-looking text is dropped/redacted — never paste a key in a note)" ${running ? "disabled" : ""}>Save note</button>
          ${entry.privateNote ? `<button data-history-note-clear="${esc(entry.id)}" title="Clear the private note on this production" ${running ? "disabled" : ""}>Clear note</button>` : ""}
        </span>
        <span class="history-status-edit">
          <label>Status
            <select data-history-status-select="${esc(entry.id)}" aria-label="Workflow status for this production (No status clears it)" title="Where this production sits in your workflow — saved only in this browser with the history entry, never in the setup export" ${running ? "disabled" : ""}>
              <option value=""${entry.productionStatus ? "" : " selected"}>No status</option>
              ${PRODUCTION_STATUSES.map(status =>
                `<option value="${status}"${entry.productionStatus === status ? " selected" : ""}>${esc(productionStatusLabel(status))}</option>`).join("")}
            </select>
          </label>
          ${entry.productionStatus ? `<span class="history-status-badge">${esc(productionStatusLabel(entry.productionStatus))}</span>` : ""}
        </span>
        <span class="history-priority-edit">
          <label>Priority
            <select data-history-priority-select="${esc(entry.id)}" aria-label="Priority for this production (No priority clears it)" title="How much this production matters right now — saved only in this browser with the history entry, never in the setup export" ${running ? "disabled" : ""}>
              <option value=""${entry.productionPriority ? "" : " selected"}>No priority</option>
              ${PRODUCTION_PRIORITIES.map(priority =>
                `<option value="${priority}"${entry.productionPriority === priority ? " selected" : ""}>${esc(productionPriorityLabel(priority))}</option>`).join("")}
            </select>
          </label>
          ${entry.productionPriority ? `<span class="history-priority-badge history-priority-${entry.productionPriority}">${esc(productionPriorityLabel(entry.productionPriority))}</span>` : ""}
        </span>
        <span class="history-due-date-edit">
          <label>Deadline
            <input type="date" data-history-due-date-input="${esc(entry.id)}" value="${esc(entry.productionDueDate)}" aria-label="Due date / deadline for this production (Clear removes it)" title="When this production is due — saved only in this browser with the history entry, never in the setup export" ${running ? "disabled" : ""}>
          </label>
          ${entry.productionDueDate ? `<span class="history-due-date-badge history-due-date-${productionDueDateState(entry.productionDueDate)}">${esc(productionDueDateLabel(entry.productionDueDate))}</span><button data-history-due-date-clear="${esc(entry.id)}" title="Clear the deadline on this production" ${running ? "disabled" : ""}>Clear</button>` : ""}
        </span>
        <span class="history-progress-edit">
          <label>Progress %
            <input type="number" min="0" max="100" step="1" data-history-progress-input="${esc(entry.id)}" value="${entry.productionProgress === "" ? "" : esc(entry.productionProgress)}" placeholder="0-100" aria-label="Progress percent for this production, 0 to 100 (Clear removes it)" title="How far this production has got, 0 to 100 percent — saved only in this browser with the history entry, never in the setup export" ${running ? "disabled" : ""}>
          </label>
          ${entry.productionProgress !== "" ? `<span class="history-progress-badge history-progress-${productionProgressState(entry.productionProgress)}">${esc(productionProgressLabel(entry.productionProgress))}</span><button data-history-progress-clear="${esc(entry.id)}" title="Clear the progress on this production" ${running ? "disabled" : ""}>Clear</button>` : ""}
        </span>
        <span class="history-assignee-edit">
          <label>Assignee
            <input type="text" data-history-assignee-input="${esc(entry.id)}" value="${esc(entry.productionAssignee)}" placeholder="Who is responsible? Name or role (max ${PRODUCTION_ASSIGNEE_MAX_LENGTH} chars)" aria-label="Assignee for this production — who is responsible, a name or role (Clear removes it)" title="Who is responsible for this production — saved only in this browser with the history entry, never in the setup export, never sent to a provider" autocomplete="off" ${running ? "disabled" : ""}>
          </label>
          <button data-history-assignee-save="${esc(entry.id)}" title="Save this assignee (blank clears it; secret-looking text is dropped whole — never paste a key as an assignee)" ${running ? "disabled" : ""}>Save assignee</button>
          ${entry.productionAssignee ? `<span class="history-assignee-badge">${esc(productionAssigneeLabel(entry.productionAssignee))}</span><button data-history-assignee-clear="${esc(entry.id)}" title="Clear the assignee on this production" ${running ? "disabled" : ""}>Clear</button>` : ""}
        </span>
        <span class="history-budget-edit">
          <label>Budget
            <input type="number" min="0" max="${PRODUCTION_BUDGET_MAX_AMOUNT}" step="0.01" data-history-budget-amount-input="${esc(entry.id)}" value="${entry.productionBudget ? esc(entry.productionBudget.amount) : ""}" placeholder="Amount" aria-label="Budget amount for this production (Clear removes it)" title="How much money this production is budgeted at — saved only in this browser with the history entry, never in the setup export, never sent to a provider" ${running ? "disabled" : ""}>
            <input type="text" data-history-budget-currency-input="${esc(entry.id)}" value="${entry.productionBudget ? esc(entry.productionBudget.currency) : ""}" placeholder="PKR" maxlength="3" aria-label="Budget currency code for this production, three letters such as PKR or USD" title="Three-letter currency code, such as PKR or USD — saved only in this browser with the history entry, never in the setup export, never sent to a provider" autocomplete="off" ${running ? "disabled" : ""}>
          </label>
          <button data-history-budget-save="${esc(entry.id)}" title="Save this budget (both boxes blank clears it; invalid or secret-looking values are dropped whole — never paste a key as a budget)" ${running ? "disabled" : ""}>Save budget</button>
          ${entry.productionBudget ? `<span class="history-budget-badge">${esc(productionBudgetLabel(entry.productionBudget))}</span><button data-history-budget-clear="${esc(entry.id)}" title="Clear the budget on this production" ${running ? "disabled" : ""}>Clear</button>` : ""}
        </span>
        <span class="history-location-edit">
          <label>Location
            <input type="text" data-history-location-input="${esc(entry.id)}" value="${esc(entry.productionLocation)}" placeholder="Where is it set or shot? Place name (max ${PRODUCTION_LOCATION_MAX_LENGTH} chars)" aria-label="Location for this production — where it is set or shot, a place name (Clear removes it)" title="Where this production is set or shot — saved only in this browser with the history entry, never in the setup export, never sent to a provider" autocomplete="off" ${running ? "disabled" : ""}>
          </label>
          <button data-history-location-save="${esc(entry.id)}" title="Save this location (blank clears it; secret-looking text is dropped whole — never paste a key as a location)" ${running ? "disabled" : ""}>Save location</button>
          ${entry.productionLocation ? `<span class="history-location-badge">${esc(productionLocationLabel(entry.productionLocation))}</span><button data-history-location-clear="${esc(entry.id)}" title="Clear the location on this production" ${running ? "disabled" : ""}>Clear</button>` : ""}
        </span>
        <span class="history-client-edit">
          <label>Client
            <input type="text" data-history-client-input="${esc(entry.id)}" value="${esc(entry.productionClient)}" placeholder="Who is it for? Client name (max ${PRODUCTION_CLIENT_MAX_LENGTH} chars)" aria-label="Client for this production — who it is for, a client name (Clear removes it)" title="Who this production is for — saved only in this browser with the history entry, never in the setup export, never sent to a provider" autocomplete="off" ${running ? "disabled" : ""}>
          </label>
          <button data-history-client-save="${esc(entry.id)}" title="Save this client (blank clears it; secret-looking text is dropped whole — never paste a key as a client)" ${running ? "disabled" : ""}>Save client</button>
          ${entry.productionClient ? `<span class="history-client-badge">${esc(productionClientLabel(entry.productionClient))}</span><button data-history-client-clear="${esc(entry.id)}" title="Clear the client on this production" ${running ? "disabled" : ""}>Clear</button>` : ""}
        </span>
        <span class="history-tag-edit">
          <input type="text" data-history-tags-input="${esc(entry.id)}" value="${esc(productionTagsText(entry.tags))}" placeholder="Tags, comma separated (max ${PRODUCTION_TAG_MAX_COUNT}, ${PRODUCTION_TAG_MAX_LENGTH} chars each)" aria-label="Tags for this production, comma separated" autocomplete="off" ${running ? "disabled" : ""}>
          <button data-history-tags-save="${esc(entry.id)}" title="Save these tags (edit the list to add or remove tags; secret-looking tags are dropped)" ${running ? "disabled" : ""}>Save tags</button>
        </span>
      </div>
      ${entry.pinned ? `<span class="history-pinned">📌 PINNED</span>` : ""}
      <span class="history-mode ${entry.mode}">${entry.mode === "live" ? "LIVE" : "DEMO"}</span>
      <span class="history-btns">
        <button class="history-pin-btn" data-history-pin="${esc(entry.id)}" aria-pressed="${entry.pinned ? "true" : "false"}" title="${entry.pinned ? "Unpin this favourite" : "Pin this favourite to the top"}" ${running ? "disabled" : ""}>${entry.pinned ? "Unpin" : "Pin"}</button>
        <button class="history-compare-btn" data-history-compare="${esc(entry.id)}" aria-pressed="${historyCompareSelection.includes(entry.id) ? "true" : "false"}" title="Pick this production for side-by-side comparison (pick two; a third pick replaces the oldest; view-only, never stored)">${historyCompareSelection.includes(entry.id) ? "✓ Comparing" : "Compare"}</button>
        <button data-history-restore="${esc(entry.id)}" ${running ? "disabled" : ""}>Restore</button>
        <button data-history-reuse="${esc(entry.id)}" title="Load this production's film idea (and its provider/model, when recorded) into the composer as a fresh draft — the original stays unchanged, nothing is restored, and no API key is ever restored" ${running || !entry.idea ? "disabled" : ""}>Reuse as new draft</button>
        <button data-history-download="${esc(entry.id)}" title="Download this production as one Markdown pack (idea, documents, verdict; no API key)">Download pack (.md)</button>
        <button data-history-delete="${esc(entry.id)}" ${running ? "disabled" : ""}>Delete</button>
      </span>
    </div>`;
    }).join("")).join("") : (productionHistory.length
    ? `<p class="hint history-empty">No past productions match this search/filter. Clear the search to see all ${productionHistory.length} — filtering never deletes anything.</p>`
    : ""));
  els.productionHistoryList.querySelectorAll("[data-history-bulk]").forEach(box =>
    box.addEventListener("change", () => {
      historyBulkSelection = toggleHistoryBulkSelection(
        historyBulkSelection, productionHistory, box.dataset.historyBulk);
      renderProductionHistory();
    }));
  els.productionHistoryList.querySelectorAll("[data-history-pin]").forEach(btn =>
    btn.addEventListener("click", () => toggleHistoryEntryPin(btn.dataset.historyPin)));
  els.productionHistoryList.querySelectorAll("[data-history-compare]").forEach(btn =>
    btn.addEventListener("click", () => {
      historyCompareSelection = toggleHistoryCompareSelection(
        historyCompareSelection, productionHistory, btn.dataset.historyCompare);
      renderProductionHistory();
    }));
  els.productionHistoryList.querySelectorAll("[data-history-restore]").forEach(btn =>
    btn.addEventListener("click", () => restoreHistoryEntry(btn.dataset.historyRestore)));
  els.productionHistoryList.querySelectorAll("[data-history-reuse]").forEach(btn =>
    btn.addEventListener("click", () => reuseHistoryEntryAsDraft(btn.dataset.historyReuse)));
  els.productionHistoryList.querySelectorAll("[data-history-delete]").forEach(btn =>
    btn.addEventListener("click", () => deleteHistoryEntry(btn.dataset.historyDelete)));
  els.productionHistoryList.querySelectorAll("[data-history-download]").forEach(btn =>
    btn.addEventListener("click", () => downloadHistoryEntry(btn.dataset.historyDownload)));
  els.productionHistoryList.querySelectorAll("[data-history-title-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryTitle(btn.dataset.historyTitleSave)));
  els.productionHistoryList.querySelectorAll("[data-history-title-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryTitle(btn.dataset.historyTitleClear)));
  els.productionHistoryList.querySelectorAll("[data-history-title-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter"){ event.preventDefault(); saveHistoryEntryTitle(input.dataset.historyTitleInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-note-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryNote(btn.dataset.historyNoteSave)));
  els.productionHistoryList.querySelectorAll("[data-history-note-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryNote(btn.dataset.historyNoteClear)));
  els.productionHistoryList.querySelectorAll("[data-history-note-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)){ event.preventDefault(); saveHistoryEntryNote(input.dataset.historyNoteInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-status-select]").forEach(select =>
    select.addEventListener("change", () =>
      setHistoryEntryStatus(select.dataset.historyStatusSelect, select.value)));
  els.productionHistoryList.querySelectorAll("[data-history-priority-select]").forEach(select =>
    select.addEventListener("change", () =>
      setHistoryEntryPriority(select.dataset.historyPrioritySelect, select.value)));
  els.productionHistoryList.querySelectorAll("[data-history-due-date-input]").forEach(input =>
    input.addEventListener("change", () =>
      setHistoryEntryDueDate(input.dataset.historyDueDateInput, input.value)));
  els.productionHistoryList.querySelectorAll("[data-history-due-date-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryDueDate(btn.dataset.historyDueDateClear)));
  els.productionHistoryList.querySelectorAll("[data-history-progress-input]").forEach(input =>
    input.addEventListener("change", () =>
      setHistoryEntryProgress(input.dataset.historyProgressInput, input.value)));
  els.productionHistoryList.querySelectorAll("[data-history-progress-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryProgress(btn.dataset.historyProgressClear)));
  els.productionHistoryList.querySelectorAll("[data-history-assignee-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryAssignee(btn.dataset.historyAssigneeSave)));
  els.productionHistoryList.querySelectorAll("[data-history-assignee-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryAssignee(btn.dataset.historyAssigneeClear)));
  els.productionHistoryList.querySelectorAll("[data-history-assignee-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter"){ event.preventDefault(); saveHistoryEntryAssignee(input.dataset.historyAssigneeInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-budget-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryBudget(btn.dataset.historyBudgetSave)));
  els.productionHistoryList.querySelectorAll("[data-history-budget-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryBudget(btn.dataset.historyBudgetClear)));
  els.productionHistoryList.querySelectorAll("[data-history-budget-amount-input], [data-history-budget-currency-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter"){ event.preventDefault();
        saveHistoryEntryBudget(input.dataset.historyBudgetAmountInput
          || input.dataset.historyBudgetCurrencyInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-location-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryLocation(btn.dataset.historyLocationSave)));
  els.productionHistoryList.querySelectorAll("[data-history-location-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryLocation(btn.dataset.historyLocationClear)));
  els.productionHistoryList.querySelectorAll("[data-history-location-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter"){ event.preventDefault(); saveHistoryEntryLocation(input.dataset.historyLocationInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-client-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryClient(btn.dataset.historyClientSave)));
  els.productionHistoryList.querySelectorAll("[data-history-client-clear]").forEach(btn =>
    btn.addEventListener("click", () => clearHistoryEntryClient(btn.dataset.historyClientClear)));
  els.productionHistoryList.querySelectorAll("[data-history-client-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter"){ event.preventDefault(); saveHistoryEntryClient(input.dataset.historyClientInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-tags-save]").forEach(btn =>
    btn.addEventListener("click", () => saveHistoryEntryTags(btn.dataset.historyTagsSave)));
  els.productionHistoryList.querySelectorAll("[data-history-tags-input]").forEach(input =>
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter"){ event.preventDefault(); saveHistoryEntryTags(input.dataset.historyTagsInput); }
    }));
  els.productionHistoryList.querySelectorAll("[data-history-tag-remove]").forEach(btn =>
    btn.addEventListener("click", () => removeHistoryEntryTag(btn.dataset.historyTagRemove, btn.dataset.historyTag)));
  els.productionHistoryList.querySelectorAll("[data-history-tag-filter]").forEach(btn =>
    btn.addEventListener("click", () => {
      if (els.productionHistoryTagFilter) els.productionHistoryTagFilter.value = btn.dataset.historyTagFilter;
      renderProductionHistory();
    }));
}
function guardHistoryEdit(){
  if (!running) return false;
  chat("Boss", "Stop the production before pinning, renaming, noting, setting a status, priority, deadline, progress, assignee, budget, location or client, tagging, restoring, reusing, deleting or clearing production history.");
  return true;
}
/* Record (or update) the production on screen. Called as each document
   lands and once more at the end, so even a stopped production is kept;
   upsert by run id means one entry per production, never duplicates. */
function recordProductionHistory(idea){
  if (!documents.length || !currentRunId) return;
  const existing = productionHistory.find(e => e.id === currentRunId);
  productionHistory = upsertHistoryEntry(productionHistory, {
    id: currentRunId,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    mode: currentRunMode || (existing ? existing.mode : (isDemo() ? "demo" : "live")),
    providerLabel: currentRunProviderLabel || (existing ? existing.providerLabel : ""),
    pinned: existing ? existing.pinned : false,
    tags: existing ? existing.tags : [],
    customTitle: existing ? existing.customTitle : "",
    privateNote: existing ? existing.privateNote : "",
    productionStatus: existing ? existing.productionStatus : "",
    productionPriority: existing ? existing.productionPriority : "",
    productionDueDate: existing ? existing.productionDueDate : "",
    productionProgress: existing ? existing.productionProgress : "",
    productionAssignee: existing ? existing.productionAssignee : "",
    productionBudget: existing ? existing.productionBudget : "",
    productionLocation: existing ? existing.productionLocation : "",
    productionClient: existing ? existing.productionClient : "",
    model: currentRunModel || (existing ? existing.model : ""),
    usageSummary: buildUsageSummary(usageDelta(usage, usageBaseline), agents, null)
      || (existing ? existing.usageSummary : null),
    idea: idea || currentIdea || els.ideaInput.value,
    conversation, documents,
    customAgents: agents.filter(a => !a.builtin)
  });
  saveProductionHistory();
  renderProductionHistory();
}
/* Keep the stored entry in step when stars change on a restored or just-
   finished production, without inventing an entry (or a mode) for a
   production that was never recorded. */
function syncCurrentHistoryEntry(){
  const existing = productionHistory.find(e => e.id === currentRunId);
  if (!existing) return;
  currentRunMode = existing.mode;
  currentRunProviderLabel = existing.providerLabel;
  recordProductionHistory(currentIdea || els.ideaInput.value);
}
/* Pin/unpin a favourite: flag only, saved in the same browser-local
   history store — never in the setup export, never a key, no network. */
function toggleHistoryEntryPin(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = toggleHistoryPinned(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  const nowPinned = productionHistory.find(e => e.id === id);
  feed(nowPinned && nowPinned.pinned
    ? `<b>Production pinned</b> — ${esc(new Date(entry.createdAt).toLocaleString())}, ${esc(historySummaryText(entry))}. Pinned favourites stay at the top of production history and are kept ahead of unpinned ones when the max-${PRODUCTION_HISTORY_CAP} cap trims. Saved only in this browser; pins are never in the setup export.`
    : `<b>Production unpinned</b> — ${esc(new Date(entry.createdAt).toLocaleString())}, ${esc(historySummaryText(entry))}. It is back in newest-first order and can fall off when the max-${PRODUCTION_HISTORY_CAP} cap trims. Documents on screen, project memory and your saved key are untouched.`);
}
/* Rename one past production: the title box holds its custom title
   (blank clears it and restores the film idea as the heading).
   Cleaned on save (whitespace collapsed, capped, secret-looking text
   dropped/redacted — a wholly secret-looking title is rejected and
   the entry is left unchanged), saved only in the browser-local
   history store — never in the setup export, never a key, no network.
   The film idea, documents, pin, tags and order are untouched. */
function saveHistoryEntryTitle(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const input = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-title-input="${CSS.escape(id)}"]`) : null;
  const rawTitle = input ? input.value : "";
  const title = cleanProductionTitle(rawTitle);
  if (rawTitle.trim() && !title){
    renderProductionHistory();
    feed(`<b>Title not saved</b> — that looked secret-like, so it was dropped whole and this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Never paste an API key as a title; your key is never stored in history.`);
    return;
  }
  productionHistory = setHistoryCustomTitle(productionHistory, id, title);
  saveProductionHistory();
  renderProductionHistory();
  if (title){
    const cleanedNote = title !== rawTitle.replace(/\s+/g, " ").trim()
      ? " It was cleaned on save (whitespace, the length cap, or secret-looking text dropped/redacted)." : "";
    feed(`<b>Production renamed</b> — "${esc(title)}" (${esc(new Date(entry.createdAt).toLocaleString())}).${cleanedNote} The title now heads this entry in the list, search, Compare and Markdown exports, with the film idea shown under it and unchanged. Saved only in this browser with the history entry; it travels in the history backup and the production pack, and is never in the setup export. Clear the title to restore the film idea as the heading.`);
  } else {
    feed(`<b>Custom title cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} is headed by its film idea again: "${esc(historyEntryDefaultTitle(entry))}". Documents on screen, project memory and your saved key are untouched.`);
  }
}
function clearHistoryEntryTitle(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryCustomTitle(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Custom title cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} is headed by its film idea again: "${esc(historyEntryDefaultTitle(entry))}". Documents on screen, project memory and your saved key are untouched.`);
}
/* Add/edit/clear the private note on one past production: the note
   box holds its private note (blank clears it). Cleaned on save
   (line breaks kept, capped, secret-looking text dropped/redacted —
   a wholly secret-looking note is rejected and the entry is left
   unchanged), saved only in the browser-local history store — never
   in the setup export, never sent to a provider, never a key, no
   network. The film idea, title, documents, pin, tags and order are
   untouched. */
function saveHistoryEntryNote(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const input = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-note-input="${CSS.escape(id)}"]`) : null;
  const rawNote = input ? input.value : "";
  const note = cleanProductionNote(rawNote);
  if (rawNote.trim() && !note){
    renderProductionHistory();
    feed(`<b>Note not saved</b> — that looked secret-like, so it was dropped whole and this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Never paste an API key in a note; your key is never stored in history.`);
    return;
  }
  productionHistory = setHistoryPrivateNote(productionHistory, id, note);
  saveProductionHistory();
  renderProductionHistory();
  if (note){
    const cleanedNote = note !== rawNote.replace(/\r\n?/g, "\n").trim()
      ? " It was cleaned on save (spacing, the length cap, or secret-looking text dropped/redacted)." : "";
    feed(`<b>Private note saved</b> — on "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}).${cleanedNote} The note shows on this entry in the list, search and Compare, and travels in the history backup and this production's Markdown pack (files you download) — it is saved only in this browser, never in the setup export, and never sent to a provider. Clear the note to remove it.`);
  } else {
    feed(`<b>Private note cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} no longer has a note. Documents on screen, project memory and your saved key are untouched.`);
  }
}
function clearHistoryEntryNote(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryPrivateNote(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Private note cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} no longer has a note. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear the workflow status on one past production from its
   Status dropdown (No status clears it). Only the allowlisted status
   changes, saved only in the browser-local history store — never in
   the setup export, never sent to a provider, never a key, no
   network. Idea, title, note, documents, pin, tags, dates and order
   are untouched, and it is paused while a production runs. */
function setHistoryEntryStatus(id, status){
  if (guardHistoryEdit()) { renderProductionHistory(); return; }
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const cleaned = cleanProductionStatus(status);
  productionHistory = setHistoryProductionStatus(productionHistory, id, cleaned);
  saveProductionHistory();
  renderProductionHistory();
  feed(cleaned
    ? `<b>Production status set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is now ${esc(productionStatusLabel(cleaned))}. Filter by status above or search the status name. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, and is never in the setup export. Choose No status to clear it.`
    : `<b>Production status cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no workflow status now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear the priority on one past production from its Priority
   dropdown (No priority clears it). Only the allowlisted priority
   changes, saved only in the browser-local history store — never in
   the setup export, never sent to a provider, never a key, no
   network. Idea, title, note, status, documents, pin, tags, dates
   and order are untouched, and it is paused while a production runs. */
function setHistoryEntryPriority(id, priority){
  if (guardHistoryEdit()) { renderProductionHistory(); return; }
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const cleaned = cleanProductionPriority(priority);
  productionHistory = setHistoryProductionPriority(productionHistory, id, cleaned);
  saveProductionHistory();
  renderProductionHistory();
  feed(cleaned
    ? `<b>Production priority set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is now ${esc(productionPriorityLabel(cleaned))} priority. Filter by priority above or search the priority name. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, and is never in the setup export. Choose No priority to clear it.`
    : `<b>Production priority cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no priority now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear the due date / deadline on one past production from its
   date input (Clear, or an empty date, removes it). Only a real
   YYYY-MM-DD date is stored; anything else is rejected and the entry
   is left unchanged. Saved only in the browser-local history store —
   never in the setup export, never sent to a provider, never a key,
   no network. Idea, title, note, status, priority, documents, pin,
   tags, dates and order are untouched, and it is paused while a
   production runs. */
function setHistoryEntryDueDate(id, dueDate){
  if (guardHistoryEdit()) { renderProductionHistory(); return; }
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const cleaned = cleanProductionDueDate(dueDate);
  if (typeof dueDate === "string" && dueDate.trim() && !cleaned){
    renderProductionHistory();
    feed(`<b>Deadline not saved</b> — that was not a real calendar date, so this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Pick a date, or Clear to remove the deadline.`);
    return;
  }
  productionHistory = setHistoryProductionDueDate(productionHistory, id, cleaned);
  saveProductionHistory();
  renderProductionHistory();
  feed(cleaned
    ? `<b>Production deadline set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is ${esc(productionDueDateLabel(cleaned).toLowerCase())}. Filter by deadline above or search the date. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, and is never in the setup export. Clear removes it.`
    : `<b>Production deadline cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no deadline now. Documents on screen, project memory and your saved key are untouched.`);
}
function clearHistoryEntryDueDate(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryProductionDueDate(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production deadline cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no deadline now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear the progress percent on one past production from its
   number input (Clear, or an empty input, removes it). Only a whole
   percent 0-100 is stored; anything else is rejected and the entry
   is left unchanged. Saved only in the browser-local history store —
   never in the setup export, never sent to a provider, never a key,
   no network. Idea, title, note, status, priority, deadline,
   documents, pin, tags, dates and order are untouched, and it is
   paused while a production runs. */
function setHistoryEntryProgress(id, progress){
  if (guardHistoryEdit()) { renderProductionHistory(); return; }
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const cleaned = cleanProductionProgress(progress);
  if (typeof progress === "string" && progress.trim() && cleaned === ""){
    renderProductionHistory();
    feed(`<b>Progress not saved</b> — that was not a whole percent from 0 to 100, so this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Type a number from 0 to 100, or Clear to remove the progress.`);
    return;
  }
  productionHistory = setHistoryProductionProgress(productionHistory, id, cleaned);
  saveProductionHistory();
  renderProductionHistory();
  feed(cleaned !== ""
    ? `<b>Production progress set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is at ${esc(productionProgressLabel(cleaned).toLowerCase())}. Filter by progress above or search the percent. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, and is never in the setup export. Clear removes it.`
    : `<b>Production progress cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no progress set now. Documents on screen, project memory and your saved key are untouched.`);
}
function clearHistoryEntryProgress(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryProductionProgress(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production progress cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no progress set now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear who is responsible for one past production: the input
   holds its assignee (a name or role; blank clears it). Cleaned on
   save (whitespace collapsed, capped, secret-looking text dropped
   whole — a wholly secret-looking assignee is rejected and the
   entry is left unchanged), saved only in the browser-local history
   store — never in the setup export, never sent to a provider,
   never a key, no network. Idea, title, note, status, priority,
   deadline, progress, documents, pin, tags, dates and order are
   untouched, and it is paused while a production runs. */
function saveHistoryEntryAssignee(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const input = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-assignee-input="${CSS.escape(id)}"]`) : null;
  const rawAssignee = input ? input.value : "";
  const assignee = cleanProductionAssignee(rawAssignee);
  if (rawAssignee.trim() && !assignee){
    renderProductionHistory();
    feed(`<b>Assignee not saved</b> — that looked secret-like, so it was dropped whole and this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Never paste an API key as an assignee; your key is never stored in history.`);
    return;
  }
  productionHistory = setHistoryProductionAssignee(productionHistory, id, assignee);
  saveProductionHistory();
  renderProductionHistory();
  if (assignee){
    const cleanedNote = assignee !== rawAssignee.replace(/\s+/g, " ").trim()
      ? " It was cleaned on save (whitespace or the length cap)." : "";
    feed(`<b>Production assignee set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is assigned to ${esc(assignee)}.${cleanedNote} Filter by assignee above or search the name. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, is never in the setup export and is never sent to a provider. Clear removes it.`);
  } else {
    feed(`<b>Production assignee cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no assignee set now. Documents on screen, project memory and your saved key are untouched.`);
  }
}
function clearHistoryEntryAssignee(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryProductionAssignee(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production assignee cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no assignee set now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear the budget on one past production: the amount and
   currency inputs hold it together (both blank clears it; only one
   filled is rejected and the entry is left unchanged). Cleaned on
   save (finite non-negative amount up to the cap, rounded to cents;
   allowlisted three-letter currency; invalid or secret-looking
   values dropped whole), saved only in the browser-local history
   store — never in the setup export, never sent to a provider,
   never a key, no network. Idea, title, note, status, priority,
   deadline, progress, assignee, location, documents, pin, tags,
   dates and order are untouched, and it is paused while a
   production runs. */
function saveHistoryEntryBudget(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const amountInput = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-budget-amount-input="${CSS.escape(id)}"]`) : null;
  const currencyInput = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-budget-currency-input="${CSS.escape(id)}"]`) : null;
  const rawAmount = amountInput ? amountInput.value.trim() : "";
  const rawCurrency = currencyInput ? currencyInput.value.trim() : "";
  if (!rawAmount && !rawCurrency){
    productionHistory = clearHistoryProductionBudget(productionHistory, id);
    saveProductionHistory();
    renderProductionHistory();
    feed(`<b>Production budget cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no budget set now. Documents on screen, project memory and your saved key are untouched.`);
    return;
  }
  const budget = cleanProductionBudget(
    { amount: rawAmount, currency: rawCurrency });
  if (!budget){
    renderProductionHistory();
    feed(`<b>Budget not saved</b> — that was not a valid amount (0 to ${PRODUCTION_BUDGET_MAX_AMOUNT.toLocaleString("en-US")}) with a three-letter currency code such as PKR or USD, so this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Never paste an API key as a budget; your key is never stored in history.`);
    return;
  }
  productionHistory = setHistoryProductionBudget(productionHistory, id, budget);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production budget set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is budgeted at ${esc(productionBudgetLabel(budget).replace(/^Budget: /, ""))}. Filter by budget above or search the amount or currency. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, is never in the setup export and is never sent to a provider. Clear removes it.`);
}
function clearHistoryEntryBudget(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryProductionBudget(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production budget cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no budget set now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear where one past production is set or shot: the input
   holds its location (a place name; blank clears it). Cleaned on
   save (whitespace collapsed, capped, secret-looking text dropped
   whole — a wholly secret-looking location is rejected and the
   entry is left unchanged), saved only in the browser-local history
   store — never in the setup export, never sent to a provider,
   never a key, no network. Idea, title, note, status, priority,
   deadline, progress, assignee, budget, documents, pin, tags, dates
   and order are untouched, and it is paused while a production runs. */
function saveHistoryEntryLocation(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const input = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-location-input="${CSS.escape(id)}"]`) : null;
  const rawLocation = input ? input.value : "";
  const location = cleanProductionLocation(rawLocation);
  if (rawLocation.trim() && !location){
    renderProductionHistory();
    feed(`<b>Location not saved</b> — that looked secret-like, so it was dropped whole and this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Never paste an API key as a location; your key is never stored in history.`);
    return;
  }
  productionHistory = setHistoryProductionLocation(productionHistory, id, location);
  saveProductionHistory();
  renderProductionHistory();
  if (location){
    const cleanedNote = location !== rawLocation.replace(/\s+/g, " ").trim()
      ? " It was cleaned on save (whitespace or the length cap)." : "";
    feed(`<b>Production location set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is located at ${esc(location)}.${cleanedNote} Filter by location above or search the place name. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, is never in the setup export and is never sent to a provider. Clear removes it.`);
  } else {
    feed(`<b>Production location cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no location set now. Documents on screen, project memory and your saved key are untouched.`);
  }
}
function clearHistoryEntryLocation(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryProductionLocation(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production location cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no location set now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Set/clear who one past production is for: the input holds its
   client (a client name; blank clears it). Cleaned on save
   (whitespace collapsed, capped, secret-looking text dropped whole
   — a wholly secret-looking client is rejected and the entry is
   left unchanged), saved only in the browser-local history store —
   never in the setup export, never sent to a provider, never a key,
   no network. Idea, title, note, status, priority, deadline,
   progress, assignee, budget, location, documents, pin, tags, dates
   and order are untouched, and it is paused while a production runs. */
function saveHistoryEntryClient(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const input = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-client-input="${CSS.escape(id)}"]`) : null;
  const rawClient = input ? input.value : "";
  const client = cleanProductionClient(rawClient);
  if (rawClient.trim() && !client){
    renderProductionHistory();
    feed(`<b>Client not saved</b> — that looked secret-like, so it was dropped whole and this production (${esc(new Date(entry.createdAt).toLocaleString())}) is unchanged. Never paste an API key as a client; your key is never stored in history.`);
    return;
  }
  productionHistory = setHistoryProductionClient(productionHistory, id, client);
  saveProductionHistory();
  renderProductionHistory();
  if (client){
    const cleanedNote = client !== rawClient.replace(/\s+/g, " ").trim()
      ? " It was cleaned on save (whitespace or the length cap)." : "";
    feed(`<b>Production client set</b> — "${esc(historyEntryDisplayTitle(entry))}" (${esc(new Date(entry.createdAt).toLocaleString())}) is for client ${esc(client)}.${cleanedNote} Filter by client above or search the client name. Saved only in this browser with the history entry; it travels in the history backup and this production's Markdown pack, is never in the setup export and is never sent to a provider. Clear removes it.`);
  } else {
    feed(`<b>Production client cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no client set now. Documents on screen, project memory and your saved key are untouched.`);
  }
}
function clearHistoryEntryClient(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = clearHistoryProductionClient(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production client cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} has no client set now. Documents on screen, project memory and your saved key are untouched.`);
}
/* Add/edit/remove tags on one past production: the edit box holds the
   whole comma-separated list (edit it to add or remove), each chip has
   its own ×, and clicking a chip filters by that tag. Cleaned on save
   (trimmed, de-duplicated, capped, secret-looking dropped), saved only
   in the browser-local history store — never in the setup export,
   never a key, no network. */
function saveHistoryEntryTags(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const input = els.productionHistoryList
    ? els.productionHistoryList.querySelector(`[data-history-tags-input="${CSS.escape(id)}"]`) : null;
  const tags = parseProductionTagsInput(input ? input.value : "");
  productionHistory = setHistoryTags(productionHistory, id, tags);
  saveProductionHistory();
  renderProductionHistory();
  feed(tags.length
    ? `<b>Production tagged</b> — ${esc(tags.join(", "))} (${esc(new Date(entry.createdAt).toLocaleString())}). Filter by tag above, or click a tag chip. Tags are saved only in this browser, ride in the history backup and the production pack, and are never in the setup export.`
    : `<b>Production tags cleared</b> — ${esc(new Date(entry.createdAt).toLocaleString())} now has no tags. Documents on screen, project memory and your saved key are untouched.`);
}
function removeHistoryEntryTag(id, tag){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = removeHistoryTag(productionHistory, id, tag);
  saveProductionHistory();
  renderProductionHistory();
  const left = (productionHistory.find(e => e.id === id) || { tags: [] }).tags;
  feed(`<b>Tag removed</b> — "${esc(cleanProductionTagFilter(tag))}" taken off ${esc(new Date(entry.createdAt).toLocaleString())}${left.length ? `; remaining tags: ${esc(left.join(", "))}` : "; it now has no tags"}. Saved only in this browser.`);
}
function restoreHistoryEntry(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const restoredCustoms = applyProjectSnapshot(entry);
  currentRunMode = entry.mode;
  currentRunProviderLabel = entry.providerLabel;
  currentRunModel = entry.model || "";
  usageBaseline = JSON.parse(JSON.stringify(usage));
  agents.forEach(a => { setAgentState(a, "", "Waiting"); const s = $("stamp-" + a.id); if (s) s.className = "stamp"; });
  if (entry.verdict){
    const judge = agents.find(a => a.id === "judge");
    if (judge) showStamp(judge, entry.verdict === "PASS");
  }
  /* The restored production becomes the last project too, so a reload
     brings it back; history itself, settings and the saved key are
     untouched, and restoring never re-records or reorders history. */
  saveProjectMemory(entry.idea);
  renderProductionHistory();
  els.docWindow.scrollTop = 0;
  feed(`<b>Production restored from history</b> — ${esc(new Date(entry.createdAt).toLocaleString())}, ${esc(historySummaryText(entry))}${restoredCustoms > 0 ? `, ${restoredCustoms} custom agent(s) brought back` : ""}. Saved only in this browser; no API key was stored or needed.`);
  chat("Boss", "Restored that production from history — idea, chat and documents are back on screen. Run it again, award stars, or download the pack. Your settings and saved key were not changed.");
}
/* Reuse a past production as a NEW draft: its cleaned idea goes into
   the composer and, when the original recorded a known provider, the
   provider/model selectors are set to match (recorded model, else that
   provider's default). This is not Restore: the original entry, its
   pin/tags, the documents/chat on screen, project memory, stars, the
   saved API key and any custom endpoint are all untouched, nothing is
   re-recorded or reordered in history, and no key is restored (history
   stores none). Paused while a production runs, because provider/model
   are read live per agent. Local-only, so Demo stays zero-network. */
function reuseHistoryEntryAsDraft(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  const draft = entry ? buildHistoryReuseDraft(entry, PROVIDERS) : null;
  if (!draft) { renderProductionHistory(); return; }
  const currentIdea = els.ideaInput.value.trim();
  if (currentIdea && currentIdea !== draft.idea
      && !confirm("Replace the film idea currently in the composer with this past production's idea as a new draft? The original production stays unchanged in history."))
    return;
  els.ideaInput.value = draft.idea;
  if (draft.provider){
    els.providerSelect.value = draft.provider;
    els.modelInput.value = draft.model;
    els.providerHint.textContent = PROVIDERS[draft.provider].hint;
    const custom = draft.provider === "custom";
    els.endpointInput.hidden = !custom;
    els.endpointLabel.hidden = !custom;
    /* Persists provider/model only in effect: saveSettings re-reads the
       key/endpoint fields exactly as they are, so neither changes. */
    saveSettings();
  }
  const status = historyReuseDraftStatusText(draft);
  feed(`<b>Reused as new draft</b> — ${esc(status)}`);
  chat("Boss", status + " Edit the idea if you like, then press Start production.");
  els.ideaInput.focus();
}
/* Download one saved production as a single Markdown pack without
   restoring it: idea, date, mode/provider, Judge verdict, conversation
   and documents in order. Read-only and local-only (Blob), so it works
   while another production runs and Demo mode stays zero-network.
   History stores no API key, so none can be included; model/usage are
   included only when that entry recorded them. */
function downloadHistoryEntry(id){
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  const filename = productionPackFilename(entry.customTitle || entry.idea, entry.createdAt);
  const md = buildProductionPack(productionPackInputFromHistory(entry, new Date().toISOString()));
  downloadText(filename, md, "text/markdown");
  feed(`<b>Production pack downloaded</b> — ${esc(filename)} (${esc(new Date(entry.createdAt).toLocaleString())}, ${esc(historySummaryText(entry))}). One Markdown file with the idea, documents in order and Judge verdict. No API key is ever included, and history and the documents on screen are unchanged.`);
}
function deleteHistoryEntry(id){
  if (guardHistoryEdit()) return;
  const entry = productionHistory.find(e => e.id === id);
  if (!entry) { renderProductionHistory(); return; }
  productionHistory = removeHistoryEntry(productionHistory, id);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production deleted from history</b> — ${esc(new Date(entry.createdAt).toLocaleString())}, ${esc(historySummaryText(entry))}. ${productionHistory.length} past production(s) remain in this browser. Documents on screen, project memory and your saved key are untouched.`);
}
function clearProductionHistory(){
  if (guardHistoryEdit() || !productionHistory.length) return;
  const count = productionHistory.length;
  productionHistory = [];
  historyBulkSelection = [];
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Production history cleared</b> — ${count} past production(s) removed from this browser. Documents on screen, project memory, stars and your saved key are untouched.`);
}

function exportSelectedHistory(){
  const result = buildBulkHistoryMarkdown(
    productionHistory, historyBulkSelection, new Date().toISOString());
  if (!result.count) { renderProductionHistory(); return; }
  const filename = bulkHistoryFilename(new Date().toISOString(), result.count);
  downloadText(filename, result.markdown, "text/markdown");
  feed(`<b>Selected productions exported</b> — ${esc(filename)} (${result.count} production(s) in one Markdown file, each with idea, documents in order and Judge verdict). No API key is ever included; history, the tick selection and the documents on screen are unchanged.`);
}
function deleteSelectedHistory(){
  if (guardHistoryEdit()) return;
  const picked = bulkHistoryEntries(productionHistory, historyBulkSelection);
  if (!picked.length) { renderProductionHistory(); return; }
  if (!confirm(`Delete ${picked.length} ticked production(s) from history in this browser? Documents on screen, project memory and your saved key are untouched.`)) return;
  const result = removeHistoryEntries(productionHistory, historyBulkSelection);
  productionHistory = result.entries;
  historyBulkSelection = [];
  historyCompareSelection = cleanHistoryCompareSelection(historyCompareSelection, productionHistory);
  saveProductionHistory();
  renderProductionHistory();
  feed(`<b>Selected productions deleted</b> — ${result.removed} past production(s) removed from this browser. ${productionHistory.length} remain. Documents on screen, project memory, stars and your saved key are untouched.`);
}

/* ---------- production flow: Boss -> Vision -> Lens -> Cut -> Memory -> customs -> Judge ---------- */
function sequence(){ return buildRunOrder(agents); }
async function runProduction(){
  const idea = els.ideaInput.value.trim();
  if (!idea) { chat("Boss", "Give me a film idea first — one or two lines is enough."); els.ideaInput.focus(); return; }
  if (running) return;
  running = true;
  abortController = new AbortController();
  els.runBtn.disabled = true; els.stopBtn.disabled = false;
  currentIdea = idea;
  currentRunId = "run-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
  /* Mode is captured now for production history: demo, or live with the
     provider's display label only — never the key. */
  currentRunMode = isDemo() ? "demo" : "live";
  currentRunProviderLabel = isDemo() ? "" : PROVIDERS[els.providerSelect.value].label;
  currentRunModel = isDemo() ? "" : els.modelInput.value.trim();
  usageBaseline = JSON.parse(JSON.stringify(usage));
  starsUnlocked = false;
  documents = []; els.docWindow.innerHTML = ""; renderStoryboard(); els.activityFeed.innerHTML = "";
  agents.forEach(a => { setAgentState(a, "", "Waiting"); const s = $("stamp-" + a.id); if (s) s.className = "stamp"; });
  renderCosts();
  renderProductionHistory(); /* restore/delete/clear stay disabled while running */
  chat("You", idea, true);
  feed(isDemo()
    ? "<b>Demo mode</b> — simulated crew, zero network requests, free."
    : `<b>Live</b> — ${esc(PROVIDERS[els.providerSelect.value].label)}, model <b>${esc(els.modelInput.value.trim())}</b>. Key sent only to that provider.`);
  const order = sequence();
  feed(`Crew order: <b>${order.map(a => esc(a.name)).join(" → ")}</b>. Estimated input/output tokens and cost shown live on the meter (this session, since last reset); thinking levels set per agent.`);
  try {
    for (let i = 0; i < order.length; i++){
      const agent = order[i];
      const prior = documents.slice();
      setAgentState(agent, "thinking", "Thinking");
      feed(`<b>${esc(agent.name)}</b> is thinking (${THINKING[agent.thinking].label})…`);
      await sleep(isDemo() ? 700 : 250);
      setAgentState(agent, "working", "Writing document");
      feed(`<b>${esc(agent.name)}</b> is writing — watch the document window.`);
      const TITLES = { boss: "Production Plan", vision: "Shot List", lens: "Camera + Lighting Spec", cut: "Edit Plan", memory: "Continuity Lock Sheet", judge: "QC Gate" };
      const title = TITLES[agent.id] || agent.job;
      const doc = openDocument(agent, title);
      /* Estimated input for this agent's message (chars / 4). Recorded the
         same way in demo and live mode; in demo nothing is sent anywhere. */
      recordUsageText(agent, "input", systemPrompt(agent) + "\n" + userPrompt(agent, idea, prior));
      const text = isDemo() ? await runDemoAgent(agent, idea, prior, doc) : await runLiveAgent(agent, idea, prior, doc);
      doc.close();
      if (!text.trim()) throw new Error(agent.name + " returned an empty document. Check model name and key.");
      setAgentState(agent, "done", "Document handed over ✓");
      handoffFlash(agent);
      const next = order[i + 1];
      feed(next
        ? `<b>${esc(agent.name)}</b> handed the document to <b>${esc(next.name)}</b>.`
        : `<b>${esc(agent.name)}</b> finished the production.`);
      if (agent.id === "judge"){
        const pass = /VERDICT:\s*PASS/i.test(text);
        showStamp(agent, pass);
        setAgentState(agent, pass ? "done" : "failed", pass ? "VERDICT: PASS ✓" : "VERDICT: FAIL — fixes required");
        starsUnlocked = true;
        updateStarRows();
        feed("<b>Judge reward stars unlocked</b> — award 1-5 stars under each agent's document. Totals and averages show on the crew cards and the stars panel; stars stay in this browser.");
        chat("Judge", (pass ? "Gate passed. Read the QC document for any required fixes before generating." : "Gate failed. Fix the named defects and run again — nobody generates past a FAIL.") + " Stars are unlocked: award 1-5 under each document.");
      }
      saveProjectMemory(idea);
      recordProductionHistory(idea);
      await sleep(450);
    }
    chat("Boss", "Production pack complete — plan, shot list, camera spec, edit plan, continuity locks and QC gate. Copy the documents, download the production pack (.md) below the studio window, or export your studio setup (no API key) from the left panel. This project is saved in project memory in this browser only (no API key), so it is restored next visit. Award Judge reward stars under each document — they stay in this browser and ride along in the Markdown pack, never in the setup export. This production is also in Production history (left panel, this browser only, no API key, never in the setup export) — restore it any time. Still to come: voice mode and MCP.");
  } catch(err){
    const msg = err.name === "AbortError" ? "Stopped by you." : err.message;
    feed(`<b>Stopped:</b> ${esc(msg)}`);
    chat("Boss", "Production stopped: " + msg);
    agents.forEach(a => { const c = $("agent-" + a.id); if (c && c.classList.contains("working")) setAgentState(a, "failed", "Stopped"); });
  } finally {
    if (documents.length) { saveProjectMemory(idea); recordProductionHistory(idea); }
    running = false;
    els.runBtn.disabled = false; els.stopBtn.disabled = true;
    renderCosts();
    renderProductionHistory();
    if (documents.length) feed(`<b>Saved to production history</b> — ${productionHistory.length} past production(s) kept in this browser (max ${PRODUCTION_HISTORY_CAP}, pinned first then newest). Pin a favourite, or restore or delete them, from the left panel. No API key is stored in history, and history is never included in the setup export.`);
  }
}

/* ---------- custom agents: add / edit / remove, infinite crew ---------- */
function insertCustomAgent(data, announce){
  const raw = { ...(data || {}) };
  if (!raw.id) raw.id = "custom-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
  const result = upsertCustomAgent(agents, raw);
  if (!result.agent) return null;
  agents = result.agents;
  if (announce) feed(`<b>${esc(result.agent.name)}</b> [${esc(result.agent.label)}] ${result.created ? "joined" : "updated in"} the crew (${esc(result.agent.role)}). Crew size: <b>${agents.length}</b> — no limit. ${result.agent.enabled === false ? "Paused: not in the run until you tick In run." : "Runs after Memory, before Judge."}`);
  return result.agent;
}

/* ---------- wiring ---------- */
Object.entries(PROVIDERS).forEach(([value, p]) => {
  const opt = document.createElement("option");
  opt.value = value; opt.textContent = p.label;
  els.providerSelect.appendChild(opt);
});
els.providerSelect.addEventListener("change", onProviderChange);
[els.apiKeyInput, els.modelInput, els.endpointInput].forEach(el => el.addEventListener("input", saveSettings));
els.clearKeyBtn.addEventListener("click", () => {
  els.apiKeyInput.value = "";
  saveSettings();
  feed("<b>Saved key cleared</b> from this browser. Demo mode active.");
});
els.clearProjectMemoryBtn.addEventListener("click", () => {
  localStorage.removeItem(PROJECT_MEMORY_KEY);
  els.projectMemoryStatus.textContent = projectMemoryStatusText(null);
  feed("<b>Project memory cleared</b> from this browser. The documents on screen stay until you run a new production" + (running ? ", and the running production will save again when its next document finishes." : "."));
});
els.clearProductionHistoryBtn.addEventListener("click", clearProductionHistory);
if (els.selectShownHistoryBulkBtn) els.selectShownHistoryBulkBtn.addEventListener("click", () => {
  const query = els.productionHistorySearch ? els.productionHistorySearch.value : "";
  const mode = els.productionHistoryModeFilter ? els.productionHistoryModeFilter.value : "all";
  const pinnedOnly = els.productionHistoryPinnedOnly ? els.productionHistoryPinnedOnly.checked : false;
  const tag = els.productionHistoryTagFilter ? els.productionHistoryTagFilter.value : "";
  const sort = cleanHistorySort(els.productionHistorySort ? els.productionHistorySort.value : "pinned");
  const statusFilter = els.productionHistoryStatusFilter ? els.productionHistoryStatusFilter.value : "all";
  const priorityFilter = els.productionHistoryPriorityFilter ? els.productionHistoryPriorityFilter.value : "all";
  const dueDateFilter = els.productionHistoryDueDateFilter ? els.productionHistoryDueDateFilter.value : "all";
  const progressFilter = els.productionHistoryProgressFilter ? els.productionHistoryProgressFilter.value : "all";
  const assigneeFilter = els.productionHistoryAssigneeFilter ? els.productionHistoryAssigneeFilter.value : "all";
  const budgetFilter = els.productionHistoryBudgetFilter ? els.productionHistoryBudgetFilter.value : "all";
  const locationFilter = els.productionHistoryLocationFilter ? els.productionHistoryLocationFilter.value : "all";
  const clientFilter = els.productionHistoryClientFilter ? els.productionHistoryClientFilter.value : "all";
  historyBulkSelection = selectShownHistoryBulk(historyBulkSelection, productionHistory,
    filterProductionHistory(productionHistory, query, mode, pinnedOnly, tag, sort, statusFilter, priorityFilter, dueDateFilter, progressFilter, assigneeFilter, undefined, budgetFilter, locationFilter, clientFilter));
  renderProductionHistory();
});
if (els.clearHistoryBulkBtn) els.clearHistoryBulkBtn.addEventListener("click", () => {
  historyBulkSelection = [];
  renderProductionHistory();
});
if (els.exportHistoryBulkBtn) els.exportHistoryBulkBtn.addEventListener("click", exportSelectedHistory);
if (els.deleteHistoryBulkBtn) els.deleteHistoryBulkBtn.addEventListener("click", deleteSelectedHistory);
[els.productionHistorySearch, els.productionHistoryModeFilter, els.productionHistoryPinnedOnly, els.productionHistoryTagFilter, els.productionHistoryStatusFilter, els.productionHistoryPriorityFilter, els.productionHistoryDueDateFilter, els.productionHistoryProgressFilter, els.productionHistoryAssigneeFilter, els.productionHistoryBudgetFilter, els.productionHistoryLocationFilter, els.productionHistoryClientFilter, els.productionHistorySort].forEach(el => {
  if (el) el.addEventListener("input", renderProductionHistory);
  if (el) el.addEventListener("change", renderProductionHistory);
});
if (els.clearProductionHistoryFilterBtn) els.clearProductionHistoryFilterBtn.addEventListener("click", () => {
  if (els.productionHistorySearch) els.productionHistorySearch.value = "";
  if (els.productionHistoryModeFilter) els.productionHistoryModeFilter.value = "all";
  if (els.productionHistoryPinnedOnly) els.productionHistoryPinnedOnly.checked = false;
  if (els.productionHistoryTagFilter) els.productionHistoryTagFilter.value = "";
  if (els.productionHistoryStatusFilter) els.productionHistoryStatusFilter.value = "all";
  if (els.productionHistoryPriorityFilter) els.productionHistoryPriorityFilter.value = "all";
  if (els.productionHistoryDueDateFilter) els.productionHistoryDueDateFilter.value = "all";
  if (els.productionHistoryProgressFilter) els.productionHistoryProgressFilter.value = "all";
  if (els.productionHistoryAssigneeFilter) els.productionHistoryAssigneeFilter.value = "all";
  if (els.productionHistoryBudgetFilter) els.productionHistoryBudgetFilter.value = "all";
  if (els.productionHistoryLocationFilter) els.productionHistoryLocationFilter.value = "all";
  if (els.productionHistoryClientFilter) els.productionHistoryClientFilter.value = "all";
  if (els.productionHistorySort) els.productionHistorySort.value = "pinned";
  renderProductionHistory();
  if (els.productionHistorySearch) els.productionHistorySearch.focus();
});
[els.inputPriceInput, els.outputPriceInput].forEach(el => el.addEventListener("input", () => {
  saveUsagePrices();
  renderCosts();
}));
els.resetUsageBtn.addEventListener("click", () => {
  usage = {};
  renderCosts();
  feed("<b>Usage meter reset</b> — estimated input/output tokens and cost now count from zero for this session. Your saved prices were kept.");
});
els.docWindow.addEventListener("click", (event) => {
  const btn = event.target.closest(".star-btn");
  if (!btn || btn.disabled) return;
  const row = btn.closest(".star-row");
  awardStars(documents[Number(row && row.dataset.docIndex)], btn.dataset.stars);
});
els.clearStarsBtn.addEventListener("click", () => {
  starLedger = [];
  documents.forEach(d => { d.stars = null; });
  saveStars();
  renderStars();
  updateStarRows();
  if (documents.length) saveProjectMemory(currentIdea || els.ideaInput.value);
  syncCurrentHistoryEntry();
  feed("<b>All Judge reward stars cleared</b> from this browser. Documents, project memory and your saved key are untouched.");
});
els.runBtn.addEventListener("click", runProduction);
els.stopBtn.addEventListener("click", () => { running = false; if (abortController) abortController.abort(); });
els.addAgentBtn.addEventListener("click", () => {
  if (guardCrewEdit()) return;
  const name = els.newAgentName.value.trim(), role = els.newAgentRole.value.trim();
  if (!name || !role) { chat("Boss", "Custom agent needs at least a name and a role."); return; }
  const wasEditing = Boolean(editingCustomAgentId);
  const agent = insertCustomAgent({
    id: editingCustomAgentId || undefined,
    name, role,
    systemPrompt: els.newAgentPrompt.value.trim(),
    label: els.newAgentLabel.value.trim(),
    color: els.newAgentColor.value,
    thinking: els.newAgentThinking.value,
    enabled: els.newAgentEnabled.checked
  }, true);
  if (!agent) { chat("Boss", "That custom agent could not be saved — check the name and role."); return; }
  resetCustomAgentForm();
  renderCrew(); renderCosts(); saveSettings();
  if (wasEditing) els.customAgentStatus.textContent = `${agent.name} saved. Run order: ${buildRunOrder(agents).map(a => a.name).join(" → ")}.`;
});
els.cancelEditAgentBtn.addEventListener("click", () => {
  resetCustomAgentForm();
  renderCustomAgentList();
});
els.loadSampleAgentBtn.addEventListener("click", () => {
  if (guardCrewEdit()) return;
  const existing = agents.find(a => a.id === SAMPLE_CUSTOM_AGENT.id);
  if (existing) { startEditCustomAgent(existing.id); return; }
  const agent = insertCustomAgent({ ...SAMPLE_CUSTOM_AGENT }, true);
  renderCrew(); renderCosts(); saveSettings();
  if (agent) feed("<b>Sample agent ready</b> — run a production in Demo mode (no key) to see Sound's sample document, zero network requests. Edit or remove it any time.");
});
els.copyDocsBtn.addEventListener("click", async () => {
  const text = documents.map(d => `## ${d.agent} — ${d.title}${d.stars ? ` — ${starGlyphs(d.stars)} (${d.stars}/5)` : ""}\n\n${d.text}`).join("\n\n");
  if (!text) { chat("Boss", "No documents yet — run a production first."); return; }
  try { await navigator.clipboard.writeText(text); feed("<b>Documents copied</b> to clipboard."); }
  catch(e) { chat("Boss", "Copy blocked by the browser — use Download instead."); }
});
function downloadText(filename, content, type){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
els.downloadDocsBtn.addEventListener("click", () => {
  if (!documents.length && !conversation.length) { chat("Boss", "Nothing to download yet — run a production first."); return; }
  /* Only display facts are passed in — provider label and the model name
     captured at run start, never els.apiKeyInput or the endpoint. Usage
     is the session meter estimate (since the last reset), labelled so. */
  const idea = currentIdea || els.ideaInput.value.trim();
  const saved = productionHistory.find(e => e.id === currentRunId);
  const date = saved ? saved.createdAt : new Date().toISOString();
  const filename = productionPackFilename(saved && saved.customTitle ? saved.customTitle : idea, date);
  const md = buildProductionPack({
    idea, date, exportedAt: new Date().toISOString(),
    mode: currentRunMode, providerLabel: currentRunProviderLabel, model: currentRunModel,
    verdict: parseVerdict(documents), conversation, documents,
    tags: saved ? saved.tags : [],
    customTitle: saved ? saved.customTitle : "",
    privateNote: saved ? saved.privateNote : "",
    productionStatus: saved ? saved.productionStatus : "",
    productionPriority: saved ? saved.productionPriority : "",
    productionDueDate: saved ? saved.productionDueDate : "",
    productionProgress: saved ? saved.productionProgress : "",
    productionAssignee: saved ? saved.productionAssignee : "",
    productionBudget: saved ? saved.productionBudget : "",
    productionLocation: saved ? saved.productionLocation : "",
    productionClient: saved ? saved.productionClient : "",
    usageSummary: buildUsageSummary(usage, agents, getUsagePrices()),
    usageNote: "Session meter total since the last reset, so it can include earlier productions in this session.",
    starLines: formatStarsMarkdown(starLedger)
  });
  downloadText(filename, md, "text/markdown");
  feed(`<b>Production pack downloaded</b> — ${esc(filename)}: film idea, date, ${currentRunMode === "live" ? "provider/model, " : ""}Judge verdict, custom title, private note, status, priority, deadline, progress, assignee, budget, location, client and tags (when set), conversation, every document in order, usage estimate and any Judge reward stars, in one Markdown file. No API key is ever included.`);
});
els.exportSetupBtn.addEventListener("click", () => {
  /* Only shareable settings are passed in — the API key is never read here. */
  const setup = buildStudioSetupExport({
    provider: els.providerSelect.value,
    model: els.modelInput.value,
    endpoint: els.endpointInput.value,
    agents
  });
  if (findSecretFields(setup).length) { chat("Boss", "Export blocked: a secret-looking field slipped in. Nothing was downloaded."); return; }
  downloadText("studio-chat-setup.json", JSON.stringify(setup, null, 2) + "\n", "application/json");
  feed(`<b>Studio setup exported</b> (${setup.customAgents.length} custom agent(s), provider, model, thinking levels). <b>No API key included.</b>`);
});
els.importSetupInput.addEventListener("change", async () => {
  const file = els.importSetupInput.files && els.importSetupInput.files[0];
  els.importSetupInput.value = "";
  if (!file) return;
  if (running) { chat("Boss", "Stop the production before importing a setup."); return; }
  if (file.size > 1024 * 1024) { chat("Boss", "Setup file is too large (max 1 MB). Nothing imported."); return; }
  let result;
  try {
    result = validateStudioSetupImport(JSON.parse(await file.text()));
  } catch(e) {
    chat("Boss", "That file is not valid JSON. Nothing imported.");
    return;
  }
  if (!result.ok) {
    chat("Boss", "Setup not imported: " + result.errors.join(" "));
    els.importSetupStatus.textContent = "Import failed: " + result.errors.join(" ");
    return;
  }
  const s = result.setup;
  agents = agents.filter(a => a.builtin);
  s.customAgents.forEach(a => insertCustomAgent(a, false));
  agents.forEach(a => { if (s.thinking[a.id]) a.thinking = s.thinking[a.id]; });
  els.providerSelect.value = s.provider;
  els.modelInput.value = s.model || PROVIDERS[s.provider].model;
  els.endpointInput.value = s.endpoint;
  els.providerHint.textContent = PROVIDERS[s.provider].hint;
  const custom = s.provider === "custom";
  els.endpointInput.hidden = !custom;
  els.endpointLabel.hidden = !custom;
  /* els.apiKeyInput is deliberately untouched: import never sets or clears a key. */
  resetCustomAgentForm();
  renderCrew(); renderCosts(); saveSettings();
  const notes = [];
  if (result.strippedSecretFields.length)
    notes.push(`Stripped secret-looking field(s), never applied: ${result.strippedSecretFields.join(", ")}.`);
  notes.push(...result.warnings);
  els.importSetupStatus.textContent =
    `Imported ${s.customAgents.length} custom agent(s) for ${PROVIDERS[s.provider].label}. Your saved API key was not changed.` +
    (notes.length ? " " + notes.join(" ") : "");
  feed(`<b>Studio setup imported</b> — ${s.customAgents.length} custom agent(s), ${esc(PROVIDERS[s.provider].label)}. Saved API key untouched.`);
});
/* History backup: a separate deliberate file (history is still never in
   the shareable setup export). Only cleaned history entries are passed
   in — the API key is never read here — and the builder picks known
   fields only, so no secret can reach the file. */
if (els.exportHistoryBackupBtn) els.exportHistoryBackupBtn.addEventListener("click", () => {
  if (!productionHistory.length) { chat("Boss", "No past productions to back up yet — run a production first."); return; }
  const backup = buildProductionHistoryBackup({
    entries: productionHistory, exportedAt: new Date().toISOString() });
  if (findSecretFields(backup).length) { chat("Boss", "Backup blocked: a secret-looking field slipped in. Nothing was downloaded."); return; }
  const filename = productionHistoryBackupFilename(backup.exportedAt);
  downloadText(filename, JSON.stringify(backup, null, 2) + "\n", "application/json");
  feed(`<b>Production history backup downloaded</b> — ${esc(filename)} (${backup.entryCount} past production(s), pins, custom titles, private notes, statuses, priorities and tags included). <b>No API key included.</b> Import it in Production history on another browser to bring these productions there; history itself is unchanged.`);
});
if (els.importHistoryBackupInput) els.importHistoryBackupInput.addEventListener("change", async () => {
  const file = els.importHistoryBackupInput.files && els.importHistoryBackupInput.files[0];
  els.importHistoryBackupInput.value = "";
  if (!file) return;
  if (running) { chat("Boss", "Stop the production before importing a history backup."); return; }
  if (file.size > 5 * 1024 * 1024) { chat("Boss", "History backup file is too large (max 5 MB). Nothing imported."); return; }
  let result;
  try {
    result = validateProductionHistoryBackup(JSON.parse(await file.text()));
  } catch(e) {
    chat("Boss", "That file is not valid JSON. Nothing imported.");
    if (els.importHistoryBackupStatus)
      els.importHistoryBackupStatus.textContent = "Import failed: that file is not valid JSON. History unchanged.";
    return;
  }
  if (!result.ok) {
    chat("Boss", "History backup not imported: " + result.errors.join(" "));
    if (els.importHistoryBackupStatus)
      els.importHistoryBackupStatus.textContent = "Import failed: " + result.errors.join(" ") + " History unchanged.";
    return;
  }
  /* Merge, never replace: existing productions stay (only the max-12
     cap trims, pinned first), duplicates are skipped, newer copies
     update older ones. els.apiKeyInput, settings, project memory and
     the documents on screen are deliberately untouched. */
  const merged = mergeProductionHistoryBackup(productionHistory, result.entries);
  productionHistory = merged.entries;
  saveProductionHistory();
  renderProductionHistory();
  const status = historyBackupImportStatusText(
    { ...merged, total: productionHistory.length }, result.strippedSecretFields)
    + (result.warnings.length ? " " + result.warnings.join(" ") : "");
  if (els.importHistoryBackupStatus) els.importHistoryBackupStatus.textContent = status;
  feed(`<b>Production history backup imported</b> — ${merged.added} new, ${merged.updated} updated, ${merged.duplicates} duplicate(s) skipped${merged.droppedByCap ? `, ${merged.droppedByCap} dropped by the max-${PRODUCTION_HISTORY_CAP} cap` : ""}. ${productionHistory.length} past production(s) now in this browser. Saved API key untouched.`);
});

loadSettings();
loadUsagePrices();
loadStars();
loadProductionHistory();
if (!els.modelInput.value) els.modelInput.value = PROVIDERS[els.providerSelect.value].model;
els.providerHint.textContent = PROVIDERS[els.providerSelect.value].hint;
if (els.providerSelect.value === "custom") { els.endpointInput.hidden = false; els.endpointLabel.hidden = false; }
renderCrew();
renderCosts();
renderStars();
renderStoryboard();
updateModeBadge();
const restoredProject = restoreProjectMemory();
renderProductionHistory(); /* mark the restored production "on screen now" */
if (!restoredProject) chat("Boss", "Welcome to the studio. Give me a film idea: I greenlight it, Vision locks the shot list, Lens specs camera and light, Cut plans the edit, Memory locks continuity, and Judge gates the pack. No API key? Demo mode runs the full crew free. Past productions are kept in Production history on the left — this browser only, no API key stored.");
feed(`<b>Crew ready:</b> ${esc(buildRunOrder(agents).map(a => a.name).join(" → "))}. Add, edit or remove unlimited custom agents from the left panel — enabled ones work after Memory, before Judge; load the sample Sound agent to see a demo document.`);
