import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { AIInsight, AmountDue, CurrentProject, Hello, SharedFiles } from "@/components/portal/ClientSections";
import { ActionStack, Notifications, StatGrid } from "@/components/portal/HomeSections";
import { amountDue, clientStats, clientActions, clientUpdates, clientUser, currentProject, files, milestones } from "@/data/client";

export const Route = createFileRoute("/client")({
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
  return (
    <div className="client-theme min-h-screen overflow-x-hidden">
      <div aria-hidden className="boot-loader"><span /></div>
      <ClientSidebar />
      <ClientMobileBar />
      <QuickDock storageKey="client-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <div className="flex flex-col-reverse gap-4 lg:flex-row lg:items-start lg:justify-between">
          <Hello name={clientUser.name} company={clientUser.company} />
          <div className="flex sm:justify-end"><ClientTopPill freelancer={clientUser.freelancer} /></div>
        </div>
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
      </main>
    </div>
  );
}
