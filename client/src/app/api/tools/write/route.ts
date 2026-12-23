import { writeRequest } from "@/data/doc-writer";
import { writeDocument } from "@/server/doc-writer";
import { isQuotaError } from "@/server/lee";
import { writerGate, writerJson as json } from "@/server/writer-gate";

// POST /api/tools/write: Lee writes or revises a document's words. Signed-in studio people only
// (not client devices, not /demo). Shares Lee's per-person and daily limits (writer-gate.ts).

export const maxDuration = 60;

export async function POST(request: Request) {
  const gate = await writerGate(request, writeRequest);
  if (gate.stop) return gate.stop;

  try {
    return json(200, { written: await writeDocument(gate.data) });
  } catch (e) {
    await gate.giveBack();
    if (isQuotaError(e)) return json(429, { error: "tired" });
    console.error("[doc-writer] failed", (e as Error)?.name, (e as Error)?.message?.slice(0, 200));
    return json(502, { error: "failed" });
  }
}
