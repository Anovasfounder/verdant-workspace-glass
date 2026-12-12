"use client";

import { chatAction, prepareUpload } from "@/app/actions/chat";
import { mediaMimes, MAX_BYTES } from "@/lib/attachments";
import { pingChat } from "@/lib/live-chat";

/**
 * A payment screenshot or PDF from the client: it goes into their conversation with the studio
 * (private storage, like any chat file) and the invoice keeps the message id as its proof.
 * Needs the "messages" permission. Returns the message id, or an error the screen can show.
 */
export async function sendPaymentProof(clientId: string, file: File, caption: string): Promise<{ id: string } | { error: string }> {
  if (file.size > MAX_BYTES) return { error: "That file is over 25 MB. Send a smaller screenshot." };
  const upload = { name: file.name.replace(/[\\/]/g, "-").slice(0, 200) || "payment-proof", size: file.size };
  const grant = await prepareUpload(clientId, true, upload).catch(() => null);
  if (!grant || !("url" in grant) || !grant.url) return { error: (grant && "error" in grant && grant.error) || "Couldn't start the upload. Try again." };
  const ok = await fetch(grant.url, {
    method: "PUT",
    headers: { "Content-Type": mediaMimes.includes(file.type) ? file.type : "application/octet-stream", "Cache-Control": "max-age=0" },
    body: file,
  }).then((r) => r.ok).catch(() => false);
  if (!ok) return { error: "The upload didn't finish. Check your connection and try again." };
  const page = await chatAction(clientId, true, { op: "send", id: grant.id, text: caption, kind: "normal", upload }).catch(() => null);
  if (!page) return { error: "Couldn't attach the file. Try again." };
  pingChat(page.topic);
  return { id: grant.id };
}
