"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { WorkspaceDataContext } from "@/data/workspace";
import { deviceSession, toClientWorkspace, type ClientView } from "@/lib/client-view";
import { emptyPipeline } from "@/data/pipeline";
import { storeKeys } from "@/lib/session";
import { pipelineStore } from "@/lib/pipeline-store";
import { currentGeneration } from "@/lib/store";
import { portalDocs } from "@/app/actions/documents";
import { PortalLive } from "./useMessages";
import { Gate } from "./Gate";

/** The client portal for a device allowed in through a shared link (no Supabase account). */
export function DevicePortal({ view, children }: { view: ClientView; children: ReactNode }) {
  const session = useMemo(() => deviceSession(view), [view]);
  const data = useMemo(() => toClientWorkspace(view), [view]);
  const live = useMemo(() => ({ permissions: view.permissions }), [view.permissions]);
  const seeds = useMemo(() => ({
    [storeKeys.pipeline]: { ...emptyPipeline, docs: view.documents ?? [] },
    [storeKeys.methods]: view.methods ?? [],
  }), [view]);
  return (
    <Gate key={session.accountId} session={session} seeds={seeds} device>
      <PortalLive.Provider value={live}>
        <WorkspaceDataContext.Provider value={data}>
          <DocsRefresh />
          {children}
        </WorkspaceDataContext.Provider>
      </PortalLive.Provider>
    </Gate>
  );
}

/** Picks up what the studio sent or confirmed (a new invoice, a payment confirmed) while the portal is open. */
function DocsRefresh() {
  useEffect(() => {
    let last = JSON.stringify(pipelineStore.get().docs);
    const pull = async () => {
      if (document.hidden) return;
      const scope = currentGeneration();
      const docs = await portalDocs().catch(() => null);
      if (!docs || scope !== currentGeneration()) return;
      const next = JSON.stringify(docs);
      if (next === last || next === JSON.stringify(pipelineStore.get().docs)) { last = next; return; }
      last = next;
      pipelineStore.set((p) => ({ ...p, docs }));
    };
    const timer = setInterval(() => void pull(), 20_000);
    const onVisible = () => { if (!document.hidden) void pull(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, []);
  return null;
}
