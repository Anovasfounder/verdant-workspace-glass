"use client";

import { useMemo, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { WorkspaceDataContext } from "@/data/workspace";
import { deviceSession, toClientWorkspace, type ClientView } from "@/lib/client-view";
import { Gate } from "./Gate";
import { PortalLive } from "./useMessages";

/** The client portal for a device allowed in through a shared link (no Supabase account). */
export function DevicePortal({ view, children }: { view: ClientView; children: ReactNode }) {
  const session = useMemo(() => deviceSession(view), [view]);
  const data = useMemo(() => toClientWorkspace(view), [view]);
  const live = useMemo(() => ({ permissions: view.permissions }), [view.permissions]);
  return (
    <Gate key={session.accountId} session={session}>
      <PortalLive.Provider value={live}>
        <WorkspaceDataContext.Provider value={data}>{children}</WorkspaceDataContext.Provider>
      </PortalLive.Provider>
      <Toaster position="bottom-center" closeButton />
    </Gate>
  );
}
