import { motion } from "framer-motion";
import { useState } from "react";
import { BarChart3, Bell, MessageCircle, Briefcase, FileText, Megaphone, Wand2, Settings, Wallet, LayoutGrid } from "lucide-react";
import homeIcon from "@/assets/icon-home.png.asset.json";
import sidebarIcon from "@/assets/icon-sidebar.png.asset.json";
import mascot from "@/assets/mascot.png.asset.json";
import { freelancerActivity, freelancerSearch } from "@/data/activity";
import { haptic, useSheet } from "./Sheet";
import { Pop } from "./Pop";
import { BellMenu, NewMenu, ProfileMenu, SearchMenu } from "./TopMenus";

// Every item except Home opens as a sheet over the Home page (see Sheet.tsx).
export const nav = [
  { id: "home", label: "Home", img: homeIcon.url },
  { id: "leads", label: "Leads", Icon: BarChart3, tint: "tag-sky" },
  { id: "chats", label: "Chats", Icon: MessageCircle, tint: "tag-mint" },
  { id: "marketing", label: "Marketing", Icon: Megaphone, tint: "tag-peach" },
  { id: "clients", label: "Clients", Icon: Briefcase, tint: "tag-lilac" },
  { id: "documents", label: "Documents", Icon: FileText, tint: "tag-sky" },
  { id: "money", label: "Money", Icon: Wallet, tint: "tag-lime" },
  { id: "tools", label: "Tools", Icon: Wand2, tint: "tag-peach" },
];

function useNav() {
  const { current, open, close } = useSheet();
  const go = (id: string) => (id === "home" ? (haptic(), close()) : open(id));
  return { active: current ?? "home", go };
}

function NavButton({ item, active, expanded, onClick }: { item: (typeof nav)[number]; active: boolean; expanded: boolean; onClick: () => void }) {
  return (
    <motion.button whileTap={{ scale: 0.9 }} onClick={onClick} title={item.label} aria-current={active ? "page" : undefined}
      className="group relative flex h-11 items-center gap-3 rounded-full pr-2 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground">
      {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full gloss-btn" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
      <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover:scale-105 ${active ? "ink-ball [&_img]:invert [&_svg]:text-ink-foreground" : "gloss-btn"}`}>
        {"img" in item && item.img ? <img src={item.img} alt="" className="h-6 w-6" /> : "Icon" in item && <item.Icon className="h-[18px] w-[18px] text-ink" strokeWidth={2.2} />}
      </span>
      {expanded && <span className="relative whitespace-nowrap">{item.label}</span>}
    </motion.button>
  );
}

export function Sidebar() {
  const [expanded, setExpanded] = useState(false);
  const { active, go } = useNav();
  return (
    <motion.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0, width: expanded ? 196 : 76 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="glass fixed left-6 top-1/2 z-[65] hidden max-h-[calc(100vh-48px)] -translate-y-1/2 flex-col items-start gap-6 overflow-y-auto rounded-[40px] px-4 py-5 [scrollbar-width:none] md:flex"
    >
      <button onClick={() => setExpanded((v) => !v)} aria-label="Toggle sidebar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform hover:scale-105">
        <img src={sidebarIcon.url} alt="" className={`h-6 w-6 transition-transform duration-300 ${expanded ? "" : "rotate-180"}`} />
      </button>
      <nav className="flex flex-col gap-2 [@media(max-height:620px)]:gap-1">
        {nav.map((n) => <NavButton key={n.id} item={n} active={n.id === active} expanded={expanded} onClick={() => go(n.id)} />)}
      </nav>
      <button title="Settings" className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"><Settings className="h-5 w-5" /></button>
    </motion.aside>
  );
}

/** Phone tab bar: four favourites plus a "More" grid of every section, like an app library. */
export function MobileBar() {
  const { active, go } = useNav();
  const [more, setMore] = useState(false);
  const fav = ["home", "leads", "chats", "money"];
  const items = nav.filter((n) => fav.includes(n.id));
  const extra = nav.filter((n) => !fav.includes(n.id));
  const moreOn = extra.some((n) => n.id === active);
  return (
    <nav className="glass glass-thin fixed bottom-4 left-1/2 z-[65] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      {items.map((n) => {
        const on = n.id === active;
        const icon = "img" in n && n.img ? <img src={n.img} alt="" className={`h-5 w-5 ${on ? "invert" : ""}`} /> : "Icon" in n ? <n.Icon className="h-[18px] w-[18px]" /> : null;
        return (
          <motion.button key={n.id} whileTap={{ scale: 0.86 }} onClick={() => go(n.id)} aria-label={n.label} aria-current={on ? "page" : undefined} layout
            className={on ? "flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground" : "gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"}>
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
                <span className={`tag ${"tint" in n ? n.tint : ""} grid h-14 w-14 place-items-center rounded-[18px]`}>{"Icon" in n && <n.Icon className="h-6 w-6" strokeWidth={2} />}</span>
                <span className="text-[11.5px] font-medium">{n.label}</span>
              </motion.button>
            ))}
          </div>
        </Pop>
      </div>
    </nav>
  );
}

export function TopPill() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto"
    >
      <SearchMenu items={freelancerSearch} />
      <NewMenu />
      <BellMenu items={freelancerActivity} account="arjun@arjunstudio.in" />
      <ProfileMenu name="Arjun Mehta" org="Arjun Studio · Freelancer" letter="A" extra={{ label: "Preview client portal", to: "/client" }} />
    </motion.div>
  );
}

export function Mascot() {
  const [open, setOpen] = useState(false);
  return (
    <div className="fixed bottom-20 right-3 z-30 flex items-end gap-3 sm:right-6 md:bottom-8">
      {open && (
        <motion.div initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="glass glass-thin max-w-56 rounded-3xl px-4 py-3 text-sm leading-snug">
          Hi! You have <b>3 things</b> waiting. Start with Invoice 014 — it's 5 days late.
        </motion.div>
      )}
      <button onClick={() => setOpen((v) => !v)} aria-label="Assistant" className="glass grid h-20 w-14 place-items-center rounded-full sm:h-32 sm:w-20 transition-transform hover:scale-105">
        <motion.img src={mascot.url} alt="" className="h-9 w-9 mix-blend-multiply sm:h-12 sm:w-12" animate={{ y: [0, -5, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }} />
      </button>
    </div>
  );
}

export function NotifBell({ count, label = "Notifications", onClick }: { count: number; label?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} aria-label={`${label}${count ? ` · ${count} new` : ""}`} className="group relative grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn transition-transform hover:scale-105">
      <motion.span className="grid origin-top" animate={count ? { rotate: [0, 16, -14, 10, -6, 0] } : {}} transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 3.2, ease: "easeInOut" }}>
        <Bell className="h-[18px] w-[18px]" />
      </motion.span>
      {count > 0 && (
        <motion.span key={count} initial={{ scale: 0 }} animate={{ scale: [0, 1.2, 1] }} transition={{ duration: 0.45 }}
          className="notif-badge absolute -right-1.5 -top-1.5 grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-[10.5px] font-semibold leading-none">
          {count > 9 ? "9+" : count}
        </motion.span>
      )}
    </button>
  );
}
