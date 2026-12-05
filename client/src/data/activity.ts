// Activity feeds for the bell panels ("Latest") on both portals, plus the search index.
// `sheet` is the section a row opens when tapped.

export type ActivityThumb = "doc" | "signed" | "receipt" | "photos" | "chat" | "lead";
export type ActivityIcon = "upload" | "sign" | "paid" | "view" | "lead" | "message" | "revision";
export interface Activity { id: string; subject: string; verb: string; time: string; icon: ActivityIcon; thumb: ActivityThumb; sheet: string; unread?: boolean }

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

export type SearchKind = "client" | "lead" | "document" | "invoice" | "section";
export interface SearchItem { id: string; label: string; sub: string; kind: SearchKind; sheet: string }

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

/** Case-insensitive match on label and sub; every word in the query must appear. */
export function searchItems(items: SearchItem[], q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items.slice(0, 5);
  return items.filter((i) => { const hay = `${i.label} ${i.sub}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
}
