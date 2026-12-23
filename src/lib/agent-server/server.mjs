// Your ai18z agent, running on your own server. Node 18 or newer, no packages to install.
//
//   1. Copy .env.example to .env and fill in your model provider.
//   2. node server.mjs
//   3. Open http://localhost:8787 or POST to /chat.
//
// The agent's character lives in agent.json, next to this file. Edit it and restart.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";

const here = (name) => new URL(name, import.meta.url);

// A small .env reader, so this runs without any package. Real environment variables win.
if (existsSync(here("./.env"))) {
  for (const line of readFileSync(here("./.env"), "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || line.trim().startsWith("#")) continue;
    const value = match[2].replace(/^(["'])(.*)\1$/, "$2");
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

const agent = JSON.parse(readFileSync(here("./agent.json"), "utf8"));
const NAME = String(agent.name || "Agent");
const SYSTEM_PROMPT = String(agent.systemPrompt || "");
const GREETING = String(agent.greeting || "");

const PORT = Number(process.env.PORT || 8787);
const MODEL_API_URL = (process.env.MODEL_API_URL || "").replace(/\/+$/, "");
const MODEL_API_KEY = process.env.MODEL_API_KEY || "";
const MODEL_NAME = process.env.MODEL_NAME || "";
const ACCESS_TOKEN = process.env.ACCESS_TOKEN || "";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "";

const MAX_BODY_BYTES = 200_000;
const MAX_MESSAGE = 4000;
const HISTORY = 20;

if (!MODEL_API_URL || !MODEL_NAME) {
  console.error("Set MODEL_API_URL and MODEL_NAME (see .env.example) before starting.");
  process.exit(1);
}

/** The newest messages only, each of limited length, ending with the visitor's own. */
function cleanMessages(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  const messages = [];
  for (const item of value.slice(-HISTORY)) {
    if (!item || typeof item !== "object") return null;
    const { role, text } = item;
    if ((role !== "user" && role !== "assistant") || typeof text !== "string") return null;
    const clean = text.trim();
    if (!clean) continue;
    if (role === "user" && clean.length > MAX_MESSAGE) return null;
    messages.push({ role, content: clean.slice(0, MAX_MESSAGE * 2) });
  }
  const last = messages.at(-1);
  return last && last.role === "user" ? messages : null;
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function send(response, status, text, type = "text/plain; charset=utf-8") {
  response.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  response.end(text);
}

async function chat(request, response) {
  if (ACCESS_TOKEN && request.headers.authorization !== "Bearer " + ACCESS_TOKEN) {
    return send(response, 401, "This agent needs an access token.");
  }
  let messages = null;
  try {
    messages = cleanMessages(JSON.parse(await readBody(request)).messages);
  } catch {
    messages = null;
  }
  if (!messages) {
    return send(
      response,
      400,
      'Send { "messages": [{ "role": "user" | "assistant", "text": "..." }] }, ending with a user message of up to ' +
        MAX_MESSAGE +
        " characters.",
    );
  }

  let upstream;
  try {
    upstream = await fetch(MODEL_API_URL + "/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(MODEL_API_KEY ? { authorization: "Bearer " + MODEL_API_KEY } : {}),
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        stream: true,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      }),
    });
  } catch (error) {
    console.error("Model provider unreachable:", error.message);
    return send(response, 502, "The agent couldn't reach its model. Try again in a moment.");
  }
  if (!upstream.ok || !upstream.body) {
    console.error("Model provider answered", upstream.status, (await upstream.text()).slice(0, 500));
    return send(response, 502, "The agent couldn't answer this time. Try again in a moment.");
  }

  response.writeHead(200, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-accel-buffering": "no",
  });
  // The provider streams "data: {json}" lines; only the new words are passed on.
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for await (const chunk of upstream.body) {
      pending += decoder.decode(chunk, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        const data = line.startsWith("data:") ? line.slice(5).trim() : "";
        if (!data || data === "[DONE]") continue;
        try {
          const piece = JSON.parse(data).choices?.[0]?.delta?.content;
          if (typeof piece === "string" && piece) response.write(piece);
        } catch {
          // A line that isn't JSON carries no words.
        }
      }
    }
  } catch (error) {
    console.error("The answer was cut short:", error.message);
  }
  response.end();
}

const escapeHtml = (value) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const page = () => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(NAME)}</title>
<style>
  body { margin: 0; font: 16px/1.5 system-ui, sans-serif; background: #0e0e10; color: #ededed; }
  main { max-width: 680px; margin: 0 auto; padding: 24px 16px; display: grid; gap: 16px; }
  h1 { font-size: 20px; margin: 0; }
  #log { display: grid; gap: 12px; }
  .msg { padding: 10px 14px; border-radius: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .user { background: #26262b; justify-self: end; }
  .assistant { border: 1px solid #33333a; }
  form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
  input, button { font: inherit; padding: 10px 14px; border-radius: 10px; border: 1px solid #33333a; background: #17171a; color: inherit; }
  button { background: #ededed; color: #0e0e10; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; }
</style>
</head>
<body>
<main>
  <h1>${escapeHtml(NAME)}</h1>
  <div id="log" aria-live="polite">${GREETING ? '<div class="msg assistant">' + escapeHtml(GREETING) + "</div>" : ""}</div>
  <form id="form">
    <input id="text" aria-label="Message" placeholder="Write a message" maxlength="${MAX_MESSAGE}" autocomplete="off" required>
    <button id="send">Send</button>
  </form>
</main>
<script>
  const log = document.getElementById("log");
  const form = document.getElementById("form");
  const input = document.getElementById("text");
  const button = document.getElementById("send");
  const token = new URLSearchParams(location.search).get("token");
  const messages = [];
  const bubble = (role, text) => {
    const el = document.createElement("div");
    el.className = "msg " + role;
    el.textContent = text;
    log.appendChild(el);
    return el;
  };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    button.disabled = true;
    messages.push({ role: "user", text });
    bubble("user", text);
    const el = bubble("assistant", "…");
    let answer = "";
    try {
      const response = await fetch("/chat", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
        body: JSON.stringify({ messages }),
      });
      if (!response.ok) throw new Error(await response.text());
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        el.textContent = answer;
      }
      if (!answer) throw new Error("No answer came back. Try again.");
      messages.push({ role: "assistant", text: answer });
    } catch (error) {
      messages.pop();
      el.textContent = error.message || "Something went wrong. Try again.";
    }
    button.disabled = false;
    input.focus();
  });
</script>
</body>
</html>`;

createServer((request, response) => {
  const path = (request.url || "/").split("?")[0];
  if (ALLOWED_ORIGIN) {
    response.setHeader("access-control-allow-origin", ALLOWED_ORIGIN);
    response.setHeader("access-control-allow-headers", "content-type, authorization");
    response.setHeader("access-control-allow-methods", "POST, OPTIONS");
    response.setHeader("vary", "origin");
  }
  if (request.method === "OPTIONS") return send(response, 204, "");
  if (request.method === "GET" && path === "/") return send(response, 200, page(), "text/html; charset=utf-8");
  if (request.method === "GET" && path === "/health") {
    return send(response, 200, JSON.stringify({ ok: true, agent: NAME }), "application/json");
  }
  if (request.method === "POST" && path === "/chat") {
    return void chat(request, response).catch((error) => {
      console.error(error);
      if (!response.headersSent) send(response, 500, "Something went wrong. Try again.");
      else response.end();
    });
  }
  send(response, 404, "Not found.");
}).listen(PORT, () => {
  console.log(NAME + " is listening on http://localhost:" + PORT + " (model: " + MODEL_NAME + ")");
});
