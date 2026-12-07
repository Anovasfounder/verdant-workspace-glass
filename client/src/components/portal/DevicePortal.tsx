"use client";

import { useMemo, type ReactNode } from "react";
import { WorkspaceDataContext } from "@/data/workspace";
import { deviceSession, toClientWorkspace, type ClientView } from "@/lib/client-view";
import { Gate } from "./Gate";

/** The client portal for a device allowed in through a shared link (no Supabase account). */
export function DevicePortal({ view, children }: { view: ClientView; children: ReactNode }) {
  const session = useMemo(() => deviceSession(view), [view]);
  const data = useMemo(() => toClientWorkspace(view), [view]);
  return (
    <Gate key={session.accountId} session={session}>
      <WorkspaceDataContext.Provider value={data}>{children}</WorkspaceDataContext.Provider>
    </Gate>
  );
}
