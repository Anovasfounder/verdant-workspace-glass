import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../components/portal/frame.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const nav = readFileSync(new URL("../components/portal/SideNav.tsx", import.meta.url), "utf8");

// The menu's list once went blank after zooming in and out. These keep it off GPU layers of its own.
describe("side menu survives zooming", () => {
  test("its animations let go when they finish", () => {
    const rules = css.match(/\.side-(?:core|item)[^{}]*\{[^}]*animation:[^}]*\}/g) ?? [];
    expect(rules.length).toBeGreaterThanOrEqual(3);
    for (const rule of rules) expect(rule).not.toMatch(/\b(both|forwards)\b/);
  });
  test("no live blur behind the menu", () => {
    expect(css).toMatch(/\.app-side \.side-shell \{[^}]*backdrop-filter: none/);
  });
  test("rows are not hidden by script-driven animation", () => {
    expect(nav).not.toMatch(/<motion\.li|opacity: 0/);
  });
  test("on short or zoomed screens the card gives its room to the sections", () => {
    expect(css).toMatch(/@media \(max-height: 700px\) \{\s*\.app-side-card \{ display: none; \}/);
  });
});
