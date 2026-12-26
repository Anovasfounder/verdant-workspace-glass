import "server-only";

// Emails the founders when something breaks (QUICKLEE_ALERT_EMAIL, else the support address), at most once
// per kind of error every 6 hours (app.error_alert). Never throws: an alert failing must not break anything else.
import { sql } from "drizzle-orm";
import { asDevice, dbConfigured } from "@/db/client";
import { supportEmail } from "@/data/support";
import { alertText, errorSig, ignorable } from "@/data/error-alerts";
import { emailConfigured, sendEmail } from "./email";

export type ErrorReport = { where: "server" | "browser"; name?: string; message?: string; digest?: string; path: string; method?: string };

export async function reportError(r: ErrorReport): Promise<void> {
  try {
    if (ignorable(r) || !dbConfigured || !emailConfigured() || process.env["VERCEL_ENV"] !== "production") return;
    const sig = errorSig(r, r.where, r.path);
    const [row] = await asDevice((d) => [d.execute(sql`select app.error_alert(${sig}) as v`)] as const);
    const seen = (row.rows[0] as { v: number | null } | undefined)?.v;
    if (!seen) return;
    const when = new Date();
    const { subject, text } = alertText({ ...r, seen, when });
    const to = process.env["QUICKLEE_ALERT_EMAIL"]?.trim() || supportEmail;
    const sent = await sendEmail({ brand: true, to, subject, text, key: `alert-${sig}-${when.toISOString().slice(0, 13)}` });
    if (!sent.ok) console.error("[alert] couldn't send", sent.error);
  } catch (e) {
    console.error("[alert] failed", (e as Error)?.message);
  }
}
