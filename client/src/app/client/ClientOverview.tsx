"use client";

import { useSearchParams } from "next/navigation";
import { lazy, memo, Suspense, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { AmountDue, CurrentProject, Hello, SharedFiles } from "@/components/portal/ClientSections";
import { ActionStack, Notifications, StatGrid } from "@/components/portal/HomeSections";
import { Moments } from "@/components/portal/Moments";
import { kitUi, welcomeOf, welcomeStore } from "@/lib/welcome";
import { useSession } from "@/lib/session";
import { navigateSheet } from "@/lib/navigate-sheet";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { clientSheets } from "@/components/portal/sheets";
import { amountDue, clientStats, clientActions, clientUpdates, clientUser, currentProject, files, milestones } from "@/data/client";


export default function ClientOverview() {
  const sheet = useSearchParams().get("sheet");
  return (
    <SheetProvider current={sheet ?? null} onNavigate={navigateSheet} sheets={clientSheets}>
      <div className="client-theme min-h-screen overflow-x-clip">
        <ClientSidebar />
        <ClientMobileBar />
        <QuickDock storageKey="client-todo" audience="client" />
        <WelcomeMount />
        <SheetScene className="home-frame px-4 pb-32 pt-[80px] sm:px-6 md:pb-[var(--section)] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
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
  return (
    <>
      <div className="sticky-top xl:h-0 xl:items-start"><ClientTopPill freelancer={clientUser.freelancer} /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0"><Hello name={session?.kind === "client" ? session.name : clientUser.name} company={session?.kind === "client" ? session.workspace : clientUser.company} /></div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        <StatGrid stats={clientStats} />
        <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8"><CurrentProject p={currentProject} steps={milestones} /></div>
          <div className="min-w-0 lg:col-span-4"><AmountDue {...amountDue} /></div>
        </div>
        <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 lg:gap-g">
          <div className="flex min-w-0 lg:col-span-7"><ActionStack items={clientActions} no="01" title="Waiting on you" /></div>
          <div className="flex min-w-0 lg:col-span-5"><Notifications items={clientUpdates} title="Latest updates" no="02" /></div>
        </div>
        <Moments no="03" />
        <SharedFiles items={files} no="04" />
      </div>
    </>
  );
});

// The welcome kit is its own chunk: it loads only when it opens.
const ClientWelcome = lazy(() => import("@/components/portal/WelcomeKit").then((m) => ({ default: m.ClientWelcome })));

/** Opens the welcome kit by itself on a client's first visit; later from the hero pill or profile menu. */
function WelcomeMount() {
  const s = useSession();
  const showing = kitUi.use();
  const id = s?.kind === "client" ? s.clientId ?? "asha" : "asha";
  useEffect(() => {
    if (s?.kind !== "client") return;
    const t = setTimeout(() => { if (!welcomeOf(welcomeStore.get(), id).opened) kitUi.open(); }, 900);
    return () => clearTimeout(t);
  }, [s?.kind, id]);
  return <AnimatePresence>{showing && <Suspense key="kit" fallback={null}><ClientWelcome clientId={id} /></Suspense>}</AnimatePresence>;
}
