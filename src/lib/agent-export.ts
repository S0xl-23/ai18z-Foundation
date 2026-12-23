import serverSource from "./agent-server/server.mjs?raw";
import { buildExportInstructions, type AgentPersona } from "./chat-shared";

// What an owner downloads to run an agent on their own server. The download holds the agent's
// character and a small server program; the language model is the owner's own provider.
export const EXPORT_PORT = 8787;
export const EXPORT_RUN_COMMAND = "node server.mjs";

export type ExportFile = { path: string; text: string };

/** A folder name made from the agent's name, safe on every system. */
export function exportFolderName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${slug || "agent"}-ai18z-agent`;
}

/** The agent's character as a file: its settings, and the instructions built from them. */
export function agentManifest(agent: AgentPersona & { greeting?: string }) {
  return {
    format: "ai18z-agent",
    version: 1,
    name: agent.name.trim(),
    tone: agent.tone,
    responseLength: agent.responseLength,
    instructions: agent.instructions.trim(),
    knowledge: agent.knowledge?.trim() ?? "",
    greeting: agent.greeting?.trim() ?? "",
    systemPrompt: buildExportInstructions(agent),
  };
}

export const EXPORT_ENV_EXAMPLE = `# Your agent thinks with a language model you choose. Any service that speaks the
# OpenAI chat format works, including a model running on your own machine.

# A hosted provider:
MODEL_API_URL=https://api.openai.com/v1
MODEL_API_KEY=your-key-here
MODEL_NAME=the-model-you-want

# Or a local model with Ollama (no key needed):
# MODEL_API_URL=http://localhost:11434/v1
# MODEL_NAME=llama3.2

PORT=${EXPORT_PORT}

# Optional: require "Authorization: Bearer <token>" on /chat.
# ACCESS_TOKEN=
# Optional: let pages on this site call /chat from the browser.
# ALLOWED_ORIGIN=https://your-site.example
`;

export const EXPORT_DOCKERFILE = `FROM node:22-alpine
WORKDIR /app
COPY agent.json server.mjs ./
ENV PORT=${EXPORT_PORT}
EXPOSE ${EXPORT_PORT}
USER node
CMD ["node", "server.mjs"]
`;

export const EXPORT_CURL = `curl -N http://localhost:${EXPORT_PORT}/chat \\
  -H "content-type: application/json" \\
  -d '{"messages":[{"role":"user","text":"What can you help me with?"}]}'`;

export const EXPORT_SETUP = `cd your-agent-folder
cp .env.example .env      # then fill in your model provider
${EXPORT_RUN_COMMAND}`;

export const EXPORT_DOCKER = `docker build -t my-agent .
docker run -p ${EXPORT_PORT}:${EXPORT_PORT} --env-file .env my-agent`;

const readme = (name: string) => `# ${name}

An agent built on ai18z, packaged to run on your own server.

## What is in this folder

- \`agent.json\`: the agent's character. Its name, tone, response length and instructions,
  plus the full instructions the model receives (\`systemPrompt\`). Edit it and restart.
- \`server.mjs\`: a small server with a chat page and a \`/chat\` API. Node 18 or newer,
  no packages to install.
- \`.env.example\`: the settings to fill in.
- \`Dockerfile\`: for running it in a container.

The language model is not in this folder. The agent thinks with a model you choose: any
provider that speaks the OpenAI chat format, or a local model such as one served by Ollama.

## Run it

\`\`\`
cp .env.example .env      # then fill in your model provider
${EXPORT_RUN_COMMAND}
\`\`\`

Open http://localhost:${EXPORT_PORT} to chat with it.

## Use the API

\`\`\`
${EXPORT_CURL}
\`\`\`

- \`POST /chat\` takes \`{ "messages": [{ "role": "user" | "assistant", "text": "..." }] }\`,
  oldest first, ending with the visitor's message. The answer streams back as plain text.
  This is the same request ai18z's hosted agent API takes, without the \`shareId\`.
- \`GET /health\` answers \`{ "ok": true, "agent": "${name.replace(/"/g, "'")}" }\`.
- Nothing is stored. Your own code keeps the conversation and sends it along each time.

## With Docker

\`\`\`
${EXPORT_DOCKER}
\`\`\`

## Before you put it on the internet

- Set \`ACCESS_TOKEN\` so only your own code can call \`/chat\`; every message costs you
  model usage.
- Run it behind HTTPS (a reverse proxy or your host's built-in one).
- This copy is separate from the agent on ai18z: changes there don't reach it. Download
  again after editing, or edit \`agent.json\` here.
`;

/** Every file in the download, in the order they are listed to the owner. */
export function agentExportFiles(agent: AgentPersona & { greeting?: string }): ExportFile[] {
  const name = agent.name.trim() || "Agent";
  return [
    { path: "agent.json", text: `${JSON.stringify(agentManifest(agent), null, 2)}\n` },
    { path: "server.mjs", text: serverSource },
    { path: ".env.example", text: EXPORT_ENV_EXAMPLE },
    { path: "Dockerfile", text: EXPORT_DOCKERFILE },
    { path: "README.md", text: readme(name) },
  ];
}
