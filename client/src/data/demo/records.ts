// Sample records for the /demo design reference: Arjun Studio (an agency) and its client Asha Foods.
// Nothing outside data/demo and the /demo routes should import this file.
import type { Activity, SearchItem } from "../activity";
import type { Thread } from "../chats";
import type { CMsg } from "../clientMessages";
import type { ClientPayment, Instalment, PaymentRequest } from "../clientPayments";
import type { Deliverable, Phase } from "../clientProjects";
import type { ClientProfile } from "../clients";
import type { ClientDoc } from "../documents";
import type { FDoc } from "../freelancerDocs";
import type { ActionItem, Notice, Stat } from "../home";
import type { Lead } from "../leads";
import type { MonthActual, ReviewAsk, Testimonial, Workboard } from "../marketing";
import type { ClientRequest, Payment, PayMethod, SentItem, Withdrawal } from "../money";
import type { Commitments, ProjectFull } from "../projects";
import { roles, type Member } from "../team";
import type { Moment } from "../welcome";

// ---- from activity.ts
export const freelancerActivity: Activity[] = [
  { id: "a1", subject: "Proposal", verb: "accepted by Asha", time: "12min ago", icon: "sign", thumb: "signed", sheet: "documents", unread: true },
  { id: "a2", subject: "₹24,000", verb: "received from Meera", time: "1h ago", icon: "paid", thumb: "receipt", sheet: "money", unread: true },
  { id: "a3", subject: "Contract v2", verb: "viewed by Kunal", time: "3h ago", icon: "view", thumb: "doc", sheet: "documents", unread: true },
  { id: "a4", subject: "New lead", verb: "from LinkedIn", time: "Yesterday", icon: "lead", thumb: "lead", sheet: "leads", unread: true },
  { id: "a5", subject: "2 revisions", verb: "requested on Online store", time: "Yesterday", icon: "revision", thumb: "photos", sheet: "chats" },
];

export const clientActivity: Activity[] = [
  { id: "c1", subject: "Homepage v3", verb: "delivered", time: "20min ago", icon: "upload", thumb: "photos", sheet: "projects", unread: true },
  { id: "c2", subject: "Contract v2", verb: "ready to sign", time: "2h ago", icon: "sign", thumb: "signed", sheet: "documents", unread: true },
  { id: "c3", subject: "INV-015", verb: "payment requested", time: "5 days ago", icon: "paid", thumb: "receipt", sheet: "payments", unread: true },
  { id: "c4", subject: "Arjun", verb: "replied about the gateway", time: "2 days ago", icon: "message", thumb: "chat", sheet: "messages", unread: true },
  { id: "c5", subject: "Revision #1", verb: "completed", time: "Yesterday", icon: "revision", thumb: "doc", sheet: "projects" },
];
export const freelancerSearch: SearchItem[] = [
  { id: "s1", label: "Asha Foods", sub: "Client · Online store", kind: "client", sheet: "clients" },
  { id: "s2", label: "Meera Interiors", sub: "Client · Brand website", kind: "client", sheet: "clients" },
  { id: "s3", label: "Kunal Fitness", sub: "Client · Booking web app", kind: "client", sheet: "clients" },
  { id: "s4", label: "Ravi Menon", sub: "Lead · Menon Realty · Proposal", kind: "lead", sheet: "leads" },
  { id: "s5", label: "Dev Kapoor", sub: "Lead · Kapoor Labs · New", kind: "lead", sheet: "leads" },
  { id: "s6", label: "Nisha Rao", sub: "Lead · Rao Jewels · Proposal", kind: "lead", sheet: "leads" },
  { id: "s7", label: "Contract v2 · Asha Foods", sub: "Document · Waiting for signature", kind: "document", sheet: "documents" },
  { id: "s8", label: "Proposal · Nimbus Co.", sub: "Document · Sent 26 Nov", kind: "document", sheet: "documents" },
  { id: "s9", label: "INV-014 · Kite Labs", sub: "Invoice · ₹18,500 · Overdue", kind: "invoice", sheet: "money" },
  { id: "s10", label: "INV-015 · Asha Foods", sub: "Invoice · ₹24,000 · Due 2 Dec", kind: "invoice", sheet: "money" },
  { id: "s11", label: "Marketing", sub: "Public page, posts, reviews", kind: "section", sheet: "marketing" },
  { id: "s12", label: "Tools", sub: "Generate proposals, invoices, NDAs", kind: "section", sheet: "tools" },
  { id: "s13", label: "Chats", sub: "Messages, revisions, updates", kind: "section", sheet: "chats" },
];

