import { syncPurchase, whopPurchaseOf } from "@/server/billing";
import { verifyWhop } from "@/server/whop";

/**
 * Whop calls this when a payment goes through (event payment.succeeded; payment.* are fine too).
 * The body only says which payment; the purchase and its money are read back from Whop. Signed with
 * WHOP_WEBHOOK_SECRET (Standard Webhooks). Any answer but 2xx makes Whop try again.
 */
export async function POST(request: Request) {
  const secret = process.env["WHOP_WEBHOOK_SECRET"]?.trim();
  if (!secret) return new Response("Not set up", { status: 503 });
  const raw = await request.text();
  const h = request.headers;
  if (!verifyWhop(raw, { id: h.get("webhook-id"), timestamp: h.get("webhook-timestamp"), signature: h.get("webhook-signature") }, secret)) {
    return new Response("Bad signature", { status: 400 });
  }
  try {
    const body = JSON.parse(raw) as { type?: string; action?: string; data?: { id?: unknown } };
    const type = String(body.type ?? body.action ?? "");
    const pay = typeof body.data?.id === "string" ? body.data.id : null;
    if (!type.startsWith("payment.") || !pay) return new Response("ignored");
    const id = await whopPurchaseOf(pay);
    if (id) await syncPurchase(id);
    return new Response("ok");
  } catch (e) {
    console.error("billing: whop webhook", (e as Error)?.message?.slice(0, 200));
    return new Response("Try again", { status: 500 });
  }
}
