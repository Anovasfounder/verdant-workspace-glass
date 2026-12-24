import "server-only";
import { sql } from "drizzle-orm";
import { cleanSeason, defaultSeason, type SeasonSetting } from "@/data/season";
import { asUser, db, dbConfigured } from "@/db/client";

// The same for every visitor, so each server keeps it for a minute instead of asking on every page.
let kept: { at: number; setting: SeasonSetting } | null = null;

/** The seasonal scene setting (drizzle/0029_season.sql). A failed read shows nothing: it may have been switched off. */
export async function readSeason(fresh = false): Promise<SeasonSetting> {
  if (!dbConfigured) return defaultSeason;
  if (!fresh && kept && Date.now() - kept.at < 60_000) return kept.setting;
  try {
    const r = await db().execute(sql`select app.season() as s`);
    kept = { at: Date.now(), setting: cleanSeason(r.rows[0]?.["s"]) };
    return kept.setting;
  } catch (e) {
    console.error("[season] read", (e as Error)?.message?.slice(0, 200));
    return kept?.setting ?? { ...defaultSeason, mode: "off" };
  }
}

export async function saveSeason(userId: string, setting: SeasonSetting) {
  await asUser(userId, (d) => [
    d.execute(sql`select app.set_season(${JSON.stringify(setting)}::jsonb)`),
  ]);
  kept = { at: Date.now(), setting };
}