// ---- from chats.ts
export const threadsSeed: Thread[] = [
  { id: "t1", name: "Asha Iyer", company: "Asha Foods", project: "Online store", online: true, pinned: true, unread: 2, tint: "mint", messages: [
    { id: "m1", from: "them", kind: "normal", text: "Hi Arjun! Loved the new product page 😍", time: "9:12" },
    { id: "m2", from: "me", kind: "normal", text: "Thank you! Checkout comes next.", time: "9:14" },
    { id: "m3", from: "them", kind: "revision", text: "Can the Add to cart button be bigger on phones?", time: "9:20", status: "open", round: 2 },
    { id: "m4", from: "them", kind: "revision", text: "Use our darker green on the header.", time: "9:21", status: "done", round: 1 },
    { id: "m5", from: "me", kind: "update", text: "Backend milestone 60% done — payments wired next.", time: "10:02" },
    { id: "m6", from: "me", kind: "payment", text: "Invoice 014 sent", time: "Yesterday", amount: 18000 },
    { id: "m7", from: "them", kind: "normal", text: "Will pay by Friday, promise 🙏", time: "10:30" },
  ]},
  { id: "t2", name: "Meera Kapoor", company: "Meera Interiors", project: "Brand website", unread: 0, tint: "lime", messages: [
    { id: "m1", from: "them", kind: "payment", text: "Paid via UPI", time: "1h", amount: 24000 },
    { id: "m2", from: "me", kind: "normal", text: "Received, thank you Meera!", time: "1h" },
    { id: "m3", from: "me", kind: "update", text: "Site goes live on 4 Dec. Final check tomorrow.", time: "45m" },
  ]},
  { id: "t3", name: "Kunal Shah", company: "Kunal Fitness", project: "Booking web app", online: true, unread: 1, tint: "peach", messages: [
    { id: "m1", from: "me", kind: "update", text: "Design phase started — first screens Friday.", time: "Mon" },
    { id: "m2", from: "them", kind: "revision", text: "Can we add a dark mode option?", time: "11:40", status: "open", round: 1 },
    { id: "m3", from: "them", kind: "normal", text: "Also, just viewed the contract.", time: "11:42" },
  ]},
  { id: "t4", name: "Ravi Menon", company: "Menon Realty", project: "Lead · Website", unread: 0, tint: "rose", messages: [
    { id: "m1", from: "them", kind: "normal", text: "What would a 5-page site cost?", time: "Tue" },
    { id: "m2", from: "me", kind: "normal", text: "Sending a proposal today!", time: "Tue" },
  ]},
];

// ---- from client.ts
export const clientUser = { name: "Asha", company: "Asha Foods", freelancer: "Arjun Studio" };

export const clientActions: ActionItem[] = [
  { id: "c1", kind: "Invoice", meta: "Advance invoice • Due in 2 days", title: "Pay ₹24,000 advance", cta: "Pay now" },
  { id: "c2", kind: "Revision", meta: "Contract v2 • Online store", title: "Review & accept contract", cta: "Review" },
  { id: "c3", kind: "Follow-up", meta: "Frontend delivery • Ready for you", title: "Approve the new homepage", cta: "Approve" },
];

export const milestones: { id: string; name: string; done: boolean; current?: boolean }[] = [
  { id: "m1", name: "Design", done: true },
  { id: "m2", name: "Frontend", done: true },
  { id: "m3", name: "Backend", done: false, current: true },
  { id: "m4", name: "Launch", done: false },
];

export const currentProject = { name: "Online store", progress: 60, start: "2 Nov", due: "20 Dec", revisionsUsed: 1, revisionsIncluded: 2 };

/** The client sample data is written as of this day ("Due in 2 days" for 2 Dec). */
export const clientToday = new Date(2026, 10, 30);

export const amountDue = { amount: 24000, invoice: "INV-015", due: "2 Dec", paid: 36000 };

export const clientUpdates: Notice[] = [
  { id: "u1", text: "Arjun delivered the new homepage", time: "20m ago", tone: "success" },
  { id: "u2", text: "Contract v2 is ready for review", time: "2h ago", tone: "info" },
  { id: "u3", text: "Your revision #1 was completed", time: "Yesterday", tone: "success" },
  { id: "u4", text: "New message about payment gateway", time: "2 days ago", tone: "neutral" },
];

export const files = [
  { id: "f1", name: "Homepage_v3.fig", meta: "Design · 4.2 MB", tag: "New" },
  { id: "f2", name: "Contract_v2.pdf", meta: "Document · 320 KB", tag: "Review" },
  { id: "f3", name: "Brand_assets.zip", meta: "Files · 18 MB", tag: "" },
];

export const aiSuggestions = ["When will my project be done?", "What do I owe right now?", "How many revisions are left?", "Summarise the contract"];

export const aiAnswers: Record<string, string> = {
  "When will my project be done?": "Your Online store is 60% done. Backend is in progress now and launch is planned for 20 Dec.",
  "What do I owe right now?": "You have one open invoice: INV-015 for ₹24,000, due on 2 Dec. You've already paid ₹36,000.",
  "How many revisions are left?": "You've used 1 of 2 included revisions, so 1 is left. Extra rounds may be charged as per the contract.",
  "Summarise the contract": "Contract v2 covers design, frontend, backend and launch for ₹60,000, with 2 revisions included and a 40% advance.",
};

export const clientStats: Stat[] = [
  { id: "progress", label: "Project progress", value: 60, note: "Backend in progress", tint: "mint", trend: [5,12,20,28,40,52,60] },
  { id: "paid", label: "Paid so far", value: 36000, prefix: "₹", note: "2 of 3 invoices", tint: "lime", trend: [0,0,12,12,24,24,36] },
  { id: "due", label: "Amount due", value: 24000, prefix: "₹", note: "Due 2 Dec", tint: "peach", trend: [10,14,12,18,20,22,24] },
  { id: "reviews", label: "Waiting on you", value: 3, note: "Approvals & reviews", tint: "rose", trend: [1,2,1,3,2,4,3] },
];

// ---- from clientMessages.ts
export const chatWith = { name: "Arjun Mehta", studio: "Arjun Studio", online: true, replies: "Usually replies in an hour" };

