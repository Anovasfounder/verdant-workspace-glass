import { createFileRoute } from "@tanstack/react-router";
import { memo, useCallback } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { AIInsight, AmountDue, CurrentProject, Hello, SharedFiles } from "@/components/portal/ClientSections";
import { ActionStack, Notifications, StatGrid } from "@/components/portal/HomeSections";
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
    <SheetProvider current={sheet ?? null} onNavigate={go} sheets={clientSheets}>
      <div className="client-theme min-h-screen overflow-x-clip">
        <ClientSidebar />
        <ClientMobileBar />
        <QuickDock storageKey="client-todo" />
        <SheetScene className="mx-auto max-w-[1440px] px-4 pb-32 pt-[80px] sm:px-6 md:pb-16 md:pl-[124px] md:pr-8">
          <OverviewBody />
        </SheetScene>
      </div>
    </SheetProvider>
  );
}

// Memoized: opening a sheet changes the URL, and the page behind shouldn't re-render for it.
const OverviewBody = memo(function OverviewBody() {
  return (
    <>
      <div className="sticky-top"><ClientTopPill freelancer={clientUser.freelancer} /></div>
      <div className="mt-4"><Hello name={clientUser.name} company={clientUser.company} /></div>
      <div className="mt-6 flex flex-col gap-8 sm:mt-8 sm:gap-10">
        <StatGrid stats={clientStats} />
        <AIInsight />
        <div className="grid gap-8 sm:gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <ActionStack items={clientActions} />
          <Notifications items={clientUpdates} title="Latest updates" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <CurrentProject p={currentProject} steps={milestones} />
          <AmountDue {...amountDue} />
        </div>
        <SharedFiles items={files} />
      </div>
    </>
  );
});
