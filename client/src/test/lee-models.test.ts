import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";

// Lee talks to Gemini (free tier) first and DeepSeek (prepaid) after it. These tests run askLee
// against a local stand-in for both APIs (GOOGLE_BASE_URL, DEEPSEEK_BASE_URL) and check what is
// sent, how answers are read, and how failures fall through to the next model.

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
/** Gemini calls: the model id from the path, and what to answer. */
const geminiSeen: string[] = [];
let gemini: (model: string) => Reply = () => ({ status: 500, body: {} });
type GeminiBody = { generationConfig?: { thinkingConfig?: { thinkingLevel?: string } } };
let lastGeminiBody: GeminiBody | null = null;
const ENV = ["DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "GOOGLE_GENERATIVE_AI_API_KEY", "GOOGLE_BASE_URL", "LEE_MODEL", "LEE_MODEL_DEEP", "AGENTROUTER_API_KEY", "AGENTROUTER_BASE_URL", "AGENTROUTER_MODEL",
  "GROQ_API_KEY", "GROQ_BASE_URL", "GROQ_MODEL", "CEREBRAS_API_KEY", "CEREBRAS_BASE_URL", "CEREBRAS_MODEL"];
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
      const path = new URL(req.url).pathname;
      const g = /\/models\/([^:]+):generateContent$/.exec(path);
      if (g) {
        geminiSeen.push(g[1]!);
        lastGeminiBody = (await req.json()) as GeminiBody;
        const r = gemini(g[1]!);
        if ("content" in r)
          return Response.json({
            candidates: [{ content: { role: "model", parts: [{ text: r.content }] }, finishReason: "STOP", index: 0 }],
            usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
          });
        return Response.json(r.body, { status: r.status });
      }
      const body = (await req.json()) as Body;
      seen.push({ body, auth: req.headers.get("authorization"), path: new URL(req.url).pathname });
      const r = answer(body);
      if ("content" in r) return Response.json(completion(r.content, body.model));
      return Response.json(r.body, { status: r.status });
    },
  });
  process.env["DEEPSEEK_API_KEY"] = "sk-test";
  process.env["DEEPSEEK_BASE_URL"] = `http://localhost:${server.port}`;
  process.env["GOOGLE_BASE_URL"] = `http://localhost:${server.port}`;
  // DeepSeek alone until the mixed tests at the end add the Gemini key.
  for (const k of ["GOOGLE_GENERATIVE_AI_API_KEY", "LEE_MODEL", "LEE_MODEL_DEEP", "AGENTROUTER_API_KEY", "AGENTROUTER_MODEL",
    "GROQ_API_KEY", "GROQ_MODEL", "CEREBRAS_API_KEY", "CEREBRAS_MODEL"]) delete process.env[k];
  process.env["AGENTROUTER_BASE_URL"] = `http://localhost:${server.port}/ar`;
  process.env["GROQ_BASE_URL"] = `http://localhost:${server.port}/groq`;
  process.env["CEREBRAS_BASE_URL"] = `http://localhost:${server.port}/cerebras`;
});
afterAll(() => {
  server.stop(true);
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
beforeEach(() => { seen.length = 0; geminiSeen.length = 0; });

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

  test("logs which model answered, never the question or the answer", async () => {
    answer = () => ({ content: good });
    const lines: string[] = [];
    const info = console.info;
    console.info = (...a: unknown[]) => { lines.push(a.join(" ")); };
    try { await ask("quick"); } finally { console.info = info; }
    const line = lines.find((l) => l.startsWith("[lee] answered"));
    expect(line).toMatch(/^\[lee\] answered deepseek-v4-flash quick \d+ms try 1$/);
    expect(line).not.toContain("owes");
  });

  test("failure reasons: provider text and non-JSON bodies, never a JSON body", async () => {
    const { whyFailed } = await import("@/server/lee");
    expect(whyFailed({ message: "Invalid JSON response", responseBody: "<html>Blocked</html>" })).toBe(
      "Invalid JSON response | body: <html>Blocked</html>",
    );
    expect(whyFailed({ message: "Type validation failed", responseBody: '{"choices":[{"message":{"content":"Acme owes"}}]}' })).toBe(
      "Type validation failed",
    );
    expect(whyFailed({ message: 'Type validation failed: Value: {"text":"Acme owes you"}.' })).toBe("Type validation failed:");
    expect(whyFailed(null)).toBe("");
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
    // Its own model id: a 402 benches the model for 15 minutes, which later tests would feel.
    process.env["LEE_MODEL"] = "deepseek-broke";
    answer = () => ({ status: 402, body: { error: { message: "Insufficient Balance", type: "unknown_error" } } });
    let caught: unknown = null;
    try { await ask("quick"); } catch (e) { caught = e; }
    delete process.env["LEE_MODEL"];
    expect(isQuotaError(caught)).toBe(true);
    expect(isQuotaError({ statusCode: 429 })).toBe(true);
    expect(isQuotaError({ statusCode: 500, message: "busy" })).toBe(false);
  });

  test("clients never get an action, whatever the model says", async () => {
    answer = () => ({ content: JSON.stringify({ tag: "Lee", text: "Sent.", action: { type: "todo", summary: "x", text: "x" } }) });
    const r = await ask("quick", "client");
    expect(r).not.toHaveProperty("action");
  });

  test("later: only a message or to-do, never for clients, gone when Follow up later is off", async () => {
    const { askLee } = await import("@/server/lee");
    const later = (type: string) => ({ date: "2027-01-15", check: "unpaid", docNumber: "INV-104", action: { type, summary: "x", clientId: "c1", text: "x" } });
    const base = { question: "Remind Acme Friday", who: "freelancer" as const, model: "quick" as const, snapshot: "", history: [] };
    answer = () => ({ content: JSON.stringify({ tag: "Lee", text: "Ready.", later: later("message") }) });
    expect(await askLee(base)).toHaveProperty("later.action.type", "message");
    expect(JSON.stringify(seen.at(-1))).toContain('fill \\"later\\" instead');
    expect(await askLee({ ...base, off: ["later"] })).not.toHaveProperty("later");
    expect(JSON.stringify(seen.at(-1))).not.toContain('fill \\"later\\" instead');
    expect(await askLee({ ...base, off: ["messages"] })).not.toHaveProperty("later");
    expect(await askLee({ ...base, who: "client" })).not.toHaveProperty("later");
    answer = () => ({ content: JSON.stringify({ tag: "Lee", text: "Ready.", later: later("cancel_meeting") }) });
    expect(await askLee(base)).not.toHaveProperty("later");
  });

  test("a plan with any step turned off is dropped whole; clients never get one", async () => {
    const { askLee } = await import("@/server/lee");
    const plan = [{ type: "todo", summary: "x", text: "x" }, { type: "message", summary: "y", clientId: "c1", text: "y" }];
    answer = () => ({ content: JSON.stringify({ tag: "Lee", text: "Ready.", plan }) });
    const base = { question: "Do both", who: "freelancer" as const, model: "quick" as const, snapshot: "", history: [] };
    expect((await askLee(base)).plan).toHaveLength(2);
    expect(JSON.stringify(seen.at(-1))).toContain('fill \\"plan\\"');
    expect(await askLee({ ...base, off: ["messages"] })).not.toHaveProperty("plan");
    expect(await askLee({ ...base, who: "client" })).not.toHaveProperty("plan");
  });

  test("an action the owner turned off in Settings → Lee is left out of the prompt and stripped", async () => {
    const { askLee } = await import("@/server/lee");
    answer = () => ({ content: JSON.stringify({ tag: "Lee", text: "Ready.", action: { type: "todo", summary: "x", text: "x" } }) });
    const base = { question: "Add a to-do", who: "freelancer" as const, model: "quick" as const, snapshot: "", history: [] };
    expect(await askLee({ ...base, off: ["todos"] })).not.toHaveProperty("action");
    const system = JSON.stringify(seen.at(-1));
    expect(system).not.toContain("- todo: add a task");
    expect(system).toContain("never prepare them: add to-dos");
    expect(await askLee({ ...base, off: ["messages"] })).toHaveProperty("action.type", "todo");
  });

  test("with only the DeepSeek key, the lists are DeepSeek only", async () => {
    const { modelsFor } = await import("@/server/lee");
    expect(modelsFor("quick")).toEqual(["deepseek-v4-flash"]);
    expect(modelsFor("deep")).toEqual(["deepseek-v4-pro", "deepseek-v4-flash"]);
  });
});

