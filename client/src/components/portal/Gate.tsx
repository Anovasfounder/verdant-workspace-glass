"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@/lib/identity";
import { membersStore, SessionContext } from "@/lib/session";
import { setAccountScope } from "@/lib/store";
import { SAMPLE_DATA } from "@/lib/site";
import { sampleStoreSeeds } from "@/lib/sample-data";
import { demoWorkspace } from "@/data/demo";
import { WorkspaceDataContext } from "@/data/workspace";

/** Initializes browser data after the server has verified access to the portal. */
/** `seeds` replace the stores' empty starting values for this account (used by /demo).
 *  While SAMPLE_DATA (lib/site.ts) is on, every account starts with the sample workspace. */
export function Gate({ session, seeds = SAMPLE_DATA ? sampleStoreSeeds : undefined, children }: { session: Session; seeds?: Record<string, unknown>; children: ReactNode }) {
  const { accountId, kind, name, email } = session;
  const [readyAccount, setReadyAccount] = useState("");
  const [actingAs, setActingAs] = useState<string | null>(null);

  useEffect(() => {
    setAccountScope(accountId, seeds);
    if (kind === "agency") {
      const members = membersStore.get();
      const owner = members.find((member) => member.id === "owner");
      if (owner && (owner.name !== name || owner.email !== email)) {
        membersStore.set(members.map((member) => member === owner ? { ...owner, name, email } : member));
      }
    }
    setReadyAccount(accountId);
  }, [accountId, kind, name, email, seeds]);

  if (readyAccount !== accountId) return null;
  return (
    <SessionContext.Provider value={{
      session: { ...session, actingAs },
      viewAs: (memberId) => {
        if (kind === "agency") setActingAs(memberId === session.userId ? null : memberId);
      },
    }}>
      {SAMPLE_DATA ? <WorkspaceDataContext.Provider value={demoWorkspace}>{children}</WorkspaceDataContext.Provider> : children}
    </SessionContext.Provider>
  );
}