export const cMessages: CMsg[] = [
  { id: "m1", from: "them", kind: "text", text: "Hi Asha! The product page is ready for you to look at.", time: "10:02", day: "Friday" },
  { id: "m2", from: "me", kind: "revision", text: "Can the Add to cart button be bigger on phones?", time: "10:20", day: "Friday", round: 1, status: "done" },
  { id: "m3", from: "them", kind: "text", text: "Done ✅ Also used your darker green on the header.", time: "15:40", day: "Friday" },
  { id: "m4", from: "them", kind: "payment", text: "Payment request for the last part", time: "11:15", day: "25 Nov", title: "Backend & launch", amount: 24000, invoice: "INV-015" },
  { id: "m5", from: "me", kind: "text", text: "Got it, will pay before the due date. Can we add a payment gateway too?", time: "11:30", day: "25 Nov" },
  { id: "m6", from: "them", kind: "text", text: "Yes! Razorpay is already in the backend plan. Setting it up this week.", time: "12:05", day: "Yesterday" },
  { id: "m7", from: "them", kind: "file", text: "Contract_v2.pdf", time: "09:10", day: "Today", meta: "Updated with the gateway · 320 KB" },
  { id: "m8", from: "them", kind: "delivery", text: "New homepage is live on the preview link", time: "09:40", day: "Today", title: "Homepage v3" },
];
export const autoReplies: Record<string, string> = {
  "Looks great! ✅": "Thank you! I'll mark it approved and move on to checkout.",
  "When is launch?": "We're on track for Sunday, 20 Dec 🎉",
  "Can we talk today?": "Sure, how about 5 PM? I'll send a call link.",
  "Please call me": "Calling you in 10 minutes 📞",
};
export const fallbackReply = "Got it, I'll get back to you shortly.";

// ---- from clientPayments.ts
export const paymentProject = { name: "Online store", contractTotal: 60000, freelancer: "Arjun Studio", payee: "Arjun Mehta", gstin: "27ABCPM1234F1Z5" };
export const paymentRequest: PaymentRequest = {
  id: "pr-015",
  invoice: amountDue.invoice,
  title: "Backend & launch",
  milestone: "Part 3 of 3",
  amount: amountDue.amount,
  gstRate: 0.18,
  issued: "25 Nov",
  due: amountDue.due,
  note: "Hi Asha, this is the last part for the online store. It covers the backend, payment gateway setup and launch on 20 Dec. Thanks for being so quick with approvals!",
  lines: [
    { label: "Backend & product catalogue", amount: 12339 },
    { label: "Payment gateway setup", amount: 5000 },
    { label: "Launch & 2 weeks support", amount: 3000 },
  ],
};

export const plan: Instalment[] = [
  { id: "i1", label: "Design", share: 30, amount: 18000, status: "paid", invoice: "INV-011", date: "15 Oct" },
  { id: "i2", label: "Frontend", share: 30, amount: 18000, status: "paid", invoice: "INV-013", date: "4 Nov" },
  { id: "i3", label: "Backend & launch", share: 40, amount: amountDue.amount, status: "due", invoice: amountDue.invoice, date: amountDue.due },
];

export const history: ClientPayment[] = [
  { id: "h2", invoice: "INV-013", title: "Frontend", amount: 18000, via: "upi", viaDetail: "asha@okicici", date: "4 Nov", ref: "UPI 431809265517", receipt: "RCPT-0013" },
  { id: "h1", invoice: "INV-011", title: "Design", amount: 18000, via: "netbanking", viaDetail: "HDFC Bank", date: "15 Oct", ref: "NB 88210457", receipt: "RCPT-0011" },
];
export const payeeBank = { name: "Arjun Studio", bank: "ICICI Bank", account: "0012 3456 3390", ifsc: "ICIC0001234", upi: "arjun@okhdfc" };

// ---- from clientProjects.ts
export const clientProject = { ...currentProject, freelancer: "Arjun Studio", lead: "Arjun Mehta", nextCall: "Sat, 12 Dec · 11:00 AM" };

export const phases: Phase[] = [
  { id: "p1", name: "Design", headline: "Look, homepage & product page", status: "done", when: "Oct", summary: "Brand look, homepage and product page designs.", tasks: [
    { id: "t1", name: "Moodboard & colours", done: true }, { id: "t2", name: "Homepage design", done: true }, { id: "t3", name: "Product page design", done: true },
  ] },
  { id: "p2", name: "Frontend", headline: "Pages for phone & desktop", status: "done", when: "Nov", summary: "Pages built for phone and desktop.", tasks: [
    { id: "t4", name: "Homepage build", done: true }, { id: "t5", name: "Product & category pages", done: true }, { id: "t6", name: "Mobile layout", done: true },
  ] },
  { id: "p3", name: "Backend", headline: "Products, cart & payments", status: "current", owner: "arjun", when: "Now", summary: "Products, cart, checkout and payments working end to end.", tasks: [
    { id: "t7", name: "Product catalogue (20 items)", done: true }, { id: "t8", name: "Cart & checkout", done: false, progress: 70 },
    { id: "t9", name: "Payment gateway", done: false, progress: 20 }, { id: "t10", name: "Order emails", done: false },
  ] },
  { id: "p4", name: "Launch", headline: "Go live & 2 weeks support", status: "next", owner: "you", when: "20 Dec", summary: "Go live, test real orders, two weeks of support.", tasks: [
    { id: "t11", name: "Domain & hosting", done: false }, { id: "t12", name: "Test orders", done: false }, { id: "t13", name: "Go live", done: false },
  ] },
];

