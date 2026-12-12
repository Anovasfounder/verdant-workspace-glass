import { describe, expect, test } from "bun:test";
import {
  addDays, clientAction, createDoc, declineDoc, docsForClient, draftLines, editDoc, emptyPipeline, leeReminder, markSigned, money, nextActions, overdueDays,
  packFor, paginate, payDoc, proposalFromLead, requestChanges, sendDoc, signDoc, splitByWeight, totals, viewDoc, voidDoc, type Pipeline,
} from "@/data/pipeline";
import type { Lead } from "@/data/leads";

const now = "2026-12-01T10:00:00.000Z";
const lead: Lead = { id: "l1", name: "Ravi Menon", company: "Menon Realty", need: "Website + listings", value: 65000, source: "LinkedIn", quality: "hot", stage: "contacted", next: "", added: "Today" };
const base: Pipeline = { ...emptyPipeline, leads: [lead] };

describe("money", () => {
  test("splitByWeight adds up exactly", () => {
    const parts = splitByWeight(65001, [20, 35, 35, 10]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(65001);
  });
  test("totals add 18% GST on the lines", () => {
    expect(totals({ lines: [{ id: "a", label: "x", amount: 10000 }], gstRate: 0.18 })).toEqual({ sub: 10000, gst: 1800, total: 11800 });
  });
  test("Lee prices phases from the need", () => {
    const lines = draftLines("Online store", 54000);
    expect(lines[0]!.label).toContain("product");
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBe(54000);
  });
});

describe("lead to client", () => {
  test("a lead becomes a priced proposal and moves to Proposal", () => {
    const [p, doc] = proposalFromLead(base, "l1", now);
    expect(doc!.kind).toBe("proposal");
    expect(doc!.number).toBe("PRO-001");
    expect(doc!.needsSignature).toBe(true);
    expect(totals(doc!).sub).toBe(65000);
    expect(p.leads[0]!.stage).toBe("proposal");
    // asking twice returns the same proposal
    const [again, same] = proposalFromLead(p, "l1", now);
    expect(same!.id).toBe(doc!.id);
    expect(again.docs.length).toBe(1);
  });

  test("signing the proposal wins the lead and drafts the onboarding pack", () => {
    let [p, doc] = proposalFromLead(base, "l1", now);
    p = sendDoc(p, doc!.id, now);
    p = viewDoc(p, doc!.id, now);
    p = signDoc(p, doc!.id, "Ravi Menon", now);
    expect(p.leads[0]!.stage).toBe("won");
    const pack = packFor(p, doc!.id);
    expect(pack.map((d) => d.kind).sort()).toEqual(["contract", "invoice"]);
    expect(pack.every((d) => d.stage === "draft")).toBe(true);
    const advance = pack.find((d) => d.kind === "invoice")!;
    expect(totals(advance).sub).toBe(32500);
    expect(advance.needsSignature).toBe(false);
    expect(nextActions(p, now).some((a) => a.run.type === "sendPack")).toBe(true);
  });

  test("declining loses the lead; asking for changes sends it back for edits", () => {
    let [p, doc] = proposalFromLead(base, "l1", now);
    p = sendDoc(p, doc!.id, now);
    const changed = requestChanges(p, doc!.id, "Lower the price", now);
    expect(changed.docs[0]!.stage).toBe("changes");
    expect(clientAction(changed.docs[0]!)).toBe("waiting");
    const edited = editDoc(changed, doc!.id, { title: "Website v2" });
    expect(edited.docs[0]!.title).toBe("Website v2");
    expect(sendDoc(edited, doc!.id, now).docs[0]!.stage).toBe("sent");
    expect(declineDoc(p, doc!.id, "Too expensive", now).leads[0]!.stage).toBe("lost");
  });
});

describe("signatures only where needed", () => {
  test("invoices never need a signature and can't be signed", () => {
    let [p, inv] = createDoc(base, { kind: "invoice", title: "Advance", client: "Menon Realty", contact: "Ravi", lines: [{ label: "x", amount: 1000 }], needsSignature: true }, now);
    expect(inv.needsSignature).toBe(false);
    p = sendDoc(p, inv.id, now);
    expect(clientAction(p.docs[0]!)).toBe("pay");
    expect(signDoc(p, inv.id, "Ravi", now)).toBe(p);
  });
  test("a contract asks to be signed; the studio can record a paper signature", () => {
    let [p, c] = createDoc(base, { kind: "contract", title: "Website", client: "Menon Realty", contact: "Ravi Menon", lines: [] }, now);
    p = sendDoc(p, c.id, now);
    expect(clientAction(p.docs[0]!)).toBe("sign");
    expect(markSigned(p, c.id, now).docs[0]!.stage).toBe("signed");
  });
});

describe("getting paid", () => {
  test("paying an invoice records the payment and issues a receipt", () => {
    let [p, inv] = createDoc(base, { kind: "invoice", title: "Advance", client: "Menon Realty", contact: "Ravi", lines: [{ label: "x", amount: 10000 }] }, now);
    p = sendDoc(p, inv.id, now);
    p = payDoc(p, inv.id, "upi", now);
    expect(p.docs.find((d) => d.id === inv.id)!.stage).toBe("paid");
    expect(p.payments[0]!.amount).toBe(11800);
    expect(p.docs.some((d) => d.kind === "receipt" && d.parentId === inv.id)).toBe(true);
    expect(money(p, now).collectedThisMonth).toBe(11800);
    // paying twice does nothing
    expect(payDoc(p, inv.id, "upi", now)).toBe(p);
  });
  test("overdue invoices are counted, reminded and surfaced first", () => {
    let [p, inv] = createDoc(base, { kind: "invoice", title: "Final", client: "Kite Labs", contact: "Kabir Sethi", lines: [{ label: "x", amount: 1000 }], due: addDays(now, -3) }, now);
    p = sendDoc(p, inv.id, now);
    expect(overdueDays(p.docs[0]!, now)).toBe(3);
    expect(money(p, now).overdueCount).toBe(1);
    expect(nextActions(p, now)[0]!.tone).toBe("urgent");
    expect(leeReminder(p.docs[0]!, "Arjun Studio", now)).toContain("3 days ago");
  });
});

describe("what the client sees", () => {
  test("only sent documents for their company, never drafts or cancelled ones", () => {
    let [p, a] = createDoc(base, { kind: "invoice", title: "A", client: "Asha Foods", contact: "Asha", lines: [] }, now);
    let b; [p, b] = createDoc(p, { kind: "invoice", title: "B", client: "Asha Foods", contact: "Asha", lines: [] }, now);
    let c; [p, c] = createDoc(p, { kind: "invoice", title: "C", client: "Other Co", contact: "X", lines: [] }, now);
    p = sendDoc(sendDoc(p, a.id, now), c.id, now);
    p = voidDoc(p, b.id, now);
    expect(docsForClient(p, "asha foods").map((d) => d.title)).toEqual(["A"]);
  });
});

test("paginate clamps the page", () => {
  const r = paginate([1, 2, 3, 4, 5], 9, 2);
  expect(r).toEqual({ items: [5], page: 3, pages: 3 });
});

describe("invoice payment options", () => {
  test("an invoice keeps the payment methods chosen for it, once each", () => {
    const [, inv] = createDoc(base, { kind: "invoice", title: "Milestone", client: "Menon Realty", contact: "Ravi", lines: [{ label: "x", amount: 1000 }], payTo: ["m1", "m2", "m1"] }, now);
    expect(inv.payTo).toEqual(["m1", "m2"]);
  });
  test("only invoices carry payment options", () => {
    const [, prop] = createDoc(base, { kind: "proposal", title: "Site", client: "Menon Realty", contact: "Ravi", lines: [{ label: "x", amount: 1000 }], payTo: ["m1"] }, now);
    expect(prop.payTo).toBeUndefined();
  });
});
