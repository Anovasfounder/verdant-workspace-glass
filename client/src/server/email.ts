import "server-only";

// Emails Lee sends on his own (src/data/lee-autopilot.ts): through Resend's API with RESEND_API_KEY.
// From "<Studio> via Quicklee" <lee@quicklee.pro> (LEE_FROM_EMAIL), replies to the studio owner.
// The outbox row id is the idempotency key, so a retried send never goes out twice.
import { cleanName, validEmail } from "@/data/lee-autopilot";

export const emailConfigured = () => !!process.env["RESEND_API_KEY"];

export type Attachment = { filename: string; content: string; content_type: string };

export async function sendEmail(m: { fromName?: string; brand?: boolean; html?: string; to: string; replyTo?: string | null; subject: string; text: string; key: string; attachments?: Attachment[]; headers?: Record<string, string> }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return { ok: false, error: "Email isn't set up on this server (RESEND_API_KEY)." };
  if (!validEmail(m.to)) return { ok: false, error: "No valid email address." };
  const address = process.env["LEE_FROM_EMAIL"] || "lee@quicklee.pro";
  // Quicklee's own emails come from "Quicklee"; Lee's emails for a studio from "<Studio> via Quicklee".
  const from = m.brand ? `Quicklee <${address}>` : `${cleanName(m.fromName ?? "")} via Quicklee <${address}>`;
  try {
    const res = await fetch(`${process.env["RESEND_BASE_URL"] || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "idempotency-key": m.key, "user-agent": "quicklee-lee/1" },
      body: JSON.stringify({ from, to: [m.to], subject: m.subject.slice(0, 200), text: m.text, ...(m.html ? { html: m.html } : {}), ...(validEmail(m.replyTo) ? { reply_to: m.replyTo } : {}), ...(m.attachments?.length ? { attachments: m.attachments } : {}), ...(m.headers ? { headers: m.headers } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
    if (!res.ok || !body.id) return { ok: false, error: `Resend ${res.status}: ${String(body.message ?? body.name ?? "failed").slice(0, 200)}` };
    return { ok: true, id: body.id };
  } catch (e) {
    return { ok: false, error: `Couldn't reach Resend: ${String((e as Error)?.name ?? "error")}` };
  }
}
