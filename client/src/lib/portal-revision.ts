"use client";

import { playSound } from "@/lib/chime";
import { chatAction } from "@/app/actions/chat";
import { usePortalLive } from "@/components/portal/useMessages";
import { pingChat } from "@/lib/live-chat";
import { sealMessage } from "@/lib/e2e/chat-keys";
import { useSession } from "@/lib/session";

/**
 * A client asking for a change. In a real portal it goes into the conversation as a revision
 * (the studio sees it in Chats, with its round number, and gets notified); it needs the
 * "messages" and "revisions" permissions, else `send` is null and the screens hide the button.
 * On /demo (`live: false`) the screens keep their sample behaviour.
 */
export function useRevisionRequest(): { live: boolean; send: ((text: string) => Promise<boolean>) | null } {
  const live = usePortalLive();
  const clientId = useSession()?.clientId ?? null;
  if (!live) return { live: false, send: async () => { playSound("message-sent"); return true; } };
  if (!clientId || !live.permissions.includes("messages") || !live.permissions.includes("revisions")) return { live: true, send: null };
  return {
    live: true,
    send: async (text) => {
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
