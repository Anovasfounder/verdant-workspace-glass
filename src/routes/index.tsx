import { createFileRoute } from "@tanstack/react-router";
import { memo, useCallback } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, GoalCard, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { freelancerSheets, sheetSearch } from "@/components/portal/sheets";
import { actions, freelancer, notices, projects, stats } from "@/data/home";

export const Route = createFileRoute("/")({
  validateSearch: sheetSearch,
  head: () => ({
    meta: [
      { title: "Home · Freelancer Portal" },
      { name: "description", content: "Your clients, money collected, dues and next actions in one calm view." },
      { property: "og:title", content: "Home · Freelancer Portal" },
      { property: "og:description", content: "Your clients, money collected, dues and next actions in one calm view." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const { sheet } = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useCallback((id: string | null, { replace }: { replace: boolean }) => navigate({ search: id ? { sheet: id } : {}, replace, resetScroll: false }), [navigate]);
  return (
    <SheetProvider current={sheet ?? null} onNavigate={go} sheets={freelancerSheets}>
      <div className="min-h-screen overflow-x-clip">
        <Sidebar />
        <MobileBar />
        <QuickDock storageKey="freelancer-todo" />
        <SheetScene className="mx-auto max-w-[1440px] px-4 pb-32 pt-[80px] sm:px-6 md:pb-16 md:pl-[124px] md:pr-8">
          <HomeBody />
        </SheetScene>
      </div>
    </SheetProvider>
  );
}

// Memoized: opening a sheet changes the URL, and the page behind shouldn't re-render for it.
const HomeBody = memo(function HomeBody() {
  return (
    <>
      <div className="sticky-top"><TopPill /></div>
      <div className="mt-4"><GoalCard name={freelancer.name} tip={<>Latest: {notices[0]?.text}. <span className="font-semibold text-primary">{actions.length} things</span> need you today.</>} /></div>
      <div className="mt-6 flex flex-col gap-8 sm:mt-8 sm:gap-10">
        <StatGrid stats={stats} />
        <div className="grid gap-8 sm:gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <ActionStack items={actions} />
          <Notifications items={notices} />
        </div>
        <Projects items={projects} />
      </div>
    </>
  );
});
