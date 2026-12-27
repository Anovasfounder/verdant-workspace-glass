import { afterEach, describe, expect, it } from "bun:test";
import { copyText } from "@/lib/copy";

// "Copied" may only show once the text is really on the clipboard.
const nav = globalThis.navigator as unknown as { clipboard?: unknown };
const before = nav.clipboard;
const exec = document.execCommand;
afterEach(() => {
  Object.defineProperty(nav, "clipboard", { value: before, configurable: true });
  document.execCommand = exec;
});
const clipboard = (writeText: (t: string) => Promise<void>) =>
  Object.defineProperty(nav, "clipboard", { value: { writeText }, configurable: true });

describe("copyText", () => {
  it("says yes when the clipboard took it", async () => {
    let got = "";
    clipboard(async (t) => { got = t; });
    expect(await copyText("INV-015")).toBe(true);
    expect(got).toBe("INV-015");
  });

  it("falls back to the old copy when the clipboard refuses", async () => {
    clipboard(() => Promise.reject(new Error("NotAllowedError")));
    document.execCommand = (() => true) as typeof document.execCommand;
    expect(await copyText("link")).toBe(true);
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("says no when both ways fail, so the screen never claims it copied", async () => {
    clipboard(() => Promise.reject(new Error("NotAllowedError")));
    document.execCommand = (() => false) as typeof document.execCommand;
    expect(await copyText("link")).toBe(false);
  });
});
