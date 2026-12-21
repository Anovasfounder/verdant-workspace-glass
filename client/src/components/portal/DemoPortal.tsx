"use client";

import { useMemo, type ReactNode } from "react";
import { demoSessions, demoWorkspace } from "@/data/demo";
import { WorkspaceDataContext } from "@/data/workspace";
import { sampleStoreSeeds as seeds } from "@/lib/sample-data";
import { withDocs } from "@/lib/client-view";
import { usePipeline } from "@/lib/pipeline-store";
import { docsForClient } from "@/data/pipeline";
import { Gate } from "./Gate";
import { shareScope } from "@/lib/store";

// The demo client and the demo studio share one paper trail, so signing or paying in one shows up in the other.
shareScope(demoSessions.client.accountId, demoSessions.workspace.accountId);

/** The portal with sample data and a sample account, for /demo. No sign-in. */
export function DemoPortal({ side, children }: { side: "workspace" | "client"; children: ReactNode }) {
  return (
    <Gate session={demoSessions[side]} seeds={seeds}>
      {side === "client" ? <DemoClient>{children}</DemoClient> :
        <WorkspaceDataContext.Provider value={demoWorkspace}>{children}</WorkspaceDataContext.Provider>}
    </Gate>
  );
}

function DemoClient({ children }: { children: ReactNode }) {
  const trail = usePipeline();
  const data = useMemo(() => {
    const docs = docsForClient(trail, demoWorkspace.client.user.company);
    const live = withDocs(demoWorkspace, docs);
    return { ...live, clientDocs: [...live.clientDocs, ...demoWorkspace.clientDocs.filter((f) => f.kind === "file")] };
  }, [trail]);
  return <WorkspaceDataContext.Provider value={data}>{children}</WorkspaceDataContext.Provider>;
}
