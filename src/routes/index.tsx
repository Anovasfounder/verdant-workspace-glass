import { createFileRoute } from "@tanstack/react-router";
import { memo, useCallback, useMemo } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, Hero, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
import { Gate } from "@/components/portal/Gate";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { freelancerSheets, sheetSearch } from "@/components/portal/sheets";
import { ViewingAsBanner, useAccess, useMyProjects } from "@/components/portal/Workspace";
import { actions, notices, stats } from "@/data/home";
import { toCard } from "@/data/projects";
import { roles, type SectionId } from "@/data/team";
import { firstName } from "@/lib/session";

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
    <Gate need="workspace">
    <SheetProvider current={sheet ?? null} onNavigate={go} sheets={freelancerSheets}>
      <div className="min-h-screen overflow-x-clip">
        <Sidebar />
        <MobileBar />
        <ViewingAsBanner />
        <QuickDock storageKey="freelancer-todo" />
        <SheetScene className="home-frame px-4 pb-32 pt-[80px] sm:px-6 md:pb-[var(--section)] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
          <div className="mx-auto w-full max-w-[1960px]">
          <HomeBody />
          </div>
        </SheetScene>
      </div>
    </SheetProvider>
    </Gate>
  );
}

// Memoized: opening a sheet changes the URL, and the page behind shouldn't re-render for it.
// Which section each stat belongs to: a member without that section doesn't see the stat.
const statSection: Record<string, SectionId> = { clients: "clients", collected: "money", outstanding: "money", leads: "leads" };
const actionSection: Record<string, SectionId> = { Invoice: "money", Revision: "projects", "Follow-up": "leads" };

const HomeBody = memo(function HomeBody() {
  const { session, actor, can } = useAccess();
  const mine = useMyProjects();
  const cards = useMemo(() => mine.map(toCard), [mine]);
  const myStats = stats.filter((s) => can(statSection[s.id] ?? "home"));
  const myActions = actions.filter((a) => can(actionSection[a.kind] ?? "home"));
  const who = actor ?? null;
  const name = firstName(who?.name ?? session?.name ?? "Arjun");
  const eyebrow = `${session?.workspace ?? "Arjun Studio"} · ${session?.kind === "agency" ? (who && who.role !== "owner" ? roles[who.role].label : "Agency") : "Freelancer"}`;
  return (
    <>
      {/* On wide screens the top bar shares the first row with the greeting instead of taking its own. */}
      <div className="sticky-top xl:h-0 xl:items-start"><TopPill /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0">
        <Hero name={name} eyebrow={eyebrow}>
          {who && !roles[who.role].allProjects
            ? <>You're on <span className="font-semibold text-foreground">{cards.length} project{cards.length === 1 ? "" : "s"}</span>{cards[0] ? <>. Next up: {cards[0].name}, due {cards[0].due}.</> : "."}</>
            : <>Latest: {notices[0]?.text}. <span className="font-semibold text-foreground">{myActions.length} thing{myActions.length === 1 ? "" : "s"}</span> need you today.</>}
        </Hero>
      </div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        {myStats.length > 0 && <StatGrid stats={myStats} />}
        <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 lg:gap-g">
          {myActions.length > 0 && <div className="flex min-w-0 lg:col-span-7"><ActionStack key={who?.id ?? "me"} items={myActions} /></div>}
          <div className={`flex min-w-0 ${myActions.length ? "lg:col-span-5" : "lg:col-span-12"}`}><Notifications items={notices} /></div>
        </div>
        {can("projects") && <Projects key={who?.id ?? "me"} items={cards} />}
      </div>
    </>
  );
});
