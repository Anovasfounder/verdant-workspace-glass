// The rewind wheel's history (RewindField.tsx): one timeline per text box. Every edit is a step:
// what was typed (one step per input event), an AI edit, or a change made outside the box (Write
// with Lee, a project filling the form). The wheel picks a step; typing after rewinding drops the
// steps that came later. Pure and tested in src/test/rewind.test.ts.

export type StepKind = "start" | "typing" | "ai" | "set";
export interface Step { kind: StepKind; text: string; label?: string }
export interface Rewind { steps: Step[]; at: number }
export interface StepLabel { main: string; sub: string }

/** Older typing steps are dropped past this, so a long session stays light. */
export const MAX_STEPS = 1500;

export const startRewind = (text: string): Rewind => ({ steps: [{ kind: "start", text }], at: 0 });

export const textAt = (r: Rewind, i = r.at) => r.steps[i]?.text ?? "";

/** Adds a step after the current one; anything after it (a rewound future) is dropped. */
export function record(r: Rewind, text: string, kind: Exclude<StepKind, "start"> = "typing", label?: string): Rewind {
  if (text === textAt(r) && kind === "typing") return r;
  const steps = [...r.steps.slice(0, r.at + 1), label ? { kind, text, label } : { kind, text }];
  // Trim the oldest typing steps (never the start, never an AI edit) when the list grows too long.
  for (let i = 1; steps.length > MAX_STEPS && i < steps.length - 1; ) {
    if (steps[i]!.kind === "typing") steps.splice(i, 1);
    else i++;
  }
  return { steps, at: steps.length - 1 };
}

export const seek = (r: Rewind, i: number): Rewind => ({ ...r, at: Math.max(0, Math.min(r.steps.length - 1, Math.round(i))) });

/** The last step of the typing run step `i` belongs to (itself when it isn't typing). */
function runEnd(steps: Step[], i: number) {
  if (steps[i]?.kind !== "typing") return i;
  let end = i;
  while (steps[end + 1]?.kind === "typing") end++;
  return end;
}

const aiAfter = (steps: Step[], i: number) => steps.slice(i + 1).filter((s) => s.kind === "ai").length;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What the wheel shows while it rests on step `i`: "8 letters back · while typing", "Shorter · AI edit"… */
export function stepLabel(r: Rewind, i = r.at): StepLabel {
  const s = r.steps[i];
  if (!s) return { main: "", sub: "" };
  if (s.kind === "ai") return { main: s.label ?? "Edited", sub: "AI edit" };
  if (s.kind === "set") return { main: s.label ?? "Updated", sub: "outside this box" };
  if (s.kind === "start") return { main: s.text.trim() ? "As opened" : "Blank", sub: "start" };
  const end = runEnd(r.steps, i);
  if (end === i) return { main: aiAfter(r.steps, i) ? "Original" : "Your words", sub: "as you typed them" };
  const back = Math.abs(textAt(r, end).length - s.text.length) || end - i;
  return { main: `${plural(back, "letter")} back`, sub: "while typing" };
}

/** What the wheel says right after it's let go on step `i`, or null when nothing changed. */
export function releaseLabel(r: Rewind, i = r.at): StepLabel | null {
  if (i >= r.steps.length - 1) return null;
  const undone = aiAfter(r.steps, i);
  const here = stepLabel(r, i);
  if (!undone) return { main: "Rewound", sub: here.main.toLowerCase() };
  const original = r.steps[i]?.kind === "typing" && runEnd(r.steps, i) === i;
  const main = original ? "Original restored" : r.steps[i]?.kind === "typing" ? here.main : `Back to ${here.main.toLowerCase()}`;
  return { main, sub: `${plural(undone, "AI edit")} undone` };
}

/** True when moving between the two steps crosses from one version to another (not just letters). */
export const crossesVersion = (r: Rewind, a: number, b: number) => {
  const [lo, hi] = a < b ? [a, b] : [b, a];
  return r.steps.slice(lo + 1, hi + 1).some((s) => s.kind !== "typing");
};

/* ---------- word diff for the morph ---------- */

export type Piece = { kind: "keep" | "add" | "del"; text: string };

/** Words and the spaces between them, both kept, so the pieces join back into the exact text. */
export const tokens = (s: string) => s.split(/(\s+)/).filter((t) => t !== "");

/**
 * Word-level diff (longest common subsequence). Joining keep+del gives the old text, keep+add
 * the new one. Very long texts skip the table and swap whole.
 */
export function wordDiff(a: string, b: string): Piece[] {
  const x = tokens(a), y = tokens(b);
  if (x.length * y.length > 250_000) return [...(a ? [{ kind: "del" as const, text: a }] : []), ...(b ? [{ kind: "add" as const, text: b }] : [])];
  const n = x.length, m = y.length;
  const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i]![j] = x[i] === y[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const out: Piece[] = [];
  // Kept runs merge into one piece; added and removed words stay one piece each, for the stagger.
  const push = (kind: Piece["kind"], text: string) => {
    const last = out[out.length - 1];
    if (kind === "keep" && last?.kind === "keep") last.text += text;
    else out.push({ kind, text });
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) { push("keep", x[i]!); i++; j++; }
    else if (t[i + 1]![j]! >= t[i]![j + 1]!) push("del", x[i++]!);
    else push("add", y[j++]!);
  }
  while (i < n) push("del", x[i++]!);
  while (j < m) push("add", y[j++]!);
  return out;
}
