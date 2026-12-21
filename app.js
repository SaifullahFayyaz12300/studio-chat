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
["chatLog","ideaInput","runBtn","stopBtn","providerSelect","apiKeyInput","modelInput","endpointInput","endpointLabel","providerHint","clearKeyBtn","modeBadge","crew","costLines","costTotal","tokenTotal","inputPriceInput","outputPriceInput","usagePriceNote","resetUsageBtn","activityFeed","docWindow","copyDocsBtn","downloadDocsBtn","newAgentName","newAgentJob","newAgentRules","newAgentThinking","addAgentBtn","exportSetupBtn","importSetupInput","importSetupStatus","projectMemoryStatus","clearProjectMemoryBtn","starLines","starTotal","clearStarsBtn"]
  .forEach(id => els[id] = $(id));

let running = false, abortController = null;
let documents = []; // {agent, title, text}
let conversation = []; // {who, text} — for the Markdown pack export
let usage = {};     // agentId -> {inputChars, outputChars} this session, since last reset
let starLedger = []; // cleaned star entries, browser-local (see STARS_KEY below)
let currentRunId = ""; // identifies this production so re-rating replaces, never double-counts
let currentIdea = "";
let starsUnlocked = false; // true once Judge's document has landed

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
function cleanCustomAgent(raw, index, usedIds){
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const name = cleanString(raw.name, 80), job = cleanString(raw.job, 200);
  if (!name || !job) return null;
  let id = cleanString(raw.id, 80).toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/^-+|-+$/g, "");
  if (!id || usedIds.has(id)) id = `custom-import-${index + 1}`;
  while (usedIds.has(id)) id += "-x";
  usedIds.add(id);
  return {
    id, name, job,
    rules: cleanString(raw.rules, 4000),
    avatar: cleanString(raw.avatar, 16) || "🤖",
    thinking: THINKING[raw.thinking] ? raw.thinking : "medium"
  };
}
function buildStudioSetupExport(input){
  const src = input && typeof input === "object" ? input : {};
  const allAgents = Array.isArray(src.agents) ? src.agents : [];
  const usedIds = new Set();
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
    const usedIds = new Set();
    data.customAgents.slice(0, 100).forEach((raw, i) => {
      const cleaned = cleanCustomAgent(raw, i, usedIds);
      if (cleaned) customAgents.push(cleaned);
      else errors.push(`Custom agent ${i + 1} needs at least a name and a job.`);
    });
  }
  const setup = {
    provider: PROVIDERS[rawSettings.provider] ? rawSettings.provider : "openai",
    model: cleanString(rawSettings.model, 200),
    endpoint, thinking, customAgents
  };
  return { ok: errors.length === 0, errors, warnings, strippedSecretFields, setup };
}
function buildMarkdownPack(input){
  const src = input && typeof input === "object" ? input : {};
  const conversation = Array.isArray(src.conversation) ? src.conversation : [];
  const docs = Array.isArray(src.documents) ? src.documents : [];
  const lines = ["# Studio Chat — Conversation + Production Pack", ""];
  if (src.exportedAt) lines.push(`Exported: ${cleanString(src.exportedAt, 40)}`, "");
  lines.push("## Conversation", "");
  if (conversation.length) conversation.forEach(m =>
    lines.push(`**${cleanString(m && m.who, 80) || "Studio"}:** ${String((m && m.text) || "")}`, ""));
  else lines.push("_No conversation yet._", "");
  lines.push("## Documents", "");
  if (docs.length) docs.forEach(d => {
    const stars = d && Number.isInteger(Number(d.stars)) && Number(d.stars) >= 1 && Number(d.stars) <= 5
      ? ` — ${"★".repeat(Number(d.stars))}${"☆".repeat(5 - Number(d.stars))} (${Number(d.stars)}/5)` : "";
    lines.push(`### ${String((d && d.agent) || "Agent")} — ${String((d && d.title) || "Document")}${stars}`, "", String((d && d.text) || "").trim(), "");
  });
  else lines.push("_No documents yet — run a production first._", "");
  /* Stars are project memory, so their summary may travel in this pack.
     Only pre-formatted summary lines are picked — never settings or keys. */
  const starLines = (Array.isArray(src.starLines) ? src.starLines : [])
    .map(l => cleanString(l, 500)).filter(Boolean);
  if (starLines.length) lines.push(...starLines);
  return lines.join("\n");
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
  if (!cleaned.idea && !cleaned.conversation.length && !cleaned.documents.length) return null;
  return cleaned;
}
/* EXPORT-IMPORT PURE END */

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
    customAgents: agents.filter(a => !a.builtin).map(({id,name,job,rules,thinking,avatar}) => ({id,name,job,rules,thinking,avatar})),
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
function renderCrew(){
  els.crew.innerHTML = agents.map(a => `
    <div class="agent" id="agent-${esc(a.id)}">
      <div class="stamp" id="stamp-${esc(a.id)}"></div>
      <span class="avatar">${esc(a.avatar || "🤖")}</span>
      <div class="name">${esc(a.name)}</div>
      <div class="job">${esc(a.job)}</div>
      <div class="typing-bar"><i></i></div>
      <div class="state" id="state-${esc(a.id)}">Waiting</div>
      <div class="agent-stars" id="stars-${esc(a.id)}">${esc(agentStarsText(a.id))}</div>
      <label style="margin:0;font-size:12px">Thinking
        <select data-agent="${esc(a.id)}" class="thinkingSelect">
          ${Object.entries(THINKING).map(([v,t]) => `<option value="${v}" ${a.thinking===v?"selected":""}>${t.label}</option>`).join("")}
        </select>
      </label>
      ${a.builtin ? "" : `<div><button data-remove="${esc(a.id)}" style="margin-top:8px;padding:4px 10px;font-size:12px">Remove</button></div>`}
    </div>`).join("");
  document.querySelectorAll(".thinkingSelect").forEach(sel => sel.addEventListener("change", () => {
    const a = agents.find(x => x.id === sel.dataset.agent);
    if (a) { a.thinking = sel.value; saveSettings(); feed(`<b>${esc(a.name)}</b> thinking level set to <b>${THINKING[a.thinking].label}</b>.`); }
  }));
  document.querySelectorAll("[data-remove]").forEach(btn => btn.addEventListener("click", () => {
    agents = agents.filter(a => a.id !== btn.dataset.remove);
    renderCrew(); saveSettings();
  }));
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
  wrap.innerHTML = `<h4>${esc(agent.avatar || "🤖")} ${esc(agent.name)} — ${esc(title)}</h4><pre class="cursor"></pre><div class="star-row" data-doc-index="${documents.length}"></div>`;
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
    return `<div class="cost-line"><span>${esc(a.avatar || "🤖")} ${esc(a.name)} · ${THINKING[a.thinking].label}</span><span>~${t.input.toLocaleString()} in · ~${t.output.toLocaleString()} out tok · $${cost.toFixed(4)}</span></div>`;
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
  const t = aggregateStars(starLedger)[doc.agentId];
  feed(`<b>${esc(doc.agent)}</b> awarded <b>${stars}★</b> for ${esc(doc.title)} — now ${t ? `${formatStarAverage(t.average)}/5 average, ${t.total}★ total` : ""}. Stars stay in this browser.`);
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
    "[FAIL] Shot 4 prop handling is a known corruption risk — add a planned spare or pre-place the prop.",
    "VERDICT: PASS with one required fix — Shot 4 spare planned before generation. Nobody generates until that line is added."
  ].join("\n");
  return [
    `${agent.name.toUpperCase()} DOCUMENT (Demo)`,
    `Job: ${agent.job}`,
    `Rules applied: ${agent.rules || "Follow the plan, produce a document, hand it to Judge."}`,
    `For this film (${short}), my section is complete, specific, and ready for Judge to gate.`,
    "Known risks named, nothing vague, no unchecked claims."
  ].join("\n");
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
  return `${agent.rules}\n\nThinking level: ${THINKING[agent.thinking].label}. ${THINKING[agent.thinking].instruction}\n\nStudio rules: documents, not theatre. Produce ONE clear document. Be specific with numbers. English only. Universal — works for any film, genre, model, user.`;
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
  return `Last project saved ${when} · ${memory.documents.length} document(s) · ${memory.conversation.length} chat message(s)${verdict}. Restored automatically on load.`;
}
function saveProjectMemory(idea){
  try {
    const memory = buildProjectMemory({ idea: idea || els.ideaInput.value, runId: currentRunId, conversation, documents });
    if (!memory.idea && !memory.documents.length) return;
    localStorage.setItem(PROJECT_MEMORY_KEY, JSON.stringify(memory));
    els.projectMemoryStatus.textContent = projectMemoryStatusText(memory);
  } catch(e) {
    els.projectMemoryStatus.textContent = "Project memory could not be saved in this browser (storage full or blocked). Your documents above are unaffected — download the pack to keep them.";
  }
}
function restoreProjectMemory(){
  let memory = null;
  try { memory = validateProjectMemory(JSON.parse(localStorage.getItem(PROJECT_MEMORY_KEY) || "null")); }
  catch(e) { memory = null; }
  if (!memory) {
    els.projectMemoryStatus.textContent = projectMemoryStatusText(null);
    return false;
  }
  els.ideaInput.value = memory.idea;
  conversation = memory.conversation.slice();
  els.chatLog.innerHTML = "";
  conversation.forEach(m => renderChatMessage(m.who, m.text, m.who === "You"));
  documents = memory.documents.slice();
  currentIdea = memory.idea;
  currentRunId = memory.runId || ("restored-" + memory.savedAt);
  starsUnlocked = documents.some(d => d.agentId === "judge" || d.agent === "Judge");
  els.docWindow.innerHTML = "";
  documents.forEach((d, i) => {
    const agent = agents.find(a => a.id === d.agentId) || agents.find(a => a.name === d.agent);
    const wrap = document.createElement("div");
    wrap.className = "doc";
    wrap.innerHTML = `<h4>${esc((agent && agent.avatar) || "🤖")} ${esc(d.agent)} — ${esc(d.title)}</h4><pre></pre><div class="star-row" data-doc-index="${i}"></div>`;
    wrap.querySelector("pre").textContent = d.text;
    els.docWindow.appendChild(wrap);
    renderStarRow(wrap.querySelector(".star-row"), d);
  });
  els.projectMemoryStatus.textContent = projectMemoryStatusText(memory);
  feed(`<b>Project memory restored</b> — last project from ${esc(new Date(memory.savedAt).toLocaleString())}, ${memory.documents.length} document(s)${memory.verdict ? `, Judge verdict <b>${esc(memory.verdict)}</b>` : ""}. Saved only in this browser; no API key is stored in project memory.`);
  return true;
}

