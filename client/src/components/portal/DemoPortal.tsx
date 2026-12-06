"use client";

import type { ReactNode } from "react";
import { demoSeeds, demoSessions, demoWorkspace } from "@/data/demo";
import { WorkspaceDataContext } from "@/data/workspace";
import { storeKeys } from "@/lib/session";
import { Gate } from "./Gate";

const seeds = {
  [storeKeys.members]: demoSeeds.members,
  [storeKeys.projects]: demoSeeds.projects,
  [storeKeys.clients]: demoSeeds.clients,
};

/** The portal with sample data and a sample account, for /demo. No sign-in. */
export function DemoPortal({ side, children }: { side: "workspace" | "client"; children: ReactNode }) {
  return (
    <Gate session={demoSessions[side]} seeds={seeds}>
      <WorkspaceDataContext.Provider value={demoWorkspace}>{children}</WorkspaceDataContext.Provider>
    </Gate>
  );
}
