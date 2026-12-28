import type { LeeLang } from "./lee-languages";
// The panel's side of Lee's brain: POST /api/lee, turn the answer into an AiReply, and fall back
// to the built-in keyword answers (data/assistant.ts) when the AI can't answer.
//   401 (not signed in, e.g. /demo) or 503 (no key on this server) → the built-in answer, as before
//   402 (the plan's answers for this month are used up) → the same, with "See plans" for the studio
//   429 (Lee's daily energy is used up) or any failure → the built-in answer with a short note,
//        and its card button removed, so a real workspace never shows a button that does nothing.
import type { LeeAction, RawAction } from "@/lib/lee-actions";
import type { LaterDraft, RawLater } from "@/lib/lee-later";
import type { AiCard, AiReply, Audience } from "./assistant";
import { apiJsonHeaders } from "@/lib/api-request";

export interface LeeAsk {
  question: string;
  who: Audience;
  snapshot: string;
  history: { from: "me" | "ai"; text: string }[];
  /** Settings → Lee: skills turned off, so Lee doesn't offer them. */
  off?: string[];
  /** Profile menu → Lee speaks; missing = reply in the language they write in. */
  lang?: LeeLang;
}
type Wire = {
  tag: string;
  text: string;
  steps?: string[];
  card?: {
    kind: "invoice" | "draft" | "project" | "file";
    title: string;
    meta: string;
    body?: string;
  };
  prompts?: string[];
  mood?: AiReply["mood"];
  action?: RawAction;
  plan?: RawAction[];
  later?: RawLater;
};

function fromWire(
  r: Wire,
  prepare: (raw: RawAction) => LeeAction | null,
  plan: (raws: RawAction[]) => LeeAction[] | null,
  laterPrep: (raw: RawLater) => LaterDraft | null,
): AiReply {
  const later = r.later ? laterPrep(r.later) : null;
  if (r.later) {
    const { action: _a, plan: _p, ...rest } = r;
    return { ...fromWire(rest, prepare, plan, laterPrep), ...(later ? { later } : { text: `${r.text} (I couldn't set that up for later: check the date is ahead, within a year, and the invoice, lead or project is in your list.)` }) };
  }
  // A plan of one step is just a card.
  const one = r.plan?.length === 1 ? r.plan[0] : r.action;
  const many = r.plan && r.plan.length > 1 ? r.plan : undefined;
  const action = !many && one ? prepare(one) : null;
  const steps = many ? plan(many) : null;
  // Lee proposed something that doesn't check out (unknown client, no access): say so plainly.
  const text =
    (one && !many && !action) || (many && !steps)
      ? `${r.text} (I couldn't set ${many ? "those steps" : "that"} up for you: check the client is in your list and that you can use that section${many ? ", and that no two steps change the same thing" : ""}.)`
      : r.text;
  const c = r.card;
  const card: AiCard | undefined =
    c &&
    (c.kind === "draft" && c.body
      ? {
          kind: c.kind,
          title: c.title,
          meta: c.meta,
          body: c.body,
          cta: "Copy draft",
          copy: true,
        }
      : { kind: c.kind, title: c.title, meta: c.meta });
  return {
    tag: r.tag || "Lee",
    text,
    mood: r.mood ?? "done",
    ...(r.steps?.length ? { steps: r.steps } : {}),
    ...(steps ? { plan: steps } : action ? { action } : card ? { card } : {}),
    ...(r.prompts?.length ? { prompts: r.prompts } : {}),
  };
}

function withNote(fallback: AiReply, note: string): AiReply {
  const { card, ...rest } = fallback;
  const info: AiCard | undefined = card && {
    kind: card.kind,
    title: card.title,
    meta: card.meta,
    ...(card.body ? { body: card.body } : {}),
  };
  return {
    ...rest,
    mood: "oops",
    text: `${note} ${fallback.text}`,
    ...(info ? { card: info } : {}),
  };
}

/** Never throws: always resolves to something Lee can say. */
export async function askLee(
  ask: LeeAsk,
  signal: AbortSignal,
  fallback: () => AiReply,
  prepare: (raw: RawAction) => LeeAction | null,
  plan: (raws: RawAction[]) => LeeAction[] | null = () => null,
  laterPrep: (raw: RawLater) => LaterDraft | null = () => null,
): Promise<AiReply> {
  try {
    const res = await fetch("/api/lee", {
      method: "POST",
      headers: apiJsonHeaders,
      body: JSON.stringify({
        ...ask,
        model: "quick",
      }),
      signal,
    });
    if (res.status === 401 || res.status === 503) return fallback();
    if (res.status === 402) {
      // The plan's answers for this month are used up. A client just gets the built-in answer.
      const { message } = (await res.json().catch(() => ({}))) as { message?: string };
      return message ? { ...withNote(fallback(), message), plans: true } : fallback();
    }
    if (res.status === 429)
      return withNote(
        fallback(),
        "I'm out of energy for a bit, so here's a quick answer from your records.",
      );
    if (!res.ok) throw new Error(String(res.status));
    const { reply, model, mode } = (await res.json()) as { reply: Wire; model?: string; mode?: "quick" | "deep" };
    return { ...fromWire(reply, prepare, plan, laterPrep), ...(model ? { source: { model, mode: mode === "deep" ? "deep" : "quick" } } : {}) };
  } catch {
    return withNote(
      fallback(),
      "I couldn't think that through just now. Here's a quick answer from your records.",
    );
  }
}
