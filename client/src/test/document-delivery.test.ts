import { expect, test } from "bun:test";
import { documentShareLinks, portalDestination } from "@/lib/document-links";
import { claimPaid, confirmClaim, createDoc, emptyPipeline, nextActions, nudgeDoc, requestChanges, sendDoc } from "@/data/pipeline";
import { withDocs } from "@/lib/client-view";
import { emptyWorkspace } from "@/data/workspace";

const now = "2026-12-01T12:00:00.000Z";
const [initial, doc] = createDoc(emptyPipeline, {
  kind: "invoice", title: "Build", clientId: "c1", client: "Agency", contact: "Meera",
  due: "2026-11-01T12:00:00.000Z", lines: [{ label: "Work", amount: 100 }],
  template: "executive", billTo: { email: "test@example.org" },
}, now);

test("approval forwards only the document id to the portal", () => {
  expect(portalDestination(undefined)).toBe("/portal");
  expect(portalDestination(["a", "b"])).toBe("/portal");
  expect(portalDestination("a&sheet=messages")).toBe("/portal?sheet=documents&doc=a%26sheet%3Dmessages");
  const link = "https://example.org/c/token?doc=abc";
  const drafts = documentShareLinks(link, "INV-100", "test@example.org");
  expect(new URL(drafts.email).searchParams.get("body")).toContain(link);
  expect(new URL(drafts.whatsapp).searchParams.get("text")).toContain(link);
});

test("claimed invoices go to review, stay out of reminders and issue one matching receipt", () => {
  const p = sendDoc(initial, doc.id, now);
  const claimed = claimPaid(p, doc.id, { via: "bank" }, now);
  expect(nextActions(claimed, now).map((a) => a.run)).toEqual([{ type: "open", id: doc.id }]);
  expect(nudgeDoc(claimed, doc.id, now)).toBe(claimed);
  const paid = confirmClaim(claimed, doc.id, now);
  expect(confirmClaim(paid, doc.id, now)).toBe(paid);
  expect(paid.docs[0]).toMatchObject({ kind: "receipt", template: doc.template, billTo: doc.billTo, clientId: doc.clientId });
  expect(paid.payments).toHaveLength(1);
});

test("the overview displays the payable invoice and clears it after a payment report", () => {
  const data = { ...emptyWorkspace, client: { ...emptyWorkspace.client, amountDue: { amount: 900, invoice: "Unrelated plan", due: "", paid: 0 } } };
  const p = sendDoc(initial, doc.id, now);
  expect(withDocs(data, p.docs).client.amountDue).toMatchObject({ invoice: doc.number, amount: 118 });
  expect(withDocs(data, claimPaid(p, doc.id, { via: "upi" }, now).docs).client.amountDue).toBeNull();
});

test("publishing a revision clears the previous reminder", () => {
  const [p, agreement] = createDoc(emptyPipeline, { kind: "contract", title: "Scope", client: "Agency", contact: "Meera", lines: [] }, now);
  const reminded = nudgeDoc(sendDoc(p, agreement.id, now), agreement.id, now, "Review this");
  const revised = sendDoc(requestChanges(reminded, agreement.id, "New scope", now), agreement.id, now);
  expect(revised.docs[0]!.reminder).toBeUndefined();
});