/* ---------- production flow: Boss -> Vision -> Lens -> Cut -> Memory -> customs -> Judge ---------- */
function sequence(){
  const byId = (id) => agents.find(a => a.id === id);
  const customs = agents.filter(a => !a.builtin);
  return [byId("boss"), byId("vision"), byId("lens"), byId("cut"), byId("memory"), ...customs, byId("judge")].filter(Boolean);
}
async function runProduction(){
  const idea = els.ideaInput.value.trim();
  if (!idea) { chat("Boss", "Give me a film idea first — one or two lines is enough."); els.ideaInput.focus(); return; }
  if (running) return;
  running = true;
  abortController = new AbortController();
  els.runBtn.disabled = true; els.stopBtn.disabled = false;
  currentIdea = idea;
  currentRunId = "run-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
  starsUnlocked = false;
  documents = []; els.docWindow.innerHTML = ""; els.activityFeed.innerHTML = "";
  agents.forEach(a => { setAgentState(a, "", "Waiting"); const s = $("stamp-" + a.id); if (s) s.className = "stamp"; });
  renderCosts();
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
      await sleep(450);
    }
    chat("Boss", "Production pack complete — plan, shot list, camera spec, edit plan, continuity locks and QC gate. Copy the documents, download the conversation + documents pack below the studio window, or export your studio setup (no API key) from the left panel. This project is saved in project memory in this browser only (no API key), so it is restored next visit. Award Judge reward stars under each document — they stay in this browser and ride along in the Markdown pack, never in the setup export. Still to come: live preview, voice mode and MCP.");
  } catch(err){
    const msg = err.name === "AbortError" ? "Stopped by you." : err.message;
    feed(`<b>Stopped:</b> ${esc(msg)}`);
    chat("Boss", "Production stopped: " + msg);
    agents.forEach(a => { const c = $("agent-" + a.id); if (c && c.classList.contains("working")) setAgentState(a, "failed", "Stopped"); });
  } finally {
    if (documents.length) saveProjectMemory(idea);
    running = false;
    els.runBtn.disabled = false; els.stopBtn.disabled = true;
    renderCosts();
  }
}

