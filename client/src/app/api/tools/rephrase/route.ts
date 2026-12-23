import { rephraseRequest } from "@/data/doc-writer";
import { rephrase } from "@/server/doc-writer";
import { isQuotaError } from "@/server/lee";
import { writerGate, writerJson as json } from "@/server/writer-gate";

// POST /api/tools/rephrase: rewrites one selected passage in a text box (Warmer, Formal, Shorter…).
// Same people and limits as /api/tools/write. Only the passage and a little text around it are sent.

export const maxDuration = 30;

export async function POST(request: Request) {
  const gate = await writerGate(request, rephraseRequest);
  if (gate.stop) return gate.stop;

  try {
    const { text } = await rephrase(gate.data);
    const clean = text.trim().replace(/^["“]|["”]$/g, "");
    if (!clean) { await gate.giveBack(); return json(502, { error: "failed" }); }
    return json(200, { text: clean });
  } catch (e) {
    await gate.giveBack();
    if (isQuotaError(e)) return json(429, { error: "tired" });
    console.error("[rephrase] failed", (e as Error)?.name, (e as Error)?.message?.slice(0, 200));
    return json(502, { error: "failed" });
  }
}
