"use client";

import type { ReactNode } from "react";
import { demoSessions, demoWorkspace } from "@/data/demo";
import { WorkspaceDataContext } from "@/data/workspace";
import { sampleStoreSeeds as seeds } from "@/lib/sample-data";
import { Gate } from "./Gate";
import { shareScope } from "@/lib/store";

// The demo client and the demo studio share one paper trail, so signing or paying in one shows up in the other.
shareScope(demoSessions.client.accountId, demoSessions.workspace.accountId);

/** The portal with sample data and a sample account, for /demo. No sign-in. */
export function DemoPortal({ side, children }: { side: "workspace" | "client"; children: ReactNode }) {
  return (
    <Gate session={demoSessions[side]} seeds={seeds}>
      <WorkspaceDataContext.Provider value={demoWorkspace}>{children}</WorkspaceDataContext.Provider>
    </Gate>
  );
}
