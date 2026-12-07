import { describe, expect, test } from "bun:test";
import { bestStreak, currentStreak, dayKey, flameFor, lastWeek, monthlyRevenue, nextFlame, nextTier, recordDay, sampleDays, tierAmount, tierFor, tierProgress, tiers } from "@/data/rewards";

const today = new Date(2026, 11, 7, 10); // 7 Dec 2026, local

describe("streak", () => {
  test("records today once, sorted", () => {
    const a = recordDay(["2026-12-05"], today);
    expect(a).toEqual(["2026-12-05", "2026-12-07"]);
    expect(recordDay(a, today)).toEqual(a);
  });

  test("counts days in a row up to today, across months", () => {
    expect(currentStreak(sampleDays(10, today), today)).toBe(10);
    expect(currentStreak(["2026-11-29", "2026-11-30", "2026-12-01"], new Date(2026, 11, 1))).toBe(3);
  });

  test("a streak that ended yesterday is still alive; a gap ends it", () => {
    const upToYesterday = sampleDays(5, new Date(2026, 11, 6));
    expect(currentStreak(upToYesterday, today)).toBe(5);
    expect(currentStreak(sampleDays(5, new Date(2026, 11, 5)), today)).toBe(0);
    expect(currentStreak([], today)).toBe(0);
  });

  test("best streak finds the longest run", () => {
    expect(bestStreak(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-10", "2026-11-11"])).toBe(3);
    expect(bestStreak([])).toBe(0);
  });

  test("last week ends today", () => {
    const w = lastWeek(["2026-12-07", "2026-12-05"], today);
    expect(w).toHaveLength(7);
    expect(w[6]).toMatchObject({ key: dayKey(today), on: true, today: true });
    expect(w[4].on).toBe(true);
    expect(w[5].on).toBe(false);
  });

  test("flames change at their milestones", () => {
    expect(flameFor(1).name).toBe("Spark");
    expect(flameFor(7).name).toBe("Blaze");
    expect(flameFor(29).name).toBe("Wildfire");
    expect(flameFor(30).name).toBe("Blue flame");
    expect(flameFor(400).name).toBe("Aurora");
    expect(nextFlame(23)?.min).toBe(30);
    expect(nextFlame(150)).toBeNull();
  });
});

describe("revenue badges", () => {
  test("every workspace starts at Silver", () => {
    expect(tierFor(0)?.id).toBe("silver");
    expect(nextTier(0)?.id).toBe("jade");
  });

  test("tiers follow monthly revenue", () => {
    expect(tierFor(12_000)?.id).toBe("silver");
    expect(tierFor(87_900)?.id).toBe("gold");
    expect(tierFor(100_000)?.id).toBe("sapphire");
    expect(tierFor(2_000_000)?.id).toBe("sunfire");
    expect(nextTier(2_000_000)).toBeNull();
  });

  test("tiers climb and progress stays within 0…1", () => {
    for (let i = 1; i < tiers.length; i++) expect(tiers[i].min).toBeGreaterThan(tiers[i - 1].min);
    expect(tierProgress(75_000)).toBeCloseTo(0.5);
    expect(tierProgress(9_000_000)).toBe(1);
    expect(tierProgress(0)).toBe(0);
  });

  test("monthly revenue is the latest month; amounts read short", () => {
    expect(monthlyRevenue([32000, 87900])).toBe(87900);
    expect(monthlyRevenue([])).toBe(0);
    expect(tierAmount(50_000)).toBe("₹50k");
    expect(tierAmount(250_000)).toBe("₹2.5L");
    expect(tierAmount(100_000)).toBe("₹1L");
  });
});
