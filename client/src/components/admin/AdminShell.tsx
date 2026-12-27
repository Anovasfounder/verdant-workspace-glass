"use client";

import { motion } from "framer-motion";
import { LayoutGrid, LifeBuoy } from "lucide-react";
import Link from "next/link";
import { signOutAdmin } from "@/app/auth/actions";
import { Lee, Wordmark } from "@/components/brand/Brand";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { haptic, useSheet } from "@/components/portal/Sheet";
import { NotifBell } from "@/components/portal/TopMenus";
import { SideBrand, SideCard, SideNav } from "@/components/portal/SideNav";
import { ProfileMenu } from "@/components/portal/TopMenus";
import { useSession } from "@/lib/session";
import { useFounder } from "./data";

// Pulse is the console's one real page; every other section opens as a sheet over it.
export const adminNav: { id: string; label: string; gloss: GlossName }[] = [
  { id: "pulse", label: "Pulse", gloss: "home" },
  { id: "revenue", label: "Revenue", gloss: "analytics" },
  { id: "payments", label: "Payments", gloss: "wallet" },
  { id: "workspaces", label: "Workspaces", gloss: "briefcase" },
  { id: "gifts", label: "Gifts", gloss: "connections" },
  { id: "pricing", label: "Pricing", gloss: "settings" },
  { id: "coupons", label: "Coupons", gloss: "calculator" },
  { id: "affiliates", label: "Affiliates", gloss: "users" },
  { id: "growth", label: "Growth", gloss: "megaphone" },
  { id: "requests", label: "Requests", gloss: "todo" },
  { id: "queries", label: "Queries", gloss: "chat" },
  { id: "seasons", label: "Seasons", gloss: "wand" },
  { id: "lee", label: "Lee", gloss: "documents" },
  { id: "system", label: "System", gloss: "pulse" },
];

function useNav() {
  const { current, open, close } = useSheet();
  return { active: current ?? "pulse", go: (id: string) => (id === "pulse" ? (haptic(), close()) : open(id)) };
}

const useOpenQueries = () => useFounder().tickets.filter((t) => t.status === "open").length;

/** Tablet and up: the same labelled side menu as the workspace (SideNav.tsx). */
export function AdminSidebar() {
  const { active, go } = useNav();
  const openQueries = useOpenQueries();
  const badges: Record<string, number> = { queries: openQueries };
  const mark = <Lee size={34} still flat />;
  return (
    <SideNav items={adminNav.map((n) => ({ ...n, badge: badges[n.id] ?? 0 }))} active={active} onOpen={go}
      mark={<Lee size={36} still flat label="Quicklee" />}
      brand={<SideBrand mark={mark} title={<Wordmark height={24} />} sub="Founder console" />}
      card={<SideCard title="Someone waiting?" sub={`${openQueries} quer${openQueries === 1 ? "y is" : "ies are"} open.`} Icon={LifeBuoy} cta="Answer queries" onClick={() => go("queries")} />} />
  );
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

/** The top bar, on Pulse and repeated in every section's header, like the workspace's. */
export function AdminTopPill() {
  const s = useSession();
  const { open } = useSheet();
  const name = s?.name ?? "Founder";
  const openQueries = useOpenQueries();
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass glass-thin flex w-full min-w-0 items-center justify-end gap-2 rounded-full p-1.5 sm:w-auto">
      <NotifBell count={openQueries} label="Open queries" onClick={() => open("queries")} />
      <Link href="/" aria-label="Back to my workspace" title="Back to my workspace" className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full transition-transform hover:scale-105"><LayoutGrid className="h-[18px] w-[18px]" /></Link>
      <ProfileMenu name={name} org="Quicklee · Founder" letter={name[0] ?? "Q"} extra={{ label: "Back to my workspace", to: "/" }} onSignOut={signOutAdmin} />
    </motion.div>
  );
}
