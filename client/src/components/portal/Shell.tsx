import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { Bell, BellRing, Briefcase, FilePlus2, FileText, FolderKanban, House, IndianRupee, LayoutGrid, Megaphone, MessageCircle, Plus, Receipt, RotateCw, TrendingUp, UserPlus, Users, Wallet, Wand2, type LucideIcon } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { roles, type SectionId } from "@/data/team";
import { useWorkspaceData } from "@/data/workspace";
import { haptic, useSheet } from "./Sheet";
import { Pop } from "./Pop";
import { SideCard, SideNav } from "./SideNav";
import { quickPay } from "./QuickPayRequest";
import { BellMenu, NewMenu, ProfileMenu, SearchMenu } from "./TopMenus";
import { useAccess } from "./Workspace";
import { useSignedInMember } from "@/lib/session";
import { useMyName } from "@/lib/profile";
import { useAvatarContext } from "@/components/avatar/engine";
import { Lee } from "@/components/brand/Brand";
import { isOverdue, nextActions } from "@/data/pipeline";
import { pipe, pipelineStore, runAction, toast, useNow, usePipeline } from "@/lib/pipeline-store";
import { intent } from "./Forms";
import { useNotifications } from "@/lib/activity-feed";
import { timeAgo } from "@/lib/dates";
import type { Activity } from "@/data/activity";

// Every item except Home opens as a sheet over the Home page (see Sheet.tsx).
// Section icons are GlossLine glass icons (GlossIcon, .claude/skills/glossline-icons).
export const nav: { id: string; label: string; gloss: GlossName }[] = [
  { id: "home", label: "Home", gloss: "home" },
  { id: "projects", label: "Projects", gloss: "folder" },
  { id: "leads", label: "Leads", gloss: "analytics" },
  { id: "chats", label: "Chats", gloss: "chat" },
  { id: "marketing", label: "Marketing", gloss: "megaphone" },
  { id: "clients", label: "Clients", gloss: "briefcase" },
  { id: "documents", label: "Documents", gloss: "documents" },
  { id: "money", label: "Money", gloss: "wallet" },
  { id: "tools", label: "Tools", gloss: "wand" },
  { id: "team", label: "Team", gloss: "users" },
];

/** The sections this viewer may open (agency members see only what their role allows). */
function useVisibleNav() {
  const { can } = useAccess();
  return nav.filter((n) => can(n.id as SectionId));
}

function useNav() {
  const { current, open, close } = useSheet();
  const go = (id: string) => (id === "home" ? (haptic(), close()) : open(id));
  return { active: current ?? "home", go };
}

// The side menu uses plain line icons; the phone bar keeps the glass ones.
const sideIcon: Record<string, LucideIcon> = { home: House, projects: FolderKanban, leads: TrendingUp, chats: MessageCircle, marketing: Megaphone, clients: Briefcase, documents: FileText, money: IndianRupee, tools: Wand2, team: Users };

/** Tablet and up: the labelled side menu (SideNav.tsx). */
export function Sidebar() {
  const { active, go } = useNav();
  const { session, can } = useAccess();
  const me = useSignedInMember();
  const items = useVisibleNav().map((n) => ({ id: n.id, label: n.label, Icon: sideIcon[n.id] ?? LayoutGrid }));
  const studio = session?.workspace ?? "Workspace";
  return (
    <SideNav items={items} active={active} onOpen={go} title={studio}
      sub={session?.kind === "agency" ? (me ? roles[me.role].label : "Agency") : "Freelancer"}
      mark={<span aria-hidden className="metal grid h-11 w-11 shrink-0 place-items-center rounded-full font-semibold text-foreground/80">{(studio.trim()[0] ?? "Q").toUpperCase()}</span>}
      card={can("documents") || can("money")
        ? <SideCard title="Extra work?" sub="Bill a client in one step. They pay from their portal." Icon={IndianRupee} cta="Request a payment" onClick={() => quickPay.open()} />
        : undefined} />
  );
}

