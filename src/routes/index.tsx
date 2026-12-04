import { createFileRoute } from "@tanstack/react-router";
import { memo, useCallback } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, Hero, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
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
        <SheetScene className="home-frame px-4 pb-32 pt-[80px] sm:px-6 md:pb-[var(--section)] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
          <div className="mx-auto w-full max-w-[1960px]">
          <HomeBody />
          </div>
        </SheetScene>
      </div>
    </SheetProvider>
  );
}

// Memoized: opening a sheet changes the URL, and the page behind shouldn't re-render for it.
const HomeBody = memo(function HomeBody() {
  return (
    <>
      {/* On wide screens the top bar shares the first row with the greeting instead of taking its own. */}
      <div className="sticky-top xl:h-0 xl:items-start"><TopPill /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0">
        <Hero name={freelancer.name} eyebrow={`${freelancer.business} · Freelancer`}>
          Latest: {notices[0]?.text}. <span className="font-semibold text-foreground">{actions.length} things</span> need you today.
        </Hero>
      </div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        <StatGrid stats={stats} />
        <div className="gap-s grid lg:grid-cols-12 lg:gap-g">
          <div className="flex min-w-0 lg:col-span-7"><ActionStack items={actions} /></div>
          <div className="flex min-w-0 lg:col-span-5"><Notifications items={notices} /></div>
        </div>
        <Projects items={projects} />
      </div>
    </>
  );
});
