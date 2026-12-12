import { z } from "zod";
import { supportTopics, integrations, automations } from "@/data/settings";

const str = z.string().max(16000);
const key = z.string().min(1).max(128);
const number = z.number().finite();
const via = z.enum(["upi", "bank", "card", "netbanking", "cash"]);
const kind = z.enum(["proposal", "contract", "nda", "invoice", "receipt"]);
const shapes = {
  leads: z.object({
    id: key,
    name: str,
    company: str,
    need: str,
    value: number,
    source: z.enum(["LinkedIn", "Referral", "Instagram", "Website", "Upwork"]),
    quality: z.enum(["hot", "warm", "cold"]),
    stage: z.enum(["new", "contacted", "proposal", "won", "lost"]),
    next: str,
    added: str,
    note: str.optional(),
  }),
  docs: z.object({
    id: key,
    clientId: key.optional(),
    kind,
    number: str,
    title: str,
    client: str,
    contact: str,
    leadId: key.optional(),
    parentId: key.optional(),
    stage: z.enum([
      "draft",
      "sent",
      "viewed",
      "signed",
      "changes",
      "declined",
      "paid",
      "void",
    ]),
    needsSignature: z.boolean(),
    lines: z.array(z.object({ id: key, label: str, amount: number })).max(500),
    gstRate: number,
    terms: z.array(str).max(500),
    created: z.iso.datetime(),
    due: str.optional(),
    views: z.int().nonnegative(),
    signedBy: str.optional(),
    signedAt: str.optional(),
    paidAt: str.optional(),
    paidVia: via.optional(),
    note: str.optional(),
    history: z
      .array(
        z.object({ at: str, who: z.enum(["you", "lee", "client"]), text: str }),
      )
      .max(2000),
  }),
  payments: z.object({
    id: key,
    docId: key,
    number: str,
    client: str,
    amount: number,
    via,
    at: str,
  }),
  counters: z.record(kind, z.int().nonnegative()),
  meetings: z.object({
    id: key,
    clientId: str,
    clientName: str,
    company: str,
    title: str,
    start: z.iso.datetime({ offset: true }),
    minutes: number.positive(),
    mode: z.enum(["meet", "zoom", "call", "office"]),
    notes: str,
    status: z.enum(["scheduled", "done", "cancelled", "no-show"]),
    outcome: str.optional(),
  }),
  tickets: z.object({
    id: key,
    topic: z.enum(supportTopics),
    text: str,
    at: str,
    status: z.enum(["open", "answered", "closed"]),
  }),
  profile: z
    .object({
      displayName: str,
      headline: str,
      avatarName: str,
      living: z.boolean(),
      napAfter: number,
      avatar: z.record(key, z.union([str, z.array(str)])),
    })
    .partial(),
  connections: z.record(
    z.enum(integrations.map((i) => i.id)).or(z.never()),
    z.object({ at: str, account: str }),
  ),
  automations: z.record(
    z.enum(automations.map((i) => i.id)).or(z.never()),
    z.boolean(),
  ),
};
export const writes = z
  .array(
    z.strictObject({
      bucket: z.enum(Object.keys(shapes) as (keyof typeof shapes)[]),
      id: key,
      previous: z.uuid().nullable(),
      revision: z.uuid(),
      payload: z.json().nullable(),
    }),
  )
  .min(1)
  .max(100)
  .transform((items, ctx) =>
    items.map((item) => {
      const single = [
        "profile",
        "counters",
        "connections",
        "automations",
      ].includes(item.bucket);
      const result =
        item.payload === null
          ? null
          : shapes[item.bucket].safeParse(item.payload);
      if (
        (single && item.id !== "single") ||
        (!result && !item.previous) ||
        (result &&
          (!result.success ||
            (!single && (result.data as { id: string }).id !== item.id)))
      ) {
        ctx.addIssue({ code: "custom", message: "Invalid record" });
        return z.NEVER;
      }
      return { ...item, payload: result?.data ?? null };
    }),
  );
