// The panel's side of Lee's brain: POST /api/lee, turn the answer into an AiReply, and fall back
// to the built-in keyword answers (data/assistant.ts) when the AI can't answer.
//   401 (not signed in, e.g. /demo) or 503 (no key on this server) → the built-in answer, as before
//   429 (Lee's daily energy is used up) or any failure → the built-in answer with a short note,
//        and its card button removed, so a real workspace never shows a button that does nothing.
import type { AiCard, AiReply, Audience } from "./assistant";

export interface LeeAsk {
  question: string;
  who: Audience;
  model: string;
  snapshot: string;
  history: { from: "me" | "ai"; text: string }[];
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
};

function fromWire(r: Wire): AiReply {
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
    text: r.text,
    mood: r.mood ?? "done",
    ...(r.steps?.length ? { steps: r.steps } : {}),
    ...(card ? { card } : {}),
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
): Promise<AiReply> {
  try {
    const res = await fetch("/api/lee", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...ask,
        model: ask.model === "deep" ? "deep" : "quick",
      }),
      signal,
    });
    if (res.status === 401 || res.status === 503) return fallback();
    if (res.status === 429)
      return withNote(
        fallback(),
        "I'm out of energy for a bit, so here's a quick answer from your records.",
      );
    if (!res.ok) throw new Error(String(res.status));
    const { reply } = (await res.json()) as { reply: Wire };
    return fromWire(reply);
  } catch {
    return withNote(
      fallback(),
      "I couldn't think that through just now. Here's a quick answer from your records.",
    );
  }
}
