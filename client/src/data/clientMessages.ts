// Client portal → Messages sheet: Asha's conversation with Arjun Studio.

export type CMsgKind = "text" | "delivery" | "payment" | "revision" | "file";
export interface CMsg {
  id: string; from: "me" | "them"; kind: CMsgKind; text: string; time: string; day: string;
  title?: string; amount?: number; invoice?: string; round?: number; status?: "requested" | "in progress" | "done"; meta?: string;
}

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

export const quickReplies = ["Looks great! ✅", "When is launch?", "Can we talk today?", "Please call me"];

export const autoReplies: Record<string, string> = {
  "Looks great! ✅": "Thank you! I'll mark it approved and move on to checkout.",
  "When is launch?": "We're on track for Sunday, 20 Dec 🎉",
  "Can we talk today?": "Sure, how about 5 PM? I'll send a call link.",
  "Please call me": "Calling you in 10 minutes 📞",
};
export const fallbackReply = "Got it, I'll get back to you shortly.";