export const deliverables: Deliverable[] = [
  { id: "d1", name: "Homepage v3", phase: "Frontend", date: "Today", status: "review", tone: ["oklch(0.86 0.1 150)", "oklch(0.55 0.12 155)"] },
  { id: "d2", name: "Product page", phase: "Frontend", date: "22 Nov", status: "approved", tone: ["oklch(0.9 0.08 75)", "oklch(0.68 0.14 55)"] },
  { id: "d3", name: "Mobile checkout", phase: "Frontend", date: "18 Nov", status: "approved", tone: ["oklch(0.88 0.06 240)", "oklch(0.6 0.12 250)"] },
  { id: "d4", name: "Brand assets", phase: "Design", date: "18 Oct", status: "approved", tone: ["oklch(0.9 0.06 300)", "oklch(0.6 0.15 300)"] },
];

// ---- from clients.ts
export const clientProfiles: ClientProfile[] = [
  { id: "asha", portal: { enabled: true, email: "asha@ashafoods.in", permissions: ["projects", "approve", "revisions", "documents", "payments", "messages"] },
    name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in", phone: "+91 98200 11223", city: "Pune", status: "active", tint: "mint", since: "Aug 2026",
    billed: 60000, outstanding: 24000, project: { name: "Online store", stage: "Backend", progress: 60, due: "12 Dec" },
    contacts: [{ name: "Asha Rao", role: "Owner" }, { name: "Vikram", role: "Operations" }], tags: ["E-commerce", "Retainer"],
    notes: "Prefers WhatsApp for quick questions. Pays on time after a reminder.",
    chat: [
      { id: "1", from: "them", text: "Hi Arjun, the homepage looks lovely!", time: "10:12" },
      { id: "2", from: "me", text: "Thanks Asha! Backend starts this week.", time: "10:15" },
      { id: "3", from: "them", text: "Can we add a payment gateway too?", time: "10:20" },
    ],
    updates: [
      { id: "u1", text: "Accepted proposal for Online store", time: "12m ago", kind: "doc" },
      { id: "u2", text: "Invoice 014 is 5 days late", time: "Today", kind: "payment" },
      { id: "u3", text: "Frontend milestone delivered", time: "2 days ago", kind: "project" },
    ] },
  { id: "meera", name: "Meera Shah", company: "Meera Interiors", email: "meera@interiors.co", phone: "+91 99870 44556", city: "Mumbai", status: "active", tint: "lime", since: "Jun 2026",
    billed: 84000, outstanding: 0, project: { name: "Brand website", stage: "Launch", progress: 85, due: "4 Dec" },
    contacts: [{ name: "Meera Shah", role: "Founder" }], tags: ["Website"],
    notes: "Loves minimal design. Wants launch before Christmas.",
    chat: [{ id: "1", from: "them", text: "Payment sent 🙌", time: "Yesterday" }, { id: "2", from: "me", text: "Received, thank you!", time: "Yesterday" }],
    updates: [{ id: "u1", text: "Payment of ₹24,000 received", time: "1h ago", kind: "payment" }, { id: "u2", text: "Approved final design", time: "3 days ago", kind: "project" }] },
  { id: "kunal", name: "Kunal Mehta", company: "Kunal Fitness", email: "kunal@kfit.in", phone: "+91 90040 77889", city: "Bengaluru", status: "active", tint: "peach", since: "Nov 2026",
    billed: 30000, outstanding: 45000, project: { name: "Booking web app", stage: "Design", progress: 25, due: "20 Jan" },
    contacts: [{ name: "Kunal Mehta", role: "Owner" }, { name: "Riya", role: "Marketing" }, { name: "Dev", role: "Trainer" }], tags: ["Web app", "New"],
    notes: "Needs class booking + payments. Reviewing contract.",
    chat: [{ id: "1", from: "me", text: "Contract is ready for you to review.", time: "3h ago" }],
    updates: [{ id: "u1", text: "Viewed the contract", time: "3h ago", kind: "doc" }] },
  { id: "ravi", name: "Ravi Iyer", company: "Iyer & Co", email: "ravi@iyerco.com", phone: "+91 98450 33221", city: "Chennai", status: "lead", tint: "rose", since: "Nov 2026",
    billed: 0, outstanding: 0, contacts: [{ name: "Ravi Iyer", role: "Partner" }], tags: ["Lead", "LinkedIn"],
    notes: "Wants a law-firm website. Follow up today.",
    chat: [{ id: "1", from: "them", text: "Can you share a rough quote?", time: "Yesterday" }],
    updates: [{ id: "u1", text: "New lead from LinkedIn", time: "Yesterday", kind: "message" }] },
];

