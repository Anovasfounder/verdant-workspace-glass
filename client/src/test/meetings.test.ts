import { describe, expect, test } from "bun:test";
import { meetLink, countdown, dayGrid, dayLabel, hourLabel, effectiveStatus, groupBy, seedMeetings, splitMeetings, validateDraft, isoDay, type Meeting } from "@/data/meetings";
import { automationLive, automations, plans, withGst, yearlySaving } from "@/data/settings";

test("manual Meet rooms accept a code or Google link and remove host parameters", () => {
  const room = "https://meet.google.com/abc-defg-hij";
  expect(meetLink(room + "?authuser=1")).toBe(room);
  expect(meetLink(" ABC-DEFG-HIJ ")).toBe(room);
  for (const bad of ["", "https://example.com/abc-defg-hij", "https://meet.google.com/", room + "/more", "https://meet.google.com.example.org/abc-defg-hij"]) {
    expect(meetLink(bad)).toBeUndefined();
  }
});

const now = new Date(2026, 11, 6, 9, 0);
const m = (id: string, dayOffset: number, hh: number, extra: Partial<Meeting> = {}): Meeting => ({
  id, clientId: "asha", clientName: "Asha Rao", company: "Asha Foods", title: id, minutes: 30, mode: "call", notes: "", status: "scheduled",
  start: new Date(2026, 11, 6 + dayOffset, hh).toISOString(), ...extra,
});

describe("meetings", () => {
  test("a scheduled meeting that has ended counts as done", () => {
    expect(effectiveStatus(m("a", -1, 10), now)).toBe("done");
    expect(effectiveStatus(m("b", 1, 10), now)).toBe("scheduled");
    expect(effectiveStatus(m("c", 1, 10, { status: "cancelled" }), now)).toBe("cancelled");
  });

  test("split: upcoming soonest first, history newest first", () => {
    const { upcoming, history } = splitMeetings([m("late", 3, 10), m("soon", 1, 10), m("old", -5, 10), m("recent", -1, 10), m("off", 2, 10, { status: "cancelled" })], now);
    expect(upcoming.map((x) => x.id)).toEqual(["soon", "late"]);
    expect(history.map((x) => x.id)).toEqual(["off", "recent", "old"]);
  });

  test("seed always has upcoming and past meetings", () => {
    const { upcoming, history } = splitMeetings(seedMeetings(now), now);
    expect(upcoming.length).toBeGreaterThan(0);
    expect(history.length).toBeGreaterThan(0);
  });

  test("day labels", () => {
    expect(dayLabel(new Date(2026, 11, 6, 15).toISOString(), now)).toBe("Today");
    expect(dayLabel(new Date(2026, 11, 7, 1).toISOString(), now)).toBe("Tomorrow");
    expect(dayLabel(new Date(2026, 11, 5, 23).toISOString(), now)).toBe("Yesterday");
  });

  test("countdown", () => {
    expect(countdown(new Date(2026, 11, 6, 9, 25).toISOString(), now)).toBe("In 25 min");
    expect(countdown(new Date(2026, 11, 6, 12).toISOString(), now)).toBe("In 3 h");
    expect(countdown(new Date(2026, 11, 8, 9).toISOString(), now)).toBe("In 2 days");
  });

  test("groupBy keeps order and merges neighbours", () => {
    expect(groupBy([1, 1, 2, 2, 1], String).map((g) => [g.label, g.items.length])).toEqual([["1", 2], ["2", 2], ["1", 1]]);
  });

  test("validate a draft", () => {
    const base = { clientId: "asha", date: isoDay(new Date(2026, 11, 7)), time: "10:00", minutes: 30, mode: "call" as const, title: "", notes: "" };
    expect(validateDraft({ ...base, clientId: "" }, [], now)).toBe("Pick a client.");
    expect(validateDraft({ ...base, date: isoDay(new Date(2026, 11, 5)) }, [], now)).toBe("That time has already passed.");
    expect(validateDraft(base, [], now)).toBe("");
    expect(validateDraft({ ...base, time: "10:15" }, [m("clash", 1, 10)], now)).toContain("Clashes");
    expect(validateDraft({ ...base, time: "10:30" }, [m("clash", 1, 10)], now)).toBe("");
    expect(validateDraft({ ...base, time: "10:15" }, [m("off", 1, 10, { status: "cancelled" })], now)).toBe("");
  });
});

describe("settings", () => {
  test("automation runs only when on and its app is connected", () => {
    const a = automations.find((x) => x.id === "meeting-scheduler")!;
    expect(automationLive(a, { "meeting-scheduler": true }, { "google-calendar": { at: "2026-12-01", account: "a@b.c" } })).toBe(true);
    expect(automationLive(a, { "meeting-scheduler": true }, {})).toBe(false);
    expect(automationLive(a, {}, { "google-calendar": { at: "2026-12-01", account: "a@b.c" } })).toBe(false);
  });

  test("prices", () => {
    expect(withGst(799)).toBe(942.82);
    expect(yearlySaving(plans.find((p) => p.id === "pro")!)).toBe(17);
    expect(yearlySaving(plans.find((p) => p.id === "free")!)).toBe(0);
  });
});

describe("meetings in the client portal", () => {
  test("keeps only client-safe fields, and the link only while the meeting is on", async () => {
    const { toClientMeetings } = await import("@/data/meetings");
    const base: Meeting = { id: "x", clientId: "asha", clientName: "Asha", company: "Asha Foods", title: "Review", start: "2026-12-14T09:00:00Z", minutes: 30, mode: "meet", notes: "", status: "scheduled", link: "https://meet.google.com/abc", googleEventId: "evt", zoomId: "z" };
    const [on] = toClientMeetings([base, { ...base, id: "y", clientId: "kunal" }], "asha");
    expect(on).toEqual({ id: "x", title: "Review", start: base.start, minutes: 30, mode: "meet", status: "scheduled", link: "https://meet.google.com/abc" });
    expect(toClientMeetings([{ ...base, status: "cancelled" }], "asha")[0]?.link).toBeUndefined();
  });
});

describe("meetings · today grid", () => {
  const at = new Date(2026, 11, 6, 14, 40);
  const t = (id: string, hh: number, mm = 0, extra: Partial<Meeting> = {}): Meeting => ({
    id, clientId: "asha", clientName: "Asha Rao", company: "Asha Foods", title: id, minutes: 60, mode: "call", notes: "", status: "scheduled",
    start: new Date(2026, 11, 6, hh, mm).toISOString(), ...extra,
  });
  test("the window wraps now and today's meetings with an hour either side", () => {
    const g = dayGrid([t("a", 10), t("b", 16, 30, { minutes: 30 }), t("tomorrow", 9, 0, { start: new Date(2026, 11, 7, 9).toISOString() }), t("off", 8, 0, { status: "cancelled" })], at);
    expect([g.from, g.to]).toEqual([9, 18]);
    expect(g.slots.map((s) => s.m.id)).toEqual(["a", "b"]);
    expect(g.slots[1]).toMatchObject({ top: 7.5, height: 0.5 });
    expect(g.now).toBeCloseTo(5 + 40 / 60);
  });
  test("an empty day still shows a few hours around now, inside the day", () => {
    expect(dayGrid([], at)).toMatchObject({ from: 13, to: 17, slots: [] });
    const late = dayGrid([], new Date(2026, 11, 6, 23, 30));
    expect([late.from, late.to]).toEqual([20, 24]);
  });
  test("hour labels", () => {
    expect([0, 9, 12, 15].map(hourLabel)).toEqual(["12 AM", "9 AM", "12 PM", "3 PM"]);
  });
});
