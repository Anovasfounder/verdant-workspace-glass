import { motion } from "framer-motion";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BarChart3, Bell, MessageCircle, Briefcase, FileText, Megaphone, Plus, Wand2, Search, Settings, Wallet } from "lucide-react";
import homeIcon from "@/assets/icon-home.png.asset.json";
import sidebarIcon from "@/assets/icon-sidebar.png.asset.json";
import userIcon from "@/assets/icon-user.png.asset.json";
import mascot from "@/assets/mascot.png.asset.json";

const nav = [
  { id: "home", label: "Home", img: homeIcon.url },
  { id: "sales", label: "Leads", Icon: BarChart3 },
  { id: "chats", label: "Chats", Icon: MessageCircle },
  { id: "marketing", label: "Marketing", Icon: Megaphone },
  { id: "clients", label: "Clients", Icon: Briefcase },
  { id: "documents", label: "Documents", Icon: FileText },
  { id: "money", label: "Money", Icon: Wallet },
  { id: "tools", label: "Tools", Icon: Wand2 },
];
const hrefs: Record<string, "/" | "/tools" | "/clients" | "/money" | "/leads" | "/chats" | undefined> = { home: "/", sales: "/leads", chats: "/chats", tools: "/tools", clients: "/clients", money: "/money" };

function NavButton({ item, active, expanded }: { item: (typeof nav)[number]; active: boolean; expanded: boolean }) {
  const to = hrefs[item.id];
  const cls = "group relative flex h-11 items-center gap-3 rounded-full pr-2 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground";
  const body = (
    <>
      {active && (
        <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full gloss-btn" transition={{ type: "spring", stiffness: 400, damping: 32 }} />
      )}
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full gloss-btn transition-transform duration-300 group-hover:scale-105">
        {"img" in item && item.img ? (
          <img src={item.img} alt="" className="h-6 w-6" />
        ) : (
          "Icon" in item && <item.Icon className="h-[18px] w-[18px] text-ink" strokeWidth={2.2} />
        )}
      </span>
      {expanded && <span className="relative whitespace-nowrap">{item.label}</span>}
    </>
  );
  return to ? <Link to={to} title={item.label} className={cls}>{body}</Link> : <button title={`${item.label} · coming soon`} className={cls}>{body}</button>;
}

export function Sidebar({ active = "home" }: { active?: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0, width: expanded ? 196 : 76 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="glass fixed left-6 top-1/2 z-30 hidden max-h-[calc(100vh-48px)] -translate-y-1/2 flex-col items-start gap-6 overflow-y-auto rounded-[40px] px-4 py-5 [scrollbar-width:none] md:flex"
    >
      <button onClick={() => setExpanded((v) => !v)} aria-label="Toggle sidebar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform hover:scale-105">
        <img src={sidebarIcon.url} alt="" className={`h-6 w-6 transition-transform duration-300 ${expanded ? "" : "rotate-180"}`} />
      </button>
      <nav className="flex flex-col gap-2 [@media(max-height:620px)]:gap-1">
        {nav.map((n) => <NavButton key={n.id} item={n} active={n.id === active} expanded={expanded} />)}
      </nav>
      <div className="flex flex-col gap-2">
        <button title="Settings" className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"><Settings className="h-5 w-5" /></button>
        <button aria-label="Profile" className="grid h-11 w-11 place-items-center rounded-full gloss-btn transition-transform hover:scale-105">
          <img src={userIcon.url} alt="" className="h-6 w-6" />
        </button>
      </div>
    </motion.aside>
  );
}

export function MobileBar({ active = "home" }: { active?: string }) {
  const items = nav.filter((n) => ["home", "sales", "chats", "clients", "money"].includes(n.id));
  return (
    <nav className="glass glass-thin fixed bottom-4 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      {items.map((n) => {
        const on = n.id === active;
        const icon = "img" in n && n.img ? <img src={n.img} alt="" className={`h-5 w-5 ${on ? "invert" : ""}`} /> : "Icon" in n ? <n.Icon className="h-[18px] w-[18px]" /> : null;
        const body = on
          ? <span className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground">{icon} {n.label}</span>
          : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn">{icon}</span>;
        const to = hrefs[n.id];
        return to ? <Link key={n.id} to={to} aria-label={n.label}>{body}</Link> : <span key={n.id} aria-label={n.label}>{body}</span>;
      })}
    </nav>
  );
}

export function TopPill({ unread }: { unread: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto"
    >
      <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full px-3 text-muted-foreground">
        <Search className="h-4 w-4 shrink-0" />
        <input placeholder="Search" className="w-full min-w-0 bg-transparent sm:w-28 text-sm text-foreground outline-none placeholder:text-muted-foreground lg:w-40" />
        <kbd className="hidden rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium lg:block">⌘K</kbd>
      </label>
      <button className="flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground transition-transform hover:scale-[1.03] active:scale-95">
        <Plus className="h-4 w-4" /> <span className="hidden min-[380px]:inline">New</span>
      </button>
      <NotifBell count={unread} />
      <button aria-label="Profile" className="grid h-10 w-10 place-items-center rounded-full gloss-btn">
        <img src={userIcon.url} alt="" className="h-5 w-5" />
      </button>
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

export function NotifBell({ count, label = "Notifications" }: { count: number; label?: string }) {
  return (
    <button aria-label={`${label}${count ? ` · ${count} new` : ""}`} className="group relative grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn transition-transform hover:scale-105">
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
