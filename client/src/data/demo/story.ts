// One finished project in the demo, from first enquiry to handover: Kavya Nair of Bloom Skincare
// asks for a landing page. Both sides tell the same story: /demo (the studio) and
// /demo/client?as=kavya (her portal). Also the sample conversations of the other clients.
// Dates count back from today, like the rest of the demo's paper trail.
import type { ChatKind } from "../chats";
import type { ClientProfile } from "../clients";
import type { Lead } from "../leads";
import type { PDoc, PEvent, PKind, PPayment, Pipeline } from "../pipeline";
import type { ProjectFull, ProjectStages } from "../projects";
import type { StoredProjectFile } from "@/lib/project-files";

export const demoChatsKey = "verdant-demo-chats:v1";
export const demoFilesKey = "verdant-demo-files:v1";

/** `src`: a sample file that is part of the site. Files people attach are kept in their browser. */
export interface DemoMsg { id: string; client: boolean; sent: string; kind: ChatKind; text: string; done?: boolean; amount?: number; file?: { name: string; size: number; mime: string; src?: string } }
export type DemoChats = Record<string, { msgs: DemoMsg[]; seen: { studio?: string; client?: string }; pinned?: boolean }>;
export type DemoFiles = Record<string, { shared: boolean; files: (StoredProjectFile & { src?: string })[] }>;

const DAY = 86_400_000;
const today = Math.floor(Date.now() / DAY) * DAY;
/** `hour` is UTC; 5 is 10:30 in India. */
const at = (days: number, hour = 6, minute = 0) => new Date(today + days * DAY + hour * 3_600_000 + minute * 60_000).toISOString();
const day = (days: number) => at(days).slice(0, 10);
const short = (days: number) => new Date(at(days)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const ev = (days: number, who: PEvent["who"], text: string, hour = 6): PEvent => ({ at: at(days, hour), who, text });

const CLIENT = "kavya", PROJECT = "bloom-lp";
const who = { client: "Bloom Skincare", clientId: CLIENT, contact: "Kavya Nair" };
const need = "Landing page for vitamin C serum launch";

export const storyClient: ClientProfile = {
  id: CLIENT, name: "Kavya Nair", company: "Bloom Skincare", email: "kavya@bloomskincare.example", phone: "+91 98111 20304", city: "Kochi", status: "active", tint: "peach",
  since: new Date(at(-30)).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }), billed: 80240, outstanding: 0,
  contacts: [{ name: "Kavya Nair", role: "Founder" }], tags: ["Landing page"], notes: "Launching a vitamin C serum. Most of her buyers come from Instagram on their phones.",
  chat: [], updates: [{ id: "u1", text: "Final payment received", time: "2 days ago", kind: "payment", at: at(-2, 9) }, { id: "u2", text: "Approved the final page", time: "4 days ago", kind: "project", at: at(-4, 9) }],
  portal: { enabled: true, email: "kavya@bloomskincare.example", permissions: ["projects", "approve", "revisions", "documents", "payments", "messages"] },
};

const storyLead: Lead = {
  id: "l-kavya", name: "Kavya Nair", company: "Bloom Skincare", email: storyClient.email, phone: storyClient.phone, clientId: CLIENT, need, value: 60000,
  source: "Instagram", quality: "hot", stage: "won", next: "Delivered", added: "4w ago", addedAt: at(-30, 5), note: "One long page with a Razorpay buy button. Traffic comes from Instagram, so phones first.",
};

const task = (id: string, name: string) => ({ id, name, done: true });
const done = (position: number, ...names: string[]) => ({ status: "completed" as const, progress: 100, position, tasks: names.map((n, i) => task(`t${position}${i}`, n)) });
const stageDetails: ProjectStages = {
  Discovery: done(0, "Kick-off call", "Page plan agreed"),
  Design: done(1, "Desktop page", "Phone page"),
  Build: done(2, "Page built", "Razorpay buy button", "Skin quiz"),
  Testing: done(3, "Test order placed", "Checked on 4 phones"),
  Launch: done(4, "Domain connected", "Handover notes sent"),
};