// ---- from documents.ts
export const clientDocs: ClientDoc[] = [
  { id: "d1", name: "Contract · Online store", kind: "contract", version: 2, status: "waiting", date: "26 Nov", size: "182 KB", summary: "Scope, timeline (start 20 Oct, launch 20 Dec), 2 included revisions, payment in 3 parts and ownership of the final files." },
  { id: "d2", name: "Advance invoice INV-015", kind: "invoice", status: "waiting", date: "25 Nov", size: "64 KB", amount: 24000, summary: "Third and final part for the online store. Includes 18% GST. Due 2 Dec." },
  { id: "d3", name: "Proposal · Online store", kind: "proposal", version: 1, status: "accepted", date: "12 Oct", size: "240 KB", amount: 60000, summary: "Design, frontend, backend and launch for a 20-product store with payments." },
  { id: "d4", name: "Invoice INV-013", kind: "invoice", status: "paid", date: "2 Nov", size: "61 KB", amount: 18000, summary: "Second part, paid 4 Nov by UPI." },
  { id: "d5", name: "Invoice INV-011", kind: "invoice", status: "paid", date: "14 Oct", size: "58 KB", amount: 18000, summary: "First part, paid 15 Oct." },
  { id: "d6", name: "Brand guidelines.pdf", kind: "file", status: "shared", date: "18 Oct", size: "4.2 MB", summary: "Logo, colours and fonts for Asha Foods." },
  { id: "d7", name: "Homepage designs.fig", kind: "file", status: "shared", date: "8 Nov", size: "18 MB", summary: "Final homepage and product page designs." },
  { id: "d8", name: "Product photos.zip", kind: "file", status: "shared", date: "10 Nov", size: "1.2 GB", summary: "20 edited product photos for the store." },
];

// ---- from freelancerDocs.ts
export const fdocsSeed: FDoc[] = [
  { id: "f1", name: "Proposal · Menon Realty", client: "Ravi Menon", kind: "proposal", stage: "draft", date: "Today", amount: 65000 },
  { id: "f2", name: "Contract v2 · Online store", client: "Asha Foods", kind: "contract", stage: "viewed", date: "29 Nov", amount: 60000, views: 3 },
  { id: "f3", name: "NDA · Kapoor Labs", client: "Dev Kapoor", kind: "nda", stage: "sent", date: "28 Nov" },
  { id: "f4", name: "Proposal · Nimbus Co.", client: "Nimbus Co.", kind: "proposal", stage: "viewed", date: "26 Nov", amount: 42000, views: 2 },
  { id: "f5", name: "INV-015 · Backend & launch", client: "Asha Foods", kind: "invoice", stage: "sent", date: "25 Nov", amount: 24000 },
  { id: "f6", name: "INV-014 · Website", client: "Kite Labs", kind: "invoice", stage: "viewed", date: "18 Nov", amount: 18500, views: 4, overdue: true },
  { id: "f7", name: "INV-013 · Frontend", client: "Asha Foods", kind: "invoice", stage: "paid", date: "2 Nov", amount: 18000 },
  { id: "f8", name: "Proposal · Online store", client: "Asha Foods", kind: "proposal", stage: "signed", date: "12 Oct", amount: 60000 },
  { id: "f9", name: "Contract · Brand website", client: "Meera Interiors", kind: "contract", stage: "signed", date: "20 Sep", amount: 48000 },
];

// ---- from home.ts
export const stats: Stat[] = [
  { id: "clients", trend: [3,4,4,5,4,5,6], label: "Active clients", value: 6, note: "2 new this month", tint: "mint" },
  { id: "collected", trend: [12,18,15,24,28,34,42], label: "Collected", value: 42000, prefix: "₹", note: "This month", tint: "lime" },
  { id: "outstanding", trend: [40,55,48,70,62,78,85], label: "Outstanding", value: 85000, prefix: "₹", note: "2 overdue", tint: "peach" },
  { id: "leads", trend: [2,5,3,6,8,7,9], label: "Open leads", value: 9, note: "3 follow-ups this week", tint: "rose" },
];

export const goal = { collected: 85000, target: 120000, invoicedUnpaid: 85000 };

export const actions: ActionItem[] = [
  { id: "a1", kind: "Invoice", meta: "Invoice 014 • Asha Foods • 5 days late", title: "Chase payment of ₹18,000", cta: "Send reminder" },
  { id: "a2", kind: "Revision", meta: "Online store • 2 new requests", title: "Review revision requests", cta: "Open revisions" },
  { id: "a3", kind: "Follow-up", meta: "Lead • Website project • Due today", title: "Follow up with Ravi", cta: "Mark as done" },
];

export const notices: Notice[] = [
  { id: "n1", text: "Asha accepted your proposal", time: "12m ago", tone: "success" },
  { id: "n2", text: "Payment of ₹24,000 received from Meera", time: "1h ago", tone: "success" },
  { id: "n3", text: "Kunal viewed the contract", time: "3h ago", tone: "info" },
  { id: "n4", text: "New lead from LinkedIn", time: "Yesterday", tone: "neutral" },
];


// ---- from leads.ts
export const leadsSeed: Lead[] = [
  { id: "l1", name: "Ravi Menon", company: "Menon Realty", need: "Website + listings", value: 65000, source: "LinkedIn", quality: "hot", stage: "proposal", next: "Follow up today", added: "2d ago", note: "Wants launch before Jan." },
  { id: "l2", name: "Priya Shah", company: "Bloom Café", need: "Brand identity", value: 28000, source: "Instagram", quality: "warm", stage: "contacted", next: "Send moodboard", added: "4d ago" },
  { id: "l3", name: "Dev Kapoor", company: "Kapoor Labs", need: "Booking web app", value: 120000, source: "Referral", quality: "hot", stage: "new", next: "Discovery call Fri", added: "Today" },
  { id: "l4", name: "Nisha Rao", company: "Rao Jewels", need: "Online store", value: 54000, source: "Website", quality: "warm", stage: "proposal", next: "Proposal viewed", added: "1w ago" },
  { id: "l5", name: "Karan Gill", company: "FitFuel", need: "Landing page", value: 15000, source: "Upwork", quality: "cold", stage: "new", next: "Reply to brief", added: "Yesterday" },
  { id: "l6", name: "Sana Iqbal", company: "Iqbal Studio", need: "UI audit", value: 22000, source: "Referral", quality: "warm", stage: "contacted", next: "Share timeline", added: "3d ago" },
  { id: "l7", name: "Arnav Joshi", company: "Joshi Exports", need: "Catalogue site", value: 40000, source: "LinkedIn", quality: "hot", stage: "won", next: "Kick-off Monday", added: "2w ago" },
  { id: "l8", name: "Meghna Das", company: "Das Yoga", need: "Class booking", value: 18000, source: "Instagram", quality: "cold", stage: "contacted", next: "Check in next week", added: "5d ago" },
  { id: "l9", name: "Rohit Batra", company: "Batra Motors", need: "Dealer portal", value: 90000, source: "Website", quality: "warm", stage: "new", next: "Qualify budget", added: "Today" },
];

