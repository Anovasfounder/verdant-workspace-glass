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