export const storyProject: ProjectFull = {
  id: PROJECT, name: "Serum launch page", clientId: CLIENT, client: "Bloom Skincare", type: "Website", status: "completed", stage: "Launch", progress: 100, priority: "high",
  start: short(-24), due: short(-2), startDate: day(-24), dueDate: day(-2), createdAt: short(-24), stageDetails,
  brief: "One landing page for the vitamin C serum launch, built for phones and Instagram traffic, with a Razorpay buy button.",
  deliverables: ["Landing page design, desktop and phone", "Built and hosted page", "Razorpay buy button", "Handover notes"],
  requirements: [{ id: "r1", text: "Loads fast on mobile data", done: true }, { id: "r2", text: "Razorpay checkout with UPI", done: true }, { id: "r3", text: "Kavya can edit the text herself", done: true }],
  links: [{ label: "Live page", url: "https://example.com/bloom-serum" }, { label: "Preview", url: "https://example.com/bloom-serum/preview" }],
  tags: ["Landing page"], commitments: { revisions: 2, revisionsUsed: 2, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "Client portal", meetings: "Weekly call" },
  quote: { items: [{ id: "q1", label: "Discovery & content plan", qty: 1, rate: 12000 }, { id: "q2", label: "Design", qty: 1, rate: 21000 }, { id: "q3", label: "Build", qty: 1, rate: 21000 }, { id: "q4", label: "Launch", qty: 1, rate: 6000 }], gst: true, discount: 0 },
  milestones: [{ id: "ms1", label: "Advance", share: 50, due: short(-24), status: "paid" }, { id: "ms2", label: "On launch", share: 50, due: short(-2), status: "paid" }],
  paymentTerms: "Net 7", files: [], team: ["m-sana", "m-rohan"], lead: "m-sana",
};

/* ---------- the paper trail ---------- */
const terms: Record<PKind, string[]> = {
  proposal: ["Valid for 14 days.", "Includes 2 rounds of revisions.", "50% advance to start, 50% on launch."],
  contract: ["Work starts once the advance is paid.", "2 revision rounds included; extra rounds billed at ₹2,500 each.", "You own the final files once paid in full."],
  nda: [], invoice: ["Pay by UPI or bank transfer.", "Please quote the invoice number with your payment."], receipt: ["Thank you. This receipt confirms your payment."],
};
const phases = (p: string) => storyProject.quote.items.map((i) => ({ id: `${p}-${i.id}`, label: i.label, amount: i.rate }));
const doc = (d: Pick<PDoc, "id" | "kind" | "number" | "title" | "stage" | "lines" | "created" | "history"> & Partial<PDoc>): PDoc => ({ ...who, needsSignature: false, gstRate: 0.18, terms: terms[d.kind], views: 1, ...d });
/** A paid invoice with its receipt and payment, numbered from the demo's counters. */
function paid(inv: number, rct: number, title: string, amount: number, sent: number, on: number, ref: string, extra: Partial<PDoc>): { docs: PDoc[]; payment: PPayment } {
  const id = `st-inv-${inv}`, number = `INV-0${inv}`, lines = [{ id: `${id}-1`, label: title, amount }];
  return {
    docs: [
      doc({ id: `st-rct-${rct}`, kind: "receipt", number: `RCT-0${rct}`, title: `Payment for ${number}`, stage: "paid", lines, created: at(on, 9), views: 0, parentId: id, paidAt: at(on, 9), paidVia: "upi", history: [ev(on, "lee", `Issued automatically for ${number}`, 9)] }),
      doc({ id, kind: "invoice", number, title, stage: "paid", lines, created: at(sent), due: at(sent + 7), payTo: ["m2"], paidAt: at(on, 9), paidVia: "upi",
        claim: { at: at(on, 8), via: "upi", method: "UPI", ref }, projectId: PROJECT, ...extra,
        history: [ev(sent, "you", "Created", 5), ev(sent, "you", "Sent by client portal"), ev(on, "client", "Opened by client", 7), ev(on, "client", "Says it is paid", 8), ev(on, "you", "Payment recorded (UPI)", 9)] }),
    ],
    payment: { id: `pay-${id}`, docId: id, number, client: who.client, amount: Math.round(amount * 1.18), via: "upi", at: at(on, 9) },
  };
}
const advance = paid(16, 14, `50% advance for ${need}`, 30000, -26, -25, "435512907714", { milestoneId: "ms1", parentId: "st-pro-9", leadId: "l-kavya" });
const extra = paid(17, 15, "Skin quiz section", 8000, -13, -12, "436844120953", { tool: "request", intro: "Added to Serum launch page at your request." });
const final = paid(18, 16, "On launch · Serum launch page", 30000, -3, -2, "438120664187", { milestoneId: "ms2" });

