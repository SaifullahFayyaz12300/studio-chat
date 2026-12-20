"use strict";
/* Studio Chat Phase 1 — bring your own API key, watch the crew work live.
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
  { id: "judge",  name: "Judge",  job: "QC — pass/fail gate, no rubber stamps", avatar: "⚖️", thinking: "high", builtin: true,
    rules: "You are Judge, Continuity + QC. You gate the result and never approve your own fixes. Check documents line by line against the plan: budget respected, every shot has a job, no shot over 5 seconds, hook present, continuity risks named, no vague shots. Nobody can overrule your FAIL — only fix the defect.",
    task: "Write the QC GATE document: checklist with PASS/FAIL per item and the specific defect for every FAIL, then a final verdict line exactly 'VERDICT: PASS' or 'VERDICT: FAIL' with the top fixes required. Be strict and specific." }
];

const $ = (id) => document.getElementById(id);
const els = {};
["chatLog","ideaInput","runBtn","stopBtn","providerSelect","apiKeyInput","modelInput","endpointInput","endpointLabel","providerHint","clearKeyBtn","modeBadge","crew","costLines","costTotal","tokenTotal","activityFeed","docWindow","copyDocsBtn","downloadDocsBtn","newAgentName","newAgentJob","newAgentRules","newAgentThinking","addAgentBtn"]
  .forEach(id => els[id] = $(id));

let running = false, abortController = null;
let documents = []; // {agent, title, text}
let costs = {};     // agentId -> {tokens, cost}

function esc(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }
function estimateTokens(text){ return Math.max(1, Math.ceil(String(text).length / 4)); }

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
function chat(who, text, isUser){
  const div = document.createElement("div");
  div.className = "msg" + (isUser ? " user" : "");
  div.innerHTML = `<span class="who">${esc(who)}</span>${esc(text)}`;
  els.chatLog.appendChild(div);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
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
  wrap.innerHTML = `<h4>${esc(agent.avatar || "🤖")} ${esc(agent.name)} — ${esc(title)}</h4><pre class="cursor"></pre>`;
  els.docWindow.appendChild(wrap);
  const pre = wrap.querySelector("pre");
  const doc = { agent: agent.name, title, text: "" };
  documents.push(doc);
  return {
    append(chunk){
      doc.text += chunk;
      pre.textContent = doc.text;
      els.docWindow.scrollTop = els.docWindow.scrollHeight;
    },
    close(){ pre.classList.remove("cursor"); }
  };
}
function addCost(agent, tokens){
  const p = PROVIDERS[els.providerSelect.value];
  const c = costs[agent.id] || (costs[agent.id] = { tokens: 0, cost: 0 });
  c.tokens += tokens;
  c.cost += (tokens / 1e6) * p.ratePer1M;
  renderCosts();
}
function renderCosts(){
  els.costLines.innerHTML = agents.map(a => {
    const c = costs[a.id] || { tokens: 0, cost: 0 };
    return `<div class="cost-line"><span>${esc(a.avatar || "🤖")} ${esc(a.name)} · ${THINKING[a.thinking].label}</span><span>${c.tokens.toLocaleString()} tok · $${c.cost.toFixed(4)}</span></div>`;
  }).join("");
  const total = Object.values(costs).reduce((s,c) => s + c.cost, 0);
  const tokens = Object.values(costs).reduce((s,c) => s + c.tokens, 0);
  els.costTotal.textContent = "$" + total.toFixed(4) + (isDemo() ? " (demo — free)" : "");
  els.tokenTotal.textContent = tokens.toLocaleString() + " tokens (est.)";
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
    "TOTAL: 9 shots, 39 seconds. Locked. Judge, gate it."
  ].join("\n");
  if (agent.id === "judge") return [
    "QC GATE (Demo)",
    "[PASS] Budget respected: 9 shots inside Boss's plan, attempts target stated.",
    "[PASS] Hook in first 3 seconds (Shot 1).",
    "[PASS] No shot longer than 5 seconds.",
    "[PASS] Every shot has a job and a beat; motion state carries Shot 2 → 3.",
    "[PASS] Continuity risks named: light direction locked Shots 2/6, no generated text.",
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
    addCost(agent, estimateTokens(line));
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
      if (chunk) { full += chunk; doc.append(chunk); addCost(agent, estimateTokens(chunk)); }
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
        full += j.delta.text; doc.append(j.delta.text); addCost(agent, estimateTokens(j.delta.text));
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
      if (chunk) { full += chunk; doc.append(chunk); addCost(agent, estimateTokens(chunk)); }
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
  addCost(agent, estimateTokens(systemPrompt(agent) + userPrompt(agent, idea, prior)));
  const kind = PROVIDERS[els.providerSelect.value].kind;
  if (kind === "anthropic") return streamAnthropic(agent, idea, prior, doc);
  if (kind === "gemini") return streamGemini(agent, idea, prior, doc);
  return streamOpenAICompatible(agent, idea, prior, doc);
}

/* ---------- production flow: Boss -> Vision -> customs -> Judge ---------- */
function sequence(){
  const boss = agents.find(a => a.id === "boss");
  const vision = agents.find(a => a.id === "vision");
  const judge = agents.find(a => a.id === "judge");
  const customs = agents.filter(a => !a.builtin);
  return [boss, vision, ...customs, judge].filter(Boolean);
}
async function runProduction(){
  const idea = els.ideaInput.value.trim();
  if (!idea) { chat("Boss", "Give me a film idea first — one or two lines is enough."); els.ideaInput.focus(); return; }
  if (running) return;
  running = true;
  abortController = new AbortController();
  els.runBtn.disabled = true; els.stopBtn.disabled = false;
  documents = []; costs = {}; els.docWindow.innerHTML = ""; els.activityFeed.innerHTML = "";
  agents.forEach(a => { setAgentState(a, "", "Waiting"); const s = $("stamp-" + a.id); if (s) s.className = "stamp"; });
  renderCosts();
  chat("You", idea, true);
  feed(isDemo()
    ? "<b>Demo mode</b> — simulated crew, zero network requests, free."
    : `<b>Live</b> — ${esc(PROVIDERS[els.providerSelect.value].label)}, model <b>${esc(els.modelInput.value.trim())}</b>. Key sent only to that provider.`);
  const order = sequence();
  feed(`Crew order: <b>${order.map(a => esc(a.name)).join(" → ")}</b>. Estimated cost shown live; thinking levels set per agent.`);
  try {
    for (let i = 0; i < order.length; i++){
      const agent = order[i];
      const prior = documents.slice();
      setAgentState(agent, "thinking", "Thinking");
      feed(`<b>${esc(agent.name)}</b> is thinking (${THINKING[agent.thinking].label})…`);
      await sleep(isDemo() ? 700 : 250);
      setAgentState(agent, "working", "Writing document");
      feed(`<b>${esc(agent.name)}</b> is writing — watch the document window.`);
      const title = agent.id === "boss" ? "Production Plan" : agent.id === "vision" ? "Shot List" : agent.id === "judge" ? "QC Gate" : agent.job;
      const doc = openDocument(agent, title);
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
        chat("Judge", pass ? "Gate passed. Read the QC document for any required fixes before generating." : "Gate failed. Fix the named defects and run again — nobody generates past a FAIL.");
      }
      await sleep(450);
    }
    chat("Boss", "Production pack complete. Copy or download the documents below the studio window. Next phase adds the full crew, memory, rewards, preview, export pack, share studio, voice mode and MCP.");
  } catch(err){
    const msg = err.name === "AbortError" ? "Stopped by you." : err.message;
    feed(`<b>Stopped:</b> ${esc(msg)}`);
    chat("Boss", "Production stopped: " + msg);
    agents.forEach(a => { const c = $("agent-" + a.id); if (c && c.classList.contains("working")) setAgentState(a, "failed", "Stopped"); });
  } finally {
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
    task: `Write your document for this film as ${data.name} (${data.job}). Use the prior documents, stay inside Boss's budget and Vision's locked shot list, name risks, and make it ready for Judge to gate.`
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
  const text = documents.map(d => `## ${d.agent} — ${d.title}\n\n${d.text}`).join("\n\n");
  if (!text) { chat("Boss", "No documents yet — run a production first."); return; }
  try { await navigator.clipboard.writeText(text); feed("<b>Documents copied</b> to clipboard."); }
  catch(e) { chat("Boss", "Copy blocked by the browser — use Download instead."); }
});
els.downloadDocsBtn.addEventListener("click", () => {
  if (!documents.length) { chat("Boss", "No documents yet — run a production first."); return; }
  const md = "# Studio Chat — Production Pack\n\n" + documents.map(d => `## ${d.agent} — ${d.title}\n\n${d.text}`).join("\n\n") + "\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  a.download = "studio-chat-production-pack.md";
  a.click();
  URL.revokeObjectURL(a.href);
});

loadSettings();
if (!els.modelInput.value) els.modelInput.value = PROVIDERS[els.providerSelect.value].model;
els.providerHint.textContent = PROVIDERS[els.providerSelect.value].hint;
if (els.providerSelect.value === "custom") { els.endpointInput.hidden = false; els.endpointLabel.hidden = false; }
renderCrew();
renderCosts();
updateModeBadge();
chat("Boss", "Welcome to the studio. Give me a film idea and I will greenlight it, Vision will lock the shot list, and Judge will gate it. No API key? Demo mode runs the full crew free.");
feed("<b>Crew ready:</b> Boss → Vision → Judge. Add unlimited custom agents from the left panel.");
