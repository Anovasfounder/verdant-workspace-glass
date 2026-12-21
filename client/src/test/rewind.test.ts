import { describe, expect, test } from "bun:test";
import { MAX_STEPS, crossesVersion, record, releaseLabel, seek, startRewind, stepLabel, textAt, wordDiff, type Rewind } from "@/lib/rewind";

const type = (r: Rewind, s: string) => { let x = r; for (let i = 1; i <= s.length; i++) x = record(x, s.slice(0, i)); return x; };
const sentence = "Thank you for the brief.";

describe("rewind history", () => {
  test("typing adds a step per change and ignores repeats", () => {
    let r = type(startRewind(""), "abc");
    expect(r.steps.length).toBe(4);
    expect(record(r, "abc")).toBe(r);
    r = record(r, "abcd");
    expect(textAt(r)).toBe("abcd");
  });

  test("letters back while typing, then original once AI edits follow", () => {
    let r = type(startRewind(""), sentence);
    r = record(r, "Thanks for the brief.", "ai", "Shorter");
    r = record(r, "Thanks!", "ai", "Shorter");
    const original = sentence.length; // index of the last typed step
    expect(stepLabel(r)).toEqual({ main: "Shorter", sub: "AI edit" });
    expect(stepLabel(r, original)).toEqual({ main: "Original", sub: "as you typed them" });
    expect(stepLabel(r, original - 8).main).toBe("8 letters back");
    expect(stepLabel(r, original - 1).main).toBe("1 letter back");
    expect(stepLabel(r, 0)).toEqual({ main: "Blank", sub: "start" });
  });

  test("release names what was undone", () => {
    let r = type(startRewind(""), sentence);
    r = record(r, "Thanks.", "ai", "Shorter");
    r = record(r, "Many thanks.", "ai", "Warmer");
    expect(releaseLabel(r, sentence.length)).toEqual({ main: "Original restored", sub: "2 AI edits undone" });
    expect(releaseLabel(r, sentence.length + 1)).toEqual({ main: "Back to shorter", sub: "1 AI edit undone" });
    expect(releaseLabel(r, r.steps.length - 1)).toBeNull();
    expect(releaseLabel(r, sentence.length - 3)).toEqual({ main: "3 letters back", sub: "2 AI edits undone" });
  });

  test("typing after rewinding drops the later steps", () => {
    let r = type(startRewind(""), "abc");
    r = record(r, "ABC", "ai", "Formal");
    r = seek(r, 2);
    expect(textAt(r)).toBe("ab");
    r = record(r, "abx");
    expect(r.steps.map((s) => s.text)).toEqual(["", "a", "ab", "abx"]);
  });

  test("seek clamps", () => {
    const r = type(startRewind(""), "ab");
    expect(seek(r, -5).at).toBe(0);
    expect(seek(r, 99).at).toBe(2);
  });

  test("a change from outside is its own version", () => {
    let r = type(startRewind("Hi"), "Hi there");
    r = record(r, "Hello there", "set", "Updated");
    expect(stepLabel(r)).toEqual({ main: "Updated", sub: "outside this box" });
    expect(stepLabel(r, 0)).toEqual({ main: "As opened", sub: "start" });
    expect(crossesVersion(r, 0, 1)).toBe(false);
    expect(crossesVersion(r, r.at - 1, r.at)).toBe(true);
  });

  test("long histories drop old typing but keep the start and AI edits", () => {
    let r = startRewind("");
    r = record(r, "x", "ai", "Warmer");
    for (let i = 0; i < MAX_STEPS + 50; i++) r = record(r, "x" + "y".repeat(i + 1));
    expect(r.steps.length).toBe(MAX_STEPS);
    expect(r.steps[0]!.kind).toBe("start");
    expect(r.steps[1]!.kind).toBe("ai");
    expect(textAt(r)).toBe("x" + "y".repeat(MAX_STEPS + 50));
  });
});

describe("word diff", () => {
  const join = (p: ReturnType<typeof wordDiff>, keep: "add" | "del") => p.filter((x) => x.kind === "keep" || x.kind === keep).map((x) => x.text).join("");
  test("rebuilds both texts and keeps shared words", () => {
    const a = "you're the first person to ever make her late on purpose.";
    const b = "congrats on being the first guy to make Maya late. Bold move.";
    const d = wordDiff(a, b);
    expect(join(d, "del")).toBe(a);
    expect(join(d, "add")).toBe(b);
    expect(d.filter((x) => x.kind === "keep").map((x) => x.text).join("")).toContain("first");
  });
  test("empty sides", () => {
    expect(wordDiff("", "new words")).toEqual([{ kind: "add", text: "new" }, { kind: "add", text: " " }, { kind: "add", text: "words" }]);
    expect(wordDiff("old", "")).toEqual([{ kind: "del", text: "old" }]);
  });
});
