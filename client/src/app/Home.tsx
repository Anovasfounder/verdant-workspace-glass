"use client";

import { useSearchParams } from "next/navigation";
import { memo, useMemo } from "react";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, Hero, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
import { navigateSheet } from "@/lib/navigate-sheet";
import { useSeasonGreeting } from "@/components/season/SeasonScene";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { AppFrame } from "@/components/portal/AppFrame";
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
import { isDemo } from "@/lib/store";
import { daysUntil, timeAgo } from "@/lib/dates";

const sheetLabel: Record<string, string> = { documents: "Documents", money: "Money", chats: "Chats", clients: "Clients" };
import { clientsStore, projectsStore } from "@/lib/session";
import { useSheet } from "@/components/portal/Sheet";
import { intent } from "@/components/portal/formIntent";
import { Briefcase, FileText, FolderKanban } from "lucide-react";
import { WhatsNewCard } from "@/components/portal/Updates";
import { useUnseenUpdate } from "@/lib/updates-seen";


export default function Home() {
  const sheet = useSearchParams().get("sheet");
  return (
    <SheetProvider current={sheet ?? null} onNavigate={navigateSheet} sheets={freelancerSheets} toolbar={<TopPill inSheet />}>
      <div className="min-h-screen overflow-x-clip">
        <AppFrame />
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
  const liveNotices = !stats.length || isDemo();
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
  const deals = projectsStore.use();
  const lee = useMemo(() => (can("documents") ? nextActions(trail, now, deals).slice(0, 5) : []), [trail, now, can, deals]);
  const live: ActionItem[] = lee.map((a) => ({ id: a.id, kind: a.run.type === "draftProposal" || a.run.type === "openLead" ? "Follow-up" : "Invoice", meta: `Lee · ${a.detail}`, title: a.title, cta: a.cta }));
  const myActions = live.length ? live : actions.filter((a) => can(actionSection[a.kind] ?? "home"));
  const who = actor ?? null;
  const greeting = useSeasonGreeting();
  const unseen = useUnseenUpdate();
  const display = useProfile().displayName.trim();
  // Viewing as a teammate shows their name; otherwise the name you chose in My profile.
  const viewing = !!session?.actingAs && session.actingAs !== session.userId;
  const name = firstName((viewing ? who?.name : display) || who?.name || session?.name || "there");
  const eyebrow = `${session?.workspace ?? "Workspace"} · ${session?.kind === "agency" ? (who && who.role !== "owner" ? roles[who.role].label : "Agency") : "Freelancer"}`;
  // The line under the greeting: the few things that matter most today, from real data, most urgent first.
  const B = (t: React.ReactNode) => <span className="font-semibold text-foreground">{t}</span>;
  const brief: React.ReactNode[] = [];
  if (can("money") && m.overdueCount) brief.push(<>{B(`₹${m.overdue.toLocaleString("en-IN")}`)} is overdue on {m.overdueCount} invoice{m.overdueCount === 1 ? "" : "s"}.</>);
  else if (can("money") && m.openCount) brief.push(<>{B(`₹${m.outstanding.toLocaleString("en-IN")}`)} is out on {m.openCount} invoice{m.openCount === 1 ? "" : "s"}, none overdue.</>);
  if (lee[0]) brief.push(<>First up: {B(lee[0].title)}.</>);
  const soon = cards.map((c) => ({ c, d: c.due ? daysUntil(c.due, new Date(now)) : null }))
    .filter((x): x is { c: typeof cards[number]; d: number } => x.d !== null && x.d >= 0 && x.d <= 7)
    .sort((a, b) => a.d - b.d)[0];
  if (soon) brief.push(<>{B(soon.c.name)} is due {soon.d === 0 ? "today" : soon.d === 1 ? "tomorrow" : `in ${soon.d} days`}.</>);
  const fresh = trail.leads.filter((l) => l.stage === "new").length;
  if (can("leads") && fresh && brief.length < 3) brief.push(<>{B(`${fresh} new lead${fresh === 1 ? "" : "s"}`)} waiting for a reply.</>);
  if (who && !roles[who.role].allProjects && !brief.length) brief.push(<>You're on {B(`${cards.length} project${cards.length === 1 ? "" : "s"}`)}.</>);
  if (!brief.length && notices[0]) brief.push(<>Latest: {notices[0].text}.</>);
  return (
    <>
      {/* On wide screens the top bar shares the first row with the greeting instead of taking its own. */}
      <div className="sticky-top frame-top xl:h-0 xl:items-start"><TopPill /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0">
        <Hero name={name} eyebrow={eyebrow} greeting={greeting}>
          {brief.length
            ? brief.map((b, i) => <span key={i}>{i ? " " : ""}{b}</span>)
            : cards.length || clients.length
              ? <>Nothing needs you right now.{cards.length ? <> {B(`${cards.length} project${cards.length === 1 ? "" : "s"}`)} on the go.</> : ""}</>
              : <>Nothing needs you yet. Add a client or a project to get started.</>}
        </Hero>
      </div>
      <div className="gap-s mt-[var(--section)] flex flex-col">
        {!cards.length && !clients.length && (!who || ["owner", "admin", "manager"].includes(who.role)) && (
          <FirstSteps can={can} start={(sheet, want) => { intent.set(want); open(sheet); }} />
        )}
        {unseen && <WhatsNewCard />}
        {myStats.length > 0 && <div data-tour="stats"><StatGrid stats={myStats} /></div>}
        <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 lg:gap-g">
          {myActions.length > 0 && <div data-tour="actions" className="flex min-w-0 lg:col-span-7"><ActionStack key={`${who?.id ?? "me"}:${myActions.map((x) => x.id).join()}`} items={myActions} onDo={(id) => { const a = lee.find((x) => x.id === id); if (a) runAction(a, open); }} /></div>}
          <div className={`flex min-w-0 ${myActions.length ? "lg:col-span-5" : "lg:col-span-12"}`}><Notifications items={notices} {...(liveNotices ? { onRemove: notes.dismiss } : {})} /></div>
        </div>
        {can("projects") && <Projects key={who?.id ?? "me"} items={cards} />}
      </div>
    </>
  );
});

/** A brand-new workspace: the three ways to start, one tap each (no checklist, no progress bar). */
function FirstSteps({ can, start }: { can: (s: SectionId) => boolean; start: (sheet: string, want: string) => void }) {
  const steps = [
    { Icon: Briefcase, title: "Add your first client", hint: "They get a private portal for files, invoices and messages", sheet: "clients", want: "new-client", show: can("clients") },
    { Icon: FolderKanban, title: "Start a project", hint: "Scope, quote, stages and team in one place", sheet: "projects", want: "new-project", show: can("projects") },
    { Icon: FileText, title: "Write a proposal", hint: "Lee drafts and prices it from a one-line brief", sheet: "documents", want: "new-proposal", show: can("documents") },
  ].filter((x) => x.show);
  if (!steps.length) return null;
  return (
    <section aria-label="Get started" className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
      {steps.map(({ Icon, title, hint, sheet, want }, i) => (
        <button key={want} type="button" onClick={() => start(sheet, want)}
          className={`widget rise-in rounded-[28px] p-1.5 text-left transition-transform hover:-translate-y-0.5`} style={{ animationDelay: `${0.05 * i}s` }}>
          <span className="widget-inner flex h-full items-start gap-3 rounded-[22px] p-4">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${i === 0 ? "bg-ink text-ink-foreground" : "gloss-btn"}`}><Icon className="h-4 w-4" /></span>
            <span className="min-w-0">
              <span className="type-callout block font-semibold">{title}</span>
              <span className="type-footnote block text-muted-foreground">{hint}</span>
            </span>
          </span>
        </button>
      ))}
    </section>
  );
}
