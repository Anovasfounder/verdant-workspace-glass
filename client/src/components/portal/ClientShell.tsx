import { motion } from "framer-motion";
import { Gift } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { useWorkspaceData } from "@/data/workspace";
import { usePortalBase } from "@/lib/portal-base";
import { haptic, useSheet } from "./Sheet";
import { BellMenu, ProfileMenu } from "./TopMenus";
import { useSession } from "@/lib/session";
import { Dock, type DockItem } from "./Dock";
import { kitUi } from "@/lib/welcome";

// Overview is the client's one real page; the rest open as sheets over it.
const nav: { id: string; label: string; gloss: GlossName }[] = [
  { id: "overview", label: "Overview", gloss: "home" },
  { id: "projects", label: "Projects", gloss: "folder" },
  { id: "documents", label: "Documents", gloss: "documents" },
  { id: "payments", label: "Payments", gloss: "wallet" },
  { id: "messages", label: "Messages", gloss: "chat" },
];

function NavIcon({ gloss }: { gloss: GlossName }) {
  return <GlossIcon name={gloss} className="h-6 w-6" />;
}

function useNav() {
  const { current, open, close } = useSheet();
  return { active: current ?? "overview", go: (id: string) => (id === "overview" ? (haptic(), close()) : open(id)) };
}

/** Desktop: the macOS-style section dock on the left edge (Dock.tsx). */
export function ClientSidebar() {
  const { active, go } = useNav();
  const items: DockItem[] = nav.map((n) => ({ id: n.id, label: n.label, icon: <GlossIcon name={n.gloss} /> }));
  return <Dock items={items} active={active} onOpen={go} />;
}

export function ClientMobileBar() {
  const { active, go } = useNav();
  return (
    <nav data-tour="tabbar" className="glass glass-thin fixed bottom-4 left-1/2 z-[65] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      {nav.map((n) => {
        const on = active === n.id;
        return (
          <motion.button key={n.id} layout whileTap={{ scale: 0.86 }} onClick={() => go(n.id)} aria-label={n.label} aria-current={on ? "page" : undefined}
            className={on ? "on-ink flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground [&_svg]:text-ink-foreground" : "gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"}>
            <NavIcon gloss={n.gloss} />{on && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }}>{n.label}</motion.span>}
          </motion.button>
        );
      })}
    </nav>
  );
}

export function ClientTopPill({ freelancer }: { freelancer: string }) {
  const { activity, client } = useWorkspaceData();
  const s = useSession();
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4 }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
        <span className="bg-success grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-primary-foreground">{(freelancer[0] ?? "S").toUpperCase()}</span>
        <span className="min-w-0"><span className="block text-[11px] leading-none text-muted-foreground">Your studio</span><span className="block truncate text-[13px] font-semibold">{freelancer || "Not connected yet"}</span></span>
      </span>
      <BellMenu items={activity.client} account={s?.kind === "client" ? s.email : client.user.email} label="Updates" />
      <ClientProfileMenu />
    </motion.div>
  );
}

/** Client's profile menu: their own name; a workspace user previewing the portal gets a way back. */
function ClientProfileMenu() {
  const s = useSession();
  const base = usePortalBase();
  const { user } = useWorkspaceData().client;
  const name = (s?.kind === "client" ? s.name : user.name) || "Client";
  const org = `${(s?.kind === "client" ? s.workspace : user.company) || "Client portal"} · Client`;
  return <ProfileMenu name={name} org={org} letter={name[0]?.toUpperCase() ?? "C"} extra={s && s.kind !== "client" ? { label: "Back to my workspace", to: base || "/" } : undefined}
    actions={[{ label: "Welcome kit", icon: <Gift strokeWidth={1.8} />, onClick: kitUi.open }]} />;
}
