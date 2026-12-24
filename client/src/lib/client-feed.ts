import { useMemo } from "react";
import { usePortalLive } from "@/components/portal/useMessages";
import type { Activity } from "@/data/activity";
import { clientHappenings } from "@/data/client-activity";
import type { ActionItem, Notice } from "@/data/home";
import { docsForClient } from "@/data/pipeline";
import { useWorkspaceData } from "@/data/workspace";
import { timeAgo } from "./dates";
import { usePortalFiles } from "./files-api";
import { usePipeline } from "./pipeline-store";
import { persisted } from "./store";

const feedState = persisted<{ seen: string; dismissed: string[] }>("quicklee-client-feed", { seen: "", dismissed: [] });

/** The portal's own news and the work waiting for this client's answer, on a real portal and on /demo. */
export function useClientFeed() {
  const portal = usePortalLive();
  const trail = usePipeline();
  const { client } = useWorkspaceData();
  const [files] = usePortalFiles(!!portal);
  const state = feedState.use();
  return useMemo(() => {
    const docs = !portal ? [] : portal.demo ? docsForClient(trail, client.user.company) : trail.docs;
    const list = clientHappenings(docs, files ?? []).filter((h) => !state.dismissed.includes(h.id));
    return {
      review: (files ?? []).filter((f) => f.status === "review").map((f): ActionItem => ({ id: `file:${f.id}`, kind: "Follow-up", title: f.name, meta: `${f.project} · waiting for your approval`, cta: "Review", icon: "folder" })),
      notices: list.map((h): Notice => ({ id: h.id, text: h.text, time: timeAgo(h.at), tone: h.good ? "success" : "info", meta: h.sheet[0]!.toUpperCase() + h.sheet.slice(1) })),
      bell: list.map((h): Activity => ({ id: h.id, subject: "", verb: h.text, time: timeAgo(h.at), icon: h.icon, thumb: h.thumb, sheet: h.sheet, unread: h.at > state.seen })),
      markSeen: () => feedState.set((s) => ({ ...s, seen: new Date().toISOString() })),
      dismiss: (id: string) => feedState.set((s) => ({ ...s, dismissed: [...s.dismissed, id].slice(-200) })),
    };
  }, [portal, trail, client.user.company, files, state]);
}
