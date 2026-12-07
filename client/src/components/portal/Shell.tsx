import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { Bell, LayoutGrid, RotateCw } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { roles, type SectionId } from "@/data/team";
import { useWorkspaceData } from "@/data/workspace";
import { haptic, useSheet } from "./Sheet";
import { Pop } from "./Pop";
import { Dock, type DockItem } from "./Dock";
import { BellMenu, NewMenu, ProfileMenu, SearchMenu, StreakButton } from "./TopMenus";
import { useAccess } from "./Workspace";
import { useSignedInMember } from "@/lib/session";
import { useMyName } from "@/lib/profile";
import { useAvatarContext } from "@/components/avatar/engine";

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

/** Desktop: the macOS-style section dock on the left edge (Dock.tsx). */
export function Sidebar() {
  const { active, go } = useNav();
  const items: DockItem[] = useVisibleNav().map((n) => ({
    id: n.id, label: n.label,
    icon: <GlossIcon name={n.gloss} />,
  }));
  return <Dock items={items} active={active} onOpen={go} />;
}

/** Phone tab bar: four favourites plus a "More" grid of every section, like an app library. */
export function MobileBar() {
  const { active, go } = useNav();
  const [more, setMore] = useState(false);
  const visible = useVisibleNav();
  const fav = ["home", ...["projects", "chats", "money", "leads", "documents"].filter((id) => visible.some((n) => n.id === id)).slice(0, 3)];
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
 * The workspace top bar: search, + New, notifications and the profile button with the
 * user's living avatar. Rendered on the Home page and again in every sheet's header
 * (`inSheet`), so it is reachable everywhere; only the visible copy owns ⌘K.
 */
export function TopPill({ inSheet = false }: { inSheet?: boolean }) {
  const { session } = useAccess();
  const me = useSignedInMember(); // who signed in (not who they're viewing as)
  const { activity } = useWorkspaceData();
  const { current } = useSheet();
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
      <BellMenu items={activity.freelancer} account={session?.email ?? ""} />
      <StreakButton record={!inSheet} />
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
