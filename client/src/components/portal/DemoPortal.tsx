"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { demoSessions, demoWorkspace } from "@/data/demo";
import { mergeStory } from "@/data/demo/story";
import { portalPermissions } from "@/data/clients";
import { docsForClient } from "@/data/pipeline";
import { WorkspaceDataContext } from "@/data/workspace";
import { toClientMeetings } from "@/data/meetings";
import { toClientWorkspace, withDocs } from "@/lib/client-view";
import { demoClientView, demoFiles, demoViewer } from "@/lib/demo-live";
import { usePipeline } from "@/lib/pipeline-store";
import { portalProject } from "@/lib/portal-project";
import { sampleStoreSeeds as seeds } from "@/lib/sample-data";
import { clientsStore, meetingsStore, membersStore, projectsStore, storeKeys } from "@/lib/session";
import { shareScope } from "@/lib/store";
import { Gate } from "./Gate";
import { PortalLive } from "./useMessages";

// The demo client and the demo studio share one set of records, so signing, paying or writing in one shows up in the other.
shareScope(demoSessions.client.accountId, demoSessions.workspace.accountId);

/** The portal with sample data and a sample account, for /demo. No sign-in. */
export function DemoPortal({ side, children }: { side: "workspace" | "client"; children: ReactNode }) {
  useState(() => { if (typeof window !== "undefined") mergeStory(window.localStorage, storeKeys); });
  return side === "client" ? <DemoClient>{children}</DemoClient> : (
    <Gate session={demoSessions.workspace} seeds={seeds}>
      <WorkspaceDataContext.Provider value={demoWorkspace}>{children}</WorkspaceDataContext.Provider>
    </Gate>
  );
}

/** The portal of whichever demo client is open. Asha's keeps its richer hand-written samples. */
function DemoClient({ children }: { children: ReactNode }) {
  const [started, setStarted] = useState(false);
  useEffect(() => { demoViewer.start(); setStarted(true); }, []);
  const id = demoViewer.use();
  const clients = clientsStore.use();
  const c = clients.find((x) => x.id === id) ?? clients.find((x) => x.id === "asha");
  const session = useMemo(() => (c ? { ...demoSessions.client, name: c.name, email: c.portal?.email || c.email, workspace: c.company, clientId: c.id } : demoSessions.client), [c]);
  if (!started) return null;
  return <Gate session={session} seeds={seeds}>{c && <DemoClientData key={c.id} clientId={c.id}>{children}</DemoClientData>}</Gate>;
}

function DemoClientData({ clientId, children }: { clientId: string; children: ReactNode }) {
  const trail = usePipeline();
  const projects = projectsStore.use();
  const files = demoFiles.use();
  const members = membersStore.use();
  const meetings = meetingsStore.use();
  const picked = portalProject.use();
  const clients = clientsStore.use();
  const c = clients.find((x) => x.id === clientId);
  const data = useMemo(() => {
    if (!c) return demoWorkspace;
    const docs = docsForClient(trail, c.company);
    if (clientId === "asha") {
      const live = withDocs(demoWorkspace, docs);
      return { ...live, clientDocs: [...live.clientDocs, ...demoWorkspace.clientDocs.filter((f) => f.kind === "file")] };
    }
    const view = demoClientView(c, projects, files, (m) => members.find((x) => x.id === m)?.name ?? null);
    return withDocs(toClientWorkspace({ ...view, meetings: toClientMeetings(meetings, clientId) }, new Date(), picked), docs);
  }, [trail, c, clientId, projects, files, members, meetings, picked]);
  const live = useMemo(() => ({ permissions: c?.portal?.permissions ?? portalPermissions.map((p) => p.id), demo: true }), [c]);
  return (
    <PortalLive.Provider value={live}>
      <WorkspaceDataContext.Provider value={data}>{children}</WorkspaceDataContext.Provider>
    </PortalLive.Provider>
  );
}
