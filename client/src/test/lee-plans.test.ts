import { describe, expect, test } from "bun:test";
import type { ClientProfile } from "@/data/clients";
import { planOrder, preparePlan, runPlan, type LeeAction, type RawAction, type RunResult } from "@/lib/lee-actions";

// Step 3: two or three actions on one card, confirmed once, never left half done.

const clients = [{ id: "c1", name: "Rahul Mehta", company: "Acme Foods", status: "active", email: "r@acme.in" } as ClientProfile];
const env = { clients, actor: null };
const msg: RawAction = { type: "message", summary: "Tell Rahul", clientId: "c1", text: "Moved to Friday" };
const todo: RawAction = { type: "todo", summary: "Add a to-do", text: "Prep slides" };
const note: RawAction = { type: "client_update", summary: "Note it", clientId: "c1", note: "Prefers Fridays" };

describe("preparePlan", () => {
  test("checks every step and puts what the client sees last", () => {
    const p = preparePlan([msg, todo, note], env)!;
    expect(p.map((a) => a.type)).toEqual(["todo", "edit", "message"]);
  });

  test("one step that doesn't check out drops the whole plan", () => {
    expect(preparePlan([todo, { ...msg, clientId: "nope" }], env)).toBeNull();
    expect(preparePlan([todo, msg], { ...env, off: ["messages"] })).toBeNull();
  });

  test("never more than three steps, and never the same record twice", () => {
    expect(preparePlan([todo, todo, todo, todo], env)).toBeNull();
    expect(preparePlan([note, { ...note, email: "new@acme.in", note: undefined }], env)).toBeNull();
    expect(preparePlan([], env)).toBeNull();
  });

  test("meetings go before the message about them", () => {
    const steps = [
      { type: "message", summary: "m" },
      { type: "reschedule", summary: "r" },
      { type: "document", summary: "d" },
      { type: "todo", summary: "t" },
    ] as LeeAction[];
    expect(planOrder(steps).map((a) => a.type)).toEqual(["todo", "document", "reschedule", "message"]);
  });
});

describe("runPlan", () => {
  const steps = [{ summary: "a" }, { summary: "b" }, { summary: "c" }] as LeeAction[];
  const runner = (fail: string | null, log: string[], undoable = true) => async (a: LeeAction): Promise<RunResult> => {
    if (a.summary === fail) return { ok: false, message: "nope" };
    log.push(`do ${a.summary}`);
    return { ok: true, note: `${a.summary} done`, ...(undoable ? { undo: async () => { log.push(`undo ${a.summary}`); return true; } } : {}) };
  };

  test("all steps run in order and one Undo takes them all back, newest first", async () => {
    const log: string[] = [];
    const r = await runPlan(steps, runner(null, log));
    expect(r.ok).toBe(true);
    expect(r.states).toEqual(["done", "done", "done"]);
    expect(await r.undo!()).toBe(true);
    expect(log).toEqual(["do a", "do b", "do c", "undo c", "undo b", "undo a"]);
  });

  test("a failure puts back the steps before it and skips the rest", async () => {
    const log: string[] = [];
    const seen: string[][] = [];
    const r = await runPlan(steps, runner("b", log), (s) => seen.push(s));
    expect(r.ok).toBe(false);
    expect(r.states).toEqual(["undone", "failed", "skipped"]);
    expect(r.notes[1]).toBe("nope");
    expect(log).toEqual(["do a", "undo a"]);
    expect(seen[0]).toEqual(["busy", "waiting", "waiting"]);
  });

  test("a step that can't be undone stays done, and there's no Undo all", async () => {
    const log: string[] = [];
    const r = await runPlan(steps.slice(0, 2), runner("c", log, false));
    expect(r.ok).toBe(true);
    expect(r.undo).toBeUndefined();
    const failed = await runPlan(steps, runner("c", [], false));
    expect(failed.states).toEqual(["done", "done", "failed"]);
  });

  test("a runner that throws counts as a failed step", async () => {
    const r = await runPlan(steps.slice(0, 1), async () => { throw new Error("x"); });
    expect(r.states).toEqual(["failed"]);
  });
});