const docs: PDoc[] = [
  doc({ id: "st-han-1", kind: "contract", tool: "handover", number: "CON-006", title: "Handover · Serum launch page", stage: "signed", needsSignature: true, signedBy: "Kavya Nair", signedAt: at(-2, 13), lines: [], gstRate: 0, created: at(-2, 10),
    intro: "Your page is live and everything is yours. Keep this note somewhere safe.",
    sections: [{ heading: "What you have", items: ["Live page: https://example.com/bloom-serum", "Page editor login, sent in Messages", "Orders in your own Razorpay account"] }, { heading: "Support", items: ["14 days of free fixes from launch"] }],
    terms: [], history: [ev(-2, "you", "Created", 10), ev(-2, "you", "Sent by client portal", 10), ev(-2, "client", "Opened by client", 12), ev(-2, "client", "Signed by Kavya Nair", 13)] }),
  ...final.docs, ...extra.docs, ...advance.docs,
  doc({ id: "st-con-5", kind: "contract", number: "CON-005", title: need, stage: "signed", needsSignature: true, lines: phases("c"), created: at(-26), parentId: "st-pro-9", leadId: "l-kavya", signedBy: "Kavya Nair", signedAt: at(-26, 10),
    history: [ev(-26, "lee", "Drafted by Lee", 5), ev(-26, "you", "Sent by client portal"), ev(-26, "client", "Opened by client", 9), ev(-26, "client", "Signed by Kavya Nair", 10)] }),
  doc({ id: "st-pro-9", kind: "proposal", number: "PRO-009", title: need, stage: "signed", needsSignature: true, lines: phases("p"), created: at(-29), due: at(-15), leadId: "l-kavya", signedBy: "Kavya Nair", signedAt: at(-27, 9),
    note: "Can you add the Razorpay buy button to the scope?", sections: [{ heading: "What you get", items: storyProject.deliverables }],
    history: [ev(-29, "lee", "Drafted by Lee from the enquiry", 5), ev(-29, "you", "Sent by client portal"), ev(-29, "client", "Opened by client", 11), ev(-28, "client", "Asked for changes: “Can you add the Razorpay buy button to the scope?”"), ev(-28, "you", "Revised and resent by client portal", 9), ev(-27, "client", "Signed by Kavya Nair", 9)] }),
];
export const storyPipeline = { lead: storyLead, docs, payments: [final.payment, extra.payment, advance.payment], counts: { proposal: 1, contract: 2, nda: 0, invoice: 3, receipt: 3 } satisfies Record<PKind, number> };

/** Adds the story to a paper trail once. Its document numbers continue from the trail's own. */
export function withStory(p: Pipeline): Pipeline {
  if (p.leads.some((l) => l.id === storyLead.id)) return p;
  const kindOf: Record<string, PKind> = { PRO: "proposal", CON: "contract", INV: "invoice", RCT: "receipt" };
  const base: Record<PKind, number> = { proposal: 8, contract: 4, nda: 2, invoice: 15, receipt: 13 };
  const renumber = <T,>(x: T): T => JSON.parse(JSON.stringify(x).replace(/\b(PRO|CON|INV|RCT)-(\d{3})\b/g, (_, k: string, n: string) => `${k}-${String(Number(n) - base[kindOf[k]!] + p.counters[kindOf[k]!]).padStart(3, "0")}`)) as T;
  const { lead, docs: d, payments, counts } = storyPipeline;
  return {
    leads: [...p.leads, lead], docs: [...renumber(d), ...p.docs], payments: [...renumber(payments), ...p.payments],
    counters: Object.fromEntries((Object.keys(p.counters) as PKind[]).map((k) => [k, p.counters[k] + counts[k]])) as Record<PKind, number>,
  };
}

/* ---------- files ---------- */
const sample = (name: string, size: number, mime = "image/jpeg") => ({ name, size, mime, src: `/demo/bloom/${name}` });
const file = (id: string, name: string, src: string, size: number, days: number, status: StoredProjectFile["status"], more: Partial<StoredProjectFile> = {}): DemoFiles[string]["files"][number] => ({
  id, name, size, mime: src.endsWith(".txt") ? "text/plain" : "image/jpeg", kind: src.endsWith(".txt") ? "other" : "design", status, note: null, uploadedBy: "m-sana", uploader: "Sana Iqbal",
  createdAt: at(days, 7), decidedAt: status === "approved" || status === "changes" ? at(days + 1, 7) : null, src: `/demo/bloom/${src}`, ...more,
});
export const storyFiles: DemoFiles = {
  [PROJECT]: { shared: true, files: [
    file("bf-notes", "Handover notes.txt", "handover-notes.txt", 263, -2, "shared"),
    file("bf-quiz", "Skin quiz.jpg", "skin-quiz.jpg", 36874, -10, "approved"),
    file("bf-phone", "Landing page, phone.jpg", "home-phone.jpg", 35689, -8, "approved"),
    file("bf-v2", "Landing page v2.jpg", "home-v2.jpg", 55131, -14, "approved"),
    file("bf-v1", "Landing page v1.jpg", "home-v1.jpg", 52622, -18, "changes", { note: "Too quiet for a launch. Bigger headline, warmer colours and a buy button I can't miss. Photo of the bottle is in Messages." }),
    file("bf-copy", "Page copy.txt", "page-copy.txt", 387, -19, "shared"),
  ] },
};

