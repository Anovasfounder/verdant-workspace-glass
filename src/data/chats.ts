export type ChatKind = "normal" | "revision" | "update" | "payment";
export interface ChatMsg { id: string; from: "me" | "them"; kind: ChatKind; text: string; time: string; status?: "open" | "done"; round?: number; amount?: number }
export interface Thread { id: string; name: string; company: string; project: string; online?: boolean; pinned?: boolean; unread: number; tint: "mint" | "lime" | "peach" | "rose"; messages: ChatMsg[] }

export const kindMeta: Record<ChatKind | "all", { label: string; hint: string }> = {
  all: { label: "All", hint: "Every conversation" },
  normal: { label: "Chat", hint: "Everyday talk" },
  revision: { label: "Revisions", hint: "Change requests, tracked by round" },
  update: { label: "Updates", hint: "Milestones you share" },
  payment: { label: "Payments", hint: "Invoices and receipts" },
};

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
