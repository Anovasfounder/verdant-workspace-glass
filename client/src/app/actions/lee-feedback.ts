"use server";

// 👍/👎 on one of Lee's answers (drizzle/0031_lee_feedback.sql). A 👎 also sends the question
// and answer, as its button says. Studio people only; client devices don't rate.
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, dbConfigured } from "@/db/client";
import { requireDbActor } from "@/server/auth";

const rating = z.strictObject({
  helpful: z.boolean(),
  mode: z.enum(["quick", "deep"]),
  model: z.string().trim().min(1).max(100),
  tag: z.string().max(40),
  question: z.string().max(1000).optional(),
  answer: z.string().max(6000).optional(),
});

export async function rateLeeAction(input: z.input<typeof rating>): Promise<boolean> {
  if (!dbConfigured) return false;
  try {
    const r = rating.parse(input);
    if (!r.helpful && (!r.question || !r.answer)) return false;
    const { userId } = await requireDbActor();
    await asUser(userId, (d) => [
      d.execute(sql`select app.lee_rate(${r.helpful}, ${r.mode}, ${r.model}, ${r.tag}, ${r.helpful ? null : r.question!}, ${r.helpful ? null : r.answer!})`),
    ]);
    return true;
  } catch {
    return false;
  }
}