/** Phone tab bar: four favourites plus a "More" grid of every section, like an app library. */
export function MobileBar() {
  const { active, go } = useNav();
  const [more, setMore] = useState(false);
  const visible = useVisibleNav();
  // Three favourites leave room for the quick-action button on narrow phones.
  const fav = ["home", ...["projects", "chats", "money", "leads", "documents"].filter((id) => visible.some((n) => n.id === id)).slice(0, 2)];
  const items = fav.map((id) => visible.find((n) => n.id === id)!).filter(Boolean);
  const extra = visible.filter((n) => !fav.includes(n.id));
  const moreOn = extra.some((n) => n.id === active);
  return (
    <nav data-tour="tabbar" className="glass glass-thin fixed bottom-4 left-1/2 z-[65] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      {items.map((n) => {
        const on = n.id === active;
        const icon = <GlossIcon name={n.gloss} className="h-6 w-6" />;
        return (
          <motion.button key={n.id} whileTap={{ scale: 0.86 }} onClick={() => go(n.id)} aria-label={n.label} aria-current={on ? "page" : undefined} layout
            className={on ? "on-ink flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground" : "gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"}>
            {icon}{on && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }}>{n.label}</motion.span>}
          </motion.button>
        );
      })}
      <QuickActions go={go} />
      <div className="relative">
        <motion.button whileTap={{ scale: 0.86 }} onClick={() => { haptic(); setMore(true); }} aria-label="More sections"
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${moreOn ? "bg-ink text-ink-foreground" : "gloss-btn"}`}><LayoutGrid className="h-[18px] w-[18px]" /></motion.button>
        <Pop open={more} onClose={() => setMore(false)} label="All sections">
          <p className="px-2 pb-3 pt-1 text-[13px] font-medium text-muted-foreground">All sections</p>
          <div className="grid grid-cols-4 gap-y-4 px-1 pb-2">
            {[...extra, ...items.filter((n) => n.id !== "home")].map((n, i) => (
              <motion.button key={n.id} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1, transition: { delay: 0.03 * i, type: "spring", stiffness: 420, damping: 22 } }} whileTap={{ scale: 0.85 }}
                onClick={() => { setMore(false); go(n.id); }} className="flex flex-col items-center gap-1.5">
                <span className="grid h-14 w-14 place-items-center"><GlossIcon name={n.gloss} className="h-12 w-12" /></span>
                <span className="text-[11.5px] font-medium">{n.label}</span>
              </motion.button>
            ))}
          </div>
        </Pop>
      </div>
    </nav>
  );
}


/**
 * Phones: the ink "+" in the tab bar. Lee's top suggestions first (one tap does them, with Undo),
 * then the things people start most, each straight into its form.
 */
function QuickActions({ go }: { go: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const { can } = useAccess();
  const p = usePipeline();
  const now = useNow();
  const ideas = nextActions(p, now).slice(0, 3);
  const late = p.docs.filter((d) => isOverdue(d, now));
  const start = (sheet: string, want?: string) => { setOpen(false); if (want) intent.set(want); go(sheet); };
  const tiles = [
    { Icon: Receipt, label: "Invoice", run: () => start("documents", "new-invoice"), show: can("documents") },
    { Icon: FilePlus2, label: "Proposal", run: () => start("documents", "new-proposal"), show: can("documents") },
    { Icon: UserPlus, label: "Lead", run: () => start("leads", "new-lead"), show: can("leads") },
    { Icon: Wallet, label: "Record payment", run: () => start("money"), show: can("money") },
    { Icon: FolderKanban, label: "Project", run: () => start("projects", "new-project"), show: can("projects") },
    { Icon: BellRing, label: late.length ? `Chase ${late.length} late` : "Nothing late", run: () => { if (!late.length) return; const before = p; setOpen(false); toast.show(pipe.remind(late.map((d) => d.id)), () => pipelineStore.set(before)); }, show: can("money") || can("documents") },
  ].filter((t) => t.show);
  return (
    <div className="relative">
      <motion.button whileTap={{ scale: 0.86 }} onClick={() => { haptic(); setOpen(true); }} aria-label="Quick actions"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-ink-foreground"><Plus className="h-5 w-5" /></motion.button>
      <Pop open={open} onClose={() => setOpen(false)} label="Quick actions">
        {ideas.length > 0 && (
          <div className="mb-3 rounded-[22px] bg-foreground/[0.04] p-2">
            <p className="flex items-center gap-2 px-2 pb-1.5 pt-1 text-[12.5px] font-semibold"><Lee mood="dash" size={20} flat />Lee can do these now</p>
            {ideas.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-[16px] px-2 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-medium">{a.title}</span><span className="block truncate text-[11.5px] text-muted-foreground">{a.detail}</span></span>
                <button type="button" onClick={() => { haptic(14); runAction(a, (id) => { setOpen(false); go(id); }); }} className="bg-success h-9 shrink-0 rounded-full px-4 text-[12.5px] font-semibold text-primary-foreground">{a.cta}</button>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 pb-1">
          {tiles.map(({ Icon, label, run }, i) => (
            <motion.button key={label} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1, transition: { delay: 0.03 * i, type: "spring", stiffness: 420, damping: 22 } }} whileTap={{ scale: 0.9 }}
              onClick={() => { haptic(); run(); }} className="glass-thin pill-glass flex aspect-square flex-col items-center justify-center gap-2 rounded-[22px] text-[12px] font-medium">
              <span className="gloss-btn grid h-11 w-11 place-items-center rounded-[14px]"><Icon className="h-5 w-5" strokeWidth={1.9} /></span>{label}
            </motion.button>
          ))}
        </div>
      </Pop>
    </div>
  );
}

/**
 * The workspace top bar: search, + New, notifications and the profile button with the
 * user's living avatar. Rendered on the Home page and again in every sheet's header
 * (`inSheet`), so it is reachable everywhere; only the visible copy owns ⌘K.
 */
export function TopPill({ inSheet = false }: { inSheet?: boolean }) {
  const { session } = useAccess();
  const me = useSignedInMember(); // who signed in (not who they're viewing as)
  const { activity } = useWorkspaceData();
  const { current } = useSheet();
  // /demo shows its sample activity; a real account shows what its clients actually did.
  const notes = useNotifications();
  const bell: Activity[] = activity.freelancer.length ? activity.freelancer
    : notes.list.map((h) => ({ id: h.id, subject: h.subject, verb: h.verb, time: timeAgo(h.at), icon: h.icon, thumb: h.thumb, sheet: h.sheet, unread: notes.isUnread(h) }));
  useAvatarContext("pay", inSheet && current === "money");
  const name = useMyName() || "You";
  const org = `${session?.workspace ?? "Workspace"} · ${session?.kind === "agency" ? (me ? roles[me.role].label : "Agency") : "Freelancer"}`;
  return (
    <motion.div data-tour="topbar"
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-2 rounded-full p-1.5 sm:w-auto"
    >
      <SearchMenu items={activity.search} hotkey={inSheet || current === null} />
      <NewMenu />
      <RefreshButton />
      <BellMenu items={bell} account={session?.email ?? ""} {...(activity.freelancer.length ? {} : { onSeen: notes.markSeen })} />
      <ProfileMenu profile name={name} org={org} letter={name[0]?.toUpperCase() ?? "A"} switcher={session?.kind === "agency"} settings extra={{ label: "Founder console", to: "/admin" }} />
    </motion.div>
  );
}

/**
 * Refresh (static for now: no data behind it yet). Updates don't stream in live, so this is
 * where pulling the latest will go. Each tap spins the arrow once: past a full turn to 390°,
 * then it settles back upright at 360°. The one-time hint that points at it: RefreshHint in Tour.tsx.
 */
export function RefreshButton() {
  const reduce = useReducedMotion();
  const turn = useMotionValue(0);
  const spin = () => {
    haptic();
    if (reduce) return;
    const from = Math.round(turn.get() / 360) * 360; // a tap mid-spin carries on from the nearest upright
    animate(turn, [from, from + 390, from + 360], { duration: 0.7, times: [0, 0.7, 1], ease: ["easeOut", "easeInOut"] });
  };
  return (
    <button data-tour="refresh" onClick={spin} aria-label="Refresh" title="Refresh"
      className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full transition-transform hover:scale-105">
      <motion.span style={{ rotate: turn }} className="grid"><RotateCw className="h-[18px] w-[18px]" /></motion.span>
    </button>
  );
}

export function NotifBell({ count, label = "Notifications", onClick }: { count: number; label?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} aria-label={`${label}${count ? ` · ${count} new` : ""}`} className="group relative grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn transition-transform hover:scale-105">
      <span className={`grid origin-top ${count ? "anim-bell" : ""}`}>
        <Bell className="h-[18px] w-[18px]" />
      </span>
      {count > 0 && (
        <motion.span key={count} initial={{ scale: 0 }} animate={{ scale: [0, 1.2, 1] }} transition={{ duration: 0.45 }}
          className="notif-badge absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10.5px] font-semibold leading-none">
          {count > 9 ? "9+" : count}
        </motion.span>
      )}
    </button>
  );
}
