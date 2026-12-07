"use server";

// Public: anyone can join the waitlist without an account. Input is checked here and again
// inside app.join_waitlist; one network can join at most 8 times an hour.
import { headers } from "next/headers";
import { z } from "zod";
import { dbConfigured } from "@/db/client";
import { hit } from "@/lib/rate-limit";
import { joinWaitlist, type WaitlistSpot } from "@/server/waitlist";

const Input = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(320)),
  kind: z.enum(["freelancer", "agency"]),
  ref: z.string().trim().regex(/^[a-f0-9]{8}$/).nullable().catch(null),
  /** Honeypot: a field people never see. Bots fill it. */
  website: z.string().max(0).optional(),
});

export type JoinResult = ({ ok: true } & WaitlistSpot) | { ok: false; message: string };

export async function joinWaitlistAction(input: unknown): Promise<JoinResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) {
    const bad = parsed.error.issues.some((i) => i.path[0] === "email");
    return { ok: false, message: bad ? "That email doesn't look right. Check it and try again." : "Something went wrong. Try again." };
  }
  const { email, kind, ref } = parsed.data;
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!hit(`waitlist:${ip}`, { limit: 8, windowMs: 60 * 60 * 1000 }).ok) return { ok: false, message: "Too many tries from this network. Try again in an hour." };

  if (!dbConfigured) {
    // Local development without Neon: show the success screen so the page can be worked on.
    if (process.env.NODE_ENV === "development") return { ok: true, code: "dev00000", place: 128, referrals: 0, total: 128, existing: false };
    return { ok: false, message: "The waitlist isn't open yet. Try again soon." };
  }
  try {
    return { ok: true, ...(await joinWaitlist(email, kind, ref)) };
  } catch (e) {
    if ((e as Error)?.message?.includes("invalid_email")) return { ok: false, message: "That email doesn't look right. Check it and try again." };
    console.error("[waitlist] join failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, message: "Couldn't save your spot. Check your connection and try again." };
  }
}
