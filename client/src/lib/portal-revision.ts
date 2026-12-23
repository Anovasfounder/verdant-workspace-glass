"use client";

import { playSound } from "@/lib/chime";
import { chatAction } from "@/app/actions/chat";
import { usePortalLive } from "@/components/portal/useMessages";
import { pingChat } from "@/lib/live-chat";
import { sealMessage } from "@/lib/e2e/chat-keys";
import { useSession } from "@/lib/session";
import { demoSend } from "@/lib/demo-live";
import { sendPortalFile } from "@/lib/portal-proof";

/**
 * A client asking for a change. In a real portal it goes into the conversation as a revision
 * (the studio sees it in Chats, with its round number, and gets notified); it needs the
 * "messages" and "revisions" permissions, else `send` is null and the screens hide the button.
 * Files go first, so the studio reads the request with its references above it.
 */
export function useRevisionRequest(): { live: boolean; send: ((text: string, files?: File[]) => Promise<boolean>) | null } {
  const live = usePortalLive();
  const clientId = useSession()?.clientId ?? null;
  if (!live) return { live: false, send: null };
  if (!clientId || !live.permissions.includes("messages") || !live.permissions.includes("revisions")) return { live: true, send: null };
  return {
    live: true,
    send: async (text, files = []) => {
      for (const f of files) if ("error" in (await sendPortalFile(clientId, f, f.name))) return false;
      if (live.demo) { await demoSend(clientId, true, { text, kind: "revision" }); return true; }
      const id = crypto.randomUUID();
      // End-to-end encrypted like every chat message.
      const sealed = await sealMessage(clientId, true, id, { t: text }).catch(() => null);
      const page = sealed ? await chatAction(clientId, true, { op: "send", id, text: sealed, kind: "revision" }).catch(() => null) : null;
      if (page) playSound("message-sent");
      if (page?.topic) pingChat(page.topic);
      return !!page;
    },
  };
}
