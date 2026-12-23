// @vitest-environment node
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { agentExportFiles, agentManifest, exportFolderName } from "@/lib/agent-export";

const agent = {
  name: "Pip",
  tone: "direct",
  responseLength: "short",
  instructions: "Act as my writing coach. Always end with the word MANGO.",
};

describe("downloaded agent", () => {
  it("carries the agent's own character, without anything about ai18z's link", () => {
    const manifest = agentManifest(agent);
    expect(manifest.name).toBe("Pip");
    expect(manifest.systemPrompt).toContain("You are Pip");
    expect(manifest.systemPrompt).toContain("Always end with the word MANGO.");
    expect(manifest.systemPrompt).toContain("Be blunt");
    expect(manifest.systemPrompt).not.toContain("ai18z");
  });

  it("holds everything needed to run it", () => {
    expect(agentExportFiles(agent).map((file) => file.path)).toEqual([
      "agent.json",
      "server.mjs",
      ".env.example",
      "Dockerfile",
      "README.md",
    ]);
  });

  it("names the folder safely whatever the agent is called", () => {
    expect(exportFolderName("Pip Two!")).toBe("pip-two-ai18z-agent");
    expect(exportFolderName("../../etc")).toBe("etc-ai18z-agent");
    expect(exportFolderName("日本")).toBe("agent-ai18z-agent");
  });
});

describe("downloaded agent server", () => {
  let model: Server;
  let child: ChildProcess;
  let base = "";
  const seen: { auth: string | undefined; body: Record<string, unknown> }[] = [];

  beforeAll(async () => {
    // A stand-in model provider that speaks the OpenAI streaming format.
    model = createServer((request, response) => {
      let raw = "";
      request.on("data", (chunk) => (raw += chunk));
      request.on("end", () => {
        seen.push({ auth: request.headers.authorization, body: JSON.parse(raw) });
        response.writeHead(200, { "content-type": "text/event-stream" });
        for (const piece of ["Hel", "lo ", "MANGO"]) {
          response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
        }
        response.end("data: [DONE]\n\n");
      });
    });
    await new Promise<void>((resolve) => model.listen(0, "127.0.0.1", resolve));
    const modelPort = (model.address() as AddressInfo).port;

    const dir = mkdtempSync(path.join(tmpdir(), "agent-export-"));
    for (const file of agentExportFiles(agent)) writeFileSync(path.join(dir, file.path), file.text);
    const port = 20000 + Math.floor(Math.random() * 20000);
    base = `http://127.0.0.1:${port}`;
    child = spawn("node", ["server.mjs"], {
      cwd: dir,
      env: {
        ...process.env,
        PORT: String(port),
        MODEL_API_URL: `http://127.0.0.1:${modelPort}/v1/`,
        MODEL_API_KEY: "test-key",
        MODEL_NAME: "test-model",
        ACCESS_TOKEN: "let-me-in",
      },
    });
    await new Promise<void>((resolve, reject) => {
      child.stdout?.on("data", (data: Buffer) => {
        if (data.toString().includes("listening")) resolve();
      });
      child.on("exit", () => reject(new Error("the server stopped before it was ready")));
    });
  }, 20_000);

  afterAll(() => {
    child?.kill();
    model?.close();
  });

  const ask = (messages: unknown, token = "let-me-in") =>
    fetch(`${base}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages }),
    });

  it("answers with the model's words, sending the agent's character first", async () => {
    const response = await ask([{ role: "user", text: "Hi" }]);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Hello MANGO");
    const call = seen.at(-1);
    expect(call?.auth).toBe("Bearer test-key");
    expect(call?.body["model"]).toBe("test-model");
    expect(call?.body["messages"]).toEqual([
      { role: "system", content: agentManifest(agent).systemPrompt },
      { role: "user", content: "Hi" },
    ]);
  });

  it("refuses callers without the access token", async () => {
    const response = await ask([{ role: "user", text: "Hi" }], "wrong");
    expect(response.status).toBe(401);
  });

  it("refuses a conversation that doesn't end with the visitor's message", async () => {
    const before = seen.length;
    const response = await ask([{ role: "assistant", text: "Hi" }]);
    expect(response.status).toBe(400);
    expect(seen.length).toBe(before);
  });

  it("serves a chat page and a health check", async () => {
    const page = await fetch(base);
    expect(await page.text()).toContain("<title>Pip</title>");
    expect(await (await fetch(`${base}/health`)).json()).toEqual({ ok: true, agent: "Pip" });
  });
});
