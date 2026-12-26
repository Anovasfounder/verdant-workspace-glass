import { describe, expect, test } from "bun:test";
import { auraWords, DEFAULT_TEMPLATE, docTemplates } from "@/data/tools";

describe("Aura document style", () => {
  test("the picker offers only the three poster styles, Kite first", () => {
    expect(docTemplates.map((t) => t.id)).toEqual(["kite", "horizon", "mono"]);
    expect(DEFAULT_TEMPLATE).toBe("kite");
  });
  test("a proposal reads PROJECT / PROPOSAL", () => {
    expect(auraWords("Proposal", "proposal")).toEqual(["Project", "Proposal"]);
  });
  test("two-word names split after the first word", () => {
    expect(auraWords("Change request", "contract")).toEqual(["Change", "request"]);
    expect(auraWords("Retainer agreement", "contract")).toEqual(["Retainer", "agreement"]);
  });
  test("one-word names stay bold on their own", () => {
    expect(auraWords("Invoice", "invoice")).toEqual(["", "Invoice"]);
    expect(auraWords("Quotation", "proposal")).toEqual(["", "Quotation"]);
  });
});

import { daysBetween, inOrder, priceLines, SHEET_LINES, storyLines, sectionRole, spanWeeks, splitPart, timelineStep } from "@/data/aura";

describe("Aura pages read the sections", () => {
  test("sections go to scope cards, the timeline or the payment split", () => {
    expect(sectionRole({ heading: "What you get", items: [] })).toBe("scope");
    expect(sectionRole({ heading: "Timeline", items: [] })).toBe("timeline");
    expect(sectionRole({ heading: "Payment plan", items: [] })).toBe("payments");
    expect(sectionRole({ heading: "Milestones", items: [] })).toBe("timeline");
  });
  test("timeline steps pull out the date", () => {
    expect(timelineStep("Design · 30% · due 15 Oct")).toEqual({ date: "15 Oct", label: "Design · 30%" });
    expect(timelineStep("Starts 2 Nov")).toEqual({ date: "2 Nov", label: "Starts" });
    expect(timelineStep("Delivered by 12 Dec")).toEqual({ date: "12 Dec", label: "Delivered" });
    expect(timelineStep("Kick-off call")).toEqual({ date: "", label: "Kick-off call" });
  });
  test("weeks from first to last date", () => {
    expect(spanWeeks(["5 Jan", "19 Jan", "2 Feb", "9 Feb"])).toBe(5);
    expect(spanWeeks(["5 Jan"])).toBeNull();
  });
  test("payment parts with amounts, or worked out from the share", () => {
    expect(splitPart("Design · 30% · ₹15,254 · due 15 Oct", 50000)).toEqual({ name: "Design", amount: 15254, share: 30, due: "15 Oct" });
    expect(splitPart("50% on signing", 63720)).toEqual({ name: "On signing", amount: 31860, share: 50, due: "" });
    expect(splitPart("Balance at the end", 1000)).toBeNull();
  });
  test("valid for N days", () => {
    expect(daysBetween("2026-12-20T00:00:00Z", "2027-01-03T00:00:00Z")).toBe(14);
  });
});

test("timeline steps go in date order, undated last", () => {
  const out = inOrder([{ date: "12 Dec" }, { date: "" }, { date: "15 Oct" }, { date: "2 Nov" }]);
  expect(out.map((x) => x.date)).toEqual(["15 Oct", "2 Nov", "12 Dec", ""]);
});

test("a short story fits on the price page, a long one gets its own", () => {
  expect(storyLines("Updraft Visible proposes to provide services to NGA.", [{ items: ["HELLO"] }])).toBeLessThanOrEqual(14);
  expect(storyLines("x".repeat(400), [{ items: Array(8).fill("point") }, { items: Array(5).fill("point") }])).toBeGreaterThan(14);
});

test("story and price share a sheet only when both fit", () => {
  const price = priceLines({ lines: 1, gst: false, split: 0, terms: "Valid until the date above. · Two revision rounds per phase. · 50% advance.", cta: true, signs: true });
  expect(storyLines("Short.", [{ items: ["HELLO"] }]) + price).toBeLessThanOrEqual(SHEET_LINES);
  const longPrice = priceLines({ lines: 4, gst: true, split: 2, terms: "x".repeat(200), cta: true, signs: true });
  expect(storyLines("x".repeat(200), [{ items: ["a", "b", "c"] }]) + longPrice).toBeGreaterThan(SHEET_LINES);
});

import { auraVoice } from "@/data/aura";
test("every paper speaks for itself", () => {
  expect(auraVoice("proposal").cover).toEqual(["Project", "Proposal"]);
  expect(auraVoice("contract", "sow").cover).toEqual(["Scope", "of work"]);
  expect(auraVoice("contract").layout).toBe("clauses");
  expect(auraVoice("contract", "sow").layout).toBe("cards");
  expect(auraVoice("invoice").close?.[1]).toBe("pay?");
  expect(auraVoice("receipt").close).toBeNull();
  expect(auraVoice("proposal", "quote").price[1]).toBe("The quote");
});

import { posterLook, posterWords } from "@/data/aura";
test("poster styles draw on Aura's pages; old styles don't", () => {
  expect(posterLook("kite")).toBe("kite");
  expect(posterLook("aura")).toBe("aura");
  expect(posterLook("corporate")).toBeNull();
  expect(posterLook(undefined)).toBeNull();
});
test("every paper has its own cover statement", () => {
  expect(posterWords("proposal").horizon).toEqual(["From an", "idea", "To a", "launch"]);
  expect(posterWords("contract", "sow").kite).toEqual(["Every step,", "mapped out."]);
  expect(posterWords("invoice").kite[1]).toBe("flying with us.");
  for (const k of ["proposal", "quote", "contract", "sow", "nda", "change", "retainer", "brief", "handover", "invoice", "receipt"]) {
    const w = posterWords(k);
    expect(w.horizon.every((x) => x.trim())).toBe(true);
    expect(w.kite.every((x) => x.trim())).toBe(true);
  }
});
