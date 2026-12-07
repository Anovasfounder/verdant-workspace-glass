"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AccessRequestPrompts } from "./ClientAccess";
import type { Session } from "@/lib/identity";
import { clientsStore, membersStore, projectsStore, SessionContext, storeKeys } from "@/lib/session";
import { setAccountScope } from "@/lib/store";
import type { WorkspaceData } from "@/server/data";

/**
 * Initializes the portal's data after the server has verified access.
 * - `data`: the workspace from the database (signed-in accounts once Neon is connected).
 *   Projects, clients and team then live in memory and every change is saved on the server.
 * - `seeds`: starting values kept in the browser (used by /demo).
 * - neither: the stores start empty and are kept in the browser (database not connected yet).
 */
export function Gate({ session, seeds, data, children }: { session: Session; seeds?: Record<string, unknown>; data?: WorkspaceData | null; children: ReactNode }) {
  const { accountId, kind, name, email } = session;
  const [readyAccount, setReadyAccount] = useState("");
  const [actingAs, setActingAs] = useState<string | null>(null);
  const fromServer = !!data;
  const start = useMemo(
    () => (data ? { [storeKeys.projects]: data.projects, [storeKeys.clients]: data.clients, [storeKeys.members]: data.members } : seeds),
    [data, seeds],
  );

  useEffect(() => {
    setAccountScope(accountId, start, fromServer);
    if (data) {
      // A fresh page load brings fresh data; replace whatever this tab still held.
      projectsStore.set(data.projects);
      clientsStore.set(data.clients);
      membersStore.set(data.members);
    } else if (kind === "agency") {
      // The database keeps the owner's name and email in step itself (app.ensure_workspace).
      const members = membersStore.get();
      const owner = members.find((member) => member.id === "owner");
      if (owner && (owner.name !== name || owner.email !== email)) {
        membersStore.set(members.map((member) => member === owner ? { ...owner, name, email } : member));
      }
    }
    setReadyAccount(accountId);
  }, [accountId, kind, name, email, start, fromServer, data]);

  if (readyAccount !== accountId) return null;
  return (
    <SessionContext.Provider value={{
      session: { ...session, actingAs },
      viewAs: (memberId) => {
        if (kind === "agency") setActingAs(memberId === session.userId ? null : memberId);
      },
    }}>
      {children}
      {fromServer && <Toaster position="bottom-center" closeButton />}
      {fromServer && kind !== "client" && <AccessRequestPrompts />}
    </SessionContext.Provider>
  );
}
