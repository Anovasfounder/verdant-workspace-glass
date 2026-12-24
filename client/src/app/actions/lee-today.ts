"use server";

// Lee's Today list for the signed-in owner (drizzle/0037_lee_brain.sql). Reading it refreshes it first
// when the last scan is older than 10 minutes, so it's current whenever Lee is opened.
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, dbConfigured } from "@/db/client";
import type { TodayItem } from "@/data/lee-brain";
import { refreshMine } from "@/server/lee-brain";
import { requireDbActor } from "@/server/auth";

export type TodayList = { scanned: string | null; items: (TodayItem & { state: string })[] };
const empty: TodayList = { scanned: null, items: [] };

async function read(userId: string): Promise<TodayList> {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_today() as v`)] as const);
  return ((r.rows[0] as { v: TodayList | null } | undefined)?.v) ?? empty;
}

export async function leeTodayAction(fresh = false): Promise<TodayList> {
  if (!dbConfigured) return empty;
  try {
    const { userId } = await requireDbActor();
    let list = await read(userId);
    if (fresh || !list.scanned || Date.now() - Date.parse(list.scanned) > 10 * 60_000) {
      if (await refreshMine(userId)) list = await read(userId);
    }
    return list;
  } catch {
    return empty;
  }
}

const setShape = z.object({ key: z.string().min(1).max(300), state: z.enum(["open", "later", "done"]), until: z.iso.datetime({ offset: true }).optional() });

export async function setTodayAction(input: z.input<typeof setShape>): Promise<boolean> {
  const p = setShape.safeParse(input);
  if (!dbConfigured || !p.success) return false;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_today_set(${p.data.key}, ${p.data.state}, ${p.data.until ?? null}::timestamptz) as v`)] as const);
    return (r.rows[0] as { v: boolean }).v;
  } catch {
    return false;
  }
}