/* ---------- add agent: infinite crew ---------- */
function insertCustomAgent(data, announce){
  const agent = {
    id: data.id || ("custom-" + Date.now() + "-" + Math.floor(Math.random() * 1e6)),
    name: data.name, job: data.job, avatar: data.avatar || "🤖",
    thinking: THINKING[data.thinking] ? data.thinking : "medium",
    builtin: false,
    rules: data.rules || `You are ${data.name}. Job: ${data.job}. Produce one clear document the next role can gate.`,
    task: `Write your document for this film as ${data.name} (${data.job}). Use the prior documents, stay inside Boss's budget, Vision's locked shot list, Lens's camera spec, Cut's edit plan and Memory's continuity locks, name risks, and make it ready for Judge to gate.`
  };
  const judgeIdx = agents.findIndex(a => a.id === "judge");
  agents.splice(judgeIdx < 0 ? agents.length : judgeIdx, 0, agent);
  if (announce) feed(`<b>${esc(agent.name)}</b> joined the crew (${esc(agent.job)}). Crew size: <b>${agents.length}</b> — no limit.`);
  return agent;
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
  feed("<b>All Judge reward stars cleared</b> from this browser. Documents, project memory and your saved key are untouched.");
});
els.runBtn.addEventListener("click", runProduction);
els.stopBtn.addEventListener("click", () => { running = false; if (abortController) abortController.abort(); });
els.addAgentBtn.addEventListener("click", () => {
  const name = els.newAgentName.value.trim(), job = els.newAgentJob.value.trim();
  if (!name || !job) { chat("Boss", "New agent needs at least a name and a job."); return; }
  insertCustomAgent({ name, job, rules: els.newAgentRules.value.trim(), thinking: els.newAgentThinking.value }, true);
  els.newAgentName.value = ""; els.newAgentJob.value = ""; els.newAgentRules.value = "";
  renderCrew(); renderCosts(); saveSettings();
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
  const md = buildMarkdownPack({ conversation, documents, starLines: formatStarsMarkdown(starLedger), exportedAt: new Date().toISOString() });
  downloadText("studio-chat-conversation-and-documents.md", md, "text/markdown");
  feed("<b>Conversation + documents pack downloaded</b> (.md), including any Judge reward stars. No API key is ever included.");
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

loadSettings();
loadUsagePrices();
loadStars();
if (!els.modelInput.value) els.modelInput.value = PROVIDERS[els.providerSelect.value].model;
els.providerHint.textContent = PROVIDERS[els.providerSelect.value].hint;
if (els.providerSelect.value === "custom") { els.endpointInput.hidden = false; els.endpointLabel.hidden = false; }
renderCrew();
renderCosts();
renderStars();
updateModeBadge();
const restoredProject = restoreProjectMemory();
if (!restoredProject) chat("Boss", "Welcome to the studio. Give me a film idea: I greenlight it, Vision locks the shot list, Lens specs camera and light, Cut plans the edit, Memory locks continuity, and Judge gates the pack. No API key? Demo mode runs the full crew free.");
feed("<b>Crew ready:</b> Boss → Vision → Lens → Cut → Memory → Judge. Add unlimited custom agents from the left panel — they work after Memory, before Judge.");