describe("Gemini free first, DeepSeek as the backstop", () => {
  beforeAll(() => { process.env["GOOGLE_GENERATIVE_AI_API_KEY"] = "g-test"; });

  test("lists: Gemini first, DeepSeek last; a provider without a key is left out", async () => {
    const { modelsFor, leeConfigured } = await import("@/server/lee");
    expect(modelsFor("quick")).toEqual(["gemini-3.6-flash", "deepseek-v4-flash"]);
    expect(modelsFor("deep")).toEqual(["gemini-3.6-flash", "deepseek-v4-pro", "deepseek-v4-flash"]);
    process.env["LEE_MODEL"] = "gemini-a, gemini-b";
    process.env["LEE_MODEL_DEEP"] = "gemini-pro-x";
    expect(modelsFor("quick")).toEqual(["gemini-a", "gemini-b", "deepseek-v4-flash"]);
    expect(modelsFor("deep")).toEqual(["gemini-pro-x", "deepseek-v4-pro", "deepseek-v4-flash"]);
    // A list that names DeepSeek itself is used as written.
    process.env["LEE_MODEL"] = "deepseek-v4-flash,gemini-a";
    expect(modelsFor("quick")).toEqual(["deepseek-v4-flash", "gemini-a"]);
    // Free only: no DeepSeek key, no DeepSeek models, still configured.
    delete process.env["DEEPSEEK_API_KEY"];
    process.env["LEE_MODEL"] = "gemini-a";
    expect(modelsFor("quick")).toEqual(["gemini-a"]);
    expect(leeConfigured()).toBe(true);
    process.env["DEEPSEEK_API_KEY"] = "sk-test";
    delete process.env["LEE_MODEL"];
    delete process.env["LEE_MODEL_DEEP"];
  });

  test("Gemini answers: DeepSeek is never called (costs nothing)", async () => {
    process.env["LEE_MODEL"] = "gemini-ok";
    gemini = () => ({ content: good });
    answer = () => ({ content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(geminiSeen).toEqual(["gemini-ok"]);
    expect(seen).toHaveLength(0);
  });

  test("Gemini's free quota used up (429): DeepSeek answers", async () => {
    process.env["LEE_MODEL"] = "gemini-spent";
    gemini = () => ({ status: 429, body: { error: { code: 429, message: "Quota exceeded", status: "RESOURCE_EXHAUSTED" } } });
    answer = () => ({ content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(geminiSeen).toEqual(["gemini-spent"]);
    expect(seen.map((x) => x.body.model)).toEqual(["deepseek-v4-flash"]);
  });

  test("both out (Gemini 429, DeepSeek 402): a quota error, so the panel says Lee is tired", async () => {
    const { isQuotaError } = await import("@/server/lee");
    // Its own DeepSeek id, so the 402 doesn't bench deepseek-v4-flash for later tests.
    process.env["LEE_MODEL"] = "gemini-spent-2,deepseek-broke-2";
    gemini = () => ({ status: 429, body: { error: { code: 429, message: "Quota exceeded", status: "RESOURCE_EXHAUSTED" } } });
    answer = () => ({ status: 402, body: { error: { message: "Insufficient Balance" } } });
    let caught: unknown = null;
    try { await ask("quick"); } catch (e) { caught = e; }
    expect(isQuotaError(caught)).toBe(true);
    // When every model is benched, the next question still tries the whole list (so Lee wakes up
    // as soon as a quota resets); a refused request costs nothing.
    const before = geminiSeen.length + seen.length;
    try { await ask("quick"); } catch { /* still out */ }
    expect(geminiSeen.length + seen.length).toBe(before + 2);
    delete process.env["LEE_MODEL"];
  });
});

describe("AgentRouter between Gemini and DeepSeek", () => {
  beforeAll(() => {
    process.env["GOOGLE_GENERATIVE_AI_API_KEY"] = "g-test";
    process.env["AGENTROUTER_API_KEY"] = "ar-test";
  });

  test("lists: Gemini, then AgentRouter, then DeepSeek", async () => {
    const { modelsFor } = await import("@/server/lee");
    expect(modelsFor("quick")).toEqual(["gemini-3.6-flash", "agentrouter/deepseek-v3.1", "deepseek-v4-flash"]);
    process.env["AGENTROUTER_MODEL"] = "glm-4.6, deepseek-v3.2";
    expect(modelsFor("deep")).toEqual([
      "gemini-3.6-flash", "agentrouter/glm-4.6", "agentrouter/deepseek-v3.2", "deepseek-v4-pro", "deepseek-v4-flash",
    ]);
    delete process.env["AGENTROUTER_MODEL"];
    delete process.env["AGENTROUTER_API_KEY"];
    expect(modelsFor("quick")).toEqual(["gemini-3.6-flash", "deepseek-v4-flash"]);
    process.env["AGENTROUTER_API_KEY"] = "ar-test";
  });

  test("Gemini out of free quota: AgentRouter answers with its own key and model id", async () => {
    process.env["LEE_MODEL"] = "gemini-spent-3";
    process.env["AGENTROUTER_MODEL"] = "ar-model-ok";
    gemini = () => ({ status: 429, body: { error: { code: 429, message: "Quota exceeded", status: "RESOURCE_EXHAUSTED" } } });
    answer = () => ({ content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen).toHaveLength(1);
    expect(seen[0]!.path).toBe("/ar/chat/completions");
    expect(seen[0]!.auth).toBe("Bearer ar-test");
    expect(seen[0]!.body.model).toBe("ar-model-ok");
  });

  test("AgentRouter refuses: DeepSeek is tried after it", async () => {
    process.env["LEE_MODEL"] = "gemini-spent-4";
    process.env["AGENTROUTER_MODEL"] = "ar-model-refused";
    answer = (b) => (b.model === "ar-model-refused" ? { status: 401, body: { error: { message: "unauthorized client" } } } : { content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen.map((x) => x.body.model)).toEqual(["ar-model-refused", "deepseek-v4-flash"]);
    delete process.env["LEE_MODEL"];
    delete process.env["AGENTROUTER_MODEL"];
  });
});

describe("Gemini thinking levels", () => {
  beforeAll(() => { process.env["GOOGLE_GENERATIVE_AI_API_KEY"] = "g-test"; delete process.env["AGENTROUTER_API_KEY"]; });

  test("a model that refuses minimal thinking is asked again with low, and remembered", async () => {
    process.env["LEE_MODEL"] = "gemini-9.9-flash";
    const levels: string[] = [];
    gemini = () => {
      const level = lastGeminiBody?.generationConfig?.thinkingConfig?.thinkingLevel ?? "";
      levels.push(level);
      return level.toLowerCase() === "minimal"
        ? { status: 400, body: { error: { code: 400, message: "Thinking level MINIMAL is not supported for this model. Please retry with other thinking level.", status: "INVALID_ARGUMENT" } } }
        : { content: good };
    };
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(levels.map((l) => l.toLowerCase())).toEqual(["minimal", "low"]);
    // Next question goes straight to low.
    levels.length = 0;
    await ask("quick");
    expect(levels.map((l) => l.toLowerCase())).toEqual(["low"]);
    delete process.env["LEE_MODEL"];
  });
});

describe("Groq and Cerebras free tiers", () => {
  beforeAll(() => {
    process.env["GOOGLE_GENERATIVE_AI_API_KEY"] = "g-test";
    process.env["GROQ_API_KEY"] = "gq-test";
    process.env["CEREBRAS_API_KEY"] = "cb-test";
    delete process.env["AGENTROUTER_API_KEY"];
  });
  afterAll(() => {
    for (const k of ["GROQ_API_KEY", "CEREBRAS_API_KEY", "GROQ_MODEL", "CEREBRAS_MODEL", "LEE_MODEL"]) delete process.env[k];
  });

  test("order: Gemini, Groq, Cerebras, then DeepSeek", async () => {
    const { modelsFor } = await import("@/server/lee");
    expect(modelsFor("quick")).toEqual([
      "gemini-3.6-flash",
      "groq/openai/gpt-oss-120b",
      "cerebras/gpt-oss-120b",
      "deepseek-v4-flash",
    ]);
    process.env["GROQ_MODEL"] = "qwen-x";
    delete process.env["CEREBRAS_API_KEY"];
    expect(modelsFor("quick")).toEqual(["gemini-3.6-flash", "groq/qwen-x", "deepseek-v4-flash"]);
    process.env["CEREBRAS_API_KEY"] = "cb-test";
  });

  test("Gemini busy: Groq answers, with the reply shape in its system prompt", async () => {
    process.env["LEE_MODEL"] = "gemini-busy-g";
    process.env["GROQ_MODEL"] = "groq-ok";
    gemini = () => ({ status: 503, body: { error: { code: 503, message: "high demand", status: "UNAVAILABLE" } } });
    answer = () => ({ content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen).toHaveLength(1);
    const { path, auth, body } = seen[0]!;
    expect(path).toBe("/groq/chat/completions");
    expect(auth).toBe("Bearer gq-test");
    expect(body.model).toBe("groq-ok");
    expect(body.response_format).toEqual({ type: "json_object" });
    const system = body.messages.find((m) => m.role === "system")?.content ?? "";
    expect(system).toContain("matching this JSON schema");
    expect(system).toContain('"tag"');
  });

  test("Groq refuses its own reply (raw line breaks in a table): Lee repairs it and answers at once", async () => {
    process.env["LEE_MODEL"] = "gemini-busy-r";
    process.env["GROQ_MODEL"] = "groq-broken";
    const broken = '```json\n{"tag":"Money","text":"Two are due:\n\n| Client | Amount |\n|---|---|\n| Acme | ₹40,000 |","mood":"done"}\n```';
    answer = () => ({ status: 400, body: { error: { message: "Failed to generate JSON. Please adjust your prompt. See 'failed_generation' for more details.", type: "invalid_request_error", code: "json_validate_failed", failed_generation: broken } } });
    const reply = await ask("quick");
    expect(reply.text).toBe("Two are due:\n\n| Client | Amount |\n|---|---|\n| Acme | ₹40,000 |");
    expect(seen).toHaveLength(1);
    const system = seen[0]!.body.messages.find((m) => m.role === "system")?.content ?? "";
    expect(system).toContain("Never put a real line break inside a string");
  });

  test("a broken reply that can't be repaired still hands over to the next model", async () => {
    process.env["LEE_MODEL"] = "gemini-busy-x";
    process.env["GROQ_MODEL"] = "groq-garbage";
    process.env["CEREBRAS_MODEL"] = "cb-ok";
    answer = (b) => (b.model === "groq-garbage" ? { status: 400, body: { error: { message: "Failed to generate JSON", code: "json_validate_failed", failed_generation: "Sure! Here you go: {not json" } } } : { content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen.map((x) => x.path)).toEqual(["/groq/chat/completions", "/cerebras/chat/completions"]);
  });

  test("Groq's per-minute limit clearing in a second is waited out, then Groq answers", async () => {
    process.env["LEE_MODEL"] = "gemini-busy-w";
    process.env["GROQ_MODEL"] = "groq-tpm-short";
    process.env["CEREBRAS_MODEL"] = "cb-ok";
    let calls = 0;
    answer = (b) => b.model === "groq-tpm-short" && calls++ === 0
      ? { status: 429, body: { error: { message: "Rate limit reached for model `openai/gpt-oss-120b` on tokens per minute (TPM): Limit 8000, Used 7900, Requested 2400. Please try again in 1.2s.", type: "tokens", code: "rate_limit_exceeded" } } }
      : { content: good };
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen.map((x) => x.body.model)).toEqual(["groq-tpm-short", "groq-tpm-short"]);
  });

  test("a longer per-minute limit hands over to the next model, and skips Groq for about a minute only", async () => {
    process.env["LEE_MODEL"] = "gemini-busy-v";
    process.env["GROQ_MODEL"] = "groq-tpm-long";
    process.env["CEREBRAS_MODEL"] = "cb-ok";
    const tpm = { status: 429, body: { error: { message: "Rate limit reached on tokens per minute (TPM): Limit 8000. Please try again in 41.5s.", code: "rate_limit_exceeded" } } };
    answer = (b) => (b.model === "groq-tpm-long" ? tpm : { content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen.map((x) => x.path)).toEqual(["/groq/chat/completions", "/cerebras/chat/completions"]);
    const { restFor } = await import("@/server/lee");
    const e = Object.assign(new Error(tpm.body.error.message), { statusCode: 429 });
    expect(restFor(e)).toBe(41_500);
    expect(restFor(Object.assign(new Error("Rate limit reached on requests per day (RPD). Please try again in 7m12s."), { statusCode: 429 }))).toBe(432_000);
    expect(restFor(Object.assign(new Error("RESOURCE_EXHAUSTED"), { statusCode: 429 }))).toBe(15 * 60_000);
  });

  test("Groq out of free quota (429): Cerebras answers", async () => {
    process.env["LEE_MODEL"] = "gemini-busy-c";
    process.env["GROQ_MODEL"] = "groq-spent";
    process.env["CEREBRAS_MODEL"] = "cb-ok";
    answer = (b) => (b.model === "groq-spent" ? { status: 429, body: { error: { message: "Rate limit reached" } } } : { content: good });
    expect((await ask("quick")).text).toContain("₹40,000");
    expect(seen.map((x) => x.path)).toEqual(["/groq/chat/completions", "/cerebras/chat/completions"]);
  });
});