// ---- from marketing.ts
export const publicPage = {
  url: "arjun.studio/hire", name: "Arjun Studio", owner: "Arjun Mehta", city: "Pune",
  tagline: "Websites & online stores for Indian brands",
  services: ["Online stores", "Brand sites", "Web apps"],
  rating: 4.9, reviews: 12, views: 214, enquiries: 9, viewsTrend: [12, 18, 25, 30, 22, 41, 66],
};
export const marketingBoard: Workboard = {
  posts: [
    { id: "p1", platform: "LinkedIn", format: "Post", goal: "Show work", status: "scheduled", title: "Case study: Asha Foods online store", day: "2026-11-30", time: "09:00", notes: "Problem, what we built, one number from the first week." },
    { id: "p2", platform: "Instagram", format: "Carousel", goal: "Show work", status: "editing", title: "Before / after: Bloom Café logo", day: "2026-12-02", time: "18:30" },
    { id: "p3", platform: "LinkedIn", format: "Article", goal: "Build trust", status: "script", title: "3 things to fix before you launch a store", day: "2026-12-04", time: "10:00", notes: "1. Delivery pincodes\n2. Product photos\n3. Return policy" },
    { id: "p4", platform: "Website", format: "Post", goal: "Show work", status: "scheduled", title: "New portfolio piece: Joshi Exports", day: "2026-12-04", time: "12:00" },
    { id: "p5", platform: "Instagram", format: "Reel", goal: "Grow audience", status: "production", title: "Reel: a product page in 60 seconds", day: "2026-12-08", time: "19:00" },
    { id: "p6", platform: "YouTube", format: "Video", goal: "Get leads", status: "idea", title: "What a store really costs in India", day: "", time: "10:00" },
    { id: "p7", platform: "Email", format: "Newsletter", goal: "Sell a service", status: "idea", title: "Year-end offer for past clients", day: "", time: "10:00" },
    { id: "p8", platform: "Instagram", format: "Reel", goal: "Get leads", status: "published", title: "Why your checkout loses buyers", day: "2026-11-18", time: "19:00", views: 4200, leads: 3 },
    { id: "p9", platform: "LinkedIn", format: "Post", goal: "Build trust", status: "published", title: "How we price a brand site", day: "2026-11-11", time: "09:00", views: 1850, leads: 2 },
  ],
  ads: [
    { id: "a1", name: "Store launch leads", platform: "Meta", objective: "Leads", status: "running", budget: 500, spend: 7200, clicks: 410, leads: 14, start: "2026-11-16", end: "", audience: "D2C founders, Pune and Mumbai, 25–45", copy: "Your store, live in 4 weeks.", notes: "" },
    { id: "a2", name: "Search: website designer Pune", platform: "Google", objective: "Traffic", status: "paused", budget: 300, spend: 3100, clicks: 190, leads: 4, start: "2026-10-05", end: "2026-11-05", audience: "Searches in Pune", copy: "Websites that bring enquiries.", notes: "Pause until the landing page is faster." },
  ],
  goals: [
    { id: "2026-12", revenue: 150000, leads: 20, posts: 8, note: "Push the year-end offer" },
    { id: "2026-11", revenue: 120000, leads: 15, posts: 8, note: "" },
    { id: "2026-10", revenue: 100000, leads: 12, posts: 6, note: "" },
  ],
  playbook: {
    audience: "Owner-run Indian brands doing ₹10–80L a year, selling on Instagram or WhatsApp.",
    problem: "Orders arrive in DMs and get lost. They want a store but fear it will be slow and costly.",
    offer: "An online store in 4 weeks, from ₹45,000, with payments, shipping and one hour of training.",
    voice: "Plain and friendly. Show the work, skip the jargon.",
    pillars: "Client work\nStore advice\nBehind the scenes",
    links: [{ id: "l1", label: "Portfolio", url: "https://arjun.studio" }],
  },
};
/** Sample results for the goal months (the demo's leads and payments aren't dated). */
export const marketingActuals: Record<string, MonthActual> = {
  "2026-11": { revenue: 132500, leads: 17, posts: 7 },
  "2026-10": { revenue: 91000, leads: 12, posts: 6 },
};

