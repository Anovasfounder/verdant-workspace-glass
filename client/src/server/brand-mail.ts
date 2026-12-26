import "server-only";

// Quicklee's own emails to its users (not Lee's emails to their clients): a welcome with a short tour
// after the first sign-in (`sendWelcome`, from portalData), and a thank-you after each plan payment
// (`sendThanks`, from syncPurchase). Each goes out once (app.welcome_mail / app.thanks_mail,
// drizzle/0041_brand_mail.sql). Design: src/server/mail-design.ts. Never fails the caller.
import { sql } from "drizzle-orm";
import { asUser, db, dbConfigured } from "@/db/client";
import { SITE_PLANS, inr } from "@/data/pricing";
import { sendEmail } from "@/server/email";
import { welcomeMail, thanksMail } from "@/server/brand-mail-words";

const first = (r: { rows: unknown[] }) => (r.rows[0] as Record<string, unknown> | undefined)?.["v"] as Record<string, unknown> | null | undefined;

export async function sendWelcome(userId: string): Promise<void> {
  if (!dbConfigured || !process.env["RESEND_API_KEY"]) return;
  try {
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.welcome_mail() as v`)] as const);
    const w = first(r);
    if (!w || typeof w["email"] !== "string") return;
    const m = welcomeMail(String(w["name"] ?? ""));
    const sent = await sendEmail({ brand: true, to: w["email"], subject: m.subject, text: m.text, html: m.html, key: `welcome-${userId}` });
    if (!sent.ok) console.warn("[brand-mail] welcome", sent.error);
  } catch (e) { console.warn("[brand-mail] welcome failed", (e as Error)?.name); }
}

export async function sendThanks(paymentIds: string[]): Promise<void> {
  if (!dbConfigured || !process.env["RESEND_API_KEY"]) return;
  for (const id of paymentIds) {
    try {
      const r = await db().execute(sql`select app.thanks_mail(${id}) as v`);
      const t = first(r);
      if (!t || typeof t["email"] !== "string") continue;
      const plan = [...SITE_PLANS.freelancer, ...SITE_PLANS.agency].find((p) => p.id === t["plan"])?.name ?? String(t["plan"]);
      const m = thanksMail({
        name: String(t["name"] ?? ""), plan, cycle: t["cycle"] === "yearly" ? "yearly" : "monthly",
        amount: inr(Math.round(Number(t["amount"] ?? 0) / 100)),
        ends: typeof t["ends"] === "string" ? t["ends"] : null,
        receipt: typeof t["receipt"] === "string" && /^https:\/\//.test(t["receipt"]) ? t["receipt"] : null,
        test: t["test"] === true,
      });
      const sent = await sendEmail({ brand: true, to: t["email"], subject: m.subject, text: m.text, html: m.html, key: `thanks-${id}` });
      if (!sent.ok) console.warn("[brand-mail] thanks", sent.error);
    } catch (e) { console.warn("[brand-mail] thanks failed", (e as Error)?.name); }
  }
}
