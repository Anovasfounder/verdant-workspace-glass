import { beforeEach, describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { placeTip, shouldAsk, spotBox, stepLabel, targetIds, tourFor, tours } from "@/data/tours";
import { markTour, tourMarks, tourStore, tourUi } from "@/lib/tour";

beforeEach(() => { localStorage.clear(); tourStore.reset(); tourUi.close(); });

const view = { w: 1440, h: 900 };
const tip = { w: 340, h: 180 };

describe("tour content", () => {
  it("has 3 to 5 short steps per tour, each with a title and one line of help", () => {
    for (const t of Object.values(tours)) {
      expect(t.steps.length).toBeGreaterThanOrEqual(3);
      expect(t.steps.length).toBeLessThanOrEqual(5);
      for (const s of t.steps) {
        expect(s.title.length).toBeGreaterThan(0);
        expect(s.title.length).toBeLessThanOrEqual(32);
        expect(s.body.length).toBeLessThanOrEqual(100);
        expect(s.body).not.toContain("\n");
      }
    }
  });

  it("points every step at an element that is marked in the app", () => {
    const src = join(import.meta.dir, "..");
    const files: string[] = [];
    const walk = (d: string) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== "test") walk(p); } else if (p.endsWith(".tsx")) files.push(p); });
    walk(src);
    const code = files.map((f) => readFileSync(f, "utf8")).join("\n");
    for (const t of Object.values(tours)) for (const s of t.steps) {
      expect(targetIds(s).some((id) => code.includes(`data-tour="${id}"`) || code.includes(`tour="${id}"`))).toBe(true);
    }
  });

  it("finds the tour for a page or the sheet open on it", () => {
    expect(tourFor("home", null)?.name).toBe("Home");
    expect(tourFor("home", "leads")?.key).toBe("home:leads");
    expect(tourFor("client", "payments")?.key).toBe("client:payments");
    expect(tourFor("home", "chats")).toBeNull();
    expect(tourFor(null, null)).toBeNull();
  });

  it("labels steps from one", () => {
    expect(stepLabel(0, 5)).toBe("1 of 5");
    expect(stepLabel(4, 5)).toBe("5 of 5");
  });
});

describe("first visit", () => {
  it("asks only until the person has answered once, per person", () => {
    expect(shouldAsk(tourMarks(tourStore.get(), "u1"), "home")).toBe(true);
    markTour("u1", "home", "declined", "2026-12-07T10:00:00.000Z");
    expect(shouldAsk(tourMarks(tourStore.get(), "u1"), "home")).toBe(false);
    expect(shouldAsk(tourMarks(tourStore.get(), "u1"), "home:leads")).toBe(true);
    expect(shouldAsk(tourMarks(tourStore.get(), "u2"), "home")).toBe(true);
  });

  it("remembers how it ended and survives a reload", () => {
    markTour("u1", "home", "skipped");
    markTour("u1", "home", "done", "2026-12-07T11:00:00.000Z");
    expect(JSON.parse(localStorage.getItem("verdant-tours:v1") ?? "{}")).toEqual({ u1: { home: { how: "done", at: "2026-12-07T11:00:00.000Z" } } });
  });

  it("asks, runs and steps through the live tour", () => {
    tourUi.ask("home");
    expect(tourUi.get().live).toEqual({ key: "home", phase: "ask", step: 0 });
    tourUi.start("home");
    tourUi.go(2);
    expect(tourUi.get().live).toEqual({ key: "home", phase: "run", step: 2 });
    tourUi.close();
    expect(tourUi.get().live).toBeNull();
  });
});

describe("placement", () => {
  it("pads the spot and keeps it on screen", () => {
    expect(spotBox({ top: 100, left: 200, width: 300, height: 50 }, view)).toEqual({ top: 92, left: 192, width: 316, height: 66 });
    const tall = spotBox({ top: -400, left: 0, width: 1440, height: 2000 }, view);
    expect(tall.top).toBe(6);
    expect(tall.left).toBe(6);
    expect(tall.top + tall.height).toBe(view.h - 6);
  });

  it("puts the tip under the spot, centred, when there is room", () => {
    const p = placeTip({ top: 100, left: 500, width: 200, height: 60 }, tip, view);
    expect(p.side).toBe("bottom");
    expect(p.top).toBe(174);
    expect(p.left).toBe(430);
  });

  it("goes above a spot near the bottom (the phone tab bar, the quick dock)", () => {
    const p = placeTip({ top: 820, left: 1200, width: 200, height: 60 }, tip, view);
    expect(p.side).toBe("top");
    expect(p.top).toBe(820 - 14 - 180);
    expect(p.left).toBe(view.w - tip.w - 12); // clamped to the right edge
  });

  it("goes beside a tall spot (the desktop dock)", () => {
    const p = placeTip({ top: 200, left: 16, width: 80, height: 560 }, tip, view);
    expect(p.side).toBe("right");
    expect(p.left).toBe(110);
  });

  it("sits over a spot that fills the screen, fully visible", () => {
    const p = placeTip({ top: 6, left: 6, width: 378, height: 832 }, { w: 366, h: 200 }, { w: 390, h: 844 });
    expect(p.side).toBe("over");
    expect(p.top + 200).toBeLessThanOrEqual(844 - 12);
    expect(p.left).toBeGreaterThanOrEqual(12);
  });
});