export const testimonials: Testimonial[] = [
  { id: "r1", name: "Meera Iyer", company: "Meera Interiors", quote: "Arjun turned our scattered ideas into a site our clients compliment every week.", rating: 5 },
  { id: "r2", name: "Arnav Joshi", company: "Joshi Exports", quote: "On time, clear about money, and the catalogue loads fast even on 3G.", rating: 5 },
  { id: "r3", name: "Priya Shah", company: "Bloom Café", quote: "The new logo finally feels like us. Quick revisions too!", rating: 4 },
];

export const reviewAsks: ReviewAsk[] = [
  { id: "a1", name: "Asha Rao", company: "Asha Foods", reason: "Approved the homepage today" },
  { id: "a2", name: "Kunal Shah", company: "Kunal Fitness", reason: "Signed off the design phase" },
  { id: "a3", name: "Meera Iyer", company: "Meera Interiors", reason: "Launch is 4 Dec · ask after go-live" },
];

// ---- from money.ts
export const methods: PayMethod[] = [
  { id: "m1", kind: "card", label: "HDFC Millennia", detail: "4821", holder: "Arjun Mehta", isDefault: true },
  { id: "m2", kind: "upi", label: "UPI", detail: "arjun@okhdfc", holder: "Arjun Mehta" },
  { id: "m3", kind: "bank", label: "ICICI Bank", detail: "•••• 3390 · ICIC0001234", holder: "Arjun Studio" },
  { id: "m4", kind: "qr", label: "Scan & pay", detail: "PhonePe QR", holder: "Arjun Studio" },
];

