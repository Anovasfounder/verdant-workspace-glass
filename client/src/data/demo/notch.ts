// Rotating overview lines in the top notch for the demo, by path.
import type { NotchItem } from "../workspace";

export const notchFeeds: Record<string, NotchItem[]> = {
  "/": [
    { top: "Today", main: "3 tasks due · 2 meetings" },
    { top: "Pipeline", main: "4 open leads worth ₹2.1L" },
    { top: "Kite Labs", main: "Invoice overdue by 5 days" },
    { top: "This month", main: "₹87,900 collected · +44%" },
  ],
  "/clients": [
    { top: "Clients", main: "12 active · 2 new this week" },
    { top: "Asha Foods", main: "Sent you 2 new messages" },
    { top: "Outstanding", main: "₹48,500 across 3 clients" },
  ],
  "/leads": [
    { top: "Pipeline", main: "₹4.3L open across 8 leads" },
    { top: "Ravi Menon · Hot", main: "Follow up today" },
    { top: "Top source", main: "LinkedIn & Referrals" },
  ],
  "/chats": [
    { top: "Chats", main: "3 unread · 2 open revisions" },
    { top: "Asha Foods", main: "Add to cart button bigger?" },
    { top: "Meera Interiors", main: "Paid ₹24,000 via UPI" },
  ],
  "/tools": [
    { top: "Tools", main: "12 generators ready" },
    { top: "Last generated", main: "Proposal · Nimbus Co." },
    { top: "Drafts", main: "2 contracts waiting to send" },
  ],
  "/money": [
    { top: "Asha Foods · INV-013", main: "Paid ₹36,000 via UPI" },
    { top: "Withdrawal · ICICI 3390", main: "₹15,000 processing" },
    { top: "Kite Labs · INV-014", main: "Overdue by 5 days" },
    { top: "This month", main: "₹87,900 earned · +44%" },
  ],
  "/client": [
    { top: "Your project", main: "Online store · 60% done" },
    { top: "Next up", main: "Backend review · Sat 12 Dec" },
    { top: "Amount due", main: "₹24,000 by 2 Dec" },
  ],
  "/client/documents": [
    { top: "Documents", main: "2 waiting for your signature" },
    { top: "Latest", main: "Contract v2 shared today" },
  ],
  "/marketing": [
    { top: "Your page", main: "214 views this week" },
    { top: "Next post", main: "LinkedIn · today 9:00 AM" },
    { top: "Reviews", main: "2 clients ready to ask" },
  ],
  "/documents": [
    { top: "Waiting on clients", main: "5 documents out" },
    { top: "Kite Labs · INV-014", main: "Viewed 4× · overdue" },
  ],
  "/client/projects": [
    { top: "Online store", main: "Launch in 20 days" },
    { top: "To review", main: "Homepage v3 delivered" },
  ],
  "/client/messages": [
    { top: "Arjun Mehta", main: "Online · replies in an hour" },
  ],
  "/client/payments": [
    { top: "INV-015 · Backend & launch", main: "₹24,000 due 2 Dec" },
    { top: "Payment plan", main: "₹36,000 of ₹60,000 paid" },
    { top: "Last payment", main: "₹18,000 via UPI · 4 Nov" },
  ],
};
