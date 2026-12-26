import { describe, expect, test } from "bun:test";
import { auraWords, docTemplates } from "@/data/tools";

describe("Aura document style", () => {
  test("is offered first in the style picker", () => {
    expect(docTemplates[0]?.id).toBe("aura");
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
