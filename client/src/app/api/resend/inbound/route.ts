import { after } from "next/server";
import { handleInbound, verifyWebhook } from "@/server/lee-inbound";

export const maxDuration = 60;

/**
 * Resend calls this when an email arrives for LEE_REPLY_DOMAIN (event `email.received`), signed
 * with RESEND_WEBHOOK_SECRET. It answers at once and reads the reply afterwards (src/server/lee-inbound.ts),
 * so a slow AI never makes Resend send it again. A bad signature or a body over 256 KB is refused.
 */
export async function POST(request: Request) {
  const secret = process.env["RESEND_WEBHOOK_SECRET"];
  if (!secret) return new Response("Not set up", { status: 503 });
  const raw = await request.text();
  if (raw.length > 256_000) return new Response("Too large", { status: 413 });
  const h = request.headers;
  const signed = verifyWebhook(raw, {
    id: h.get("svix-id") ?? h.get("webhook-id"),
    timestamp: h.get("svix-timestamp") ?? h.get("webhook-timestamp"),
    signature: h.get("svix-signature") ?? h.get("webhook-signature"),
  }, secret);
  if (!signed) return new Response("Bad signature", { status: 400 });
  let event: unknown;
  try { event = JSON.parse(raw); } catch { return new Response("Bad body", { status: 400 }); }
  after(async () => {
    try { console.info(`[lee-inbound] ${await handleInbound(event)}`); }
    catch (e) { console.error("[lee-inbound] failed", (e as { code?: string })?.code ?? (e as Error)?.name); }
  });
  return new Response("ok");
}