/* ---------- conversations ---------- */
let n = 0;
const msg = (days: number, hour: number, client: boolean, text: string, more: Partial<DemoMsg> = {}): DemoMsg => ({ id: `dm-${++n}`, client, sent: at(days, hour, n % 60), kind: "normal", text, ...more });
const read = (msgs: DemoMsg[], unread = 0): DemoChats[string] => ({ msgs, seen: { studio: msgs[msgs.length - 1 - unread]?.sent ?? "", client: msgs[msgs.length - 1]?.sent ?? "" } });

export const demoChatSeeds: DemoChats = {
  [CLIENT]: read([
    msg(-27, 9, true, "Signed! So excited to get this going."),
    msg(-27, 10, false, "Welcome aboard, Kavya. The contract and the advance invoice are in your portal."),
    msg(-25, 8, true, "Advance paid by UPI. UTR 435512907714."),
    msg(-24, 5, false, "Kick-off done. Page plan is agreed and design starts today.", { kind: "update" }),
    msg(-18, 7, false, "First version of the page is in Projects for you to look at."),
    msg(-17, 6, true, "packshot.jpg", { file: sample("packshot.jpg", 17037) }),
    msg(-17, 7, true, "Design: Too quiet for a launch. Use the warm orange from this bottle photo, make the headline bigger, and make the buy button impossible to miss.", { kind: "revision", done: true }),
    msg(-14, 7, false, "Version 2 is ready: warm orange, 76px headline and a big buy button. Preview: https://example.com/bloom-serum/preview", { kind: "update" }),
    msg(-13, 6, true, "Love it! Extra idea: a short skin quiz that suggests how to use the serum. Can you add it?"),
    msg(-13, 7, false, "Yes. It's outside the original scope, so I've sent a payment request for ₹8,000 + GST. I'll start once it's paid."),
    msg(-12, 8, true, "Paid!"),
    msg(-9, 6, true, "Text: Change “No sting” to “No sting, no smell” in the first line.", { kind: "revision", done: true }),
    msg(-8, 7, false, "Changed, and the phone version is up for approval too.", { kind: "update" }),
    msg(-4, 9, true, "Approved everything. Let's launch!"),
    msg(-3, 7, false, "The page is live: https://example.com/bloom-serum The final invoice is in Payments.", { kind: "update" }),
    msg(-2, 8, true, "Paid the final part. 11 orders already!"),
    msg(-2, 10, false, "That's brilliant. Handover notes are in Projects, and fixes are free for 14 days."),
  ]),
  asha: { ...read([
    msg(-4, 4, false, "Hi Asha! The product page is ready for you to look at."),
    msg(-4, 5, true, "Loved the new product page 😍"),
    msg(-3, 5, true, "Use our darker green on the header.", { kind: "revision", done: true }),
    msg(-3, 9, false, "Done. The header is live on the preview link."),
    msg(-2, 6, false, "Backend is 60% done. Payments are next.", { kind: "update" }),
    msg(-1, 6, true, "Can the Add to cart button be bigger on phones?", { kind: "revision" }),
    msg(-1, 7, true, "Will pay the invoice by Friday, promise 🙏"),
  ], 2), pinned: true },
  meera: read([
    msg(-2, 6, true, "Payment sent 🙌", { kind: "payment", amount: 24000 }),
    msg(-2, 7, false, "Received, thank you Meera!"),
    msg(-1, 6, false, "Final check tomorrow, then your site goes live.", { kind: "update" }),
  ]),
  kunal: read([
    msg(-5, 6, false, "Design has started. First screens on Friday.", { kind: "update" }),
    msg(-1, 6, true, "Can we add a dark mode option?", { kind: "revision" }),
    msg(-1, 7, true, "Also, just viewed the contract."),
  ], 1),
  ravi: read([msg(-2, 6, true, "What would a 5-page site cost?"), msg(-2, 7, false, "Sending a proposal today!")]),
};

/* ---------- browsers that already have a changed demo ---------- */
/** Adds the story to demo data saved earlier in this browser, without touching anything else in it. */
export function mergeStory(store: Pick<Storage, "getItem" | "setItem">, keys: { pipeline: string; projects: string; clients: string }) {
  const add = <T,>(key: string, f: (v: T) => T) => {
    const raw = store.getItem(`${key}:account:demo`);
    if (raw) store.setItem(`${key}:account:demo`, JSON.stringify(f(JSON.parse(raw) as T)));
  };
  try {
    if (store.getItem("verdant-demo-story:v1")) return;
    add<Pipeline>(keys.pipeline, withStory);
    add<ProjectFull[]>(keys.projects, (l) => (l.some((p) => p.id === storyProject.id) ? l : [...l, storyProject]));
    add<ClientProfile[]>(keys.clients, (l) => (l.some((c) => c.id === storyClient.id) ? l : [...l, storyClient]));
    store.setItem("verdant-demo-story:v1", "1");
  } catch { /* private mode, or data we can't read: the demo starts from its samples */ }
}
