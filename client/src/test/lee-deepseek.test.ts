import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";

// Lee talks to DeepSeek. These tests run askLee against a local stand-in for DeepSeek's chat API
// (DEEPSEEK_BASE_URL) and check what is sent, how answers are read, and how failures fall through
// to the next model.

type Body = {
  model: string;
  thinking?: { type: string };
  reasoning_effort?: string;
  response_format?: { type: string };
  messages: { role: string; content: string }[];
};
type Reply = { status: number; body: unknown } | { content: string };

const seen: { body: Body; auth: string | null; path: string }[] = [];
let answer: (b: Body) => Reply = () => ({ content: "{}" });
let server: ReturnType<typeof Bun.serve>;
const saved = { ...process.env };

const completion = (content: string, model: string) => ({
  id: "x", object: "chat.completion", created: 1, model,
  choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
  usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
});

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const body = (await req.json()) as Body;
      seen.push({ body, auth: req.headers.get("authorization"), path: new URL(req.url).pathname });
      const r = answer(body);
      if ("content" in r) return Response.json(completion(r.content, body.model));
      return Response.json(r.body, { status: r.status });
    },
  });
  process.env["DEEPSEEK_API_KEY"] = "sk-test";
  process.env["DEEPSEEK_BASE_URL"] = `http://localhost:${server.port}`;
  delete process.env["DEEPSEEK_MODEL"];
  delete process.env["DEEPSEEK_MODEL_DEEP"];
});
afterAll(() => {
  server.stop(true);
  for (const k of ["DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "DEEPSEEK_MODEL", "DEEPSEEK_MODEL_DEEP"]) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
beforeEach(() => { seen.length = 0; });

const ask = async (model: "quick" | "deep", who: "freelancer" | "client" = "freelancer") => {
  const { askLee } = await import("@/server/lee");
  return askLee({ question: "Who owes me money?", who, model, snapshot: "Acme owes ₹40,000 (INV-104).", history: [] });
};
const good = JSON.stringify({ tag: "Money", text: "Acme owes you ₹40,000 on INV-104.", mood: "done" });

describe("Lee on DeepSeek", () => {
  test("is configured by DEEPSEEK_API_KEY alone", async () => {
    const { leeConfigured } = await import("@/server/lee");
    expect(leeConfigured()).toBe(true);
    delete process.env["DEEPSEEK_API_KEY"];
    expect(leeConfigured()).toBe(false);
    process.env["DEEPSEEK_API_KEY"] = "sk-test";
  });

  test("Quick: V4 Flash, thinking off, JSON mode with the reply shape in the prompt", async () => {
    answer = () => ({ content: good });
    expect(await ask("quick")).toEqual({ tag: "Money", text: "Acme owes you ₹40,000 on INV-104.", mood: "done" });
    expect(seen).toHaveLength(1);
    const { body, auth, path } = seen[0]!;
    expect(path).toBe("/chat/completions");
    expect(auth).toBe("Bearer sk-test");
    expect(body.model).toBe("deepseek-v4-flash");
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.reasoning_effort).toBeUndefined();
    expect(body.response_format).toEqual({ type: "json_object" });
    const all = body.messages.map((m) => m.content).join("\n");
    expect(all).toContain("conforms to the following schema");
    expect(all).toContain("WORKSPACE SNAPSHOT");
    expect(body.messages.at(-1)?.content).toContain("Who owes me money?");
  });

  test("Deep: V4 Pro thinking hard", async () => {
    answer = () => ({ content: good });
    await ask("deep");
    expect(seen[0]!.body.model).toBe("deepseek-v4-pro");
    expect(seen[0]!.body.thinking).toEqual({ type: "enabled" });
    expect(seen[0]!.body.reasoning_effort).toBe("high");
  });

  test("Deep falls back to Flash when Pro fails", async () => {
    answer = (b) => (b.model === "deepseek-v4-pro" ? { status: 500, body: { error: { message: "busy" } } } : { content: good });
    expect((await ask("deep")).text).toContain("₹40,000");
    expect(seen.map((s) => s.body.model)).toEqual(["deepseek-v4-pro", "deepseek-v4-flash"]);
    expect(seen[1]!.body.thinking).toEqual({ type: "disabled" });
  });

  test("an answer that doesn't match the shape counts as a failure", async () => {
    answer = () => ({ content: JSON.stringify({ wrong: true }) });
    await expect(ask("quick")).rejects.toBeDefined();
  });

  test("out of balance (402) is a quota error: the panel says Lee is tired", async () => {
    const { isQuotaError } = await import("@/server/lee");
    answer = () => ({ status: 402, body: { error: { message: "Insufficient Balance", type: "unknown_error" } } });
    let caught: unknown = null;
    try { await ask("deep"); } catch (e) { caught = e; }
    expect(isQuotaError(caught)).toBe(true);
    expect(isQuotaError({ statusCode: 429 })).toBe(true);
    expect(isQuotaError({ statusCode: 500, message: "busy" })).toBe(false);
  });

  test("clients never get an action, whatever the model says", async () => {
    answer = () => ({ content: JSON.stringify({ tag: "Lee", text: "Sent.", action: { type: "todo", summary: "x", text: "x" } }) });
    const r = await ask("quick", "client");
    expect(r).not.toHaveProperty("action");
  });

  test("DEEPSEEK_MODEL / DEEPSEEK_MODEL_DEEP override the lists", async () => {
    const { modelsFor } = await import("@/server/lee");
    process.env["DEEPSEEK_MODEL"] = "deepseek-flash, deepseek-v4-flash";
    process.env["DEEPSEEK_MODEL_DEEP"] = "deepseek-v4-pro";
    expect(modelsFor("quick")).toEqual(["deepseek-flash", "deepseek-v4-flash"]);
    expect(modelsFor("deep")).toEqual(["deepseek-v4-pro"]);
    delete process.env["DEEPSEEK_MODEL"];
    delete process.env["DEEPSEEK_MODEL_DEEP"];
    expect(modelsFor("quick")).toEqual(["deepseek-v4-flash"]);
    expect(modelsFor("deep")).toEqual(["deepseek-v4-pro", "deepseek-v4-flash"]);
  });
});
