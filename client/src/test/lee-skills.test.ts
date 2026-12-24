import { describe, expect, test } from "bun:test";
import { cleanOff, LEE_SKILLS, skillAllowed, skillOf, toggleSkill } from "@/data/lee-skills";
import { prepareAction, type RawAction } from "@/lib/lee-actions";
import { writes } from "@/server/records";
import type { ClientProfile } from "@/data/clients";

// Settings → Lee: the owner turns kinds of Lee actions off for the whole workspace.

const clients = [{ id: "c1", name: "Rahul Mehta", company: "Acme Foods", status: "active" } as ClientProfile];
const msg: RawAction = { type: "message", summary: "Send a reminder", clientId: "c1", text: "Hi Rahul" };
const todo: RawAction = { type: "todo", summary: "Add a to-do", text: "Call Rahul" };

describe("Lee skills", () => {
  test("every action Lee can propose belongs to a skill", () => {
    const types = ["message", "todo", "meeting", "document", "lead", "client_update", "project_update", "lead_update", "reschedule", "cancel_meeting"];
    for (const t of types) expect(LEE_SKILLS).toContain(skillOf(t)!);
    expect(skillOf("reschedule")).toBe("meetings");
    expect(skillOf("cancel_meeting")).toBe("meetings");
    expect(skillOf("lead_update")).toBe("leads");
    expect(skillOf("edit", "project")).toBe("projects");
  });

  test("nothing saved means everything is on", () => {
    expect(skillAllowed(undefined, "message")).toBe(true);
    expect(skillAllowed([], "cancel_meeting")).toBe(true);
  });

  test("a skill that is off blocks all its actions and nothing else", () => {
    expect(skillAllowed(["meetings"], "meeting")).toBe(false);
    expect(skillAllowed(["meetings"], "reschedule")).toBe(false);
    expect(skillAllowed(["meetings"], "cancel_meeting")).toBe(false);
    expect(skillAllowed(["meetings"], "message")).toBe(true);
  });

  test("switches flip one skill, and the saved list is cleaned", () => {
    expect(toggleSkill([], "messages", false)).toEqual(["messages"]);
    expect(toggleSkill(["messages", "todos"], "messages", true)).toEqual(["todos"]);
    expect(toggleSkill(["todos"], "todos", false)).toEqual(["todos"]);
    expect(cleanOff(["bogus", "todos", "todos", "messages"])).toEqual(["messages", "todos"]);
  });

  test("prepareAction drops a card for a skill that is off", () => {
    expect(prepareAction(msg, { clients, actor: null })).not.toBeNull();
    expect(prepareAction(msg, { clients, actor: null, off: ["messages"] })).toBeNull();
    expect(prepareAction(todo, { clients, actor: null, off: ["messages"] })).not.toBeNull();
  });

  test("the business record only keeps real skill names", () => {
    const save = (payload: unknown) => writes.safeParse([{ bucket: "business", id: "single", previous: null, revision: crypto.randomUUID(), payload }]);
    const ok = save({ gst: true, leeOff: ["messages", "meetings"] });
    expect(ok.success && ok.data[0]!.payload).toEqual({ gst: true, leeOff: ["messages", "meetings"] });
    expect(save({ leeOff: ["payments"] }).success).toBe(false);
  });
});
