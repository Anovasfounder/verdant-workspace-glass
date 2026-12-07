"use client";

import { useSearchParams } from "next/navigation";
import { memo, useMemo } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, Hero, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
import { navigateSheet } from "@/lib/navigate-sheet";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { Tour } from "@/components/portal/Tour";
import { freelancerSheets } from "@/components/portal/sheets";
import { ViewingAsBanner, useAccess, useMyProjects } from "@/components/portal/Workspace";
import { useWorkspaceData } from "@/data/workspace";
import { toCard } from "@/data/projects";
import { roles, type SectionId } from "@/data/team";
import { firstName } from "@/lib/session";
import { useProfile } from "@/lib/profile";


export default function Home() {
  const sheet = useSearchParams().get("sheet");
  return (
    <SheetProvider current={sheet ?? null} onNavigate={navigateSheet} sheets={freelancerSheets} toolbar={<TopPill inSheet />}>
      <div className="min-h-screen overflow-x-clip">
        <Sidebar />
        <MobileBar />
        <ViewingAsBanner />
        <QuickDock storageKey="freelancer-todo" />
        <Tour page="home" />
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
// Which section each stat belongs to: a member without that section doesn't see the stat.
const statSection: Record<string, SectionId> = { clients: "clients", collected: "money", outstanding: "money", leads: "leads" };
const actionSection: Record<string, SectionId> = { Invoice: "money", Revision: "projects", "Follow-up": "leads" };

const HomeBody = memo(function HomeBody() {
  const { session, actor, can } = useAccess();
  const { stats, actions, notices } = useWorkspaceData().home;
  const mine = useMyProjects();
  const cards = useMemo(() => mine.map(toCard), [mine]);
  const myStats = stats.filter((s) => can(statSection[s.id] ?? "home"));
  const myActions = actions.filter((a) => can(actionSection[a.kind] ?? "home"));
  const who = actor ?? null;
  const display = useProfile().displayName.trim();
  // Viewing as a teammate shows their name; otherwise the name you chose in My profile.
  const viewing = !!session?.actingAs && session.actingAs !== session.userId;
  const name = firstName((viewing ? who?.name : display) || who?.name || session?.name || "there");
  const eyebrow = `${session?.workspace ?? "Workspace"} · ${session?.kind === "agency" ? (who && who.role !== "owner" ? roles[who.role].label : "Agency") : "Freelancer"}`;
  return (
    <>
      {/* On wide screens the top bar shares the first row with the greeting instead of taking its own. */}
      <div className="sticky-top xl:h-0 xl:items-start"><TopPill /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0">
        <Hero name={name} eyebrow={eyebrow}>
          {who && !roles[who.role].allProjects
            ? <>You're on <span className="font-semibold text-foreground">{cards.length} project{cards.length === 1 ? "" : "s"}</span>{cards[0] ? <>. Next up: {cards[0].name}, due {cards[0].due}.</> : "."}</>
            : notices[0] || myActions.length
              ? <>{notices[0] && <>Latest: {notices[0].text}. </>}<span className="font-semibold text-foreground">{myActions.length} thing{myActions.length === 1 ? "" : "s"}</span> need{myActions.length === 1 ? "s" : ""} you today.</>
              : <>Nothing needs you yet. Add a client or a project to get started.</>}
        </Hero>
      </div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        {myStats.length > 0 && <div data-tour="stats"><StatGrid stats={myStats} /></div>}
        <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 lg:gap-g">
          {myActions.length > 0 && <div data-tour="actions" className="flex min-w-0 lg:col-span-7"><ActionStack key={who?.id ?? "me"} items={myActions} /></div>}
          <div className={`flex min-w-0 ${myActions.length ? "lg:col-span-5" : "lg:col-span-12"}`}><Notifications items={notices} /></div>
        </div>
        {can("projects") && <Projects key={who?.id ?? "me"} items={cards} />}
      </div>
    </>
  );
});
