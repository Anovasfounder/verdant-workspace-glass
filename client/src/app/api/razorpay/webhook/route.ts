import { syncPurchase } from "@/server/billing";
import { webhookSigned } from "@/server/razorpay";

/**
 * Razorpay calls this on every charge, failure and cancellation (events: subscription.*, order.paid).
 * The message only says which purchase changed; syncPurchase reads the facts from Razorpay. Any
 * answer but 2xx makes Razorpay try again for 24 hours.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!webhookSigned(raw, request.headers.get("x-razorpay-signature"))) return new Response("Bad signature", { status: 400 });
  try {
    const { payload } = JSON.parse(raw) as { payload?: Record<string, { entity?: { id?: string } }> };
    const id = payload?.["subscription"]?.entity?.id ?? payload?.["order"]?.entity?.id;
    if (id) await syncPurchase(id);
    return new Response("ok");
  } catch (e) {
    console.error("billing: webhook", e);
    return new Response("Try again", { status: 500 });
  }
}
