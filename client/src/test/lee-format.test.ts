import { describe, expect, test } from "bun:test";
import { inline, isRich, parseLee, plainLee } from "@/lib/lee-format";

describe("Lee's answer format", () => {
  test("bold and highlight, unclosed markers stay as typed", () => {
    expect(inline("Pay **₹40,000** by ==Friday==.")).toEqual([
      { t: "text", v: "Pay " }, { t: "bold", v: "₹40,000" }, { t: "text", v: " by " }, { t: "mark", v: "Friday" }, { t: "text", v: "." },
    ]);
    expect(inline("2 ** 3 and a == b")).toEqual([{ t: "text", v: "2 ** 3 and a == b" }]);
  });

  test("a plain sentence is not rich, so the word reveal stays", () => {
    expect(isRich(parseLee("Nobody owes you money right now."))).toBe(false);
    expect(isRich(parseLee("Acme owes **₹5,000**."))).toBe(true);
  });

  test("paragraphs, lists, heading and tip", () => {
    const b = parseLee("Three things today:\n\n1. Chase **INV-104**\n2. Call Riya\n3) Ship the logo\n\n### Leads\n- Riya\n* Arjun\n\n> Acme pays faster on WhatsApp.");
    expect(b.map((x) => x.kind)).toEqual(["p", "ol", "h", "ul", "note"]);
    expect(b[1]).toMatchObject({ kind: "ol", items: { length: 3 } });
    expect(plainLee("- a\n- **b**")).toBe("• a\n• b");
  });

  test("a table: header, rule, rows; numbers right-aligned; extra cells dropped", () => {
    const [p, t] = parseLee("Two invoices are open.\n| Client | Amount | Due |\n|---|---:|---|\n| Acme | ₹40,000 | 12 Dec |\n| Bloom | **₹1,25,000** | Overdue | x |");
    expect(p!.kind).toBe("p");
    expect(t).toMatchObject({ kind: "table", numeric: [false, true, false] });
    if (t!.kind !== "table") throw new Error();
    expect(t.rows).toHaveLength(2);
    expect(t.rows[1]).toHaveLength(3);
    expect(t.rows[1]![1]).toEqual([{ t: "bold", v: "₹1,25,000" }]);
  });

  test("a pipe line without a rule row is just text", () => {
    expect(parseLee("a | b | c")[0]!.kind).toBe("p");
  });

  test("long answers are capped", () => {
    expect(parseLee(Array.from({ length: 60 }, (_, i) => `### H${i}`).join("\n")).length).toBe(24);
  });
});

import { linkify } from "@/lib/lee-format";
describe("taps in Lee's answers", () => {
  test("names (longest first, whole words) and document numbers", () => {
    expect(linkify("Kite Labs owes INV-014; Kite is fine. Kitesurf no.", ["Kite", "Kite Labs", "Al"])).toEqual([
      { v: "Kite Labs", label: "Kite Labs" }, { v: " owes " }, { v: "INV-014", doc: true }, { v: "; " }, { v: "Kite", label: "Kite" }, { v: " is fine. Kitesurf no." },
    ]);
  });
  test("names with symbols are matched literally", () => {
    expect(linkify("Ask A+B (Pvt) now", ["A+B (Pvt)"])).toEqual([{ v: "Ask " }, { v: "A+B (Pvt)", label: "A+B (Pvt)" }, { v: " now" }]);
  });
  test("nothing to link: one piece", () => {
    expect(linkify("All clear.", [])).toEqual([{ v: "All clear." }]);
  });
});
