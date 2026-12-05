import { createFileRoute } from "@tanstack/react-router";
import { memo, useCallback } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { AmountDue, CurrentProject, Hello, SharedFiles } from "@/components/portal/ClientSections";
import { ActionStack, Notifications, StatGrid } from "@/components/portal/HomeSections";
import { Gate } from "@/components/portal/Gate";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { clientSheets, sheetSearch } from "@/components/portal/sheets";
import { amountDue, clientStats, clientActions, clientUpdates, clientUser, currentProject, files, milestones } from "@/data/client";

export const Route = createFileRoute("/client")({
  validateSearch: sheetSearch,
  head: () => ({
    meta: [
      { title: "Overview · Client Portal" },
      { name: "description", content: "See your project progress, documents to review and payments due, all in one place." },
      { property: "og:title", content: "Overview · Client Portal" },
      { property: "og:description", content: "See your project progress, documents to review and payments due, all in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClientOverview,
});

function ClientOverview() {
  const { sheet } = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useCallback((id: string | null, { replace }: { replace: boolean }) => navigate({ search: id ? { sheet: id } : {}, replace, resetScroll: false }), [navigate]);
  return (
    <Gate need="client">
    <SheetProvider current={sheet ?? null} onNavigate={go} sheets={clientSheets}>
      <div className="client-theme min-h-screen overflow-x-clip">
        <ClientSidebar />
        <ClientMobileBar />
        <QuickDock storageKey="client-todo" audience="client" />
        <SheetScene className="home-frame px-4 pb-32 pt-[80px] sm:px-6 md:pb-[var(--section)] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
          <div className="mx-auto w-full max-w-[1960px]">
          <OverviewBody />
          </div>
        </SheetScene>
      </div>
    </SheetProvider>
    </Gate>
  );
}

// Memoized: opening a sheet changes the URL, and the page behind shouldn't re-render for it.
const OverviewBody = memo(function OverviewBody() {
  return (
    <>
      <div className="sticky-top xl:h-0 xl:items-start"><ClientTopPill freelancer={clientUser.freelancer} /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0"><Hello name={clientUser.name} company={clientUser.company} /></div>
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
        <SharedFiles items={files} />
      </div>
    </>
  );
});
