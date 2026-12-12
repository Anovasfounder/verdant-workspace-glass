import { expect, it } from "bun:test";
import { writes } from "@/server/records";
import { createDoc, emptyPipeline, payDoc, sendDoc } from "@/data/pipeline";
const row = (bucket: string, id: string, payload: unknown) => ({
  bucket,
  id,
  payload,
  revision: crypto.randomUUID(),
  previous: null,
});
it("accepts an invoice, payment, receipt and number counters in one batch", () => {
  const now = new Date().toISOString();
  const [p, d] = createDoc(
    emptyPipeline,
    {
      clientId: "c1",
      client: "Studio",
      contact: "Person",
      title: "Site",
      kind: "invoice",
      lines: [{ label: "Site", amount: 500 }],
    },
    now,
  );
  const paid = payDoc(sendDoc(p, d.id, now), d.id, "bank", now, "you");
  expect(paid.docs[0]?.clientId).toBe("c1");
  expect(
    writes.parse([
      ...paid.docs.map((x) => row("docs", x.id, x)),
      ...paid.payments.map((x) => row("payments", x.id, x)),
      row("counters", "single", paid.counters),
    ]),
  ).toHaveLength(4);
});
it("rejects malformed records, unauthorized buckets and unversioned deletes", () => {
  for (const x of [
    row("docs", "x", {}),
    row("members", "x", { role: "owner" }),
    row("leads", "x", null),
    row("profile", "other", {}),
    row("tickets", "x", {
      id: "y",
      topic: "Other",
      text: "test",
      status: "open",
      at: "today",
    }),
  ]) {
    expect(writes.safeParse([x]).success).toBe(false);
  }
});
it("supports partial settings and protects the integration allowlist", () => {
  expect(
    writes.safeParse([
      row("connections", "single", {}),
      row("automations", "single", { "meeting-notes": true }),
    ]).success,
  ).toBe(true);
  expect(
    writes.safeParse([row("automations", "single", { unknown: true })]).success,
  ).toBe(false);
});

it("saves a meeting's join link and provider ids, but only an https link", () => {
  const meeting = { id: "m-1", clientId: "c1", clientName: "Asha", company: "Asha Foods", title: "Review", start: "2026-12-14T09:00:00.000Z", minutes: 30, mode: "meet", notes: "", status: "scheduled", link: "https://meet.google.com/abc-defg-hij", googleEventId: "evt123", invited: true };
  expect(writes.safeParse([row("meetings", "m-1", meeting)]).success).toBe(true);
  expect(writes.safeParse([row("meetings", "m-1", { ...meeting, link: "javascript:alert(1)" })]).success).toBe(false);
});
