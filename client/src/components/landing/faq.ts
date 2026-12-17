/** The questions on the landing and pricing pages (also their FAQPage structured data). Kept out of the client components so the server can read it. */
export const FAQ = [
  ["Do my clients need an account?", "No. You send one private link. The first time they open it, you approve their device with a four-digit code."],
  ["Do my clients pay anything?", "No. The plan is yours. Clients open their portal for free."],
  ["Can I send GST invoices?", "Yes. Quotes, invoices, receipts and contracts, with GST worked out, in three clean layouts."],
  ["How do clients pay me?", "They see what's due in their portal, with your UPI and bank details. Online checkout with your own Razorpay account is on the way."],
  ["Who can read my client chats?", "Only the people in the conversation. Messages are encrypted in the browser before they're sent."],
  ["What does Lee do on its own?", "Nothing. Lee drafts messages, meetings and documents, and you confirm each one before it happens."],
  ["Can my team use it?", "Yes. Agency plans have 10 to 60 teammates, each with a role and only the sections they need."],
  ["How does yearly billing work?", "Pay for twelve months up front and you're charged for ten. The cards show what that works out to each month."],
  ["What happens when my plan ends?", "We remind you before it does. If you don't renew, your workspace pauses until you do. Your work is kept, and your clients can still open their portals."],
  ["Can I change plans later?", "Yes, any time. Upgrades start straight away; downgrades start when the period you've paid for ends. Nothing is deleted."],
] as const;
