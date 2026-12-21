import { writeRequest } from "@/data/doc-writer";
import { writeDocument } from "@/server/doc-writer";
import { isQuotaError } from "@/server/lee";
import { writerGate, writerJson as json } from "@/server/writer-gate";

// POST /api/tools/write: Lee writes or revises a document's words. Signed-in studio people only
// (not client devices, not /demo). Shares Lee's per-person and daily limits (writer-gate.ts).

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = writeRequest.safeParse(body);
  const stop = await writerGate(parsed.success);
  if (stop || !parsed.success) return stop ?? json(400, { error: "bad_request" });

  try {
    return json(200, { written: await writeDocument(parsed.data) });
  } catch (e) {
    if (isQuotaError(e)) return json(429, { error: "tired" });
    console.error("[doc-writer] failed", (e as Error)?.name, (e as Error)?.message?.slice(0, 200));
    return json(502, { error: "failed" });
  }
}
