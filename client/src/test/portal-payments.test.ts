import { describe, expect, test } from "bun:test";
import {
  afterClientSigned, claimPaid, clientAction, confirmClaim, createDoc, dismissClaim, duplicateDoc, emptyPipeline, sendDoc, shareDoc, type Pipeline,
} from "@/data/pipeline";
import { writes } from "@/server/records";

const now = "2026-12-01T10:00:00.000Z";
const later = "2026-12-02T10:00:00.000Z";
function invoice(clientId?: string): [Pipeline, string] {
  const [p, d] = createDoc(emptyPipeline, { ...(clientId ? { clientId } : {}), kind: "invoice", title: "Advance", client: "Menon Realty", contact: "Ravi", lines: [{ label: "Design", amount: 10000 }] }, now);
  return [sendDoc(p, d.id, now), d.id];
}

describe("client says an invoice is paid", () => {
  test("the invoice waits for the studio, and confirming records it as theirs with a receipt", () => {
    let [p, id] = invoice("c1");
    expect(clientAction(p.docs[0]!)).toBe("pay");
    p = claimPaid(p, id, { via: "upi", ref: "4321" }, now);
    const d = p.docs.find((x) => x.id === id)!;
    expect(d.stage).toBe("sent");
    expect(d.claim).toEqual({ via: "upi", ref: "4321", at: now });
    expect(clientAction(d)).toBe("waiting");
    p = confirmClaim(p, id, later);
    expect(p.docs.find((x) => x.id === id)!.stage).toBe("paid");
    expect(p.payments[0]).toMatchObject({ docId: id, amount: 11800, via: "upi" });
    const receipt = p.docs.find((x) => x.kind === "receipt")!;
    expect(receipt.clientId).toBe("c1");
  });

  test("not received puts it back to pay, with a line in the history", () => {
    let [p, id] = invoice();
    p = dismissClaim(claimPaid(p, id, { via: "bank" }, now), id, later);
    const d = p.docs.find((x) => x.id === id)!;
    expect(d.claim).toBeUndefined();
    expect(clientAction(d)).toBe("pay");
    expect(d.history.at(-1)!.text).toBe("Payment not received yet");
  });

  test("only open invoices can be claimed", () => {
    const [p, d] = createDoc(emptyPipeline, { kind: "contract", title: "Site", client: "Menon Realty", contact: "Ravi", lines: [] }, now);
    expect(claimPaid(sendDoc(p, d.id, now), d.id, { via: "upi" }, now).docs[0]!.claim).toBeUndefined();
  });
});

describe("portal recipients", () => {
  test("a document saved without a client can be shared once; copies keep the client", () => {
    let [p, id] = invoice();
    p = shareDoc(p, id, "c9", now);
    expect(p.docs[0]!.clientId).toBe("c9");
    expect(shareDoc(p, id, "other", now).docs[0]!.clientId).toBe("c9");
    const [copied, copy] = duplicateDoc(p, id, now);
    expect(copy!.clientId).toBe("c9");
    expect(copied.docs.length).toBe(2);
  });

  test("a proposal the client signed in the portal drafts the contract and advance invoice", () => {
    let [p, d] = createDoc(emptyPipeline, { clientId: "c1", kind: "proposal", title: "Store", client: "Menon Realty", contact: "Ravi", lines: [{ label: "Build", amount: 50000 }] }, now);
    p = sendDoc(p, d.id, now);
    p = { ...p, docs: p.docs.map((x) => (x.id === d.id ? { ...x, stage: "signed" as const, signedBy: "Ravi" } : x)) };
    p = afterClientSigned(p, d.id, later);
    expect(p.docs.filter((x) => x.parentId === d.id).map((x) => [x.kind, x.clientId])).toEqual([["invoice", "c1"], ["contract", "c1"]]);
  });
});

describe("saved records", () => {
  const row = (bucket: string, id: string, payload: unknown) => ({ bucket, id, previous: null, revision: crypto.randomUUID(), payload });
  test("documents keep the client's payment claim", () => {
    const [p, id] = invoice("c1");
    const doc = claimPaid(p, id, { via: "upi", method: "GPay", ref: "1", proof: "abc" }, now).docs[0]!;
    const parsed = writes.parse([row("docs", id, doc)]);
    expect((parsed[0]!.payload as { claim: unknown }).claim).toEqual(doc.claim);
  });
  test("payment methods are one list per workspace", () => {
    const methods = [{ id: "m1", kind: "upi", label: "GPay", detail: "studio@okaxis", holder: "Studio", isDefault: true }];
    expect(writes.safeParse([row("methods", "single", methods)]).success).toBe(true);
    expect(writes.safeParse([row("methods", "m1", methods)]).success).toBe(false);
    expect(writes.safeParse([row("methods", "single", [{ ...methods[0], kind: "crypto" }])]).success).toBe(false);
  });
});
