/** The questions on the landing and pricing pages (also their FAQPage structured data). Kept out of the client components so the server can read it. */
export const FAQ = [
  ["Do my clients need an account?", "No. You send one private link. The first time they open it, you approve their device with a four-digit code."],
  ["Do my clients pay anything?", "No. The plan is yours. Clients open their portal for free."],
  ["Can I send GST invoices?", "Yes. Quotes, invoices, receipts and contracts, with GST worked out, in three clean layouts."],
  ["How do clients pay me?", "They see what's due in their portal, with your UPI and bank details. Online checkout with your own Razorpay account is on the way."],
  ["Who can read my client chats?", "Only the people in the conversation. Messages are encrypted in the browser before they're sent."],
  ["What does Lee do on its own?", "Nothing. Lee drafts messages, meetings and documents, and you confirm each one before it happens."],
  ["Can my team use it?", "Yes. The Agency plan has up to 10 teammates, each with a role and only the sections they need."],
] as const;
