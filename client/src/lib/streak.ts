import { useEffect, useMemo } from "react";
import { persisted } from "./store";
import { avatarEngine } from "@/components/avatar/engine";
import { useWorkspaceData } from "@/data/workspace";
import { bestStreak, currentStreak, dayKey, lastWeek, monthlyRevenue, recordDay, streakKey, streakMilestones, tierFor } from "@/data/rewards";

/**
 * The workspace user's visit log (days they opened the workspace), per account in the
 * browser until the backend keeps it. Clients never get a streak. /demo seeds 23 days.
 */
export const streakStore = persisted<string[]>(streakKey, []);

/** Counts today as a visit (call once per page: the top bar does). Reaching a milestone makes the avatar cheer. */
export function useRecordVisit(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const today = new Date();
    const before = streakStore.get();
    if (before.includes(dayKey(today))) return;
    const after = recordDay(before, today);
    streakStore.set(after);
    if (streakMilestones.includes(currentStreak(after, today))) window.setTimeout(() => avatarEngine.pulse("celebrate", 2600), 900);
  }, [enabled]);
}

export function useStreak() {
  const days = streakStore.use();
  return useMemo(() => {
    const today = new Date();
    const count = currentStreak(days, today);
    return { count, best: Math.max(count, bestStreak(days)), week: lastWeek(days, today), doneToday: days.includes(dayKey(today)) };
  }, [days]);
}

/** Last month's revenue and the badge it earns (null before the first payment). */
export function useRevenueTier() {
  const series = useWorkspaceData().money.revenue.series;
  const mrr = monthlyRevenue(series);
  return { mrr, tier: tierFor(mrr) };
}
