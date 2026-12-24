"use client";

import { playSound } from "@/lib/chime";
import { chatAction, prepareUpload } from "@/app/actions/chat";
import { MAX_BYTES } from "@/lib/attachments";
import { encryptFile } from "@/lib/e2e/crypto";
import { sealMessage } from "@/lib/e2e/chat-keys";
import { pingChat } from "@/lib/live-chat";
import { demoSend } from "@/lib/demo-live";
import { isDemo } from "@/lib/store";

/**
 * A file from the client (a payment screenshot, a reference for a change): it goes into their conversation with the studio
 * (private storage, like any chat file) and a payment claim keeps the message id as its proof.
 * Needs the "messages" permission. Returns the message id, or an error the screen can show.
 */
export async function sendPortalFile(clientId: string, file: File, caption: string): Promise<{ id: string } | { error: string }> {
  if (file.size + 16 > MAX_BYTES) return { error: "That file is over 25 MB. Send a smaller one." };
  if (isDemo()) return demoSend(clientId, true, { text: caption, file }).then((id) => ({ id }), () => ({ error: "This browser is out of space for sample files." }));
  // Encrypted here with its own key, like every chat file: storage holds only ciphertext.
  const { blob, secret } = await encryptFile(await file.arrayBuffer(), file.type, file.name.replace(/[\\/]/g, "-").slice(0, 200) || "payment-proof");
  const upload = { name: "encrypted-file", size: blob.size };
  const grant = await prepareUpload(clientId, true, upload).catch(() => null);
  if (!grant || !("url" in grant) || !grant.url) return { error: (grant && "error" in grant && grant.error) || "Couldn't start the upload. Try again." };
  const ok = await fetch(grant.url, {
    method: "PUT",
    headers: { "Content-Type": "application/octet-stream", "Cache-Control": "max-age=0" },
    body: blob,
  }).then((r) => r.ok).catch(() => false);
  if (!ok) return { error: "The upload didn't finish. Check your connection and try again." };
  const sealed = await sealMessage(clientId, true, grant.id, { t: caption, f: secret }).catch(() => null);
  if (!sealed) return { error: "Couldn't encrypt the message. Check your connection and try again." };
  const page = await chatAction(clientId, true, { op: "send", id: grant.id, text: sealed, kind: "normal", upload }).catch(() => null);
  if (!page) return { error: "Couldn't attach the file. Try again." };
  playSound("message-sent");
  pingChat(page.topic);
  return { id: grant.id };
}
