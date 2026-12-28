import { adObjectives, adPlatforms, adStages, contentGoals, contentStages, formats, platforms, playbookSections } from "@/data/marketing";
import { templateKinds } from "@/data/templates";
import { MAX_SERVICES, SERVICE_LENGTH } from "@/data/business";
import { LEE_SKILLS } from "@/data/lee-skills";
import { z } from "zod";
import { LEE_LANGS } from "@/data/lee-languages";
import { supportTopics, integrationName, automations, retiredAutomationIds, retiredIntegrationIds } from "@/data/settings";

const str = z.string().max(16000);
const key = z.string().min(1).max(128);
const number = z.number().finite();
const via = z.enum(["upi", "bank", "card", "netbanking", "cash"]);
const kind = z.enum(["proposal", "contract", "nda", "invoice", "receipt"]);
const count = z.int().min(0).max(1_000_000_000);
const autoMode = z.enum(["off", "ask", "auto"]);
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
    email: z.string().max(320).optional(),
    phone: z.string().max(40).optional(),
    clientId: key.optional(),
    addedAt: z.string().max(40).optional(),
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
    reminder: z.object({ at: str, note: z.string().max(1000).optional() }).optional(),
    parentId: key.optional(),
    projectId: key.optional(),
    milestoneId: key.optional(),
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
    payTo: z.array(key).max(20).optional(),
    note: str.optional(),
    tool: z.string().max(40).optional(),
    intro: str.optional(),
    sections: z
      .array(z.object({ heading: z.string().max(200), items: z.array(z.string().max(2000)).max(100) }))
      .max(30)
      .optional(),
    template: z.enum(["kite", "horizon", "mono", "modern", "corporate", "executive", "aura", "classic", "bold"]).optional(),
    billTo: z
      .object({ email: z.string().max(320), address: z.string().max(1000), gstin: z.string().max(20) })
      .partial()
      .optional(),
    claim: z
      .object({
        at: str,
        via: z.enum(["upi", "bank", "netbanking", "cash"]),
        method: z.string().max(80).optional(),
        ref: z.string().max(100).optional(),
        proof: z.string().max(64).optional(),
      })
      .optional(),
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
  marketing: z.object({
    posts: z
      .array(
        z.object({
          id: key,
          platform: z.enum(platforms),
          title: z.string().max(300),
          day: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
          time: z.string().max(20),
          status: z.enum(contentStages.map((x) => x.id)).optional(),
          format: z.enum(formats).optional(),
          goal: z.enum(contentGoals).optional(),
          notes: z.string().max(3000).optional(),
          link: z.string().max(500).optional(),
          views: count.optional(),
          leads: count.optional(),
        }),
      )
      .max(1000),
    ads: z
      .array(
        z.object({
          id: key,
          name: z.string().max(120),
          platform: z.enum(adPlatforms),
          objective: z.enum(adObjectives),
          status: z.enum(adStages.map((x) => x.id)),
          budget: count,
          spend: count,
          clicks: count,
          leads: count,
          start: z.string().max(10),
          end: z.string().max(10),
          audience: z.string().max(500),
          copy: z.string().max(2000),
          notes: z.string().max(2000),
        }),
      )
      .max(500)
      .optional(),
    goals: z
      .array(
        z.object({
          id: z.string().regex(/^\d{4}-\d{2}$/),
          revenue: count,
          leads: count,
          posts: count,
          note: z.string().max(500),
        }),
      )
      .max(240)
      .optional(),
    playbook: z
      .object({
        ...Object.fromEntries(playbookSections.map((x) => [x.id, z.string().max(4000).optional()])),
        links: z
          .array(z.object({ id: key, label: z.string().max(80), url: z.string().max(500).regex(/^https?:\/\//) }))
          .max(30)
          .optional(),
      })
      .optional(),
    templates: z
      .array(
        z.object({
          id: key,
          kind: z.enum(templateKinds),
          title: z.string().max(120),
          subject: z.string().max(300),
          body: z.string().max(6000),
        }),
      )
      .max(200)
      .optional(),
    asked: z.array(key).max(2000),
    available: z.boolean(),
    referral: z.object({ on: z.boolean(), reward: z.int().min(0).max(1000000) }),
    page: z
      .object({
        slug: z.string().max(40),
        tagline: z.string().max(160),
        city: z.string().max(80),
        services: z.array(z.string().max(40)).max(12),
        published: z.boolean(),
      })
      .optional(),
    hidden: z.array(key).max(2000).optional(),
  }),
  business: z
    .object({ services: z.array(z.string().trim().min(1).max(SERVICE_LENGTH)).max(MAX_SERVICES), gst: z.boolean(), leeOff: z.array(z.enum(LEE_SKILLS)).max(LEE_SKILLS.length), leeAuto: z.object({ reminders: autoMode, enquiries: autoMode, papers: autoMode, meetings: autoMode, reviews: autoMode, summary: z.boolean(), paused: z.boolean() }).partial() })
    .partial(),
  methods: z
    .array(
      z.object({
        id: key,
        kind: z.enum(["card", "upi", "bank", "qr"]),
        label: z.string().max(80),
        detail: z.string().max(200),
        holder: z.string().max(120),
        isDefault: z.boolean().optional(),
      }),
    )
    .max(20),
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
    link: z.string().max(500).regex(/^https:\/\/[^\s]+$/).optional(),
    googleEventId: z.string().max(200).optional(),
    zoomId: z.string().max(40).optional(),
    invited: z.boolean().optional(),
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
      todos: z.array(z.strictObject({ id: key, text: str.min(1), done: z.boolean() })).optional(),
      displayName: str,
      headline: str,
      avatarName: str,
      living: z.boolean(),
      napAfter: number,
      avatar: z.record(key, z.union([str, z.array(str)])),
      leeLang: z.enum(LEE_LANGS),
    })
    .partial(),
  connections: z.record(
    z.enum([...Object.keys(integrationName), ...retiredIntegrationIds]).or(z.never()),
    z.object({ at: str, account: str }),
  ),
  automations: z.record(
    z.enum([...automations.map((i) => i.id), ...retiredAutomationIds]).or(z.never()),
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
        "methods",
        "marketing",
        "business",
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
