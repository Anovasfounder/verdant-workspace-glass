"use client";

import { useSearchParams } from "next/navigation";
import { lazy, memo, Suspense, useEffect, useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { AmountDue, CurrentProject, Hello, SharedFiles } from "@/components/portal/ClientSections";
import { ActionStack, Empty, Notifications, StatGrid } from "@/components/portal/HomeSections";
import { Moments } from "@/components/portal/Moments";
import { NextMeeting } from "@/components/portal/ClientMeetings";
import { kitUi, useWelcome, welcomeOf, welcomeStore } from "@/lib/welcome";
import { Tour } from "@/components/portal/Tour";
import { ClientNow, useOpenWaiting } from "@/components/portal/ClientNow";
import { useSession } from "@/lib/session";
import { usePortalLive } from "@/components/portal/useMessages";
import { navigateSheet } from "@/lib/navigate-sheet";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { AppFrame } from "@/components/portal/AppFrame";
import { clientSheets } from "@/components/portal/sheets";
import { useWorkspaceData } from "@/data/workspace";
import { useClientFeed } from "@/lib/client-feed";


export default function ClientOverview() {
  const sheet = useSearchParams().get("sheet");
  const { user } = useWorkspaceData().client;
  const sheets = useMemo(() => clientSheets(user), [user]);
  return (
    <SheetProvider current={sheet ?? null} onNavigate={navigateSheet} sheets={sheets} toolbar={<ClientTopPill freelancer={user.freelancer} />}>
      <div className="client-theme min-h-screen overflow-x-clip">
        <AppFrame />
        <ClientSidebar />
        <ClientMobileBar />
        <QuickDock storageKey="client-todo" audience="client" />
        <WelcomeMount />
        <ClientTour />
        <SheetScene className="home-frame px-4 pb-36 pt-[80px] sm:px-6 md:pb-[max(6rem,var(--section))] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
          <div className="mx-auto w-full max-w-[1960px]">
          <OverviewBody />
          </div>
        </SheetScene>
      </div>
    </SheetProvider>
  );
}

// Memoized: opening a sheet changes the URL, and the page behind shouldn't re-render for it.
const OverviewBody = memo(function OverviewBody() {
  const session = useSession();
  const { user, stats, project, milestones, amountDue, actions: papers, updates, files, meetings } = useWorkspaceData().client;
  const feed = useClientFeed();
  const actions = useMemo(() => [...feed.review, ...papers], [feed.review, papers]);
  const hasMeetings = meetings.length > 0;
  const live = !!usePortalLive();
  const openWaiting = useOpenWaiting();
  const n = (i: number) => String(i + (hasMeetings ? 1 : 0)).padStart(2, "0");
  return (
    <>
      <div className="sticky-top frame-top xl:h-0 xl:items-start"><ClientTopPill freelancer={user.freelancer} /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0"><Hello name={session?.kind === "client" ? session.name : user.name || "there"} company={session?.kind === "client" ? session.workspace : user.company || "Client"} /></div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        <ClientNow />
        {stats.length > 0 && <StatGrid stats={stats} />}
        {project || amountDue ? (
          <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
            {project && <div data-tour="project" className={`min-w-0 ${amountDue ? "lg:col-span-8" : "lg:col-span-12"}`}><CurrentProject p={project} steps={milestones} /></div>}
            {amountDue && <div data-tour="due" className={`min-w-0 ${project ? "lg:col-span-4" : "lg:col-span-12"}`}><AmountDue {...amountDue} /></div>}
          </div>
        ) : <div className="glass glass-thin rounded-[32px]"><Empty text="Your studio hasn't shared a project yet. It will show up here once they do." /></div>}
        {hasMeetings && <NextMeeting no="01" />}
        <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 lg:gap-g">
          <div data-tour="actions" className="flex min-w-0 lg:col-span-7"><ActionStack key={actions.map((a) => a.id).join()} items={actions} no={n(1)} title="Waiting on you" {...(live ? { onDo: openWaiting, keep: true } : {})} /></div>
          <div className="flex min-w-0 lg:col-span-5"><Notifications items={live ? feed.notices : updates} title="Latest updates" no={n(2)} {...(live ? { onRemove: feed.dismiss } : {})} /></div>
        </div>
        <div data-tour="moments"><Moments no={n(3)} /></div>
        {files.length > 0 && <SharedFiles items={files} no={n(4)} />}
      </div>
    </>
  );
});

// The welcome kit is its own chunk: it loads only when it opens.
const ClientWelcome = lazy(() => import("@/components/portal/WelcomeKit").then((m) => ({ default: m.ClientWelcome })));

/** Opens the welcome kit by itself on a client's first visit; later from the hero pill or profile menu. */
function WelcomeMount() {
  const sheet = useSearchParams().get("sheet");
  const s = useSession();
  const showing = kitUi.use();
  const id = s?.kind === "client" ? s.clientId ?? "" : "";
  useEffect(() => {
    if (sheet || s?.kind !== "client" || !id) return;
    const t = setTimeout(() => { if (!welcomeOf(welcomeStore.get(), id).opened) kitUi.open(); }, 900);
    return () => clearTimeout(t);
  }, [s?.kind, id, sheet]);
  return <AnimatePresence>{showing && <Suspense key="kit" fallback={null}><ClientWelcome clientId={id} /></Suspense>}</AnimatePresence>;
}

/** The portal tour waits for the welcome kit: a client's first visit opens the kit, and the tour asks after it. */
function ClientTour() {
  const sheet = useSearchParams().get("sheet");
  const s = useSession();
  const showing = kitUi.use();
  const isClient = s?.kind === "client" && !!s.clientId;
  const kitSeen = useWelcome(isClient ? s.clientId ?? "" : "").opened;
  return <Tour page="client" blocked={!!sheet || showing || (isClient && !kitSeen)} />;
}
