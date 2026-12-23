// The studio's side of a few conversation steps used outside Chats: posting an update to a client,
// and counting a revision round when a change they asked for is finished.
import { chatAction } from "@/app/actions/chat";
import type { ProjectFull } from "@/data/projects";
import { playSound } from "./chime";
import { updateProject } from "./data-actions";
import { demoSend } from "./demo-live";
import { sealMessage, syncChatKeys } from "./e2e/chat-keys";
import { pingChat } from "./live-chat";
import { projectsStore } from "./session";
import { isDemo } from "./store";

/** Posts a project update in the client's conversation. End-to-end encrypted, like every message. */
export async function sendUpdate(clientId: string, text: string): Promise<boolean> {
  if (isDemo()) { await demoSend(clientId, false, { text, kind: "update" }); return true; }
  const id = crypto.randomUUID();
  await syncChatKeys(clientId, false).catch(() => null);
  const sealed = await sealMessage(clientId, false, id, { t: text }).catch(() => null);
  const page = sealed ? await chatAction(clientId, false, { op: "send", id, text: sealed, kind: "update" }).catch(() => null) : null;
  if (!page) return false;
  playSound("message-sent");
  if (page.topic) pingChat(page.topic);
  return true;
}

/** The project a client's messages are about: the one being worked on, else their latest. */
export function clientProject(clientId: string, list: ProjectFull[]): ProjectFull | undefined {
  const mine = list.filter((p) => p.clientId === clientId && !p.archived);
  return mine.find((p) => p.status !== "completed") ?? mine[0];
}

/** True when the included rounds are used up, so the next change is extra work. */
export const roundsUsed = (p: ProjectFull | undefined) => !!p && p.commitments.revisions > 0 && p.commitments.revisionsUsed >= p.commitments.revisions;

/** Finishing a change uses a round; reopening it gives the round back. */
export function countRound(projectId: string, by: 1 | -1) {
  const p = projectsStore.get().find((x) => x.id === projectId);
  if (!p) return;
  const revisionsUsed = Math.min(100, Math.max(0, p.commitments.revisionsUsed + by));
  if (revisionsUsed !== p.commitments.revisionsUsed) void updateProject(p.id, { commitments: { ...p.commitments, revisionsUsed } });
}
