import { describe, expect, test } from "bun:test";
import { forClient, happenings, incomingThreads, notifications } from "@/data/live-activity";
import { createDoc, emptyPipeline, payDoc, requestChanges, sendDoc, signDoc, viewDoc, type Pipeline } from "@/data/pipeline";

const client = { id: "c1", name: "Asha Rao", company: "Asha Foods", updates: [
  { id: "u1", text: "Client profile created", time: "", kind: "project" as const, at: "2026-12-01T09:00:00.000Z" },
  { id: "u2", text: "Old, undated", time: "Last year", kind: "project" as const },
] };

function trail(): Pipeline {
  let p: Pipeline = emptyPipeline;
  let d;
  [p, d] = createDoc(p, { kind: "proposal", title: "Site", client: "Asha Foods", contact: "Asha", lines: [{ label: "x", amount: 1000 }], gstRate: 0, needsSignature: true }, "2026-12-02T09:00:00.000Z");
  p = sendDoc(p, d.id, "2026-12-02T10:00:00.000Z");
  p = viewDoc(p, d.id, "2026-12-03T10:00:00.000Z");
  p = signDoc(p, d.id, "Asha Rao", "2026-12-04T10:00:00.000Z");
  let inv;
  [p, inv] = createDoc(p, { kind: "invoice", title: "Advance", client: "Asha Foods", contact: "Asha", lines: [{ label: "x", amount: 5000 }], gstRate: 0 }, "2026-12-05T09:00:00.000Z");
  p = sendDoc(p, inv.id, "2026-12-05T10:00:00.000Z");
  p = requestChanges(p, inv.id, "Split it in two", "2026-12-06T10:00:00.000Z");
  p = sendDoc(p, inv.id, "2026-12-06T12:00:00.000Z");
  p = payDoc(p, inv.id, "upi", "2026-12-07T10:00:00.000Z");
  return p;
}

describe("live activity", () => {
  test("documents, dated updates and unread chats, newest first", () => {
    const all = happenings(trail(), [client], [{ clientId: "c1", unread: 2, at: "2026-12-08T10:00:00.000Z" }]);
    const lines = all.map((h) => `${h.subject} ${h.verb}`);
    expect(lines[0]).toBe("Asha Rao sent you 2 messages");
    expect(lines).toContain("Asha Foods paid the invoice INV-002 · ₹5,000");
    expect(lines).toContain("Asha Foods asked for changes to the invoice INV-002");
    expect(lines).toContain("Asha Foods signed the proposal PRO-001");
    expect(lines).toContain("Asha Foods opened the proposal PRO-001");
    expect(lines).toContain("You sent the proposal PRO-001 to Asha Foods");
    expect(lines).toContain("Lee drafted the contract CON-001 for Asha Foods");
    expect(lines.at(-1)).toBe("Asha Foods client profile created");
    expect(lines.some((l) => l.includes("undated"))).toBe(false);
    expect(lines.some((l) => l.toLowerCase().includes("receipt"))).toBe(false);
    for (let i = 1; i < all.length; i++) expect(Date.parse(all[i - 1]!.at)).toBeGreaterThanOrEqual(Date.parse(all[i]!.at));
  });

  test("documents find their client by company when they carry no client id", () => {
    const all = happenings(trail(), [client]);
    expect(forClient(all, "c1").length).toBe(all.length);
  });

  test("notifications are only what the client did, minus dismissed ones", () => {
    const all = happenings(trail(), [client], [{ clientId: "c1", unread: 1, at: "2026-12-08T10:00:00.000Z" }]);
    const n = notifications(all);
    expect(n.every((h) => h.byClient)).toBe(true);
    expect(n[0]!.verb).toBe("sent you a message");
    expect(notifications(all, [n[0]!.id]).some((h) => h.id === n[0]!.id)).toBe(false);
  });

  test("an older unread count cannot turn a studio reply into an incoming alert", () => {
    const sent = "2026-12-08T10:00:00.000Z";
    const threads = incomingThreads({
      mine: { unread: 1, last: { client: false, mine: true, sent } },
      teammate: { unread: 2, last: { client: false, mine: false, sent } },
      empty: { unread: 1, last: null },
      read: { unread: 0, last: { client: true, mine: false, sent } },
      c1: { unread: 2, last: { client: true, mine: false, sent } },
    });
    expect(threads).toEqual([{ clientId: "c1", unread: 2, at: sent }]);
  });

  test("no unread chat, no message notification", () => {
    expect(happenings(emptyPipeline, [client], [{ clientId: "c1", unread: 0, at: "2026-12-08T10:00:00.000Z" }]).some((h) => h.kind === "message")).toBe(false);
  });
  test("a client revision stays in notifications after a reply and read receipt", () => {
    const rows = incomingThreads({
      c1: { unread: 0, last: { client: false, mine: true, sent: "2026-12-09T10:00:00.000Z" },
        lastIncoming: { sent: "2026-12-08T10:00:00.000Z", kind: "revision" } },
    });
    const alert = notifications(happenings(emptyPipeline, [client], rows))[0];
    expect(alert).toMatchObject({ verb: "requested a revision", icon: "revision", sheet: "chats" });
  });
});
