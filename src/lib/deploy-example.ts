import { SHARED_HISTORY } from "./shared-agent-shared";

// The request shown on the deploy guide. Kept here so a test can check that the guide's
// example is one the public agent endpoint really accepts.
export const DEPLOY_ORIGIN = "https://ai18z.com";
export const DEPLOY_ENDPOINT = `${DEPLOY_ORIGIN}/api/public/agent`;
export const DEPLOY_CODE_PLACEHOLDER = "YOUR_AGENT_CODE";

export const DEPLOY_FIRST_MESSAGES = [{ role: "user", text: "What can you help me with?" }];

export const DEPLOY_FOLLOW_UP_MESSAGES = [
  { role: "user", text: "What can you help me with?" },
  { role: "assistant", text: "I can review your writing and suggest clearer wording." },
  { role: "user", text: "Great. Tighten this sentence: we are able to ship on Friday." },
];

const body = (messages: unknown) =>
  JSON.stringify({ shareId: DEPLOY_CODE_PLACEHOLDER, messages }, null, 2);

export const DEPLOY_CURL = `curl -N ${DEPLOY_ENDPOINT} \\
  -H "content-type: application/json" \\
  -d '${JSON.stringify({ shareId: DEPLOY_CODE_PLACEHOLDER, messages: DEPLOY_FIRST_MESSAGES })}'`;

export const DEPLOY_FOLLOW_UP_BODY = body(DEPLOY_FOLLOW_UP_MESSAGES);

export const DEPLOY_NODE = `// server.js — Node 18 or newer, no packages needed
const AGENT_CODE = process.env.AI18Z_AGENT_CODE; // keep it on the server

export async function askAgent(messages) {
  const response = await fetch("${DEPLOY_ENDPOINT}", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ shareId: AGENT_CODE, messages }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(text); // the body says what went wrong
  return text;
}

// messages: [{ role: "user" | "assistant", text: "..." }], ending with the visitor's message.
// Only the last ${SHARED_HISTORY} are used.`;

export const DEPLOY_STREAM = `const response = await fetch("${DEPLOY_ENDPOINT}", { /* same as above */ });
const reader = response.body.getReader();
const decoder = new TextDecoder();
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  process.stdout.write(decoder.decode(value, { stream: true })); // or forward it to your visitor
}`;
