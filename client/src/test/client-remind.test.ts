import { describe, expect, test } from "bun:test";
import { createDoc, emptyPipeline, nudgeDoc, sendDoc, waitingOnClient } from "@/data/pipeline";
import { writes } from "@/server/records";

const now = "2026-12-13T12:00:00.000Z";

describe("reminding a client in their portal", () => {
  const [made, doc] = createDoc(emptyPipeline, { clientId: "c1", kind: "proposal", title: "Website", client: "Acme", contact: "Asha", lines: [], gstRate: 18, terms: [], needsSignature: true }, now);
  const sent = sendDoc(made, doc!.id, now);
  const reminded = nudgeDoc(sent, doc!.id, now, "  Have a look  ").docs[0]!;

  test("puts the message on the document", () => {
    expect(reminded.reminder).toEqual({ at: now, note: "Have a look" });
  });

  test("survives saving (the server keeps the field)", () => {
    const parsed = writes.parse([{ bucket: "docs", id: reminded.id, previous: null, revision: crypto.randomUUID(), payload: reminded }]);
    expect((parsed[0]!.payload as { reminder?: unknown }).reminder).toEqual(reminded.reminder);
  });

  test("shows up as waiting on the client", () => {
    expect(waitingOnClient([reminded], "Studio")[0]).toMatchObject({ id: reminded.id, cta: "Sign" });
  });

  test("drafts can't be reminded", () => {
    expect(nudgeDoc(made, doc!.id, now).docs[0]!.reminder).toBeUndefined();
  });
});
