"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { LayoutGrid } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { Dock, type DockItem } from "@/components/portal/Dock";
import { haptic, useSheet } from "@/components/portal/Sheet";
import { ProfileMenu } from "@/components/portal/TopMenus";
import { useSession } from "@/lib/session";
import { tickets } from "@/data/admin";

// Pulse is the console's one real page; every other section opens as a sheet over it.
export const adminNav: { id: string; label: string; gloss: GlossName }[] = [
  { id: "pulse", label: "Pulse", gloss: "home" },
  { id: "revenue", label: "Revenue", gloss: "analytics" },
  { id: "payments", label: "Payments", gloss: "wallet" },
  { id: "workspaces", label: "Workspaces", gloss: "briefcase" },
  { id: "growth", label: "Growth", gloss: "megaphone" },
  { id: "requests", label: "Requests", gloss: "todo" },
  { id: "queries", label: "Queries", gloss: "chat" },
  { id: "system", label: "System", gloss: "pulse" },
];

function useNav() {
  const { current, open, close } = useSheet();
  return { active: current ?? "pulse", go: (id: string) => (id === "pulse" ? (haptic(), close()) : open(id)) };
}

export function AdminDock() {
  const { active, go } = useNav();
  const items: DockItem[] = adminNav.map((n) => ({ id: n.id, label: n.label, icon: <GlossIcon name={n.gloss} /> }));
  return <Dock items={items.slice(0, 7)} extras={items.slice(7)} active={active} onOpen={go} label="Founder console" />;
}

/** Phones: a scrolling capsule of every section (eight is too many for a fixed bar). */
export function AdminMobileBar() {
  const { active, go } = useNav();
  return (
    <nav aria-label="Founder console" className="glass glass-thin fixed bottom-4 left-1/2 z-[65] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      {adminNav.map((n) => {
        const on = active === n.id;
        return (
          <motion.button key={n.id} whileTap={{ scale: 0.9 }} onClick={() => go(n.id)} aria-label={n.label} aria-current={on ? "page" : undefined}
            className={on ? "on-ink flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-ink-foreground" : "gloss-btn grid h-11 w-11 shrink-0 place-items-center rounded-full"}>
            <GlossIcon name={n.gloss} className="h-6 w-6" />{on && <span>{n.label}</span>}
          </motion.button>
        );
      })}
    </nav>
  );
}

export function AdminTopPill() {
  const s = useSession();
  const { open } = useSheet();
  const name = s?.name ?? "Founder";
  const open1 = tickets.filter((t) => t.status === "open").length;
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4 }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
        <span className="ink-fixed grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold tracking-wide text-ink-foreground">HQ</span>
        <span className="min-w-0">
          <span className="block text-[11px] leading-none text-muted-foreground">Quicklee</span>
          <span className="block truncate text-[13px] font-semibold">Founder console</span>
        </span>
      </span>
      <span className="type-footnote hidden h-8 items-center rounded-full bg-pane px-3 text-muted-foreground lg:inline-flex" title="Numbers are sample data until billing and support are connected">Sample data</span>
      <button type="button" onClick={() => open("queries")} className="gloss-btn type-footnote inline-flex h-10 items-center gap-2 rounded-full px-3.5 font-medium" aria-label={`${open1} open queries`}>
        Queries <span className="notif-badge relative grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-semibold">{open1}</span>
      </button>
      <Link href="/" aria-label="Back to my workspace" className="gloss-btn hidden h-10 w-10 place-items-center rounded-full sm:grid"><LayoutGrid className="h-4 w-4" /></Link>
      <ProfileMenu name={name} org="Quicklee · Founder" letter={name[0] ?? "Q"} extra={{ label: "Back to my workspace", to: "/" }} />
    </motion.div>
  );
}
