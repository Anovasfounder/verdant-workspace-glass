"use client";

import type { ReactNode } from "react";
import { demoSessions, demoWorkspace } from "@/data/demo";
import { WorkspaceDataContext } from "@/data/workspace";
import { sampleStoreSeeds as seeds } from "@/lib/sample-data";
import { Gate } from "./Gate";

/** The portal with sample data and a sample account, for /demo. No sign-in. */
export function DemoPortal({ side, children }: { side: "workspace" | "client"; children: ReactNode }) {
  return (
    <Gate session={demoSessions[side]} seeds={seeds}>
      <WorkspaceDataContext.Provider value={demoWorkspace}>{children}</WorkspaceDataContext.Provider>
    </Gate>
  );
}
