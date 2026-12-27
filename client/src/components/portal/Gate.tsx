"use client";

import { unlockChime } from "@/lib/chime";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AccessRequestPrompts } from "./ClientAccess";
import { PaymentInvoiceFill, ProjectSetupResume } from "./PaymentInvoiceFill";
import { PlanWatch } from "./PlanEnded";
import { NotificationAlerts } from "./NotificationAlerts";
import type { Session } from "@/lib/identity";
import { clientsStore, membersStore, projectsStore, SessionContext, storeKeys } from "@/lib/session";
import { cloudStore } from "@/lib/records";
import { setAccountScope } from "@/lib/store";
import { setPassSeed, setPlanBadge } from "@/lib/plan-badge";
import type { WorkspaceData } from "@/server/data";

/**
 * Initializes the portal's data after the server has verified access.
 * - `data`: the workspace from the database (signed-in accounts once Neon is connected).
 *   Projects, clients and team then live in memory and every change is saved on the server.
 * - `seeds`: starting values kept in the browser (used by /demo).
 * - neither: the stores start empty and are kept in the browser (database not connected yet).
 */
export function Gate({ session, seeds, data, device, children }: { session: Session; device?: boolean; seeds?: Record<string, unknown>; data?: WorkspaceData | null; children: ReactNode }) {
  const { accountId, kind, name, email } = session;
  const [readyAccount, setReadyAccount] = useState("");
  const [actingAs, setActingAs] = useState<string | null>(null);
  useEffect(unlockChime, []);
  const fromServer = !!data;
  const cloud = useMemo(()=>data?cloudStore(data.workspaceId,data.records):null,[data]);
  const start = useMemo(
    () => (data ? { ...cloud?.seeds, [storeKeys.projects]: data.projects, [storeKeys.clients]: data.clients, [storeKeys.members]: data.members } : seeds),
    [data, seeds, cloud],
  );

  useEffect(() => {
    setAccountScope(accountId, start, fromServer||device,cloud?.change);
    if (data) {
      // Never paid = Starter. The profile menu shows it next to Plan & billing.
      setPassSeed(data.workspaceId);
      setPlanBadge(data.plan ? { plan: data.plan.plan, ended: data.plan.ended } : { plan: "starter", ended: false });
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
  }, [accountId, kind, name, email, start, fromServer, data,cloud,device]);

  if (readyAccount !== accountId) return null;
  return (
    <SessionContext.Provider value={{
      session: { ...session, actingAs, founder: !!data?.founder },
      viewAs: (memberId) => {
        if (kind === "agency") setActingAs(memberId === session.userId ? null : memberId);
      },
    }}>
      {children}
      {(fromServer || seeds) && <Toaster position="bottom-center" closeButton />}
      {fromServer && kind !== "client" && <AccessRequestPrompts />}
      {fromServer && kind !== "client" && <NotificationAlerts />}
      {fromServer && kind !== "client" && !data?.plan?.ended && <PaymentInvoiceFill />}
      {fromServer && kind !== "client" && !data?.plan?.ended && <ProjectSetupResume />}
      {data?.plan && <PlanWatch plan={data.plan} />}
    </SessionContext.Provider>
  );
}