export const revenue = { total: 312400, change: 18.4, months: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"], series: [32000, 41000, 38500, 52000, 61000, 87900] };
export const funds = { available: 128750, incoming: 24000, change: 4520, series: [40000, 52000, 47000, 69000, 88000, 128750] };

export const requests: ClientRequest[] = [
  { id: "r1", client: "Asha Foods", invoice: "INV-015", amount: 24000, due: "2 Dec", via: "upi", status: "pending" },
  { id: "r2", client: "Kite Labs", invoice: "INV-014", amount: 18500, due: "23 Nov", via: "bank", status: "overdue" },
  { id: "r3", client: "Nimbus Co.", invoice: "INV-016", amount: 42000, due: "8 Dec", via: "qr", status: "pending" },
];
export const sent: SentItem[] = [
  { id: "s1", client: "Asha Foods", invoice: "INV-013", amount: 36000, date: "14 Nov", via: "upi", status: "received" },
  { id: "s2", client: "Kite Labs", invoice: "INV-012", amount: 22000, date: "9 Nov", via: "bank", status: "received" },
  { id: "s3", client: "Nimbus Co.", invoice: "INV-016", amount: 42000, date: "26 Nov", via: "qr", status: "seen" },
  { id: "s4", client: "Pebble Studio", invoice: "INV-017", amount: 9800, date: "27 Nov", via: "card", status: "sent" },
];
export const payments: Payment[] = [
  { id: "p1", client: "Asha Foods", invoice: "INV-013", amount: 36000, fee: 720, date: "14 Nov", via: "upi" },
  { id: "p2", client: "Kite Labs", invoice: "INV-012", amount: 22000, fee: 440, date: "9 Nov", via: "card" },
  { id: "p3", client: "Nimbus Co.", invoice: "INV-010", amount: 54000, fee: 1080, date: "2 Nov", via: "bank" },
  { id: "p4", client: "Pebble Studio", invoice: "INV-009", amount: 16750, fee: 335, date: "28 Oct", via: "upi" },
];
export const withdrawals: Withdrawal[] = [
  { id: "w1", amount: 40000, to: "ICICI •••• 3390", date: "16 Nov", status: "done" },
  { id: "w2", amount: 25000, to: "arjun@okhdfc", date: "3 Nov", status: "done" },
  { id: "w3", amount: 15000, to: "ICICI •••• 3390", date: "Today", status: "processing" },
];

// ---- from projects.ts
const commit = (revisions: number, used: number): Commitments => ({ revisions, revisionsUsed: used, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "WhatsApp + email", meetings: "Weekly call" });

export const seedProjects: ProjectFull[] = [
  { id: "p1", name: "Online store", clientId: "asha", client: "Asha Foods", type: "E-commerce", status: "active", stage: "Backend", progress: 60, priority: "high",
    start: "2 Nov", due: "12 Dec", brief: "A fast online store for Asha Foods' packaged snacks with UPI and card checkout, order tracking and a simple admin.",
    deliverables: ["Homepage & product pages", "Cart and checkout", "Payment gateway", "Order admin", "Launch & 2 weeks support"],
    requirements: [{ id: "r1", text: "Razorpay checkout (UPI, cards)", done: true }, { id: "r2", text: "GST invoices on every order", done: false }, { id: "r3", text: "Works well on low-end Android", done: true }],
    links: [{ label: "Figma", url: "figma.com/file/asha-store" }], tags: ["E-commerce", "Retainer"],
    commitments: commit(3, 2), quote: { items: [{ id: "q1", label: "Design", qty: 1, rate: 15254 }, { id: "q2", label: "Frontend", qty: 1, rate: 15254 }, { id: "q3", label: "Backend & launch", qty: 1, rate: 20339 }], gst: true, discount: 0 },
    milestones: [{ id: "ms1", label: "Design", share: 30, due: "15 Oct", status: "paid" }, { id: "ms2", label: "Frontend", share: 30, due: "4 Nov", status: "paid" }, { id: "ms3", label: "Backend & launch", share: 40, due: "2 Dec", status: "due" }],
    paymentTerms: "Net 7", files: [{ id: "f1", name: "Proposal v1.pdf", kind: "proposal", size: "240 KB" }, { id: "f2", name: "Contract_v2.pdf", kind: "contract", size: "320 KB" }],
    team: ["m-priya", "m-rohan"], lead: "m-priya", createdAt: "2 Nov" },
  { id: "p2", name: "Brand website", clientId: "meera", client: "Meera Interiors", type: "Website", status: "review", stage: "Launch", progress: 85, priority: "medium",
    start: "10 Oct", due: "4 Dec", brief: "A calm, image-led website for an interior studio with a project gallery and enquiry form.",
    deliverables: ["Brand refresh", "5-page website", "Project gallery CMS", "Enquiry form"],
    requirements: [{ id: "r1", text: "Gallery editable by the client", done: true }, { id: "r2", text: "Launch before Christmas", done: false }],
    links: [], tags: ["Website"], commitments: commit(2, 1), quote: { items: [{ id: "q1", label: "Website design & build", qty: 1, rate: 71186 }], gst: true, discount: 0 },
    milestones: [{ id: "ms1", label: "Advance", share: 50, due: "10 Oct", status: "paid" }, { id: "ms2", label: "On launch", share: 50, due: "4 Dec", status: "paid" }],
    paymentTerms: "Net 7", files: [{ id: "f1", name: "Brand brief.pdf", kind: "brief", size: "1.2 MB" }], team: ["m-priya", "m-sana"], lead: "m-priya", createdAt: "10 Oct" },
  { id: "p3", name: "Booking web app", clientId: "kunal", client: "Kunal Fitness", type: "Web app", status: "active", stage: "Design", progress: 25, priority: "medium",
    start: "20 Nov", due: "20 Jan", brief: "Class booking with memberships, trainer schedules and online payments for a gym chain.",
    deliverables: ["UX flows", "UI design", "Booking app", "Admin dashboard"],
    requirements: [{ id: "r1", text: "Members book and cancel classes", done: false }, { id: "r2", text: "Monthly memberships via UPI autopay", done: false }],
    links: [{ label: "Reference", url: "classpass.com" }], tags: ["Web app", "New"], commitments: commit(3, 0), quote: { items: [{ id: "q1", label: "Design", qty: 1, rate: 25000 }, { id: "q2", label: "Build", qty: 1, rate: 38559 }], gst: true, discount: 0 },
    milestones: [{ id: "ms1", label: "Advance", share: 40, due: "20 Nov", status: "paid" }, { id: "ms2", label: "Design sign-off", share: 30, due: "15 Dec", status: "upcoming" }, { id: "ms3", label: "Launch", share: 30, due: "20 Jan", status: "upcoming" }],
    paymentTerms: "Net 15", files: [{ id: "f1", name: "Contract_draft.pdf", kind: "contract", size: "280 KB" }], team: ["m-rohan", "m-sana"], lead: "m-rohan", createdAt: "20 Nov" },
];

// ---- from team.ts
export const seedMembers: Member[] = [
  { id: "owner", name: "Arjun Mehta", email: "arjun@arjunstudio.in", role: "owner", title: "Founder", sections: roles.owner.sections, projects: [], status: "active", tint: "mint", joined: "Jan 2025" },
  { id: "m-priya", name: "Priya Nair", email: "priya@arjunstudio.in", role: "manager", title: "Project lead", sections: roles.manager.sections, projects: ["p1", "p2"], status: "active", tint: "lime", joined: "Mar 2025" },
  { id: "m-rohan", name: "Rohan Das", email: "rohan@arjunstudio.in", role: "developer", title: "Full-stack developer", sections: roles.developer.sections, projects: ["p1", "p3"], status: "active", tint: "peach", joined: "May 2025" },
  { id: "m-sana", name: "Sana Iqbal", email: "sana@arjunstudio.in", role: "designer", title: "Product designer", sections: roles.designer.sections, projects: ["p2", "p3"], status: "active", tint: "rose", joined: "Jul 2025" },
  { id: "m-kabir", name: "Kabir Shah", email: "kabir@arjunstudio.in", role: "sales", title: "Growth & sales", sections: roles.sales.sections, projects: [], status: "active", tint: "lime", joined: "Feb 2026" },
  { id: "m-neha", name: "Neha Kulkarni", email: "neha@arjunstudio.in", role: "finance", title: "Accounts", sections: roles.finance.sections, projects: [], status: "invited", tint: "peach", joined: "Invited 2 Dec" },
];

// ---- from welcome.ts
export const moments: Moment[] = [
  { phaseId: "p1", wrap: "lilac", title: "Your brand found its look", stat: "3 designs · approved in 2 days", deliverables: ["d4"],
    thanks: "Your quick feedback on the moodboard saved us a whole week. Thank you, Asha." },
  { phaseId: "p2", wrap: "peach", title: "Your store came to life", stat: "6 pages · phone and desktop", deliverables: ["d2", "d3"],
    thanks: "The product pages are some of our favourite work this year. Your photos made them sing." },
  { phaseId: "p3", wrap: "lime", title: "Cart, checkout and payments", stat: "Products, cart and UPI checkout", deliverables: ["d1"],
    thanks: "The engine room. Once this is in, your store can take real orders." },
  { phaseId: "p4", wrap: "sky", title: "Launch day", stat: "Go live + 2 weeks of support", deliverables: [],
    thanks: "The big one. We'll be right there with you when the first order comes in." },
];
