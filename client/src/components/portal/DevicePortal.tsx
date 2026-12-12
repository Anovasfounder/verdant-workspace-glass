"use client";

import { useMemo, type ReactNode } from "react";
import { WorkspaceDataContext } from "@/data/workspace";
import { deviceSession, toClientWorkspace, type ClientView } from "@/lib/client-view";
import { emptyPipeline } from "@/data/pipeline";
import { storeKeys } from "@/lib/session";
import { PortalLive } from "./useMessages";
import { Gate } from "./Gate";

/** The client portal for a device allowed in through a shared link (no Supabase account). */
export function DevicePortal({ view, children }: { view: ClientView; children: ReactNode }) {
  const session = useMemo(() => deviceSession(view), [view]);
  const data = useMemo(() => toClientWorkspace(view), [view]);
  const live = useMemo(() => ({ permissions: view.permissions }), [view.permissions]);
  const seeds=useMemo(()=>({[storeKeys.pipeline]:{...emptyPipeline,docs:view.documents??[]}}),[view]);
  return (
    <Gate key={session.accountId} session={session} seeds={seeds} device>
      <PortalLive.Provider value={live}>
        <WorkspaceDataContext.Provider value={data}>{children}</WorkspaceDataContext.Provider>
      </PortalLive.Provider>
    </Gate>
  );
}
