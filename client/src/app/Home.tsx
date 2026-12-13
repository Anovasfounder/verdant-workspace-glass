"use client";

import { useSearchParams } from "next/navigation";
import { memo, useMemo } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, Hero, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
import { navigateSheet } from "@/lib/navigate-sheet";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { FileText, FolderPlus, UserPlus } from "lucide-react";
import { NextSteps, type Step } from "@/components/portal/PageKit";
import { intent } from "@/components/portal/Forms";
import { Tour } from "@/components/portal/Tour";
import { freelancerSheets } from "@/components/portal/sheets";
import { ViewingAsBanner, useAccess, useMyProjects } from "@/components/portal/Workspace";
import { useWorkspaceData } from "@/data/workspace";
import { toCard } from "@/data/projects";
import { roles, type SectionId } from "@/data/team";
import { firstName } from "@/lib/session";
import { useProfile } from "@/lib/profile";
import { money, nextActions } from "@/data/pipeline";
import type { ActionItem } from "@/data/home";
import { runAction, useNow, usePipeline } from "@/lib/pipeline-store";
import { homeStats } from "@/data/home-stats";
import { useNotifications } from "@/lib/activity-feed";
import { timeAgo } from "@/lib/dates";

const sheetLabel: Record<string, string> = { documents: "Documents", money: "Money", chats: "Chats", clients: "Clients" };
import { clientsStore } from "@/lib/session";
import { useSheet } from "@/components/portal/Sheet";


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
        <SheetScene className="home-frame px-4 pb-36 pt-[80px] sm:px-6 md:pb-[max(6rem,var(--section))] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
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
  const { stats, actions, notices: sampleNotices } = useWorkspaceData().home;
  // A real account's notifications are what its clients did (the same list as the bell).
  const notes = useNotifications();
  const liveNotices = !stats.length;
  const notices = useMemo(() => (liveNotices
    ? notes.list.map((h) => ({ id: h.id, text: `${h.subject} ${h.verb}`, time: timeAgo(h.at), tone: h.tone, meta: sheetLabel[h.sheet] ?? "Clients" }))
    : sampleNotices), [liveNotices, notes.list, sampleNotices]);
  const mine = useMyProjects();
  const trail = usePipeline();
  const now = useNow();
  const cards = useMemo(() => mine.map(toCard), [mine]);
  // Money and lead tiles read the paper trail once it has anything in it, so every screen agrees.
  const trailOn = trail.docs.length > 0 || trail.leads.length > 0;
  const m = money(trail, now);
  const openLeads = trail.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  // A real account has no sample tiles: its tiles and graphs come from its own clients and paperwork.
  const clients = clientsStore.use();
  const ownStats = useMemo(() => (stats.length ? null : homeStats(clients, trail, now)), [stats.length, clients, trail, now]);
  const liveStats = ownStats ?? (trailOn ? stats.map((s) =>
    s.id === "collected" ? { ...s, value: m.collectedThisMonth } :
    s.id === "outstanding" ? { ...s, value: m.outstanding, note: m.overdueCount ? `${m.overdueCount} overdue` : "Nothing overdue" } :
    s.id === "leads" ? { ...s, value: openLeads.length, note: `${trail.leads.filter((l) => l.stage === "new").length} new to reply to` } : s) : stats);
  const myStats = liveStats.filter((s) => can(statSection[s.id] ?? "home"));
  // Lee's live to-dos from the paperwork come first; the button does the thing (send, remind, draft).
  const { open } = useSheet();
  const lee = useMemo(() => (can("documents") ? nextActions(trail, now).slice(0, 5) : []), [trail, now, can]);
  const live: ActionItem[] = lee.map((a) => ({ id: a.id, kind: a.run.type === "draftProposal" || a.run.type === "openLead" ? "Follow-up" : "Invoice", meta: `Lee · ${a.detail}`, title: a.title, cta: a.cta }));
  const myActions = live.length ? live : actions.filter((a) => can(actionSection[a.kind] ?? "home"));
  const who = actor ?? null;
  const display = useProfile().displayName.trim();
  // Viewing as a teammate shows their name; otherwise the name you chose in My profile.
  const viewing = !!session?.actingAs && session.actingAs !== session.userId;
  const name = firstName((viewing ? who?.name : display) || who?.name || session?.name || "there");
  const eyebrow = `${session?.workspace ?? "Workspace"} · ${session?.kind === "agency" ? (who && who.role !== "owner" ? roles[who.role].label : "Agency") : "Freelancer"}`;
  // A brand-new workspace has nothing to show, so it gets the first three things to do instead.
  const fresh = !myActions.length && !cards.length && !clients.length;
  const start = (sheet: SectionId, what: "new-client" | "new-project" | "new-proposal") => () => { intent.set(what); open(sheet); };
  const steps: Step[] = !fresh ? [] : [
    ...(can("clients") ? [{ id: "client", Icon: UserPlus, title: "Add your first client", sub: "Their projects, money and messages live on one page.", cta: "Add", run: start("clients", "new-client") }] : []),
    ...(can("projects") ? [{ id: "project", Icon: FolderPlus, title: "Start a project", sub: "Stages, files and payments in one place.", cta: "Start", run: start("projects", "new-project") }] : []),
    ...(can("documents") ? [{ id: "proposal", Icon: FileText, title: "Send a proposal", sub: "Your client opens and signs it from their portal.", cta: "Write", run: start("documents", "new-proposal") }] : []),
  ];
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
              : cards.length || clients.length
                ? <>Nothing needs you right now.{cards.length ? <> <span className="font-semibold text-foreground">{cards.length} project{cards.length === 1 ? "" : "s"}</span> on the go.</> : ""}</>
                : <>Nothing needs you yet. Add a client or a project to get started.</>}
        </Hero>
      </div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        {/* Phones read numbers, work, news. Wide screens put numbers and news beside the work. */}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-g xl:grid-cols-[minmax(0,1fr)_340px] xl:grid-rows-[auto_1fr]">
          {myStats.length > 0 && <div data-tour="stats" className="min-w-0 xl:col-start-2 xl:row-start-1"><StatGrid side stats={myStats} /></div>}
          <div className="flex min-w-0 flex-col gap-[var(--section)] xl:col-start-1 xl:row-span-2 xl:row-start-1">
            {steps.length > 0 && <NextSteps title="Let's set up your workspace" sub="Three steps and your dashboard starts filling itself." steps={steps} />}
            {myActions.length > 0 && <div data-tour="actions" className="flex min-w-0"><ActionStack key={`${who?.id ?? "me"}:${myActions.map((x) => x.id).join()}`} items={myActions} onDo={(id) => { const a = lee.find((x) => x.id === id); if (a) runAction(a, open); }} /></div>}
            {can("projects") && <Projects key={who?.id ?? "me"} items={cards} no={myActions.length ? "02" : "01"} />}
          </div>
          <div className="flex min-w-0 xl:col-start-2"><Notifications no={can("projects") ? "03" : "02"} items={notices} {...(liveNotices ? { onRemove: notes.dismiss } : {})} /></div>
        </div>
      </div>
    </>
  );
});
